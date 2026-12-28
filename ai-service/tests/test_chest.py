"""Tests for chest X-ray scoring.

The X-rays are the openly licensed sample pictures in ../sample-data/scans (sources
are listed there). Everything else is generated.
"""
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
from app.services import chest, imaging  # noqa: E402

client = TestClient(app)
needs_model = pytest.mark.skipif(
    importlib.util.find_spec("tensorflow") is None, reason="TensorFlow is not installed"
)
XRAYS = sorted((Path(__file__).resolve().parents[2] / "sample-data" / "scans" / "Chest X-ray").glob("*.png"))


def png(array: np.ndarray) -> bytes:
    out = io.BytesIO()
    Image.fromarray(np.clip(array, 0, 255).astype("uint8")).save(out, format="PNG")
    return out.getvalue()


def speckle() -> bytes:
    """Grey speckle with a dark oval, like an ultrasound picture."""
    y, x = np.mgrid[0:300, 0:400]
    image = 60 + np.random.default_rng(0).normal(0, 18, (300, 400))
    image[((x - 200) / 60) ** 2 + ((y - 150) / 40) ** 2 < 1] -= 40
    return png(image)


def ring() -> bytes:
    """A bright ring around grey tissue on black, like a brain scan."""
    y, x = np.mgrid[0:256, 0:256]
    r = ((x - 128) / 92) ** 2 + ((y - 128) / 112) ** 2
    return png(np.where(r < 0.8, 85, np.where(r < 1, 190, 0)))


def page() -> bytes:
    """A white page with lines of dark print."""
    image = np.full((900, 700), 225)
    image[60:840:24, 60:640:3] = 30
    image[66:840:24, 60:640:4] = 30
    return png(image)


def post(data: bytes):
    return client.post("/api/scans/CHEST_XRAY", files={"file": ("scan.png", data, "image/png")})


@pytest.mark.parametrize("score,above", [(0.93, True), (0.5, True), (0.12, False)])
def test_wording_never_diagnoses_or_reassures(score, above):
    result = chest.describe(score)
    assert result["flagged"] is above
    assert f"{score:.2f}" in result["headline"]
    assert ("not a finding of pneumonia" in result["action"]) is above
    assert ("does not rule out pneumonia" in result["action"]) is not above
    assert any("children only" in item for item in result["limitations"])
    assert any("not been clinically validated" in item for item in result["limitations"])


def test_heat_goes_back_to_the_middle_square():
    heat = np.ones((7, 7))
    wide = chest.place(heat, (400, 200))
    assert wide.shape == (200, 400)
    assert wide[:, 100:300].min() > 0.99 and wide[:, :100].max() == 0 and wide[:, 300:].max() == 0
    assert chest.place(heat, (200, 200)).min() > 0.99


def test_a_colour_photo_is_refused():
    photo = np.dstack([np.full((300, 400), v) for v in (200, 40, 40)])
    assert post(png(photo)).status_code == 422


@needs_model
@pytest.mark.parametrize("make", [speckle, ring, page], ids=["ultrasound", "brain", "document"])
def test_other_pictures_are_refused(make):
    response = post(make())
    assert response.status_code == 422, response.text
    assert "does not look like a chest X-ray" in response.json()["detail"]


@needs_model
@pytest.mark.parametrize("path", XRAYS, ids=lambda path: path.stem)
def test_sample_xrays_land_on_the_right_side(path):
    data = path.read_bytes()
    response = post(data)
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["result"]["flagged"] == ("pneumonia" in path.stem), body["result"]
    overlay = Image.open(io.BytesIO(base64.b64decode(body["heatmapPng"])))
    assert overlay.size == Image.open(io.BytesIO(data)).size
    for item in body["result"]["limitations"]:
        assert item in body["summary"]


def test_there_are_sample_xrays_of_both_kinds():
    assert len(XRAYS) >= 5
    assert {path.stem.split("-")[1] for path in XRAYS} == {"normal", "pneumonia"}


@needs_model
def test_a_wider_picture_gives_nearly_the_same_score():
    """Only the middle square is scored, so black bars at the sides must not change much."""
    image = Image.open(XRAYS[0]).convert("L")
    side = image.size[0]
    wide = Image.new("L", (side + 80, side))
    wide.paste(image, (40, 0))
    out = io.BytesIO()
    wide.save(out, format="PNG")
    alone, framed = post(XRAYS[0].read_bytes()).json(), post(out.getvalue()).json()
    assert framed["result"]["score"] == pytest.approx(alone["result"]["score"], abs=0.001)
    assert Image.open(io.BytesIO(base64.b64decode(framed["heatmapPng"]))).size == (side + 80, side)


@needs_model
def test_model_that_scores_wrongly_is_switched_off(monkeypatch):
    broken = {**chest.card(), "selfCheck": {**chest.card()["selfCheck"], "score": 0.4}}
    monkeypatch.setattr(chest, "_loaded", None)
    monkeypatch.setattr(chest, "card", lambda: broken)
    response = post(XRAYS[0].read_bytes())
    assert response.status_code == 503
    assert "self-check" in response.json()["detail"]


def test_missing_tensorflow_is_reported_not_raised(monkeypatch):
    monkeypatch.setattr(chest, "_loaded", None)
    monkeypatch.setattr(imaging.importlib.util, "find_spec", lambda name: None)
    response = post(speckle())
    assert response.status_code == 503
    assert client.get("/health").json()["capabilities"]["scans"]["CHEST_XRAY"]["available"] is False
