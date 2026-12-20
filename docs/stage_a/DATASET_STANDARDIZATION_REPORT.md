# Dataset Standardization Report

Implemented [standardize_dataset.py](file:///c:/Users/mitran/Downloads/HyperSense/backend/scripts/standardize_dataset.py) to map external CSVs into ResQNet's common schema:
`dataset_id`, `recording_id`, `participant_or_vehicle_id`, `timestamp`, `accelerometer_x/y/z`, `gyroscope_x/y/z`, `sampling_frequency`, `measurement_units`, `event_label`, `source_metadata`.

Missing gyroscope axes are preserved as empty strings rather than fabricated `0.0` values.
