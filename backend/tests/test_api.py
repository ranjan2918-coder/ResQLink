import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.database import Base, get_db
from app.main import app
from app.models.domain import Device, Operator, Vehicle

SQLALCHEMY_TEST_URL = "sqlite:///./test_resqnet.db"
engine = create_engine(SQLALCHEMY_TEST_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture(autouse=True)
def setup_database():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    db.add(
        Operator(
            operator_id="OP-TEST-1",
            name="Test Operator",
            role="Emergency Operator",
            account_status="Active",
        )
    )
    db.add(
        Vehicle(
            vehicle_id="VEH-TEST-1",
            vehicle_type="Passenger Car",
            registration_reference="KA-01-TEST-01",
            registration_status="Active",
        )
    )
    db.add(
        Device(
            device_id="DEV-TEST-1",
            vehicle_id="VEH-TEST-1",
            battery_level=90,
            sensor_status="Healthy",
            connectivity_status="Online",
        )
    )
    db.commit()
    db.close()
    yield
    Base.metadata.drop_all(bind=engine)


client = TestClient(app)


def test_health_check():
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_vehicle_and_device_retrieval():
    v_res = client.get("/api/v1/vehicles/VEH-TEST-1")
    assert v_res.status_code == 200
    assert v_res.json()["registration_reference"] == "KA-01-TEST-01"

    d_res = client.get("/api/v1/devices/DEV-TEST-1")
    assert d_res.status_code == 200
    assert d_res.json()["vehicle_id"] == "VEH-TEST-1"


def test_incident_creation_and_lifecycle_transitions():
    # Create incident
    create_res = client.post(
        "/api/v1/incidents",
        json={
            "vehicle_id": "VEH-TEST-1",
            "device_id": "DEV-TEST-1",
            "event_type": "High-Impact Collision",
            "detection_confidence": 92,
            "severity": "critical",
            "latitude": 12.9716,
            "longitude": 77.5946,
            "gps_accuracy": 5.0,
        },
    )
    assert create_res.status_code == 201
    inc_id = create_res.json()["incident_id"]
    assert create_res.json()["lifecycle_status"] == "DETECTED"

    # Invalid transition: DETECTED -> RESOLVED (should fail 422)
    invalid_res = client.patch(
        f"/api/v1/incidents/{inc_id}/status",
        json={
            "new_status": "RESOLVED",
            "operator_id": "OP-TEST-1",
            "action": "Skip directly to resolved",
        },
    )
    assert invalid_res.status_code == 422

    # Valid transition: DETECTED -> UNDER_REVIEW -> VERIFIED -> ESCALATED -> RESOLVED
    for next_status, action in [
        ("UNDER_REVIEW", "Started Review"),
        ("VERIFIED", "Verified Incident"),
        ("ESCALATED", "Simulated Escalation"),
        ("RESOLVED", "Resolved Incident"),
    ]:
        r = client.patch(
            f"/api/v1/incidents/{inc_id}/status",
            json={
                "new_status": next_status,
                "operator_id": "OP-TEST-1",
                "action": action,
            },
        )
        assert r.status_code == 200
        assert r.json()["lifecycle_status"] == next_status

    # Audit trail should have 5 records (1 creation + 4 transitions)
    audit_res = client.get(f"/api/v1/incidents/{inc_id}/audit")
    assert audit_res.status_code == 200
    assert len(audit_res.json()) == 5


def test_false_positive_requires_reason():
    create_res = client.post(
        "/api/v1/incidents",
        json={
            "vehicle_id": "VEH-TEST-1",
            "device_id": "DEV-TEST-1",
            "event_type": "Pothole Impact",
            "detection_confidence": 40,
            "severity": "low",
            "latitude": 12.9716,
            "longitude": 77.5946,
        },
    )
    inc_id = create_res.json()["incident_id"]

    no_reason = client.patch(
        f"/api/v1/incidents/{inc_id}/status",
        json={
            "new_status": "FALSE_POSITIVE",
            "operator_id": "OP-TEST-1",
            "action": "Reject",
        },
    )
    assert no_reason.status_code == 422


def test_telemetry_ingestion_and_validation():
    res = client.post(
        "/api/v1/telemetry",
        json={
            "device_id": "DEV-TEST-1",
            "acceleration_x": -2.5,
            "acceleration_y": 0.4,
            "acceleration_z": 1.1,
            "gyroscope_x": 12.0,
            "gyroscope_y": 8.0,
            "gyroscope_z": 5.0,
            "gps_speed": 48.0,
            "latitude": 12.9716,
            "longitude": 77.5946,
        },
    )
    assert res.status_code == 201
    assert res.json()["device_id"] == "DEV-TEST-1"

    # Invalid latitude (>90)
    bad_res = client.post(
        "/api/v1/telemetry",
        json={
            "device_id": "DEV-TEST-1",
            "acceleration_x": 0.0,
            "acceleration_y": 0.0,
            "acceleration_z": 1.0,
            "gyroscope_x": 0.0,
            "gyroscope_y": 0.0,
            "gyroscope_z": 0.0,
            "gps_speed": 10.0,
            "latitude": 120.0,
            "longitude": 77.5946,
        },
    )
    assert bad_res.status_code == 422
