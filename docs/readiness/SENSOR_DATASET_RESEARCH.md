# Real-World Sensor Dataset Research

> **Note**: Only legitimate, publicly documented datasets containing IMU (accelerometer/gyroscope) and/or vehicle motion telemetry are listed. Image-only road-damage datasets are excluded.

| Dataset Name | Source / Official Location | License | Sensors & Sampling | Vehicle / Event Categories | Known Limitations |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **UAH-DriveSet** | University of Alcalá (http://www.robesafe.uah.es/personal/eduardo.romera/uah-driveset/) | Academic / Research | Smartphone Accel, Gyro, GPS (10 Hz) | Passenger cars; Normal, Drowsy, Aggressive driving (hard braking, lane changes) | No actual collision events |
| **NHTSA Crash-Test / Biomechanics** | NHTSA Vehicle Crash Test Database (https://www.nhtsa.gov/research-data/databases-and-software) | Public Domain (US Gov) | High-rate crash accelerometers (kHz) | Controlled vehicle barrier/impact tests | Lab crash-test rates differ from 10–50 Hz IoT smartphone/OBD units |
| **MobiFall / SisFall** | Biomedical Informatics Lab / SISTEMIC | Academic / Open | Smartphone/Wearable Accel & Gyro (50–200 Hz) | Human falls vs. daily activities | Human fall dynamics; useful only as a proxy for two-wheeler fall rotation, not vehicle collisions |
| **SHRP 2 Naturalistic Driving Study** | TRB / VTTI (https://insight.shrp2nds.us/) | Restricted Data Use Agreement | Multi-axis IMU, GPS, radar, video | Passenger cars; crashes, near-crashes, hard braking | Requires formal IRB/DUA approval and data fees |

### Key Data Gap
No single open-license dataset covers **Indian road conditions** (potholes, speed breakers) combined with **two-wheeler falls** and **verified vehicle collisions** at IoT sampling rates (10–50 Hz).
