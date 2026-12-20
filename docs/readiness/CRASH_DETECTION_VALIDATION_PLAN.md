# Crash Detection Validation Plan

## 1. Controlled Validation Protocol
- **Non-Crash Baseline**: Stationary vehicle, normal urban/highway driving, hard braking, speed breakers, and potholes on Indian roads.
- **Controlled Tilt / Fall-Rig**: Static/low-speed motorcycle tilt-rig testing (no live road crashes).
- **External Crash Data**: NHTSA / SHRP 2 (where legally licensed) downsampled to 10–50 Hz.

## 2. Evaluation Metrics & Leakage Prevention
- **Metrics**: Precision, Recall, F1 Score, False Alarms per 1,000 vehicle-hours, Missed Severe-Event Rate, and Detection Latency.
- **Splitting**: Strict vehicle-level and recording-session-level separation between development, validation, and held-out test sets.
