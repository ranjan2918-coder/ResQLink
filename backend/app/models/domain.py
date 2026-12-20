from datetime import datetime, timezone
from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Vehicle(Base):
    __tablename__ = "vehicles"

    vehicle_id: Mapped[str] = mapped_column(String(32), primary_key=True, index=True)
    vehicle_type: Mapped[str] = mapped_column(String(48), nullable=False)
    registration_reference: Mapped[str] = mapped_column(String(32), unique=True, nullable=False, index=True)
    registration_status: Mapped[str] = mapped_column(String(32), nullable=False, default="Active")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)

    devices: Mapped[list["Device"]] = relationship(back_populates="vehicle", cascade="all, delete-orphan")
    incidents: Mapped[list["Incident"]] = relationship(back_populates="vehicle")


class Device(Base):
    __tablename__ = "devices"

    device_id: Mapped[str] = mapped_column(String(32), primary_key=True, index=True)
    vehicle_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("vehicles.vehicle_id", ondelete="CASCADE"), nullable=False, index=True
    )
    battery_level: Mapped[int] = mapped_column(Integer, nullable=False, default=100)
    sensor_status: Mapped[str] = mapped_column(String(32), nullable=False, default="Healthy")
    connectivity_status: Mapped[str] = mapped_column(String(32), nullable=False, default="Online")
    firmware_version: Mapped[str] = mapped_column(String(32), nullable=False, default="v2.4.1-sim")
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)

    vehicle: Mapped["Vehicle"] = relationship(back_populates="devices")
    incidents: Mapped[list["Incident"]] = relationship(back_populates="device")
    telemetry_events: Mapped[list["TelemetryEvent"]] = relationship(
        back_populates="device", cascade="all, delete-orphan"
    )


class Operator(Base):
    __tablename__ = "operators"

    operator_id: Mapped[str] = mapped_column(String(32), primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    role: Mapped[str] = mapped_column(String(48), nullable=False)
    account_status: Mapped[str] = mapped_column(String(24), nullable=False, default="Active")

    audit_records: Mapped[list["AuditRecord"]] = relationship(back_populates="operator")


class Incident(Base):
    __tablename__ = "incidents"

    incident_id: Mapped[str] = mapped_column(String(32), primary_key=True, index=True)
    vehicle_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("vehicles.vehicle_id", ondelete="RESTRICT"), nullable=False, index=True
    )
    device_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("devices.device_id", ondelete="RESTRICT"), nullable=False, index=True
    )
    event_type: Mapped[str] = mapped_column(String(64), nullable=False)
    detection_confidence: Mapped[int] = mapped_column(Integer, nullable=False)
    severity: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    lifecycle_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="DETECTED", index=True
    )
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    gps_accuracy: Mapped[float | None] = mapped_column(Float, nullable=True)
    detected_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    vehicle: Mapped["Vehicle"] = relationship(back_populates="incidents")
    device: Mapped["Device"] = relationship(back_populates="incidents")
    audit_records: Mapped[list["AuditRecord"]] = relationship(
        back_populates="incident", cascade="all, delete-orphan", order_by="AuditRecord.timestamp"
    )


class TelemetryEvent(Base):
    __tablename__ = "telemetry_events"

    telemetry_id: Mapped[str] = mapped_column(String(48), primary_key=True, index=True)
    device_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("devices.device_id", ondelete="CASCADE"), nullable=False, index=True
    )
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    acceleration_x: Mapped[float] = mapped_column(Float, nullable=False)
    acceleration_y: Mapped[float] = mapped_column(Float, nullable=False)
    acceleration_z: Mapped[float] = mapped_column(Float, nullable=False)
    gyroscope_x: Mapped[float] = mapped_column(Float, nullable=False)
    gyroscope_y: Mapped[float] = mapped_column(Float, nullable=False)
    gyroscope_z: Mapped[float] = mapped_column(Float, nullable=False)
    gps_speed: Mapped[float] = mapped_column(Float, nullable=False)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)

    device: Mapped["Device"] = relationship(back_populates="telemetry_events")

    __table_args__ = (Index("ix_telemetry_device_ts", "device_id", "timestamp"),)


