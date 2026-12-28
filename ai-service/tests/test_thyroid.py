"""Tests for thyroid ultrasound scoring.

The images here are generated. To also check real scans, set THYROID_SAMPLE_DIR to a folder
whose file names start with "0" (benign) or "1" (malignant).

Tests that need the model are skipped when TensorFlow is not installed.
"""
from __future__ import annotations

import base64
import importlib.util
import io
import os
import sys
from pathlib import Path

import numpy as np
import pytest
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402
from app.services import imaging, thyroid  # noqa: E402

client = TestClient(app)
needs_model = pytest.mark.skipif(
    importlib.util.find_spec("tensorflow") is None, reason="TensorFlow is not installed"
)


def png(array: np.ndarray) -> bytes:
    out = io.BytesIO()
    Image.fromarray(array.astype("uint8")).save(out, format="PNG")
    return out.getvalue()


def fake_scan(seed: int = 0) -> bytes:
    """Dark grey speckle with a darker oval: ultrasound-like, but generated."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:300, 0:400]
    image = 60 + rng.normal(0, 18, (300, 400))
    image[((x - 200) / 60) ** 2 + ((y - 150) / 40) ** 2 < 1] -= 40
    return png(np.clip(image, 0, 255))


def post(data: bytes, name: str = "scan.png"):
    return client.post("/api/scans/THYROID_ULTRASOUND", files={"file": (name, data, "image/png")})


@pytest.mark.parametrize(
    "data",
    [
        b"%PDF-1.4 not an image",
        png(np.full((300, 400), 245)),  # a white page
        png(np.zeros((300, 400))),  # a blank image
        png(np.dstack([np.full((300, 400), v) for v in (200, 40, 40)])),  # a colour photo
        png(np.random.default_rng(1).integers(0, 90, (20, 20))),  # a thumbnail
    ],
    ids=["pdf", "white-page", "blank", "colour", "tiny"],
)
def test_images_that_are_not_scans_are_refused(data):
    response = post(data)
    assert response.status_code == 422, response.text


def test_empty_upload_is_refused():
    assert post(b"").status_code == 400


def test_missing_tensorflow_is_reported_not_raised(monkeypatch):
    monkeypatch.setattr(thyroid, "_loaded", None)
    monkeypatch.setattr(imaging.importlib.util, "find_spec", lambda name: None)
    response = post(fake_scan())
    assert response.status_code == 503
    assert "not available" in response.json()["detail"]
    capability = client.get("/health").json()["capabilities"]["scans"]["THYROID_ULTRASOUND"]
    assert capability["available"] is False and capability["reason"]


@pytest.mark.parametrize("score,above", [(0.93, True), (0.12, False)])
def test_wording_never_diagnoses_or_reassures(score, above):
    text = " ".join(str(v) for v in thyroid.describe(score).values())
    assert f"{score:.2f}" in text
    assert ("not a finding of cancer" in text) is above
    assert ("does not rule out cancer" in text) is not above
    assert "not been clinically validated" in text


def test_heatmap_follows_the_side_of_the_threshold():
    features = np.zeros((7, 7, 2))
    features[1, 1, 0] = 1  # raises the score
    features[5, 5, 1] = 1  # lowers it
    weights = np.array([2.0, -3.0])
    raised = thyroid.class_activation(features, weights, True)
    lowered = thyroid.class_activation(features, weights, False)
    assert np.unravel_index(raised.argmax(), raised.shape) == (1, 1)
    assert np.unravel_index(lowered.argmax(), lowered.shape) == (5, 5)
    assert thyroid.class_activation(np.zeros((7, 7, 2)), weights, True) is None


@needs_model
def test_scan_returns_a_score_and_a_heatmap():
    response = post(fake_scan())
    assert response.status_code == 200, response.text
    body = response.json()
    result = body["result"]
    assert 0 <= result["score"] <= 1
    assert result["flagged"] == (result["score"] > result["threshold"])
    if body["heatmapPng"]:
        overlay = Image.open(io.BytesIO(base64.b64decode(body["heatmapPng"])))
        assert overlay.size == (400, 300)
    assert post(fake_scan()).json()["result"]["score"] == result["score"]


@needs_model
def test_model_that_scores_wrongly_is_switched_off(monkeypatch):
    monkeypatch.setattr(thyroid, "_loaded", None)
    monkeypatch.setattr(thyroid, "SELF_CHECK_SCORE", thyroid.SELF_CHECK_SCORE + 0.1)
    response = post(fake_scan())
    assert response.status_code == 503
    assert "self-check" in response.json()["detail"]
    assert thyroid._loaded is None


@needs_model
def test_heatmap_equals_gradient_based_grad_cam():
    """The closed-form heatmap must match Grad-CAM computed with real gradients."""
    import tensorflow as tf

    scorer, weights = thyroid._load()
    batch = thyroid.preprocess(imaging.open_scan(fake_scan(3), "a scan"))
    with tf.GradientTape() as tape:
        features, prediction = scorer(batch, training=False)
        tape.watch(features)
        # Re-apply the head so the gradient flows from the watched feature maps.
        head = scorer.layers[-1]
        output = head(tf.reduce_mean(features, axis=(1, 2)))
    np.testing.assert_allclose(output, prediction, atol=1e-5)
    above = float(prediction[0, 0]) > thyroid.THRESHOLD
    pooled = tf.reduce_mean(tape.gradient(output, features), axis=(0, 1, 2)).numpy()
    heat = np.maximum((features[0].numpy() @ pooled) * (1 if above else -1), 0)
    expected = heat / heat.max() if heat.max() > 0 else None
    actual = thyroid.class_activation(features[0].numpy(), weights, above)
    assert (expected is None) == (actual is None)
    if expected is not None:
        np.testing.assert_allclose(actual, expected, atol=1e-4)


@needs_model
@pytest.mark.skipif(not os.getenv("THYROID_SAMPLE_DIR"), reason="THYROID_SAMPLE_DIR is not set")
def test_real_scans_land_on_the_expected_side():
    files = [p for p in Path(os.environ["THYROID_SAMPLE_DIR"]).iterdir() if p.name[0] in "01"]
    assert files, "no labelled scans found"
    for path in files:
        body = post(path.read_bytes(), path.name).json()
        assert body["result"]["flagged"] == (path.name[0] == "1"), (path.name, body["result"])
