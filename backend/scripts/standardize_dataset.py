"""Reusable dataset standardization pipeline for ResQNet Stage A."""
import csv
import json
import sys
from pathlib import Path

STANDARD_COLUMNS = [
    "dataset_id",
    "recording_id",
    "participant_or_vehicle_id",
    "timestamp",
    "accelerometer_x",
    "accelerometer_y",
    "accelerometer_z",
    "gyroscope_x",
    "gyroscope_y",
    "gyroscope_z",
    "sampling_frequency",
    "measurement_units",
    "event_label",
    "source_metadata",
]


def standardize_csv(
    input_path: Path,
    output_path: Path,
    dataset_id: str,
    sampling_frequency: float,
    measurement_units: str,
) -> int:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    count = 0
    with input_path.open("r", encoding="utf-8") as fin, output_path.open(
        "w", encoding="utf-8", newline=""
    ) as fout:
        reader = csv.DictReader(fin)
        writer = csv.DictWriter(fout, fieldnames=STANDARD_COLUMNS)
        writer.writeheader()
        for row in reader:
            writer.writerow(
                {
                    "dataset_id": dataset_id,
                    "recording_id": row.get("recording_id", "REC-001"),
                    "participant_or_vehicle_id": row.get("vehicle_id", "UNKNOWN"),
                    "timestamp": row.get("timestamp", ""),
                    "accelerometer_x": row.get("ax", ""),
                    "accelerometer_y": row.get("ay", ""),
                    "accelerometer_z": row.get("az", ""),
                    # Preserve missing gyroscope as empty string rather than inventing 0.0
                    "gyroscope_x": row.get("gx", ""),
                    "gyroscope_y": row.get("gy", ""),
                    "gyroscope_z": row.get("gz", ""),
                    "sampling_frequency": sampling_frequency,
                    "measurement_units": measurement_units,
                    "event_label": row.get("label", "UNLABELED"),
                    "source_metadata": json.dumps({"source_file": input_path.name}),
                }
            )
            count += 1
    return count


if __name__ == "__main__":
    if len(sys.argv) < 5:
        print(
            "Usage: python standardize_dataset.py <input.csv> <output.csv> <dataset_id> <hz>"
        )
        sys.exit(1)
    n = standardize_csv(
        Path(sys.argv[1]),
        Path(sys.argv[2]),
        sys.argv[3],
        float(sys.argv[4]),
        "G / deg_per_s",
    )
    print(f"Standardized {n} rows to {sys.argv[2]}")