class AuditRecord(Base):
    __tablename__ = "audit_records"

    audit_id: Mapped[str] = mapped_column(String(48), primary_key=True, index=True)
    incident_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("incidents.incident_id", ondelete="CASCADE"), nullable=False, index=True
    )
    action: Mapped[str] = mapped_column(String(80), nullable=False)
    previous_value: Mapped[str | None] = mapped_column(String(64), nullable=True)
    new_value: Mapped[str] = mapped_column(String(64), nullable=False)
    operator_id: Mapped[str | None] = mapped_column(
        String(32), ForeignKey("operators.operator_id", ondelete="SET NULL"), nullable=True
    )
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)

    incident: Mapped["Incident"] = relationship(back_populates="audit_records")
    operator: Mapped["Operator | None"] = relationship(back_populates="audit_records")


class SensorEvent(Base):
    __tablename__ = "sensor_events"

    event_id: Mapped[str] = mapped_column(String(64), primary_key=True, index=True)
    device_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("devices.device_id", ondelete="RESTRICT"), nullable=False, index=True
    )
    vehicle_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("vehicles.vehicle_id", ondelete="RESTRICT"), nullable=False, index=True
    )
    event_timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    received_timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    processed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # Raw sensor readings (preserved without overwriting)
    accelerometer_x: Mapped[float] = mapped_column(Float, nullable=False)
    accelerometer_y: Mapped[float] = mapped_column(Float, nullable=False)
    accelerometer_z: Mapped[float] = mapped_column(Float, nullable=False)
    gyroscope_x: Mapped[float] = mapped_column(Float, nullable=False)
    gyroscope_y: Mapped[float] = mapped_column(Float, nullable=False)
    gyroscope_z: Mapped[float] = mapped_column(Float, nullable=False)

    # Optional GNSS readings (missing GPS is preserved as None, never silently zeroed)
    gps_latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    gps_longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    gps_accuracy: Mapped[float | None] = mapped_column(Float, nullable=True)
    gps_speed: Mapped[float | None] = mapped_column(Float, nullable=True)

    battery_level: Mapped[int] = mapped_column(Integer, nullable=False)
    sensor_status: Mapped[str] = mapped_column(String(32), nullable=False)
    firmware_version: Mapped[str] = mapped_column(String(32), nullable=False)

    # Normalized / derived fields
    resultant_acceleration: Mapped[float | None] = mapped_column(Float, nullable=True)
    angular_velocity_magnitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    is_delayed_event: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    data_quality_warnings: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Processing state (distinct from Incident lifecycle_status)
    processing_status: Mapped[str] = mapped_column(String(32), nullable=False, default="RECEIVED", index=True)
    failure_reason: Mapped[str | None] = mapped_column(Text, nullable=True)

    __table_args__ = (Index("ix_sensor_events_device_ts", "device_id", "event_timestamp"),)


