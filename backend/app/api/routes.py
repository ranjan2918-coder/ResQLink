import uuid
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.domain import (
    AmbulanceAssignment,
    AuditRecord,
    DetectionResult,
    Device,
    DeviceCalibrationProfile,
    Hospital,
    Incident,
    MedicalAssessment,
    Operator,
    ProcessedFeature,
    ResponseAssignment,
    ResponseContact,
    SensorEvent,
    TelemetryEvent,
    Vehicle,
    utc_now,
)
from app.schemas.api import (
    AmbulanceAssignmentCreate,
    AmbulanceAssignmentOut,
    AmbulanceAssignmentStatusUpdate,
    AuditRecordOut,
    CalibrationProfileCreate,
    CalibrationProfileOut,
    DetectionResultOut,
    DeviceOut,
    EventIngestResponse,
    EventProcessingStatusOut,
    FeatureWindowRequest,
    HospitalMatchCandidate,
    HospitalMatchRequest,
    HospitalOut,
    IncidentCreate,
    IncidentOut,
    IncidentStatusUpdate,
    MedicalAssessmentCreate,
    MedicalAssessmentOut,
    PaginatedResponse,
    ProcessedFeatureOut,
    ResponseAssignmentCreate,
    ResponseAssignmentOut,
    ResponseAssignmentStatusUpdate,
    ResponseContactOut,
    SensorEventIngest,
    SensorEventOut,
    TelemetryIngest,
    TelemetryOut,
    VehicleOut,
)
from app.services.crash_detector import evaluate_features
from app.services.offline_queue import evaluate_connectivity_state
from app.services.ingestion import compute_normalized_metrics, normalize_utc
from pathlib import Path
from app.services.dataset_readiness import analyze_stage_b_dataset
from app.services.lifecycle import is_valid_transition
from app.services.medical_matching import match_and_rank_hospitals, resolve_required_capabilities
from app.services.signal_processing import extract_window_features

router = APIRouter()


@router.get("/health", tags=["Health"])
def health_check():
    return {"status": "ok", "service": "resqnet-backend", "mode": "demo-foundation"}


