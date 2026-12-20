from datetime import datetime, timedelta, timezone

from tests.test_api import client, setup_database  # noqa: F401
from app.services.offline_queue import (
    OfflineEventQueue,
    QueuedEvent,
    compute_backoff_seconds,
    evaluate_connectivity_state,
)


def _make_queued(event_id: str, priority: int, ts: datetime) -> QueuedEvent:
    return QueuedEvent(
        event_id=event_id,
        device_id="DEV-TEST-1",
        vehicle_id="VEH-TEST-1",
        priority=priority,
        original_event_timestamp=ts,
        payload={
            "event_id": event_id,
            "device_id": "DEV-TEST-1",
            "vehicle_id": "VEH-TEST-1",
            "event_timestamp": ts.isoformat(),
            "accelerometer_x": -9.5 if priority == 1 else -0.5,
            "accelerometer_y": 1.0,
            "accelerometer_z": 1.0,
            "gyroscope_x": 80.0 if priority == 1 else 2.0,
            "gyroscope_y": 10.0,
            "gyroscope_z": 5.0,
            "gps_latitude": 12.9716,
            "gps_longitude": 77.5946,
            "gps_accuracy": 5.0,
            "gps_speed": 45.0,
            "battery_level": 80,
            "sensor_status": "Healthy",
            "firmware_version": "v2.4.1-sim",
        },
    )


def test_connectivity_state_transitions():
    now = datetime(2026, 12, 18, 12, 0, 0, tzinfo=timezone.utc)
    assert evaluate_connectivity_state(None, now=now) == "UNKNOWN"
    assert evaluate_connectivity_state(now - timedelta(seconds=20), now=now) == "ONLINE"
    assert evaluate_connectivity_state(now - timedelta(seconds=120), now=now) == "DEGRADED"
    assert evaluate_connectivity_state(now - timedelta(seconds=600), now=now) == "OFFLINE"
    assert evaluate_connectivity_state(now - timedelta(seconds=600), now=now, is_recovering=True) == "RECOVERING"


def test_exponential_backoff_and_max_retries():
    assert compute_backoff_seconds(1) == 2.0
    assert compute_backoff_seconds(2) == 4.0
    assert compute_backoff_seconds(3) == 8.0

    q = OfflineEventQueue(max_capacity=10, max_retries=2)
    t0 = datetime(2026, 12, 18, 10, 0, 0, tzinfo=timezone.utc)
    q.enqueue(_make_queued("EVT-FAIL-1", priority=1, ts=t0))

    # Attempt 1 fails -> RETRY_SCHEDULED
    res1 = q.replay(lambda _p: False, now=t0)
    assert res1["retried"] == 1
    assert q.stats()["pending"] == 1

    # Attempt 2 after backoff fails -> FAILED
    res2 = q.replay(lambda _p: False, now=t0 + timedelta(seconds=10))
    assert res2["failed"] == 1
    assert q.stats()["failed"] == 1


def test_queue_capacity_protects_critical_events():
    q = OfflineEventQueue(max_capacity=2, max_retries=3)
    t0 = datetime(2026, 12, 18, 10, 0, 0, tzinfo=timezone.utc)

    assert q.enqueue(_make_queued("EVT-CRIT-1", priority=1, ts=t0)) is True
    assert q.enqueue(_make_queued("EVT-ROUTINE-1", priority=3, ts=t0 + timedelta(seconds=1))) is True
    # Enqueueing another routine event should evict EVT-ROUTINE-1, preserving EVT-CRIT-1
    assert q.enqueue(_make_queued("EVT-ROUTINE-2", priority=3, ts=t0 + timedelta(seconds=2))) is True

    ids = [item.event_id for item in q.get_pending()]
    assert "EVT-CRIT-1" in ids
    assert "EVT-ROUTINE-1" not in ids


def test_offline_to_online_replay_and_recovery_status():
    q = OfflineEventQueue(max_capacity=10, max_retries=3)
    old_ts = datetime.now(timezone.utc) - timedelta(minutes=20)
    q.enqueue(_make_queued("EVT-OFFLINE-1", priority=1, ts=old_ts))

    def send_to_backend(payload: dict) -> bool:
        r = client.post("/api/v1/events/ingest", json=payload)
        return r.status_code in (200, 201)

    res = q.replay(send_to_backend)
    assert res["acknowledged"] == 1
    assert q.stats()["acknowledged"] == 1

    rec = client.get("/api/v1/recovery/status")
    assert rec.status_code == 200
    assert rec.json()["delayed_events_count"] >= 1
