# Collection Tool Documentation

Implemented in [collect_and_validate.py](file:///c:/Users/mitran/Downloads/HyperSense/backend/scripts/collect_and_validate.py):
- `init_data_directories`: Creates `data/{raw,standardized,validated,rejected,metadata,reports}`.
- `create_recording_metadata`: Generates compliant pseudonymous metadata JSON.
- `validate_and_route_recording`: Checks for empty recordings and duplicate timestamps, routing copies to `validated/` or `rejected/` while preserving `raw/`.
