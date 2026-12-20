from dataclasses import dataclass

from app.models.domain import ProcessedFeature

ALGORITHM_VERSION = "rule-adaptive-v1.1.0"


@dataclass
class DetectorThresholds:
    high_impact_accel_g: float = 9.0
    moderate_impact_accel_g: float = 5.5
    high_jerk_g_per_s: float = 60.0
    rollover_gyro_deg_s: float = 140.0
    rollover_orientation_deg: float = 45.0
    hard_braking_accel_g: float = 2.4
    road_impact_max_duration_ms: float = 120.0


def get_bounded_thresholds(vehicle_type: str) -> DetectorThresholds:
    """Return bounded, explainable thresholds adapted by vehicle category."""
    vt = vehicle_type.lower()
    if "two-wheeler" in vt or "motorcycle" in vt or "scooter" in vt:
        return DetectorThresholds(
            high_impact_accel_g=8.0,
            moderate_impact_accel_g=5.0,
            high_jerk_g_per_s=50.0,
            rollover_gyro_deg_s=130.0,
            rollover_orientation_deg=35.0,
        )
    if "heavy" in vt or "truck" in vt or "bus" in vt:
        return DetectorThresholds(
            high_impact_accel_g=8.5,
            moderate_impact_accel_g=5.0,
            high_jerk_g_per_s=50.0,
            rollover_gyro_deg_s=110.0,
            rollover_orientation_deg=35.0,
        )
    return DetectorThresholds()


@dataclass
class DetectionOutput:
    classification: str
    evidence_score: int
    is_crash_candidate: bool
    triggering_features: list[str]
    supporting_evidence: list[str]
    contradictory_evidence: list[str]
    data_quality_warnings: list[str]
    algorithm_version: str = ALGORITHM_VERSION


