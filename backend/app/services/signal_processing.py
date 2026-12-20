import math
from dataclasses import dataclass
from datetime import datetime, timezone

from app.models.domain import SensorEvent

ACCEL_SATURATION_G = 48.0
GYRO_SATURATION_DEG_S = 1950.0
MAX_JERK_DT_SECONDS = 1.0


@dataclass
class ExtractedWindowFeatures:
    sample_count: int
    estimated_sampling_hz: float | None
    peak_resultant_accel_g: float
    mean_resultant_accel_g: float
    max_jerk_g_per_s: float | None
    impact_duration_ms: float
    accel_variance: float
    peak_angular_vel_deg_s: float
    mean_angular_vel_deg_s: float
    angular_vel_variance: float
    orientation_change_deg: float
    speed_before_kmh: float | None
    speed_after_kmh: float | None
    speed_change_kmh: float | None
    gps_displacement_m: float | None
    missing_sample_ratio: float
    sampling_irregularity_std_s: float | None
    sensor_saturation_flag: bool
    avg_gps_accuracy_m: float | None
    data_quality_status: str


def _to_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def resultant_acceleration(ax: float, ay: float, az: float) -> float:
    return math.sqrt(ax * ax + ay * ay + az * az)


def angular_velocity_magnitude(gx: float, gy: float, gz: float) -> float:
    return math.sqrt(gx * gx + gy * gy + gz * gz)


def rolling_mean(values: list[float], window: int = 3) -> list[float]:
    if not values or window <= 1:
        return list(values)
    out: list[float] = []
    for i in range(len(values)):
        start = max(0, i - window + 1)
        chunk = values[start : i + 1]
        out.append(sum(chunk) / len(chunk))
    return out


def rolling_std(values: list[float], window: int = 3) -> list[float]:
    if not values or window <= 1:
        return [0.0 for _ in values]
    out: list[float] = []
    for i in range(len(values)):
        start = max(0, i - window + 1)
        chunk = values[start : i + 1]
        m = sum(chunk) / len(chunk)
        var = sum((x - m) ** 2 for x in chunk) / len(chunk)
        out.append(math.sqrt(var))
    return out


def detect_peaks(values: list[float], threshold: float) -> list[int]:
    return [i for i, v in enumerate(values) if v >= threshold]


def haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6_371_000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def estimate_jerk(
    mags: list[float], timestamps: list[datetime]
) -> float | None:
    """Estimate maximum |dA/dt| (G/s), skipping gaps > MAX_JERK_DT_SECONDS."""
    max_jerk: float | None = None
    for i in range(1, len(mags)):
        dt = (_to_utc(timestamps[i]) - _to_utc(timestamps[i - 1])).total_seconds()
        if dt <= 0 or dt > MAX_JERK_DT_SECONDS:
            continue
        jerk = abs(mags[i] - mags[i - 1]) / dt
        if max_jerk is None or jerk > max_jerk:
            max_jerk = jerk
    return round(max_jerk, 3) if max_jerk is not None else None


