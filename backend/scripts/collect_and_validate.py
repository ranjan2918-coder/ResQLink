"""Stage B Controlled Indian Road Sensor Collection & Validation Utility."""
import csv
import json
import shutil
from datetime import datetime, timezone
from pathlib import Path

DATA_DIRS = ["raw", "standardized", "validated", "rejected", "metadata", "reports"]


def init_data_directories(base_dir: Path) -> None:
    for sub in DATA_DIRS:
        (base_dir / sub).mkdir(parents=True, exist_ok=True)


def create_recording_metadata(
    recording_id: str,
    participant_id: str,
    vehicle_id: str,
    device_id: str,
    vehicle_type: str,
    mounting_position: str,
    sensor_orientation: str,
    road_category: str,
    road_surface_condition: str,
    consent_status: str = "INFORMED_CONSENT_GRANTED",
) -> dict:
    return {
        "recording_id": recording_id,
        "participant_id": participant_id,
        "vehicle_id": vehicle_id,
        "device_id": device_id,
        "vehicle_type": vehicle_type,
        "device_mounting_position": mounting_position,
        "sensor_orientation": sensor_orientation,
        "accelerometer_sampling_frequency": 20.0,
        "gyroscope_sampling_frequency": 20.0,
        "GPS_sampling_frequency": 1.0,
        "measurement_units": "G / deg_per_s / kmh",
        "recording_start_time": datetime.now(timezone.utc).isoformat(),
        "recording_end_time": None,
        "road_category": road_category,
        "road_surface_condition": road_surface_condition,
        "collection_method": "observational_normal_driving",
        "consent_status": consent_status,
    }


def validate_and_route_recording(raw_csv: Path, base_dir: Path) -> dict:
    init_data_directories(base_dir)
    issues: list[str] = []

    with raw_csv.open("r", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))

    if len(rows) == 0:
        issues.append("Empty recording")

    seen_ts: set[str] = set()
    for r in rows:
        ts = r.get("timestamp", "")
        if ts in seen_ts:
            issues.append(f"Duplicate timestamp {ts}")
            break
        seen_ts.add(ts)

    dest_dir = base_dir / ("rejected" if issues else "validated")
    shutil.copy2(raw_csv, dest_dir / raw_csv.name)
    return {"file": raw_csv.name, "valid": len(issues) == 0, "issues": issues}
