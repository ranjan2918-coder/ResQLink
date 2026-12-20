import math
from datetime import datetime, timezone

from app.schemas.api import SensorEventIngest

DELAY_THRESHOLD_SECONDS = 300  # 5 minutes


def normalize_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def compute_normalized_metrics(
    payload: SensorEventIngest, received_at: datetime
) -> tuple[float, float, bool, list[str]]:
    resultant_accel = round(
        math.sqrt(
            payload.accelerometer_x ** 2
            + payload.accelerometer_y ** 2
            + payload.accelerometer_z ** 2
        ),
        4,
    )
    angular_vel_mag = round(
        math.sqrt(
            payload.gyroscope_x ** 2
            + payload.gyroscope_y ** 2
            + payload.gyroscope_z ** 2
        ),
        4,
    )

    event_ts = normalize_utc(payload.event_timestamp)
    rec_ts = normalize_utc(received_at)
    delay_sec = (rec_ts - event_ts).total_seconds()
    is_delayed = delay_sec > DELAY_THRESHOLD_SECONDS

    warnings: list[str] = []
    if payload.gps_latitude is None or payload.gps_longitude is None:
        warnings.append("GNSS coordinates missing")
    if payload.gps_accuracy is not None and payload.gps_accuracy > 25.0:
        warnings.append(f"Low GNSS accuracy ({payload.gps_accuracy}m)")
    if is_delayed:
        warnings.append(f"Delayed upload ({int(delay_sec)}s after event)")
    if payload.battery_level <= 15:
        warnings.append(f"Low device battery ({payload.battery_level}%)")

    return resultant_accel, angular_vel_mag, is_delayed, warnings