def extract_window_features(
    events: list[SensorEvent],
    window_start: datetime,
    window_end: datetime,
    accel_offset_x: float = 0.0,
    accel_offset_y: float = 0.0,
    accel_offset_z: float = 0.0,
) -> ExtractedWindowFeatures:
    ordered = sorted(events, key=lambda e: _to_utc(e.event_timestamp))
    timestamps = [_to_utc(e.event_timestamp) for e in ordered]

    accel_mags: list[float] = []
    gyro_mags: list[float] = []
    saturated = False

    for ev in ordered:
        ax = ev.accelerometer_x - accel_offset_x
        ay = ev.accelerometer_y - accel_offset_y
        az = ev.accelerometer_z - accel_offset_z
        gx, gy, gz = ev.gyroscope_x, ev.gyroscope_y, ev.gyroscope_z

        if (
            abs(ax) >= ACCEL_SATURATION_G
            or abs(ay) >= ACCEL_SATURATION_G
            or abs(az) >= ACCEL_SATURATION_G
            or abs(gx) >= GYRO_SATURATION_DEG_S
            or abs(gy) >= GYRO_SATURATION_DEG_S
            or abs(gz) >= GYRO_SATURATION_DEG_S
        ):
            saturated = True

        accel_mags.append(resultant_acceleration(ax, ay, az))
        gyro_mags.append(angular_velocity_magnitude(gx, gy, gz))

    # Sampling & irregularity
    dts = [
        (timestamps[i] - timestamps[i - 1]).total_seconds()
        for i in range(1, len(timestamps))
        if (timestamps[i] - timestamps[i - 1]).total_seconds() > 0
    ]
    mean_dt = sum(dts) / len(dts) if dts else None
    sampling_hz = round(1.0 / mean_dt, 2) if mean_dt and mean_dt > 0 else None
    dt_std = (
        round(math.sqrt(sum((d - mean_dt) ** 2 for d in dts) / len(dts)), 4)
        if dts and mean_dt is not None
        else None
    )

    total_span_s = max(0.001, (_to_utc(window_end) - _to_utc(window_start)).total_seconds())
    expected_samples = max(1, int(total_span_s * sampling_hz)) if sampling_hz else len(ordered)
    missing_ratio = round(max(0.0, 1.0 - (len(ordered) / expected_samples)), 3)

    # Impact features
    mean_accel = sum(accel_mags) / len(accel_mags)
    accel_var = sum((a - mean_accel) ** 2 for a in accel_mags) / len(accel_mags)
    peak_accel = max(accel_mags)
    max_jerk = estimate_jerk(accel_mags, timestamps)

    # Impact duration: span of samples >= 2.5G
    impact_indices = detect_peaks(accel_mags, 2.5)
    if len(impact_indices) >= 2:
        impact_duration_ms = round(
            (timestamps[impact_indices[-1]] - timestamps[impact_indices[0]]).total_seconds()
            * 1000.0,
            1,
        )
    elif len(impact_indices) == 1:
        impact_duration_ms = round((mean_dt * 1000.0) if mean_dt else 50.0, 1)
    else:
        impact_duration_ms = 0.0

    # Rotational features
    mean_gyro = sum(gyro_mags) / len(gyro_mags)
    gyro_var = sum((g - mean_gyro) ** 2 for g in gyro_mags) / len(gyro_mags)
    peak_gyro = max(gyro_mags)

    # Orientation change estimate via trapezoidal integration of gyro magnitude
    orientation_deg = 0.0
    for i in range(1, len(gyro_mags)):
        dt = (timestamps[i] - timestamps[i - 1]).total_seconds()
        if 0 < dt <= MAX_JERK_DT_SECONDS:
            orientation_deg += 0.5 * (gyro_mags[i] + gyro_mags[i - 1]) * dt

    # Motion features
    speeds = [e.gps_speed for e in ordered if e.gps_speed is not None]
    speed_before = speeds[0] if speeds else None
    speed_after = speeds[-1] if speeds else None
    speed_change = (
        round(speed_after - speed_before, 2)
        if speed_before is not None and speed_after is not None
        else None
    )

    gps_points = [
        (e.gps_latitude, e.gps_longitude)
        for e in ordered
        if e.gps_latitude is not None and e.gps_longitude is not None
    ]
    gps_disp = (
        round(
            haversine_meters(
                gps_points[0][0], gps_points[0][1], gps_points[-1][0], gps_points[-1][1]
            ),
            2,
        )
        if len(gps_points) >= 2
        else None
    )

    accs = [e.gps_accuracy for e in ordered if e.gps_accuracy is not None]
    avg_acc = round(sum(accs) / len(accs), 2) if accs else None

    quality_status = "DEGRADED" if (saturated or missing_ratio > 0.3 or (avg_acc and avg_acc > 25.0)) else "GOOD"

    return ExtractedWindowFeatures(
        sample_count=len(ordered),
        estimated_sampling_hz=sampling_hz,
        peak_resultant_accel_g=round(peak_accel, 3),
        mean_resultant_accel_g=round(mean_accel, 3),
        max_jerk_g_per_s=max_jerk,
        impact_duration_ms=impact_duration_ms,
        accel_variance=round(accel_var, 4),
        peak_angular_vel_deg_s=round(peak_gyro, 2),
        mean_angular_vel_deg_s=round(mean_gyro, 2),
        angular_vel_variance=round(gyro_var, 2),
        orientation_change_deg=round(orientation_deg, 2),
        speed_before_kmh=speed_before,
        speed_after_kmh=speed_after,
        speed_change_kmh=speed_change,
        gps_displacement_m=gps_disp,
        missing_sample_ratio=missing_ratio,
        sampling_irregularity_std_s=dt_std,
        sensor_saturation_flag=saturated,
        avg_gps_accuracy_m=avg_acc,
        data_quality_status=quality_status,
    )
