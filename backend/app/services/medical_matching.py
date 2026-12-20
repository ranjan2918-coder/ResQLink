from app.models.domain import Hospital
from app.services.signal_processing import haversine_meters

INJURY_CAPABILITY_MAP: dict[str, list[str]] = {
    "Head injury": ["trauma_care", "ct_mri", "neurosurgery"],
    "Spinal injury": ["trauma_care", "ct_mri", "neurosurgery"],
    "Severe bleeding": ["emergency_surgery", "blood_bank"],
    "Multiple trauma": ["trauma_care", "emergency_surgery", "icu_available"],
    "Fracture": ["orthopaedics", "ct_mri"],
    "Chest injury": ["emergency_dept", "critical_care", "emergency_surgery"],
    "Abdominal injury": ["emergency_dept", "emergency_surgery"],
    "Burns": ["emergency_dept", "critical_care"],
    "Unspecified": ["emergency_dept"],
}


def resolve_required_capabilities(injury_categories: list[str]) -> list[str]:
    reqs: list[str] = ["emergency_dept"]
    for cat in injury_categories:
        for cap in INJURY_CAPABILITY_MAP.get(cat, ["emergency_dept"]):
            if cap not in reqs:
                reqs.append(cap)
    return reqs


def match_and_rank_hospitals(
    hospitals: list[Hospital],
    latitude: float,
    longitude: float,
    injury_categories: list[str],
    radius_km: float = 50.0,
) -> list[dict]:
    required = resolve_required_capabilities(injury_categories)
    candidates: list[dict] = []

    for h in hospitals:
        if h.operating_status != "OPEN":
            continue
        dist_km = round(haversine_meters(latitude, longitude, h.latitude, h.longitude) / 1000.0, 2)
        if dist_km > radius_km:
            continue

        matching: list[str] = []
        missing: list[str] = []
        unverified: list[str] = []

        for cap in required:
            val = getattr(h, cap, "UNKNOWN")
            if val == "CONFIRMED":
                matching.append(cap)
            elif val == "UNAVAILABLE":
                missing.append(cap)
            else:
                unverified.append(cap)

        # Exclude hospitals that definitively lack essential capabilities
        if missing:
            continue

        # Clinical suitability: CONFIRMED_FULL > NEEDS_VERIFICATION
        suitability = "NEEDS_VERIFICATION" if unverified else "CONFIRMED_SUITABLE"
        # Conservative urban speed estimate (~30 km/h, no live traffic claimed)
        est_min = max(3, int(round((dist_km / 30.0) * 60)))

        if suitability == "CONFIRMED_SUITABLE":
            reason = (
                f"{h.name} has all {len(matching)} required capabilities confirmed "
                f"and an estimated travel time of {est_min} min ({dist_km} km, no live traffic)."
            )
        else:
            reason = (
                f"{h.name} has {len(matching)} confirmed and {len(unverified)} unverified "
                f"capabilities ({', '.join(unverified)}); manual verification required."
            )

        candidates.append(
            {
                "hospital": h,
                "distance_km": dist_km,
                "estimated_travel_min": est_min,
                "matching_capabilities": matching,
                "missing_capabilities": missing,
                "unverified_capabilities": unverified,
                "clinical_suitability": suitability,
                "ranking_reason": reason,
            }
        )

    # Rank clinical suitability first (CONFIRMED_SUITABLE before NEEDS_VERIFICATION), then travel time
    candidates.sort(
        key=lambda c: (0 if c["clinical_suitability"] == "CONFIRMED_SUITABLE" else 1, c["estimated_travel_min"], c["distance_km"])
    )
    return candidates
