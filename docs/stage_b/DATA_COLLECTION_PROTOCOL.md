# Data Collection Protocol

1. Obtain informed participant consent (`consent_status = INFORMED_CONSENT_GRANTED`).
2. Assign pseudonymous `participant_id` and `vehicle_id`.
3. Securely mount the sensor/smartphone and record `device_mounting_position` and `sensor_orientation`.
4. Start recording before moving; stop recording only after safely parked.
5. Export raw CSV to `data/raw/` and metadata JSON to `data/metadata/`.
6. Run `validate_and_route_recording` to route valid files to `data/validated/` and invalid files to `data/rejected/`.
