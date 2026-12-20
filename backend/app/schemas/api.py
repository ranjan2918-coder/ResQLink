from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

LifecycleStatus = Literal[
    "DETECTED",
    "AWAITING_VERIFICATION",
    "UNDER_REVIEW",
    "VERIFIED",
    "FALSE_POSITIVE",
    "ESCALATED",
    "RESOLVED",
]

SeverityLevel = Literal["critical", "high", "medium", "low"]


class VehicleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    vehicle_id: str
    vehicle_type: str
    registration_reference: str
    registration_status: str
    created_at: datetime


class DeviceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    device_id: str
    vehicle_id: str
    battery_level: int
    sensor_status: str
    connectivity_status: str
    firmware_version: str
    last_seen_at: datetime


class IncidentCreate(BaseModel):
    vehicle_id: str = Field(..., min_length=1, max_length=32)
    device_id: str = Field(..., min_length=1, max_length=32)
    event_type: str = Field(..., min_length=1, max_length=64)
    detection_confidence: int = Field(..., ge=0, le=100)
    severity: SeverityLevel
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    gps_accuracy: float | None = Field(default=None, ge=0.0)


class IncidentStatusUpdate(BaseModel):
    new_status: LifecycleStatus
    operator_id: str = Field(..., min_length=1, max_length=32)
    action: str = Field(..., min_length=1, max_length=80)
    reason: str | None = Field(default=None, max_length=500)


class IncidentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    incident_id: str
    vehicle_id: str
    device_id: str
    event_type: str
    detection_confidence: int
    severity: str
    lifecycle_status: str
    latitude: float
    longitude: float
    gps_accuracy: float | None
    detected_at: datetime
    verified_at: datetime | None
    resolved_at: datetime | None


class TelemetryIngest(BaseModel):
    device_id: str = Field(..., min_length=1, max_length=32)
    timestamp: datetime | None = None
    acceleration_x: float
    acceleration_y: float
    acceleration_z: float
    gyroscope_x: float
    gyroscope_y: float
    gyroscope_z: float
    gps_speed: float = Field(..., ge=0.0)
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)


class TelemetryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    telemetry_id: str
    device_id: str
    timestamp: datetime
    acceleration_x: float
    acceleration_y: float
    acceleration_z: float
    gyroscope_x: float
    gyroscope_y: float
    gyroscope_z: float
    gps_speed: float
    latitude: float
    longitude: float


class AuditRecordOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    audit_id: str
    incident_id: str
    action: str
    previous_value: str | None
    new_value: str
    operator_id: str | None
    reason: str | None
    timestamp: datetime


class PaginatedResponse(BaseModel):
    items: list
    total: int
    limit: int
    offset: int


class SensorEventIngest(BaseModel):
    event_id: str = Field(..., min_length=1, max_length=64)
    device_id: str = Field(..., min_length=1, max_length=32)
    vehicle_id: str = Field(..., min_length=1, max_length=32)
    event_timestamp: datetime
    accelerometer_x: float = Field(..., ge=-50.0, le=50.0)
    accelerometer_y: float = Field(..., ge=-50.0, le=50.0)
    accelerometer_z: float = Field(..., ge=-50.0, le=50.0)
    gyroscope_x: float = Field(..., ge=-2000.0, le=2000.0)
    gyroscope_y: float = Field(..., ge=-2000.0, le=2000.0)
    gyroscope_z: float = Field(..., ge=-2000.0, le=2000.0)
    gps_latitude: float | None = Field(default=None, ge=-90.0, le=90.0)
    gps_longitude: float | None = Field(default=None, ge=-180.0, le=180.0)
    gps_accuracy: float | None = Field(default=None, ge=0.0)
    gps_speed: float | None = Field(default=None, ge=0.0, le=400.0)
    battery_level: int = Field(..., ge=0, le=100)
    sensor_status: str = Field(..., min_length=1, max_length=32)
    firmware_version: str = Field(..., min_length=1, max_length=32)


class SensorEventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    event_id: str
    device_id: str
    vehicle_id: str
    event_timestamp: datetime
    received_timestamp: datetime
    processed_at: datetime | None
    accelerometer_x: float
    accelerometer_y: float
    accelerometer_z: float
    gyroscope_x: float
    gyroscope_y: float
    gyroscope_z: float
    gps_latitude: float | None
    gps_longitude: float | None
    gps_accuracy: float | None
    gps_speed: float | None
    battery_level: int
    sensor_status: str
    firmware_version: str
    resultant_acceleration: float | None
    angular_velocity_magnitude: float | None
    is_delayed_event: bool
    data_quality_warnings: str | None
    processing_status: str
    failure_reason: str | None


class EventIngestResponse(BaseModel):
    status: Literal["PROCESSED", "DUPLICATE", "REJECTED"]
    event_id: str
    processing_status: str
    message: str
    event: SensorEventOut | None = None


class EventProcessingStatusOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    event_id: str
    processing_status: str
    received_timestamp: datetime
    processed_at: datetime | None
    is_delayed_event: bool
    data_quality_warnings: str | None
    failure_reason: str | None


class FeatureWindowRequest(BaseModel):
    device_id: str = Field(..., min_length=1, max_length=32)
    window_start: datetime
    window_end: datetime
    processing_version: str = Field(default="v1.0.0", max_length=24)
    accel_offset_x: float = 0.0
    accel_offset_y: float = 0.0
    accel_offset_z: float = 0.0


class ProcessedFeatureOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    feature_id: str
    device_id: str
    vehicle_id: str
    processing_version: str
    source_event_ids: str
    window_start: datetime
    window_end: datetime
    sample_count: int
    estimated_sampling_hz: float | None
    peak_resultant_accel_g: float
    mean_resultant_accel_g: float
    max_jerk_g_per_s: float | None
    impact_duration_ms: float
    accel_variance: float
    peak_angular_vel_deg_s: float
    mean_angular_vel_deg_s: float
    angular_vel_variance: float
    orientation_change_deg: float
    speed_before_kmh: float | None
    speed_after_kmh: float | None
    speed_change_kmh: float | None
    gps_displacement_m: float | None
    missing_sample_ratio: float
    sampling_irregularity_std_s: float | None
    sensor_saturation_flag: bool
    avg_gps_accuracy_m: float | None
    data_quality_status: str
    generated_at: datetime


class DetectionResultOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    detection_id: str
    feature_id: str
    device_id: str
    vehicle_id: str
    classification: str
    evidence_score: int
    is_crash_candidate: bool
    triggering_features: str
    supporting_evidence: str
    contradictory_evidence: str | None
    data_quality_warnings: str | None
    algorithm_version: str
    processed_at: datetime


class CalibrationProfileCreate(BaseModel):
    accel_offset_x: float = Field(default=0.0, ge=-5.0, le=5.0)
    accel_offset_y: float = Field(default=0.0, ge=-5.0, le=5.0)
    accel_offset_z: float = Field(default=0.0, ge=-5.0, le=5.0)
    mounting_orientation: str = Field(default="standard_xyz", max_length=32)
    expected_sampling_hz: float = Field(default=10.0, ge=1.0, le=500.0)
    noise_floor_g: float = Field(default=0.05, ge=0.0, le=1.0)
    provenance: str = Field(default="manual_demo_calibration", max_length=120)


class CalibrationProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    profile_id: str
    device_id: str
    vehicle_id: str
    version: int
    is_active: bool
    accel_offset_x: float
    accel_offset_y: float
    accel_offset_z: float
    mounting_orientation: str
    expected_sampling_hz: float
    noise_floor_g: float
    provenance: str
    created_at: datetime


EscalationPriority = Literal["CRITICAL", "HIGH", "STANDARD"]
ResponseAssignmentStatus = Literal[
    "PENDING",
    "SENT_SIMULATED",
    "ACKNOWLEDGED",
    "REJECTED",
    "UNAVAILABLE",
    "CANCELLED",
    "COMPLETED",
]


class ResponseContactOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    contact_id: str
    name: str
    organization: str
    response_category: str
    coverage_area: str
    availability_status: str
    contact_method: str
    last_updated_at: datetime


class ResponseAssignmentCreate(BaseModel):
    incident_id: str = Field(..., min_length=1, max_length=32)
    contact_id: str = Field(..., min_length=1, max_length=32)
    operator_id: str = Field(..., min_length=1, max_length=32)
    priority: EscalationPriority = "HIGH"
    operational_note: str | None = Field(default=None, max_length=500)


class ResponseAssignmentStatusUpdate(BaseModel):
    new_status: ResponseAssignmentStatus
    operator_id: str = Field(..., min_length=1, max_length=32)
    reason: str | None = Field(default=None, max_length=500)


class ResponseAssignmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    assignment_id: str
    incident_id: str
    contact_id: str
    operator_id: str
    priority: str
    status: str
    operational_note: str | None
    reason: str | None
    assigned_at: datetime
    updated_at: datetime


class HospitalOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    hospital_id: str
    name: str
    address: str
    city: str
    latitude: float
    longitude: float
    contact_info: str
    operating_status: str
    emergency_dept: str
    trauma_care: str
    neurosurgery: str
    orthopaedics: str
    emergency_surgery: str
    icu_available: str
    blood_bank: str
    ct_mri: str
    critical_care: str
    capability_source: str
    last_verified_at: datetime


class MedicalAssessmentCreate(BaseModel):
    incident_id: str = Field(..., min_length=1, max_length=32)
    operator_id: str = Field(..., min_length=1, max_length=32)
    injury_categories: list[str] = Field(..., min_length=1)
    notes: str | None = Field(default=None, max_length=500)


class MedicalAssessmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    assessment_id: str
    incident_id: str
    operator_id: str
    injury_categories: str
    required_capabilities: str
    notes: str | None
    assessed_at: datetime


class HospitalMatchRequest(BaseModel):
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    injury_categories: list[str] = Field(default_factory=list)
    radius_km: float = Field(default=50.0, ge=1.0, le=200.0)


class HospitalMatchCandidate(BaseModel):
    hospital: HospitalOut
    distance_km: float
    estimated_travel_min: int
    matching_capabilities: list[str]
    missing_capabilities: list[str]
    unverified_capabilities: list[str]
    clinical_suitability: str
    ranking_reason: str


class AmbulanceAssignmentCreate(BaseModel):
    incident_id: str = Field(..., min_length=1, max_length=32)
    hospital_id: str = Field(..., min_length=1, max_length=32)
    ambulance_id: str = Field(..., min_length=1, max_length=32)
    override_reason: str | None = Field(default=None, max_length=500)


class AmbulanceAssignmentStatusUpdate(BaseModel):
    driver_status: Literal[
        "ASSIGNED",
        "ACCEPTED",
        "NAVIGATING",
        "AT_SCENE",
        "PATIENT_PICKED_UP",
        "ROUTE_OBSTRUCTION",
        "ARRIVED_HOSPITAL",
    ]
    destination_confirmed: bool | None = None
    hospital_id: str | None = None
    override_reason: str | None = Field(default=None, max_length=500)


class AmbulanceAssignmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    assignment_id: str
    incident_id: str
    hospital_id: str
    ambulance_id: str
    driver_status: str
    destination_confirmed: bool
    override_reason: str | None
    assigned_at: datetime
    updated_at: datetime
