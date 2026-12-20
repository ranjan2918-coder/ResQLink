from tests.test_api import TestingSessionLocal, client, setup_database  # noqa: F401
from app.models.domain import Hospital


def _seed_hospitals():
    db = TestingSessionLocal()
    # Nearest hospital lacks neurosurgery & ct_mri
    db.add(
        Hospital(
            hospital_id="HOSP-NEAR",
            name="Near Clinic (Demo)",
            address="100 MG Road",
            city="Bengaluru",
            latitude=12.9720,
            longitude=77.5950,
            contact_info="+91-80-0000-0001",
            operating_status="OPEN",
            emergency_dept="CONFIRMED",
            trauma_care="UNAVAILABLE",
            neurosurgery="UNAVAILABLE",
            ct_mri="UNAVAILABLE",
            capability_source="Demo Registry",
        )
    )
    # Farther hospital has all confirmed capabilities
    db.add(
        Hospital(
            hospital_id="HOSP-TRAUMA",
            name="Apex Trauma Center (Demo)",
            address="500 Outer Ring Road",
            city="Bengaluru",
            latitude=12.9592,
            longitude=77.6974,
            contact_info="+91-80-0000-0002",
            operating_status="OPEN",
            emergency_dept="CONFIRMED",
            trauma_care="CONFIRMED",
            neurosurgery="CONFIRMED",
            ct_mri="CONFIRMED",
            capability_source="Demo Registry",
        )
    )
    # Hospital with unknown neurosurgery
    db.add(
        Hospital(
            hospital_id="HOSP-UNKNOWN",
            name="Central General (Demo)",
            address="200 Indiranagar",
            city="Bengaluru",
            latitude=12.9784,
            longitude=77.6408,
            contact_info="+91-80-0000-0003",
            operating_status="OPEN",
            emergency_dept="CONFIRMED",
            trauma_care="CONFIRMED",
            neurosurgery="UNKNOWN",
            ct_mri="CONFIRMED",
            capability_source="Demo Registry",
        )
    )
    db.commit()
    db.close()


def test_hospital_matching_clinical_suitability_over_distance():
    _seed_hospitals()
    res = client.post(
        "/api/v1/medical/match-hospitals",
        json={
            "latitude": 12.9716,
            "longitude": 77.5946,
            "injury_categories": ["Head injury"],
            "radius_km": 50.0,
        },
    )
    assert res.status_code == 200
    candidates = res.json()
    # HOSP-NEAR excluded because it lacks trauma/neuro/ct_mri
    ids = [c["hospital"]["hospital_id"] for c in candidates]
    assert "HOSP-NEAR" not in ids
    # HOSP-TRAUMA ranked first over closer HOSP-UNKNOWN because capabilities are CONFIRMED
    assert ids[0] == "HOSP-TRAUMA"
    assert candidates[0]["clinical_suitability"] == "CONFIRMED_SUITABLE"
    assert candidates[1]["hospital"]["hospital_id"] == "HOSP-UNKNOWN"
    assert candidates[1]["clinical_suitability"] == "NEEDS_VERIFICATION"


def test_no_eligible_hospital_in_radius():
    _seed_hospitals()
    res = client.post(
        "/api/v1/medical/match-hospitals",
        json={
            "latitude": 28.6139,  # Delhi (far from Bengaluru)
            "longitude": 77.2090,
            "injury_categories": ["Head injury"],
            "radius_km": 25.0,
        },
    )
    assert res.status_code == 200
    assert res.json() == []


def test_ambulance_assignment_obstruction_override_and_arrival():
    _seed_hospitals()
    inc_id = client.post(
        "/api/v1/incidents",
        json={
            "vehicle_id": "VEH-TEST-1",
            "device_id": "DEV-TEST-1",
            "event_type": "High-Impact Collision",
            "detection_confidence": 92,
            "severity": "critical",
            "latitude": 12.9716,
            "longitude": 77.5946,
        },
    ).json()["incident_id"]

    asg = client.post(
        "/api/v1/medical/ambulance-assignments",
        json={
            "incident_id": inc_id,
            "hospital_id": "HOSP-TRAUMA",
            "ambulance_id": "AMB-BLR-01",
        },
    )
    assert asg.status_code == 201
    asg_id = asg.json()["assignment_id"]

    # Driver accepts -> reports obstruction -> destination override without reason fails (422)
    r1 = client.patch(
        f"/api/v1/medical/ambulance-assignments/{asg_id}/status",
        json={"driver_status": "ACCEPTED"},
    )
    assert r1.status_code == 200

    bad_override = client.patch(
        f"/api/v1/medical/ambulance-assignments/{asg_id}/status",
        json={"driver_status": "ROUTE_OBSTRUCTION", "hospital_id": "HOSP-UNKNOWN"},
    )
    assert bad_override.status_code == 422

    # Override with reason + confirm arrival
    good_override = client.patch(
        f"/api/v1/medical/ambulance-assignments/{asg_id}/status",
        json={
            "driver_status": "ARRIVED_HOSPITAL",
            "hospital_id": "HOSP-UNKNOWN",
            "destination_confirmed": True,
            "override_reason": "Road blocked on ORR",
        },
    )
    assert good_override.status_code == 200
    assert good_override.json()["hospital_id"] == "HOSP-UNKNOWN"
    assert good_override.json()["driver_status"] == "ARRIVED_HOSPITAL"
