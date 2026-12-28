"""Scan endpoint: one image in, a pattern score and heatmap out."""
from __future__ import annotations

from functools import partial

from fastapi import APIRouter, File, HTTPException, UploadFile

from ..config import get_settings
from ..services import chest, thyroid, tumour
from ..services.imaging import Analyser, InvalidScan, ScanUnavailable

router = APIRouter(prefix="/api/scans", tags=["imaging"])

# Keys are the backend's record types.
ANALYSERS: dict[str, Analyser] = {
    chest.KIND: chest.analyse_scan,
    thyroid.KIND: thyroid.analyse_scan,
    **{kind: partial(tumour.analyse_scan, kind) for kind in tumour.SCANS},
}


# A plain function, so FastAPI runs it in a worker thread: loading a model takes
# several seconds and must not block /health or other requests.
@router.post("/{kind}")
def analyse_scan(kind: str, file: UploadFile = File(...)) -> dict:
    analyser = ANALYSERS.get(kind)
    if analyser is None:
        raise HTTPException(status_code=404, detail="There is no image model for this kind of scan.")
    data = file.file.read()
    if not data:
        raise HTTPException(status_code=400, detail="The uploaded file is empty.")
    if len(data) > get_settings().max_upload_bytes:
        raise HTTPException(status_code=413, detail="The uploaded file is too large.")

    try:
        return analyser(data)
    except InvalidScan as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except ScanUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc