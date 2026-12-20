from tests.test_api import TestingSessionLocal, client, setup_database  # noqa: F401
from app.models.domain import ResponseContact


def _seed_contacts():
    db = TestingSessionLocal()
    db.add(
        ResponseContact(
            contact_id="RC-DEMO-1",
            name="Demo Coordination Desk",
            organization="ResQNet Demo Org",
            response_category="Emergency coordination desk",
            coverage_area="Bengaluru",
            availability_status="Available",
            contact_method="Simulated Webhook",
        )
    )
    db.add(
        ResponseContact(
            contact_id="RC-DEMO-UNAVAIL",
            name="Offline Demo Unit",
            organization="ResQNet Demo Org",
            response_category="Highway assistance team",
            coverage_area="Mumbai",
            availability_status="Unavailable",
            contact_method="Simulated Webhook",
        )
    )
    db.commit()
    db.close()


def _create_verified_incident() -> str:
    inc_id = client.post(
        "/api/v1/incidents",
        json={
            "vehicle_id": "VEH-TEST-1",
            "device_id": "DEV-TEST-1",
            "event_type": "High-Impact Collision",
            "detection_confidence": 94,
            "severity": "critical",
            "latitude": 12.9716,
            "longitude": 77.5946,
        },
    ).json()["incident_id"]

    client.patch(
        f"/api/v1/incidents/{inc_id}/status",
        json={"new_status": "UNDER_REVIEW", "operator_id": "OP-TEST-1", "action": "Start Review"},
    )
    client.patch(
        f"/api/v1/incidents/{inc_id}/status",
        json={"new_status": "VERIFIED", "operator_id": "OP-TEST-1", "action": "Verified"},
    )
    return inc_id


def test_escalation_assignment_acknowledgement_and_completion():
    _seed_contacts()
    inc_id = _create_verified_incident()

    contacts = client.get("/api/v1/response-contacts").json()
    assert len(contacts) == 2

    # Assign available contact
    asg_res = client.post(
        "/api/v1/escalations/assign",
        json={
            "incident_id": inc_id,
            "contact_id": "RC-DEMO-1",
            "operator_id": "OP-TEST-1",
            "priority": "CRITICAL",
            "operational_note": "Simulated escalation test",
        },
    )
    assert asg_res.status_code == 201
    asg_id = asg_res.json()["assignment_id"]
    assert asg_res.json()["status"] == "SENT_SIMULATED"

    # Duplicate active escalation should return 409
    dup_res = client.post(
        "/api/v1/escalations/assign",
        json={
            "incident_id": inc_id,
            "contact_id": "RC-DEMO-1",
            "operator_id": "OP-TEST-1",
            "priority": "CRITICAL",
        },
    )
    assert dup_res.status_code == 409

    # Acknowledge -> Complete
    ack_res = client.patch(
        f"/api/v1/escalations/{asg_id}/status",
        json={"new_status": "ACKNOWLEDGED", "operator_id": "OP-TEST-1"},
    )
    assert ack_res.status_code == 200
    assert ack_res.json()["status"] == "ACKNOWLEDGED"

    comp_res = client.patch(
        f"/api/v1/escalations/{asg_id}/status",
        json={"new_status": "COMPLETED", "operator_id": "OP-TEST-1"},
    )
    assert comp_res.status_code == 200
    assert comp_res.json()["status"] == "COMPLETED"

    # Audit trail should record detection, review, verification, assignment, ack, completion
    audit = client.get(f"/api/v1/incidents/{inc_id}/audit").json()
    assert len(audit) == 6


def test_unavailable_contact_and_rejection_reason():
    _seed_contacts()
    inc_id = _create_verified_incident()

    unavail_res = client.post(
        "/api/v1/escalations/assign",
        json={
            "incident_id": inc_id,
            "contact_id": "RC-DEMO-UNAVAIL",
            "operator_id": "OP-TEST-1",
            "priority": "HIGH",
        },
    )
    assert unavail_res.status_code == 409

    asg_id = client.post(
        "/api/v1/escalations/assign",
        json={
            "incident_id": inc_id,
            "contact_id": "RC-DEMO-1",
            "operator_id": "OP-TEST-1",
            "priority": "HIGH",
        },
    ).json()["assignment_id"]

    # Reject without reason -> 422
    no_reason = client.patch(
        f"/api/v1/escalations/{asg_id}/status",
        json={"new_status": "REJECTED", "operator_id": "OP-TEST-1"},
    )
    assert no_reason.status_code == 422

    # Reject with reason -> 200
    with_reason = client.patch(
        f"/api/v1/escalations/{asg_id}/status",
        json={
            "new_status": "REJECTED",
            "operator_id": "OP-TEST-1",
            "reason": "Demo unit unavailable",
        },
    )
    assert with_reason.status_code == 200
    assert with_reason.json()["status"] == "REJECTED"
