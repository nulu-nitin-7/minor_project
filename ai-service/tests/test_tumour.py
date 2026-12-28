"""Tests for brain MRI and breast ultrasound scoring. All images are generated."""
from __future__ import annotations

import base64
import importlib.util
import io
import sys
from pathlib import Path

import numpy as np
import pytest
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402
from app.services import imaging, tumour  # noqa: E402

client = TestClient(app)
needs_model = pytest.mark.skipif(
    importlib.util.find_spec("tensorflow") is None, reason="TensorFlow is not installed"
)


def png(array: np.ndarray) -> bytes:
    out = io.BytesIO()
    Image.fromarray(np.clip(array, 0, 255).astype("uint8")).save(out, format="PNG")
    return out.getvalue()


def fake_breast() -> bytes:
    """Grey speckle filling the frame, with a dark oval."""
    y, x = np.mgrid[0:300, 0:400]
    image = 60 + np.random.default_rng(0).normal(0, 18, (300, 400))
    image[((x - 200) / 60) ** 2 + ((y - 150) / 40) ** 2 < 1] -= 40
    return png(image)


def fake_brain() -> bytes:
    """A bright ring around grey tissue on a black background."""
    y, x = np.mgrid[0:256, 0:256]
    r = ((x - 128) / 92) ** 2 + ((y - 128) / 112) ** 2
    return png(np.where(r < 0.8, 85, np.where(r < 1, 190, 0)))


def post(kind: str, data: bytes):
    return client.post(f"/api/scans/{kind}", files={"file": ("scan.png", data, "image/png")})


def test_unknown_scan_kind_is_refused():
    assert post("KNEE_XRAY", fake_breast()).status_code == 404


def test_class_order_matches_the_training_labels():
    labels = sorted(["No tumor", "Tumor", "benign", "malignant", "normal"])
    assert [labels[i] for i in tumour.BRAIN.classes.values()] == ["Tumor", "No tumor"]
    assert [labels[i] for i in tumour.BREAST.classes.values()] == ["malignant", "benign", "normal"]


@pytest.mark.parametrize(
    "scan,top,flagged",
    [
        (tumour.BRAIN, 1, True),
        (tumour.BRAIN, 0, False),
        (tumour.BREAST, 3, True),
        (tumour.BREAST, 2, False),
        (tumour.BREAST, 4, False),
    ],
)
def test_wording_never_diagnoses_or_reassures(scan, top, flagged):
    result = tumour.describe(scan, np.where(np.arange(5) == top, 0.8, 0.05))
    assert result["flagged"] is flagged
    assert ("not a finding of" in result["action"]) is flagged
    assert ("does not rule out" in result["action"]) is not flagged
    assert any("missed" in item for item in result["limitations"])
    assert any("not been clinically validated" in item for item in result["limitations"])


def test_an_answer_from_the_other_body_part_is_refused():
    with pytest.raises(imaging.InvalidScan, match="record type"):
        tumour.describe(tumour.BRAIN, np.array([0.1, 0.1, 0.6, 0.1, 0.1]))


@needs_model
@pytest.mark.parametrize("kind,make_scan", [("BREAST_ULTRASOUND", fake_breast), ("BRAIN_MRI", fake_brain)])
def test_scan_returns_a_result_and_a_heatmap(kind, make_scan):
    data = make_scan()
    response = post(kind, data)
    assert response.status_code == 200, response.text
    body = response.json()
    result = body["result"]
    best = max(result["classes"], key=lambda c: c["score"])
    assert best["label"].lower() in result["outcome"]
    assert result["score"] == result["classes"][0]["score"]
    overlay = Image.open(io.BytesIO(base64.b64decode(body["heatmapPng"])))
    assert overlay.size == Image.open(io.BytesIO(data)).size
    for item in result["limitations"]:
        assert item in body["summary"]


@needs_model
def test_breast_scan_filed_as_brain_is_refused():
    response = post("BRAIN_MRI", fake_breast())
    assert response.status_code == 422
    assert "record type" in response.json()["detail"]


@needs_model
def test_model_that_scores_wrongly_is_switched_off(monkeypatch):
    monkeypatch.setattr(tumour, "_loaded", None)
    monkeypatch.setattr(tumour, "SELF_CHECK_OUTPUT", [0.2] * 5)
    response = post("BREAST_ULTRASOUND", fake_breast())
    assert response.status_code == 503
    assert "self-check" in response.json()["detail"]
    assert tumour._loaded is None