class ProcessedFeature(Base):
    __tablename__ = "processed_features"

    feature_id: Mapped[str] = mapped_column(String(48), primary_key=True, index=True)
    device_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("devices.device_id", ondelete="RESTRICT"), nullable=False, index=True
    )
    vehicle_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("vehicles.vehicle_id", ondelete="RESTRICT"), nullable=False, index=True
    )
    processing_version: Mapped[str] = mapped_column(String(24), nullable=False, default="v1.0.0")
    source_event_ids: Mapped[str] = mapped_column(Text, nullable=False)  # comma-separated or JSON
    window_start: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    window_end: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    sample_count: Mapped[int] = mapped_column(Integer, nullable=False)
    estimated_sampling_hz: Mapped[float | None] = mapped_column(Float, nullable=True)

    # Impact features
    peak_resultant_accel_g: Mapped[float] = mapped_column(Float, nullable=False)
    mean_resultant_accel_g: Mapped[float] = mapped_column(Float, nullable=False)
    max_jerk_g_per_s: Mapped[float | None] = mapped_column(Float, nullable=True)
    impact_duration_ms: Mapped[float] = mapped_column(Float, nullable=False)
    accel_variance: Mapped[float] = mapped_column(Float, nullable=False)

    # Rotational features
    peak_angular_vel_deg_s: Mapped[float] = mapped_column(Float, nullable=False)
    mean_angular_vel_deg_s: Mapped[float] = mapped_column(Float, nullable=False)
    angular_vel_variance: Mapped[float] = mapped_column(Float, nullable=False)
    orientation_change_deg: Mapped[float] = mapped_column(Float, nullable=False)

    # Motion features
    speed_before_kmh: Mapped[float | None] = mapped_column(Float, nullable=True)
    speed_after_kmh: Mapped[float | None] = mapped_column(Float, nullable=True)
    speed_change_kmh: Mapped[float | None] = mapped_column(Float, nullable=True)
    gps_displacement_m: Mapped[float | None] = mapped_column(Float, nullable=True)

    # Data quality features
    missing_sample_ratio: Mapped[float] = mapped_column(Float, nullable=False)
    sampling_irregularity_std_s: Mapped[float | None] = mapped_column(Float, nullable=True)
    sensor_saturation_flag: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    avg_gps_accuracy_m: Mapped[float | None] = mapped_column(Float, nullable=True)
    data_quality_status: Mapped[str] = mapped_column(String(24), nullable=False, default="GOOD")

    generated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)


class DetectionResult(Base):
    __tablename__ = "detection_results"

    detection_id: Mapped[str] = mapped_column(String(48), primary_key=True, index=True)
    feature_id: Mapped[str] = mapped_column(
        String(48), ForeignKey("processed_features.feature_id", ondelete="RESTRICT"), nullable=False, index=True
    )
    device_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("devices.device_id", ondelete="RESTRICT"), nullable=False, index=True
    )
    vehicle_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("vehicles.vehicle_id", ondelete="RESTRICT"), nullable=False, index=True
    )
    classification: Mapped[str] = mapped_column(String(48), nullable=False, index=True)
    evidence_score: Mapped[int] = mapped_column(Integer, nullable=False)  # 0-100 heuristic score
    is_crash_candidate: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    triggering_features: Mapped[str] = mapped_column(Text, nullable=False)
    supporting_evidence: Mapped[str] = mapped_column(Text, nullable=False)
    contradictory_evidence: Mapped[str | None] = mapped_column(Text, nullable=True)
    data_quality_warnings: Mapped[str | None] = mapped_column(Text, nullable=True)
    algorithm_version: Mapped[str] = mapped_column(String(48), nullable=False)
    processed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)


class DeviceCalibrationProfile(Base):
    __tablename__ = "device_calibration_profiles"

    profile_id: Mapped[str] = mapped_column(String(48), primary_key=True, index=True)
    device_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("devices.device_id", ondelete="CASCADE"), nullable=False, index=True
    )
    vehicle_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("vehicles.vehicle_id", ondelete="CASCADE"), nullable=False, index=True
    )
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    accel_offset_x: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    accel_offset_y: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    accel_offset_z: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    mounting_orientation: Mapped[str] = mapped_column(String(32), nullable=False, default="standard_xyz")
    expected_sampling_hz: Mapped[float] = mapped_column(Float, nullable=False, default=10.0)
    noise_floor_g: Mapped[float] = mapped_column(Float, nullable=False, default=0.05)
    provenance: Mapped[str] = mapped_column(String(120), nullable=False, default="manual_demo_calibration")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)