# --- Vehicles ---
@router.get("/vehicles", response_model=PaginatedResponse, tags=["Vehicles"])
def list_vehicles(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    total = db.scalar(select(func.count()).select_from(Vehicle)) or 0
    rows = db.scalars(select(Vehicle).offset(offset).limit(limit)).all()
    return {
        "items": [VehicleOut.model_validate(r) for r in rows],
        "total": total,
        "limit": limit,
        "offset": offset,
    }


@router.get("/vehicles/{vehicle_id}", response_model=VehicleOut, tags=["Vehicles"])
def get_vehicle(vehicle_id: str, db: Session = Depends(get_db)):
    vehicle = db.get(Vehicle, vehicle_id)
    if not vehicle:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found")
    return vehicle


# --- Devices ---
@router.get("/devices", response_model=PaginatedResponse, tags=["Devices"])
def list_devices(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    total = db.scalar(select(func.count()).select_from(Device)) or 0
    rows = db.scalars(select(Device).offset(offset).limit(limit)).all()
    return {
        "items": [DeviceOut.model_validate(r) for r in rows],
        "total": total,
        "limit": limit,
        "offset": offset,
    }


@router.get("/devices/{device_id}", response_model=DeviceOut, tags=["Devices"])
def get_device(device_id: str, db: Session = Depends(get_db)):
    device = db.get(Device, device_id)
    if not device:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found")
    return device


# --- Incidents ---
@router.get("/incidents", response_model=PaginatedResponse, tags=["Incidents"])
def list_incidents(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    total = db.scalar(select(func.count()).select_from(Incident)) or 0
    rows = db.scalars(
        select(Incident).order_by(Incident.detected_at.desc()).offset(offset).limit(limit)
    ).all()
    return {
        "items": [IncidentOut.model_validate(r) for r in rows],
        "total": total,
        "limit": limit,
        "offset": offset,
    }


@router.get("/incidents/{incident_id}", response_model=IncidentOut, tags=["Incidents"])
def get_incident(incident_id: str, db: Session = Depends(get_db)):
    incident = db.get(Incident, incident_id)
    if not incident:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Incident not found")
    return incident


@router.post(
    "/incidents",
    response_model=IncidentOut,
    status_code=status.HTTP_201_CREATED,
    tags=["Incidents"],
)
def create_incident(payload: IncidentCreate, db: Session = Depends(get_db)):
    vehicle = db.get(Vehicle, payload.vehicle_id)
    if not vehicle:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found")
    device = db.get(Device, payload.device_id)
    if not device or device.vehicle_id != vehicle.vehicle_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Device not found or does not belong to the specified vehicle",
        )

    incident_id = f"INC-{uuid.uuid4().hex[:8].upper()}"
    now = utc_now()
    incident = Incident(
        incident_id=incident_id,
        vehicle_id=payload.vehicle_id,
        device_id=payload.device_id,
        event_type=payload.event_type,
        detection_confidence=payload.detection_confidence,
        severity=payload.severity,
        lifecycle_status="DETECTED",
        latitude=payload.latitude,
        longitude=payload.longitude,
        gps_accuracy=payload.gps_accuracy,
        detected_at=now,
    )
    audit = AuditRecord(
        audit_id=f"AUD-{uuid.uuid4().hex[:10].upper()}",
        incident_id=incident_id,
        action="Incident Detected",
        previous_value=None,
        new_value="DETECTED",
        operator_id=None,
        timestamp=now,
    )
    db.add(incident)
    db.add(audit)
    db.commit()
    db.refresh(incident)
    return incident


@router.patch(
    "/incidents/{incident_id}/status",
    response_model=IncidentOut,
    tags=["Incidents"],
)
def update_incident_status(
    incident_id: str, payload: IncidentStatusUpdate, db: Session = Depends(get_db)
):
    incident = db.get(Incident, incident_id)
    if not incident:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Incident not found")

    operator = db.get(Operator, payload.operator_id)
    if not operator:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Operator not found")

    if not is_valid_transition(incident.lifecycle_status, payload.new_status):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Invalid lifecycle transition: {incident.lifecycle_status} -> {payload.new_status}",
        )

    if payload.new_status == "FALSE_POSITIVE" and (not payload.reason or not payload.reason.strip()):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="A reason is required when marking an incident as FALSE_POSITIVE",
        )

    now = utc_now()
    prev_status = incident.lifecycle_status
    incident.lifecycle_status = payload.new_status
    if payload.new_status == "VERIFIED" and incident.verified_at is None:
        incident.verified_at = now
    if payload.new_status == "RESOLVED" and incident.resolved_at is None:
        incident.resolved_at = now

    audit = AuditRecord(
        audit_id=f"AUD-{uuid.uuid4().hex[:10].upper()}",
        incident_id=incident.incident_id,
        action=payload.action,
        previous_value=prev_status,
        new_value=payload.new_status,
        operator_id=operator.operator_id,
        reason=payload.reason.strip() if payload.reason else None,
        timestamp=now,
    )
    db.add(audit)
    db.commit()
    db.refresh(incident)
    return incident


@router.get(
    "/incidents/{incident_id}/audit",
    response_model=list[AuditRecordOut],
    tags=["Incidents"],
)
def get_incident_audit(incident_id: str, db: Session = Depends(get_db)):
    incident = db.get(Incident, incident_id)
    if not incident:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Incident not found")
    return incident.audit_records


# --- Telemetry Ingestion ---
@router.post(
    "/telemetry",
    response_model=TelemetryOut,
    status_code=status.HTTP_201_CREATED,
    tags=["Telemetry"],
)
def ingest_telemetry(payload: TelemetryIngest, db: Session = Depends(get_db)):
    device = db.get(Device, payload.device_id)
    if not device:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found")

    now = payload.timestamp or utc_now()
    event = TelemetryEvent(
        telemetry_id=f"TEL-{uuid.uuid4().hex[:10].upper()}",
        device_id=payload.device_id,
        timestamp=now,
        acceleration_x=payload.acceleration_x,
        acceleration_y=payload.acceleration_y,
        acceleration_z=payload.acceleration_z,
        gyroscope_x=payload.gyroscope_x,
        gyroscope_y=payload.gyroscope_y,
        gyroscope_z=payload.gyroscope_z,
        gps_speed=payload.gps_speed,
        latitude=payload.latitude,
        longitude=payload.longitude,
    )
    device.last_seen_at = now
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


