"""Health checks: the list of checks with their questions, and one check at a time."""
from __future__ import annotations

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from ..data.health_checks import CHECKS
from ..services import checks

router = APIRouter(prefix="/api/checks", tags=["checks"])


class Answers(BaseModel):
    # A question left out, or answered with null, counts as skipped.
    answers: dict[str, float | None] = Field(max_length=60)


@router.get("")
def list_checks() -> dict:
    return {"checks": checks.catalogue()}


# A plain function, so FastAPI runs it in a worker thread: working out the reasons
# keeps the processor busy for a moment and must not block other requests.
@router.post("/{check_id}")
def run_check(check_id: str, payload: Answers) -> dict:
    if check_id not in CHECKS:
        raise HTTPException(status_code=404, detail="There is no such health check.")
    try:
        return {"success": True, "result": checks.run(check_id, payload.answers)}
    except checks.InvalidAnswers as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except checks.CheckUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
