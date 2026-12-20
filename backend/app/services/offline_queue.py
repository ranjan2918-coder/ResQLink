from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import Callable, Literal

QueueStatus = Literal[
    "PENDING",
    "TRANSMITTING",
    "ACKNOWLEDGED",
    "RETRY_SCHEDULED",
    "FAILED",
    "EXPIRED",
]

ConnectivityState = Literal["ONLINE", "DEGRADED", "OFFLINE", "RECOVERING", "UNKNOWN"]


@dataclass
class QueuedEvent:
    event_id: str
    device_id: str
    vehicle_id: str
    priority: int  # 1=Critical, 2=Candidate, 3=Routine, 4=Health
    original_event_timestamp: datetime
    payload: dict
    queue_created_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    attempt_count: int = 0
    last_attempt_at: datetime | None = None
    next_retry_at: datetime | None = None
    status: QueueStatus = "PENDING"


def compute_backoff_seconds(attempt: int, base_seconds: float = 2.0, cap_seconds: float = 300.0) -> float:
    return min(cap_seconds, base_seconds * (2 ** max(0, attempt - 1)))


def evaluate_connectivity_state(
    last_seen_at: datetime | None,
    now: datetime | None = None,
    is_recovering: bool = False,
) -> ConnectivityState:
    if last_seen_at is None:
        return "UNKNOWN"
    ref = now or datetime.now(timezone.utc)
    if last_seen_at.tzinfo is None:
        last_seen_at = last_seen_at.replace(tzinfo=timezone.utc)
    elapsed_s = (ref - last_seen_at).total_seconds()
    if is_recovering:
        return "RECOVERING"
    if elapsed_s <= 60:
        return "ONLINE"
    if elapsed_s <= 300:
        return "DEGRADED"
    return "OFFLINE"


class OfflineEventQueue:
    """Priority-aware, capacity-bounded offline event buffer with exponential backoff."""

    def __init__(self, max_capacity: int = 100, max_retries: int = 3):
        self.max_capacity = max_capacity
        self.max_retries = max_retries
        self._items: dict[str, QueuedEvent] = {}

    def enqueue(self, item: QueuedEvent) -> bool:
        if item.event_id in self._items:
            return False

        if len(self._items) >= self.max_capacity:
            # Evict lowest-priority (highest priority number > 1) non-critical event
            evictable = [
                q for q in self._items.values() if q.priority > 1 and q.status in ("PENDING", "RETRY_SCHEDULED")
            ]
            if not evictable:
                return False
            evictable.sort(key=lambda q: (-q.priority, q.queue_created_at))
            del self._items[evictable[0].event_id]

        self._items[item.event_id] = item
        return True

    def get_pending(self) -> list[QueuedEvent]:
        return sorted(
            [q for q in self._items.values() if q.status in ("PENDING", "RETRY_SCHEDULED")],
            key=lambda q: (q.priority, q.original_event_timestamp),
        )

    def replay(self, sender_fn: Callable[[dict], bool], now: datetime | None = None) -> dict[str, int]:
        ref = now or datetime.now(timezone.utc)
        acked = 0
        retried = 0
        failed = 0

        for item in self.get_pending():
            if item.next_retry_at and ref < item.next_retry_at:
                continue
            item.status = "TRANSMITTING"
            item.attempt_count += 1
            item.last_attempt_at = ref

            ok = sender_fn(item.payload)
            if ok:
                item.status = "ACKNOWLEDGED"
                acked += 1
            else:
                if item.attempt_count >= self.max_retries:
                    item.status = "FAILED"
                    failed += 1
                else:
                    delay_s = compute_backoff_seconds(item.attempt_count)
                    item.next_retry_at = ref + timedelta(seconds=delay_s)
                    item.status = "RETRY_SCHEDULED"
                    retried += 1

        return {"acknowledged": acked, "retried": retried, "failed": failed}

    def stats(self) -> dict[str, int]:
        vals = list(self._items.values())
        return {
            "total": len(vals),
            "pending": sum(1 for v in vals if v.status in ("PENDING", "RETRY_SCHEDULED")),
            "acknowledged": sum(1 for v in vals if v.status == "ACKNOWLEDGED"),
            "failed": sum(1 for v in vals if v.status == "FAILED"),
            "total_retries": sum(max(0, v.attempt_count - 1) for v in vals),
        }