# --- Sensor Event Ingestion & Processing Pipeline ---
@router.post(
    "/events/ingest",
    response_model=EventIngestResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Event Ingestion"],
)
def ingest_sensor_event(payload: SensorEventIngest, db: Session = Depends(get_db)):
    # 1. Duplicate check (idempotency by event_id)
    existing = db.get(SensorEvent, payload.event_id)
    if existing:
        return EventIngestResponse(
            status="DUPLICATE",
            event_id=payload.event_id,
            processing_status="DUPLICATE",
            message="Duplicate event_id; original event preserved.",
            event=SensorEventOut.model_validate(existing),
        )

    # 2. Device & Vehicle Validation
    device = db.get(Device, payload.device_id)
    if not device:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Unknown device_id: {payload.device_id}",
        )

    vehicle = db.get(Vehicle, payload.vehicle_id)
    if not vehicle:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Unknown vehicle_id: {payload.vehicle_id}",
        )

    if device.vehicle_id != vehicle.vehicle_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Device is not associated with the supplied vehicle_id",
        )

    if vehicle.registration_status != "Active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Vehicle registration status is {vehicle.registration_status}",
        )

    # 3. Event Normalization
    received_at = utc_now()
    resultant_accel, angular_vel_mag, is_delayed, warnings = compute_normalized_metrics(
        payload, received_at
    )

    sensor_event = SensorEvent(
        event_id=payload.event_id,
        device_id=payload.device_id,
        vehicle_id=payload.vehicle_id,
        event_timestamp=normalize_utc(payload.event_timestamp),
        received_timestamp=received_at,
        processed_at=received_at,
        accelerometer_x=payload.accelerometer_x,
        accelerometer_y=payload.accelerometer_y,
        accelerometer_z=payload.accelerometer_z,
        gyroscope_x=payload.gyroscope_x,
        gyroscope_y=payload.gyroscope_y,
        gyroscope_z=payload.gyroscope_z,
        gps_latitude=payload.gps_latitude,
        gps_longitude=payload.gps_longitude,
        gps_accuracy=payload.gps_accuracy,
        gps_speed=payload.gps_speed,
        battery_level=payload.battery_level,
        sensor_status=payload.sensor_status,
        firmware_version=payload.firmware_version,
        resultant_acceleration=resultant_accel,
        angular_velocity_magnitude=angular_vel_mag,
        is_delayed_event=is_delayed,
        data_quality_warnings="; ".join(warnings) if warnings else None,
        processing_status="PROCESSED",
    )

    # 4. Update device connectivity on valid event
    device.last_seen_at = received_at
    device.connectivity_status = "Online"
    device.battery_level = payload.battery_level

    try:
        db.add(sensor_event)
        db.commit()
        db.refresh(sensor_event)
    except IntegrityError:
        db.rollback()
        orig = db.get(SensorEvent, payload.event_id)
        return EventIngestResponse(
            status="DUPLICATE",
            event_id=payload.event_id,
            processing_status="DUPLICATE",
            message="Concurrent duplicate event_id; original event preserved.",
            event=SensorEventOut.model_validate(orig) if orig else None,
        )

    return EventIngestResponse(
        status="PROCESSED",
        event_id=sensor_event.event_id,
        processing_status=sensor_event.processing_status,
        message="Sensor event validated, normalized, and persisted.",
        event=SensorEventOut.model_validate(sensor_event),
    )


