import json
from pathlib import Path

from app.services.dataset_readiness import analyze_stage_b_dataset


def test_empty_directories_returns_no_data(tmp_path: Path):
    for sub in ["raw", "validated", "rejected", "metadata"]:
        (tmp_path / sub).mkdir()
    rep = analyze_stage_b_dataset(tmp_path)
    assert rep["readiness_status"] == "NO_DATA"
    assert rep["total_actual_recordings"] == 0


def test_test_fixtures_excluded_returns_test_data_only(tmp_path: Path):
    for sub in ["raw", "validated", "rejected", "metadata"]:
        (tmp_path / sub).mkdir()
    (tmp_path / "raw" / "_test_fixture.csv").write_text("timestamp,ax\n", encoding="utf-8")
    rep = analyze_stage_b_dataset(tmp_path)
    assert rep["readiness_status"] == "TEST_DATA_ONLY"
    assert rep["test_fixtures_excluded"] == 1
    assert rep["total_actual_recordings"] == 0


def test_partial_coverage_with_validated_recording(tmp_path: Path):
    for sub in ["raw", "validated", "rejected", "metadata"]:
        (tmp_path / sub).mkdir()
    (tmp_path / "raw" / "rec_001.csv").write_text("timestamp,ax\n", encoding="utf-8")
    (tmp_path / "validated" / "rec_001.csv").write_text("timestamp,ax\n", encoding="utf-8")
    (tmp_path / "metadata" / "rec_001.json").write_text(
        json.dumps(
            {
                "participant_id": "P-01",
                "vehicle_id": "V-01",
                "device_id": "D-01",
                "event_label": "stationary",
            }
        ),
        encoding="utf-8",
    )
    rep = analyze_stage_b_dataset(tmp_path)
    assert rep["readiness_status"] == "PARTIAL_COVERAGE"
    assert rep["validated_recordings"] == 1
    assert "stationary" in rep["covered_scenarios"]
    assert len(rep["missing_scenarios"]) == 5
