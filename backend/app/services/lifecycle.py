VALID_TRANSITIONS: dict[str, set[str]] = {
    "DETECTED": {"AWAITING_VERIFICATION", "UNDER_REVIEW", "FALSE_POSITIVE"},
    "AWAITING_VERIFICATION": {"UNDER_REVIEW", "VERIFIED", "FALSE_POSITIVE"},
    "UNDER_REVIEW": {"VERIFIED", "FALSE_POSITIVE"},
    "VERIFIED": {"ESCALATED", "RESOLVED"},
    "FALSE_POSITIVE": {"RESOLVED"},
    "ESCALATED": {"RESOLVED"},
    "RESOLVED": set(),
}


def is_valid_transition(current_status: str, new_status: str) -> bool:
    return new_status in VALID_TRANSITIONS.get(current_status, set())
