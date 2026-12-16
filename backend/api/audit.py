import json
import logging


logger = logging.getLogger("api.audit")


def log_audit_event(
    request,
    action,
    resource,
    *,
    object_id=None,
    affected_count=None,
    outcome="success",
):
    user = getattr(request, "user", None)
    event = {
        "action": action,
        "actor_id": str(user.pk) if getattr(user, "is_authenticated", False) else None,
        "affected_count": affected_count,
        "object_id": str(object_id) if object_id is not None else None,
        "outcome": outcome,
        "remote_addr": request.META.get("REMOTE_ADDR"),
        "resource": resource,
    }
    logger.info("%s", json.dumps(event, separators=(",", ":"), sort_keys=True))