@router.get("/events", response_model=PaginatedResponse, tags=["Event Ingestion"])
def list_sensor_events(
    processing_status: str | None = Query(default=None),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    stmt = select(SensorEvent)
    count_stmt = select(func.count()).select_from(SensorEvent)
    if processing_status:
        stmt = stmt.where(SensorEvent.processing_status == processing_status)
        count_stmt = count_stmt.where(SensorEvent.processing_status == processing_status)

    total = db.scalar(count_stmt) or 0
    rows = db.scalars(
        stmt.order_by(SensorEvent.event_timestamp.desc()).offset(offset).limit(limit)
    ).all()
    return {
        "items": [SensorEventOut.model_validate(r) for r in rows],
        "total": total,
        "limit": limit,
        "offset": offset,
    }


@router.get("/events/{event_id}", response_model=SensorEventOut, tags=["Event Ingestion"])
def get_sensor_event(event_id: str, db: Session = Depends(get_db)):
    ev = db.get(SensorEvent, event_id)
    if not ev:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")
    return ev


@router.get(
    "/devices/{device_id}/events",
    response_model=PaginatedResponse,
    tags=["Event Ingestion"],
)
def list_device_events(
    device_id: str,
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    device = db.get(Device, device_id)
    if not device:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found")
    total = (
        db.scalar(
            select(func.count()).select_from(SensorEvent).where(SensorEvent.device_id == device_id)
        )
        or 0
    )
    rows = db.scalars(
        select(SensorEvent)
        .where(SensorEvent.device_id == device_id)
        .order_by(SensorEvent.event_timestamp.desc())
        .offset(offset)
        .limit(limit)
    ).all()
    return {
        "items": [SensorEventOut.model_validate(r) for r in rows],
        "total": total,
        "limit": limit,
        "offset": offset,
    }


@router.get(
    "/events/{event_id}/processing-status",
    response_model=EventProcessingStatusOut,
    tags=["Event Ingestion"],
)
def get_event_processing_status(event_id: str, db: Session = Depends(get_db)):
    ev = db.get(SensorEvent, event_id)
    if not ev:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found")
    return ev


# --- Signal Processing & Feature Extraction ---
@router.post(
    "/features/process-window",
    response_model=ProcessedFeatureOut,
    status_code=status.HTTP_201_CREATED,
    tags=["Signal Processing"],
)
def process_event_window(payload: FeatureWindowRequest, db: Session = Depends(get_db)):
    device = db.get(Device, payload.device_id)
    if not device:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found")

    if payload.window_end <= payload.window_start:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="window_end must be after window_start",
        )

    w_start = normalize_utc(payload.window_start)
    w_end = normalize_utc(payload.window_end)

    events = db.scalars(
        select(SensorEvent)
        .where(
            SensorEvent.device_id == payload.device_id,
            SensorEvent.event_timestamp >= w_start,
            SensorEvent.event_timestamp <= w_end,
        )
        .order_by(SensorEvent.event_timestamp.asc())
    ).all()

    if not events:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No sensor events found in the specified window",
        )

    extracted = extract_window_features(
        events=list(events),
        window_start=w_start,
        window_end=w_end,
        accel_offset_x=payload.accel_offset_x,
        accel_offset_y=payload.accel_offset_y,
        accel_offset_z=payload.accel_offset_z,
    )

    feature = ProcessedFeature(
        feature_id=f"FEAT-{uuid.uuid4().hex[:10].upper()}",
        device_id=device.device_id,
        vehicle_id=device.vehicle_id,
        processing_version=payload.processing_version,
        source_event_ids=",".join(e.event_id for e in events),
        window_start=w_start,
        window_end=w_end,
        sample_count=extracted.sample_count,
        estimated_sampling_hz=extracted.estimated_sampling_hz,
        peak_resultant_accel_g=extracted.peak_resultant_accel_g,
        mean_resultant_accel_g=extracted.mean_resultant_accel_g,
        max_jerk_g_per_s=extracted.max_jerk_g_per_s,
        impact_duration_ms=extracted.impact_duration_ms,
        accel_variance=extracted.accel_variance,
        peak_angular_vel_deg_s=extracted.peak_angular_vel_deg_s,
        mean_angular_vel_deg_s=extracted.mean_angular_vel_deg_s,
        angular_vel_variance=extracted.angular_vel_variance,
        orientation_change_deg=extracted.orientation_change_deg,
        speed_before_kmh=extracted.speed_before_kmh,
        speed_after_kmh=extracted.speed_after_kmh,
        speed_change_kmh=extracted.speed_change_kmh,
        gps_displacement_m=extracted.gps_displacement_m,
        missing_sample_ratio=extracted.missing_sample_ratio,
        sampling_irregularity_std_s=extracted.sampling_irregularity_std_s,
        sensor_saturation_flag=extracted.sensor_saturation_flag,
        avg_gps_accuracy_m=extracted.avg_gps_accuracy_m,
        data_quality_status=extracted.data_quality_status,
        generated_at=utc_now(),
    )
    db.add(feature)
    db.commit()
    db.refresh(feature)
    return feature