class ResponseContact(Base):
    __tablename__ = "response_contacts"

    contact_id: Mapped[str] = mapped_column(String(32), primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    organization: Mapped[str] = mapped_column(String(100), nullable=False)
    response_category: Mapped[str] = mapped_column(String(48), nullable=False)
    coverage_area: Mapped[str] = mapped_column(String(64), nullable=False)
    availability_status: Mapped[str] = mapped_column(String(24), nullable=False, default="Available")
    contact_method: Mapped[str] = mapped_column(String(48), nullable=False, default="Simulated Webhook")
    last_updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)


class ResponseAssignment(Base):
    __tablename__ = "response_assignments"

    assignment_id: Mapped[str] = mapped_column(String(48), primary_key=True, index=True)
    incident_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("incidents.incident_id", ondelete="CASCADE"), nullable=False, index=True
    )
    contact_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("response_contacts.contact_id", ondelete="RESTRICT"), nullable=False
    )
    operator_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("operators.operator_id", ondelete="RESTRICT"), nullable=False
    )
    priority: Mapped[str] = mapped_column(String(16), nullable=False)  # CRITICAL, HIGH, STANDARD
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="PENDING", index=True)
    operational_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    assigned_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)


class Hospital(Base):
    __tablename__ = "hospitals"

    hospital_id: Mapped[str] = mapped_column(String(32), primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    address: Mapped[str] = mapped_column(String(200), nullable=False)
    city: Mapped[str] = mapped_column(String(64), nullable=False)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    contact_info: Mapped[str] = mapped_column(String(80), nullable=False)
    operating_status: Mapped[str] = mapped_column(String(32), nullable=False, default="OPEN")

    # Structured capabilities: CONFIRMED | UNAVAILABLE | UNKNOWN
    emergency_dept: Mapped[str] = mapped_column(String(16), nullable=False, default="CONFIRMED")
    trauma_care: Mapped[str] = mapped_column(String(16), nullable=False, default="UNKNOWN")
    neurosurgery: Mapped[str] = mapped_column(String(16), nullable=False, default="UNKNOWN")
    orthopaedics: Mapped[str] = mapped_column(String(16), nullable=False, default="UNKNOWN")
    emergency_surgery: Mapped[str] = mapped_column(String(16), nullable=False, default="UNKNOWN")
    icu_available: Mapped[str] = mapped_column(String(16), nullable=False, default="UNKNOWN")
    blood_bank: Mapped[str] = mapped_column(String(16), nullable=False, default="UNKNOWN")
    ct_mri: Mapped[str] = mapped_column(String(16), nullable=False, default="UNKNOWN")
    critical_care: Mapped[str] = mapped_column(String(16), nullable=False, default="UNKNOWN")

    capability_source: Mapped[str] = mapped_column(String(120), nullable=False, default="Demo Registry")
    last_verified_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)


class MedicalAssessment(Base):
    __tablename__ = "medical_assessments"

    assessment_id: Mapped[str] = mapped_column(String(48), primary_key=True, index=True)
    incident_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("incidents.incident_id", ondelete="CASCADE"), nullable=False, index=True
    )
    operator_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("operators.operator_id", ondelete="RESTRICT"), nullable=False
    )
    injury_categories: Mapped[str] = mapped_column(Text, nullable=False)
    required_capabilities: Mapped[str] = mapped_column(Text, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    assessed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)


class AmbulanceAssignment(Base):
    __tablename__ = "ambulance_assignments"

    assignment_id: Mapped[str] = mapped_column(String(48), primary_key=True, index=True)
    incident_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("incidents.incident_id", ondelete="CASCADE"), nullable=False, index=True
    )
    hospital_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("hospitals.hospital_id", ondelete="RESTRICT"), nullable=False
    )
    ambulance_id: Mapped[str] = mapped_column(String(32), nullable=False)
    driver_status: Mapped[str] = mapped_column(String(32), nullable=False, default="ASSIGNED")
    destination_confirmed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    override_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    assigned_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