def evaluate_features(
    feat: ProcessedFeature,
    vehicle_type: str = "Passenger Car",
    thresholds: DetectorThresholds | None = None,
) -> DetectionOutput:
    t = thresholds or get_bounded_thresholds(vehicle_type)
    supporting: list[str] = []
    contradictory: list[str] = []
    warnings: list[str] = []
    triggers: list[str] = []

    if feat.sensor_saturation_flag:
        warnings.append("Sensor saturation detected; readings may be clipped")
    if feat.data_quality_status == "DEGRADED":
        warnings.append(
            f"Degraded window quality (missing_ratio={feat.missing_sample_ratio})"
        )

    peak_a = feat.peak_resultant_accel_g
    jerk = feat.max_jerk_g_per_s or 0.0
    peak_g = feat.peak_angular_vel_deg_s
    orient = feat.orientation_change_deg
    dur_ms = feat.impact_duration_ms

    # Contradictory evidence checks
    if feat.speed_after_kmh is not None and feat.speed_after_kmh > 20.0:
        contradictory.append(
            f"Vehicle maintained motion after event ({feat.speed_after_kmh} km/h)"
        )
    if peak_a >= t.moderate_impact_accel_g and jerk < 15.0:
        contradictory.append(f"Low jerk ({jerk} G/s) relative to peak acceleration")

    # 1. Degraded / insufficient evidence -> UNCERTAIN
    if feat.sensor_saturation_flag and feat.sample_count < 3:
        return DetectionOutput(
            classification="UNCERTAIN",
            evidence_score=35,
            is_crash_candidate=False,
            triggering_features=["sensor_saturation_flag", "sample_count"],
            supporting_evidence=["Abnormal sensor spike observed"],
            contradictory_evidence=contradictory,
            data_quality_warnings=warnings,
        )

    # 2. High-Impact Collision Candidate (multi-signal: accel + jerk/duration)
    if peak_a >= t.high_impact_accel_g and (jerk >= t.high_jerk_g_per_s or dur_ms >= 100.0):
        triggers = ["peak_resultant_accel_g", "max_jerk_g_per_s", "impact_duration_ms"]
        supporting.append(f"High resultant acceleration ({peak_a} G)")
        supporting.append(f"High jerk ({jerk} G/s) / duration ({dur_ms} ms)")
        score = 90 if not contradictory else 76
        if feat.data_quality_status == "DEGRADED":
            score = min(score, 65)
        return DetectionOutput(
            classification="HIGH_IMPACT_COLLISION_CANDIDATE",
            evidence_score=score,
            is_crash_candidate=True,
            triggering_features=triggers,
            supporting_evidence=supporting,
            contradictory_evidence=contradictory,
            data_quality_warnings=warnings,
        )

    # 3. Motorcycle Fall / Vehicle Rollover Candidate
    if peak_g >= t.rollover_gyro_deg_s and orient >= t.rollover_orientation_deg:
        is_moto = "two-wheeler" in vehicle_type.lower() or "motorcycle" in vehicle_type.lower()
        cls = "MOTORCYCLE_FALL_CANDIDATE" if is_moto else "VEHICLE_ROLLOVER_CANDIDATE"
        triggers = ["peak_angular_vel_deg_s", "orientation_change_deg"]
        supporting.append(f"High angular velocity ({peak_g} °/s)")
        supporting.append(f"Significant orientation shift ({orient}°)")
        return DetectionOutput(
            classification=cls,
            evidence_score=84 if not contradictory else 68,
            is_crash_candidate=True,
            triggering_features=triggers,
            supporting_evidence=supporting,
            contradictory_evidence=contradictory,
            data_quality_warnings=warnings,
        )

    # 4. Potential Collision (moderate multi-signal impact)
    if peak_a >= t.moderate_impact_accel_g and jerk >= 30.0:
        triggers = ["peak_resultant_accel_g", "max_jerk_g_per_s"]
        supporting.append(f"Moderate impact acceleration ({peak_a} G)")
        supporting.append(f"Elevated jerk ({jerk} G/s)")
        return DetectionOutput(
            classification="POTENTIAL_COLLISION",
            evidence_score=72 if not contradictory else 55,
            is_crash_candidate=True,
            triggering_features=triggers,
            supporting_evidence=supporting,
            contradictory_evidence=contradictory,
            data_quality_warnings=warnings,
        )

    # 5. Road Impact (pothole / speed breaker: short pulse, low rotation)
    if peak_a >= t.hard_braking_accel_g and dur_ms <= t.road_impact_max_duration_ms and orient < 15.0:
        return DetectionOutput(
            classification="ROAD_IMPACT",
            evidence_score=38,
            is_crash_candidate=False,
            triggering_features=["peak_resultant_accel_g", "impact_duration_ms"],
            supporting_evidence=[f"Short-duration impulse ({peak_a} G, {dur_ms} ms)"],
            contradictory_evidence=contradictory or ["Minimal orientation change"],
            data_quality_warnings=warnings,
        )

    # 6. Hard Braking (sustained moderate accel, low rotation)
    if peak_a >= t.hard_braking_accel_g and orient < 15.0:
        return DetectionOutput(
            classification="HARD_BRAKING",
            evidence_score=44,
            is_crash_candidate=False,
            triggering_features=["peak_resultant_accel_g", "orientation_change_deg"],
            supporting_evidence=[f"Sustained deceleration ({peak_a} G)"],
            contradictory_evidence=contradictory or ["No significant rotational anomaly"],
            data_quality_warnings=warnings,
        )

    # 7. Normal Vehicle Movement
    return DetectionOutput(
        classification="NORMAL_MOVEMENT",
        evidence_score=15,
        is_crash_candidate=False,
        triggering_features=["peak_resultant_accel_g"],
        supporting_evidence=[f"Nominal acceleration ({peak_a} G) and rotation ({peak_g} °/s)"],
        contradictory_evidence=[],
        data_quality_warnings=warnings,
    )