@router.get(
    "/features/{feature_id}",
    response_model=ProcessedFeatureOut,
    tags=["Signal Processing"],
)
def get_processed_feature(feature_id: str, db: Session = Depends(get_db)):
    feat = db.get(ProcessedFeature, feature_id)
    if not feat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Feature record not found")
    return feat


@router.get(
    "/devices/{device_id}/features",
    response_model=PaginatedResponse,
    tags=["Signal Processing"],
)
def list_device_features(
    device_id: str,
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    device = db.get(Device, device_id)
    if not device:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found")
    total = (
        db.scalar(
            select(func.count())
            .select_from(ProcessedFeature)
            .where(ProcessedFeature.device_id == device_id)
        )
        or 0
    )
    rows = db.scalars(
        select(ProcessedFeature)
        .where(ProcessedFeature.device_id == device_id)
        .order_by(ProcessedFeature.generated_at.desc())
        .offset(offset)
        .limit(limit)
    ).all()
    return {
        "items": [ProcessedFeatureOut.model_validate(r) for r in rows],
        "total": total,
        "limit": limit,
        "offset": offset,
    }


# --- Crash Detection Baseline ---
@router.post(
    "/detections/evaluate/{feature_id}",
    response_model=DetectionResultOut,
    status_code=status.HTTP_201_CREATED,
    tags=["Crash Detection"],
)
def evaluate_feature_window(feature_id: str, db: Session = Depends(get_db)):
    feat = db.get(ProcessedFeature, feature_id)
    if not feat:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="ProcessedFeature not found"
        )

    vehicle = db.get(Vehicle, feat.vehicle_id)
    vehicle_type = vehicle.vehicle_type if vehicle else "Passenger Car"

    result = evaluate_features(feat, vehicle_type=vehicle_type)

    record = DetectionResult(
        detection_id=f"DET-{uuid.uuid4().hex[:10].upper()}",
        feature_id=feat.feature_id,
        device_id=feat.device_id,
        vehicle_id=feat.vehicle_id,
        classification=result.classification,
        evidence_score=result.evidence_score,
        is_crash_candidate=result.is_crash_candidate,
        triggering_features=", ".join(result.triggering_features),
        supporting_evidence="; ".join(result.supporting_evidence),
        contradictory_evidence="; ".join(result.contradictory_evidence)
        if result.contradictory_evidence
        else None,
        data_quality_warnings="; ".join(result.data_quality_warnings)
        if result.data_quality_warnings
        else None,
        algorithm_version=result.algorithm_version,
        processed_at=utc_now(),
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.get(
    "/detections/{detection_id}",
    response_model=DetectionResultOut,
    tags=["Crash Detection"],
)
def get_detection_result(detection_id: str, db: Session = Depends(get_db)):
    det = db.get(DetectionResult, detection_id)
    if not det:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Detection result not found"
        )
    return det


