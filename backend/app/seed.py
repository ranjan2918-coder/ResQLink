"""Database seeding script for ResQNet demo data."""
from datetime import timedelta

from app.core.database import Base, SessionLocal, engine
from app.models.domain import (
    AuditRecord,
    Device,
    Incident,
    Operator,
    TelemetryEvent,
    Vehicle,
    utc_now,
)


def seed_demo_data() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if db.query(Vehicle).count() > 0:
            print("Demo data already seeded. Skipping.")
            return

        now = utc_now()

        # Demo Operators
        operators = [
            Operator(
                operator_id="OP-IND-042",
                name="Arjun Sharma (Demo)",
                role="Administrator",
                account_status="Active",
            ),
            Operator(
                operator_id="OP-IND-019",
                name="Riya Nair (Demo)",
                role="Emergency Operator",
                account_status="Active",
            ),
        ]
        db.add_all(operators)

        # Fictional Demo Vehicles
        vehicles = [
            Vehicle(
                vehicle_id="VEH-101",
                vehicle_type="Passenger Car",
                registration_reference="KA-01-MJ-4821",
                registration_status="Active",
                created_at=now - timedelta(days=10),
            ),
            Vehicle(
                vehicle_id="VEH-102",
                vehicle_type="Two-Wheeler",
                registration_reference="MH-02-DN-9104",
                registration_status="Active",
                created_at=now - timedelta(days=8),
            ),
        ]
        db.add_all(vehicles)

        # Fictional Demo Devices
        devices = [
            Device(
                device_id="RQ-IOT-8841",
                vehicle_id="VEH-101",
                battery_level=94,
                sensor_status="Healthy",
                connectivity_status="Online",
                firmware_version="v2.4.1-sim",
                last_seen_at=now - timedelta(minutes=1),
            ),
            Device(
                device_id="RQ-IOT-8842",
                vehicle_id="VEH-102",
                battery_level=78,
                sensor_status="Healthy",
                connectivity_status="Online",
                firmware_version="v2.4.1-sim",
                last_seen_at=now - timedelta(minutes=3),
            ),
        ]
        db.add_all(devices)

        # Simulated Incident
        inc = Incident(
            incident_id="INC-2026-0419",
            vehicle_id="VEH-101",
            device_id="RQ-IOT-8841",
            event_type="High-Impact Collision",
            detection_confidence=94,
            severity="critical",
            lifecycle_status="AWAITING_VERIFICATION",
            latitude=12.9592,
            longitude=77.6974,
            gps_accuracy=4.5,
            detected_at=now - timedelta(minutes=4),
        )
        db.add(inc)

        # Simulated Telemetry
        tel = TelemetryEvent(
            telemetry_id="TEL-DEMO-001",
            device_id="RQ-IOT-8841",
            timestamp=now - timedelta(minutes=4),
            acceleration_x=-10.8,
            acceleration_y=3.4,
            acceleration_z=2.6,
            gyroscope_x=112.0,
            gyroscope_y=84.0,
            gyroscope_z=95.0,
            gps_speed=72.0,
            latitude=12.9592,
            longitude=77.6974,
        )
        db.add(tel)

        # Audit Record
        aud = AuditRecord(
            audit_id="AUD-DEMO-001",
            incident_id="INC-2026-0419",
            action="Incident Detected (Demo Seed)",
            previous_value=None,
            new_value="AWAITING_VERIFICATION",
            operator_id=None,
            timestamp=now - timedelta(minutes=4),
        )
        db.add(aud)

        db.commit()
        print("Seeded ResQNet demo data successfully.")
    finally:
        db.close()


if __name__ == "__main__":
    seed_demo_data()
