import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal

ReadinessStatus = Literal[
    "NO_DATA",
    "TEST_DATA_ONLY",
    "INSUFFICIENT_DATA",
    "PARTIAL_COVERAGE",
    "READY_FOR_REVIEW",
]

REQUIRED_SCENARIOS = [
    "stationary",
    "normal_urban_driving",
    "acceleration_braking",
    "cornering",
    "stop_and_go_traffic",
    "road_impacts_speed_breakers",
]


def _is_test_fixture(name: str) -> bool:
    low = name.lower()
    return low.startswith("_test") or low.startswith("test_")


def analyze_stage_b_dataset(base_dir: Path) -> dict:
    raw_dir = base_dir / "raw"
    validated_dir = base_dir / "validated"
    rejected_dir = base_dir / "rejected"
    metadata_dir = base_dir / "metadata"

    raw_files = list(raw_dir.glob("*.csv")) if raw_dir.exists() else []
    val_files = list(validated_dir.glob("*.csv")) if validated_dir.exists() else []
    rej_files = list(rejected_dir.glob("*.csv")) if rejected_dir.exists() else []
    meta_files = list(metadata_dir.glob("*.json")) if metadata_dir.exists() else []

    test_fixtures = [f.name for f in raw_files if _is_test_fixture(f.name)]
    actual_raw = [f for f in raw_files if not _is_test_fixture(f.name)]
    actual_val = [f for f in val_files if not _is_test_fixture(f.name)]
    actual_rej = [f for f in rej_files if not _is_test_fixture(f.name)]

    covered_scenarios: set[str] = set()
    participants: set[str] = set()
    vehicles: set[str] = set()
    devices: set[str] = set()

    for mf in meta_files:
        if _is_test_fixture(mf.name):
            continue
        try:
            data = json.loads(mf.read_text(encoding="utf-8"))
            if data.get("participant_id"):
                participants.add(data["participant_id"])
            if data.get("vehicle_id"):
                vehicles.add(data["vehicle_id"])
            if data.get("device_id"):
                devices.add(data["device_id"])
            lbl = data.get("event_label")
            if lbl in REQUIRED_SCENARIOS:
                covered_scenarios.add(lbl)
        except Exception:
            pass

    missing_scenarios = [s for s in REQUIRED_SCENARIOS if s not in covered_scenarios]

    if len(actual_raw) == 0 and len(actual_val) == 0 and len(actual_rej) == 0:
        status: ReadinessStatus = "TEST_DATA_ONLY" if test_fixtures else "NO_DATA"
    elif len(actual_val) == 0:
        status = "INSUFFICIENT_DATA"
    elif len(missing_scenarios) > 0:
        status = "PARTIAL_COVERAGE"
    else:
        status = "READY_FOR_REVIEW"

    return {
        "analyzed_at": datetime.now(timezone.utc).isoformat(),
        "readiness_status": status,
        "total_actual_recordings": len(actual_raw),
        "validated_recordings": len(actual_val),
        "rejected_recordings": len(actual_rej),
        "test_fixtures_excluded": len(test_fixtures),
        "metadata_files": len(meta_files),
        "participant_count": len(participants),
        "vehicle_count": len(vehicles),
        "device_count": len(devices),
        "covered_scenarios": sorted(covered_scenarios),
        "missing_scenarios": missing_scenarios,
    }