@router.get(
    "/devices/{device_id}/detections",
    response_model=PaginatedResponse,
    tags=["Crash Detection"],
)
def list_device_detections(
    device_id: str,
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    device = db.get(Device, device_id)
    if not device:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found")
    total = (
        db.scalar(
            select(func.count())
            .select_from(DetectionResult)
            .where(DetectionResult.device_id == device_id)
        )
        or 0
    )
    rows = db.scalars(
        select(DetectionResult)
        .where(DetectionResult.device_id == device_id)
        .order_by(DetectionResult.processed_at.desc())
        .offset(offset)
        .limit(limit)
    ).all()
    return {
        "items": [DetectionResultOut.model_validate(r) for r in rows],
        "total": total,
        "limit": limit,
        "offset": offset,
    }


# --- Device Calibration Profiles ---
@router.post(
    "/devices/{device_id}/calibration",
    response_model=CalibrationProfileOut,
    status_code=status.HTTP_201_CREATED,
    tags=["Calibration"],
)
def create_device_calibration(
    device_id: str, payload: CalibrationProfileCreate, db: Session = Depends(get_db)
):
    device = db.get(Device, device_id)
    if not device:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found")

    existing_profiles = db.scalars(
        select(DeviceCalibrationProfile)
        .where(DeviceCalibrationProfile.device_id == device_id)
        .order_by(DeviceCalibrationProfile.version.desc())
    ).all()

    next_version = (existing_profiles[0].version + 1) if existing_profiles else 1
    for p in existing_profiles:
        p.is_active = False

    profile = DeviceCalibrationProfile(
        profile_id=f"CAL-{uuid.uuid4().hex[:10].upper()}",
        device_id=device.device_id,
        vehicle_id=device.vehicle_id,
        version=next_version,
        is_active=True,
        accel_offset_x=payload.accel_offset_x,
        accel_offset_y=payload.accel_offset_y,
        accel_offset_z=payload.accel_offset_z,
        mounting_orientation=payload.mounting_orientation,
        expected_sampling_hz=payload.expected_sampling_hz,
        noise_floor_g=payload.noise_floor_g,
        provenance=payload.provenance,
        created_at=utc_now(),
    )
    db.add(profile)
    db.commit()
    db.refresh(profile)
    return profile


@router.get(
    "/devices/{device_id}/calibration",
    response_model=list[CalibrationProfileOut],
    tags=["Calibration"],
)
def list_device_calibrations(device_id: str, db: Session = Depends(get_db)):
    device = db.get(Device, device_id)
    if not device:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found")
    return db.scalars(
        select(DeviceCalibrationProfile)
        .where(DeviceCalibrationProfile.device_id == device_id)
        .order_by(DeviceCalibrationProfile.version.desc())
    ).all()


# --- Recovery & Resilience Monitoring ---
@router.get("/recovery/status", tags=["Recovery Monitoring"])
def get_recovery_status(db: Session = Depends(get_db)):
    now = utc_now()
    devices = db.scalars(select(Device)).all()
    events = db.scalars(select(SensorEvent)).all()

    delayed_events = [e for e in events if e.is_delayed_event]
    delays_s = [
        (e.received_timestamp - e.event_timestamp).total_seconds()
        for e in events
        if e.received_timestamp and e.event_timestamp
    ]
    avg_delay_s = round(sum(delays_s) / len(delays_s), 2) if delays_s else 0.0

    offline_devices = [
        d.device_id
        for d in devices
        if evaluate_connectivity_state(d.last_seen_at, now=now) == "OFFLINE"
    ]

    return {
        "total_ingested_events": len(events),
        "delayed_events_count": len(delayed_events),
        "average_upload_delay_seconds": avg_delay_s,
        "prolonged_offline_devices": offline_devices,
        "prolonged_offline_count": len(offline_devices),
    }


# --- Emergency Escalation & Response Coordination (Simulated) ---
@router.get(
    "/response-contacts",
    response_model=list[ResponseContactOut],
    tags=["Escalation & Response"],
)
def list_response_contacts(db: Session = Depends(get_db)):
    return db.scalars(select(ResponseContact).order_by(ResponseContact.contact_id)).all()


@router.post(
    "/escalations/assign",
    response_model=ResponseAssignmentOut,
    status_code=status.HTTP_201_CREATED,
    tags=["Escalation & Response"],
)
def assign_response_contact(payload: ResponseAssignmentCreate, db: Session = Depends(get_db)):
    incident = db.get(Incident, payload.incident_id)
    if not incident:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Incident not found")

    if incident.lifecycle_status not in ("VERIFIED", "ESCALATED"):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Incident must be VERIFIED or ESCALATED before assigning a response contact",
        )

    contact = db.get(ResponseContact, payload.contact_id)
    if not contact:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Response contact not found")

    if contact.availability_status != "Available":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Response contact {contact.contact_id} is {contact.availability_status}",
        )

    operator = db.get(Operator, payload.operator_id)
    if not operator:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Operator not found")

    # Prevent duplicate active escalation assignment for same incident
    active_existing = db.scalar(
        select(ResponseAssignment).where(
            ResponseAssignment.incident_id == payload.incident_id,
            ResponseAssignment.status.in_(["PENDING", "SENT_SIMULATED", "ACKNOWLEDGED"]),
        )
    )
    if active_existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Active assignment {active_existing.assignment_id} already exists for this incident",
        )

    now = utc_now()
    assignment = ResponseAssignment(
        assignment_id=f"ASG-{uuid.uuid4().hex[:10].upper()}",
        incident_id=incident.incident_id,
        contact_id=contact.contact_id,
        operator_id=operator.operator_id,
        priority=payload.priority,
        status="SENT_SIMULATED",
        operational_note=payload.operational_note,
        assigned_at=now,
        updated_at=now,
    )
    audit = AuditRecord(
        audit_id=f"AUD-{uuid.uuid4().hex[:10].upper()}",
        incident_id=incident.incident_id,
        action="Simulated Response Assigned",
        previous_value="PENDING",
        new_value="SENT_SIMULATED",
        operator_id=operator.operator_id,
        reason=f"Assigned to {contact.contact_id} ({payload.priority})",
        timestamp=now,
    )
    db.add(assignment)
    db.add(audit)
    db.commit()
    db.refresh(assignment)
    return assignment


