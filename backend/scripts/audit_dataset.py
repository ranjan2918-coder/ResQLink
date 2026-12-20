"""Reproducible dataset-audit utility for ResQNet CSV sensor sequences."""
import csv
import json
import sys
from datetime import datetime
from pathlib import Path


def audit_csv(file_path: Path) -> dict:
    required_cols = {"timestamp", "ax", "ay", "az", "gx", "gy", "gz", "label"}
    rows = []
    with file_path.open("r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        if not reader.fieldnames or not required_cols.issubset(set(reader.fieldnames)):
            return {
                "file": str(file_path),
                "status": "FAILED",
                "error": f"Missing required columns: {required_cols - set(reader.fieldnames or [])}",
            }
        for r in reader:
            rows.append(r)

    missing_values = 0
    timestamps = []
    class_counts: dict[str, int] = {}

    for r in rows:
        for col in required_cols:
            if r.get(col) is None or str(r[col]).strip() == "":
                missing_values += 1
        try:
            timestamps.append(datetime.fromisoformat(r["timestamp"].replace("Z", "+00:00")))
        except ValueError:
            pass
        lbl = r.get("label", "UNKNOWN")
        class_counts[lbl] = class_counts.get(lbl, 0) + 1

    non_monotonic = sum(
        1 for i in range(1, len(timestamps)) if timestamps[i] <= timestamps[i - 1]
    )

    return {
        "file": str(file_path),
        "status": "AUDITED",
        "total_rows": len(rows),
        "missing_values": missing_values,
        "non_monotonic_timestamps": non_monotonic,
        "class_distribution": class_counts,
    }


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python audit_dataset.py <path_to_csv>")
        sys.exit(1)
    report = audit_csv(Path(sys.argv[1]))
    print(json.dumps(report, indent=2))
