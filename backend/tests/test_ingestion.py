from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from tests.test_api import TestingSessionLocal, client, setup_database  # noqa: F401
from app.models.domain import Device, Vehicle


def _base_payload(event_id: str = "EVT-001", **overrides):
    data = {
        "event_id": event_id,
        "device_id": "DEV-TEST-1",
        "vehicle_id": "VEH-TEST-1",
        "event_timestamp": datetime.now(timezone.utc).isoformat(),
        "accelerometer_x": -6.0,
        "accelerometer_y": 2.0,
        "accelerometer_z": 1.0,
        "gyroscope_x": 30.0,
        "gyroscope_y": 40.0,
        "gyroscope_z": 0.0,
        "gps_latitude": 12.9716,
        "gps_longitude": 77.5946,
        "gps_accuracy": 5.0,
        "gps_speed": 52.0,
        "battery_level": 85,
        "sensor_status": "Healthy",
        "firmware_version": "v2.4.1-sim",
    }
    data.update(overrides)
    return data


def test_1_valid_event_ingestion():
    res = client.post("/api/v1/events/ingest", json=_base_payload("EVT-VALID-1"))
    assert res.status_code == 201
    body = res.json()
    assert body["status"] == "PROCESSED"
    assert body["processing_status"] == "PROCESSED"
    assert body["event"]["resultant_acceleration"] > 6.0
    assert body["event"]["angular_velocity_magnitude"] == 50.0


def test_2_missing_optional_gps_data():
    res = client.post(
        "/api/v1/events/ingest",
        json=_base_payload(
            "EVT-NOGPS-1",
            gps_latitude=None,
            gps_longitude=None,
            gps_accuracy=None,
            gps_speed=None,
        ),
    )
    assert res.status_code == 201
    ev = res.json()["event"]
    assert ev["gps_latitude"] is None
    assert ev["gps_longitude"] is None
    assert "GNSS coordinates missing" in ev["data_quality_warnings"]


def test_3_invalid_sensor_values():
    res = client.post(
        "/api/v1/events/ingest",
        json=_base_payload("EVT-BAD-1", accelerometer_x=120.0, battery_level=150),
    )
    assert res.status_code == 422


def test_4_unknown_device():
    res = client.post(
        "/api/v1/events/ingest",
        json=_base_payload("EVT-UNK-1", device_id="DEV-DOES-NOT-EXIST"),
    )
    assert res.status_code == 404


def test_5_incorrect_vehicle_device_association():
    db = TestingSessionLocal()
    db.add(
        Vehicle(
            vehicle_id="VEH-OTHER",
            vehicle_type="Car",
            registration_reference="KA-02-OTHER",
            registration_status="Active",
        )
    )
    db.commit()
    db.close()

    res = client.post(
        "/api/v1/events/ingest",
        json=_base_payload("EVT-MISMATCH-1", vehicle_id="VEH-OTHER"),
    )
    assert res.status_code == 400


def test_6_duplicate_event_submission():
    payload = _base_payload("EVT-DUP-1")
    r1 = client.post("/api/v1/events/ingest", json=payload)
    assert r1.status_code == 201
    assert r1.json()["status"] == "PROCESSED"

    r2 = client.post("/api/v1/events/ingest", json=payload)
    assert r2.json()["status"] == "DUPLICATE"
    assert r2.json()["processing_status"] == "DUPLICATE"

    list_res = client.get("/api/v1/events")
    assert list_res.json()["total"] == 1


def test_7_concurrent_duplicate_submissions():
    payload = _base_payload("EVT-CONC-1")

    def send(_idx: int):
        return client.post("/api/v1/events/ingest", json=payload).json()["status"]

    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(send, range(4)))

    assert "PROCESSED" in results
    assert results.count("PROCESSED") == 1
    assert results.count("DUPLICATE") == 3


def test_8_delayed_event_upload():
    old_ts = (datetime.now(timezone.utc) - timedelta(hours=2)).isoformat()
    res = client.post(
        "/api/v1/events/ingest",
        json=_base_payload("EVT-DELAY-1", event_timestamp=old_ts),
    )
    assert res.status_code == 201
    ev = res.json()["event"]
    assert ev["is_delayed_event"] is True
    assert "Delayed upload" in ev["data_quality_warnings"]


def test_9_device_last_seen_and_connectivity_update():
    res = client.post("/api/v1/events/ingest", json=_base_payload("EVT-SEEN-1", battery_level=72))
    assert res.status_code == 201

    dev = client.get("/api/v1/devices/DEV-TEST-1").json()
    assert dev["connectivity_status"] == "Online"
    assert dev["battery_level"] == 72


def test_10_processing_status_and_device_events_endpoints():
    client.post("/api/v1/events/ingest", json=_base_payload("EVT-STAT-1"))

    status_res = client.get("/api/v1/events/EVT-STAT-1/processing-status")
    assert status_res.status_code == 200
    assert status_res.json()["processing_status"] == "PROCESSED"

    dev_events = client.get("/api/v1/devices/DEV-TEST-1/events")
    assert dev_events.status_code == 200
    assert dev_events.json()["total"] == 1