@router.patch(
    "/escalations/{assignment_id}/status",
    response_model=ResponseAssignmentOut,
    tags=["Escalation & Response"],
)
def update_escalation_status(
    assignment_id: str, payload: ResponseAssignmentStatusUpdate, db: Session = Depends(get_db)
):
    assignment = db.get(ResponseAssignment, assignment_id)
    if not assignment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assignment not found")

    operator = db.get(Operator, payload.operator_id)
    if not operator:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Operator not found")

    if payload.new_status in ("REJECTED", "CANCELLED", "UNAVAILABLE") and (
        not payload.reason or not payload.reason.strip()
    ):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"A reason is required when setting assignment status to {payload.new_status}",
        )

    now = utc_now()
    prev = assignment.status
    assignment.status = payload.new_status
    assignment.reason = payload.reason.strip() if payload.reason else assignment.reason
    assignment.updated_at = now

    audit = AuditRecord(
        audit_id=f"AUD-{uuid.uuid4().hex[:10].upper()}",
        incident_id=assignment.incident_id,
        action=f"Response Assignment {payload.new_status}",
        previous_value=prev,
        new_value=payload.new_status,
        operator_id=operator.operator_id,
        reason=assignment.reason,
        timestamp=now,
    )
    db.add(audit)
    db.commit()
    db.refresh(assignment)
    return assignment


@router.get(
    "/incidents/{incident_id}/escalations",
    response_model=list[ResponseAssignmentOut],
    tags=["Escalation & Response"],
)
def list_incident_escalations(incident_id: str, db: Session = Depends(get_db)):
    incident = db.get(Incident, incident_id)
    if not incident:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Incident not found")
    return db.scalars(
        select(ResponseAssignment)
        .where(ResponseAssignment.incident_id == incident_id)
        .order_by(ResponseAssignment.assigned_at.desc())
    ).all()


# --- Medical Response Intelligence, Hospital Matching & Ambulance Navigation ---
@router.get("/hospitals", response_model=list[HospitalOut], tags=["Medical Intelligence"])
def list_hospitals(db: Session = Depends(get_db)):
    return db.scalars(select(Hospital).order_by(Hospital.name)).all()


@router.post(
    "/medical/assessments",
    response_model=MedicalAssessmentOut,
    status_code=status.HTTP_201_CREATED,
    tags=["Medical Intelligence"],
)
def create_medical_assessment(payload: MedicalAssessmentCreate, db: Session = Depends(get_db)):
    incident = db.get(Incident, payload.incident_id)
    if not incident:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Incident not found")
    operator = db.get(Operator, payload.operator_id)
    if not operator:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Operator not found")

    reqs = resolve_required_capabilities(payload.injury_categories)
    assessment = MedicalAssessment(
        assessment_id=f"MED-{uuid.uuid4().hex[:10].upper()}",
        incident_id=incident.incident_id,
        operator_id=operator.operator_id,
        injury_categories=", ".join(payload.injury_categories),
        required_capabilities=", ".join(reqs),
        notes=payload.notes,
        assessed_at=utc_now(),
    )
    db.add(assessment)
    db.commit()
    db.refresh(assessment)
    return assessment


@router.post(
    "/medical/match-hospitals",
    response_model=list[HospitalMatchCandidate],
    tags=["Medical Intelligence"],
)
def match_hospitals(payload: HospitalMatchRequest, db: Session = Depends(get_db)):
    hospitals = db.scalars(select(Hospital)).all()
    ranked = match_and_rank_hospitals(
        hospitals=list(hospitals),
        latitude=payload.latitude,
        longitude=payload.longitude,
        injury_categories=payload.injury_categories,
        radius_km=payload.radius_km,
    )
    return [
        HospitalMatchCandidate(
            hospital=HospitalOut.model_validate(c["hospital"]),
            distance_km=c["distance_km"],
            estimated_travel_min=c["estimated_travel_min"],
            matching_capabilities=c["matching_capabilities"],
            missing_capabilities=c["missing_capabilities"],
            unverified_capabilities=c["unverified_capabilities"],
            clinical_suitability=c["clinical_suitability"],
            ranking_reason=c["ranking_reason"],
        )
        for c in ranked
    ]


@router.post(
    "/medical/ambulance-assignments",
    response_model=AmbulanceAssignmentOut,
    status_code=status.HTTP_201_CREATED,
    tags=["Medical Intelligence"],
)
def create_ambulance_assignment(
    payload: AmbulanceAssignmentCreate, db: Session = Depends(get_db)
):
    incident = db.get(Incident, payload.incident_id)
    if not incident:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Incident not found")
    hospital = db.get(Hospital, payload.hospital_id)
    if not hospital:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Hospital not found")

    now = utc_now()
    asg = AmbulanceAssignment(
        assignment_id=f"AMB-{uuid.uuid4().hex[:10].upper()}",
        incident_id=incident.incident_id,
        hospital_id=hospital.hospital_id,
        ambulance_id=payload.ambulance_id,
        driver_status="ASSIGNED",
        destination_confirmed=False,
        override_reason=payload.override_reason,
        assigned_at=now,
        updated_at=now,
    )
    db.add(asg)
    db.commit()
    db.refresh(asg)
    return asg


@router.patch(
    "/medical/ambulance-assignments/{assignment_id}/status",
    response_model=AmbulanceAssignmentOut,
    tags=["Medical Intelligence"],
)
def update_ambulance_assignment(
    assignment_id: str, payload: AmbulanceAssignmentStatusUpdate, db: Session = Depends(get_db)
):
    asg = db.get(AmbulanceAssignment, assignment_id)
    if not asg:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assignment not found")

    if payload.hospital_id and payload.hospital_id != asg.hospital_id:
        if not payload.override_reason or not payload.override_reason.strip():
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="override_reason is required when changing destination hospital",
            )
        hosp = db.get(Hospital, payload.hospital_id)
        if not hosp:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Hospital not found")
        asg.hospital_id = payload.hospital_id
        asg.override_reason = payload.override_reason.strip()

    asg.driver_status = payload.driver_status
    if payload.destination_confirmed is not None:
        asg.destination_confirmed = payload.destination_confirmed
    asg.updated_at = utc_now()
    db.commit()
    db.refresh(asg)
    return asg


# --- Stage B Dataset Readiness ---
@router.get("/stage-b/readiness", tags=["Stage B Readiness"])
def get_stage_b_readiness():
    return analyze_stage_b_dataset(Path("../data"))
