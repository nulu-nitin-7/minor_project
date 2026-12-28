"""Thyroid ultrasound scoring with the FibonacciNet image model.

What it returns is a pattern score with a heatmap, never a diagnosis. The
wording lives here, next to the numbers it describes, so the two cannot drift.
"""
from __future__ import annotations

import threading
import time

import numpy as np
from PIL import Image

from . import imaging
from .imaging import InvalidScan

KIND = "THYROID_ULTRASOUND"
MODEL_PATH = imaging.MODELS_DIR / "thyroid_cancer_model.keras"
MODEL_NAME = "FibonacciNet"
MODEL_VERSION = "1.0"
INPUT_SIZE = (224, 224)
THRESHOLD = 0.5

LIMITATIONS = [
    "The model scores any picture it is given. It cannot tell whether the image is really a "
    "thyroid scan, or whether the scan is good enough to judge.",
    "In the project team's own test it was right on about 85 of 100 images and missed about 12 of "
    "100 malignant ones. Some test images were repeats of training images, so its true accuracy is "
    "probably lower.",
    "It has not been clinically validated.",
]

# Score of the generated test pattern, measured with Keras 3.12 to 3.15. Keras 3.16.0
# loads this model without any error but scores it wrongly (a malignant sample
# drops from 0.97 to 0.43), so the model is checked every time it is loaded.
SELF_CHECK_SCORE = 0.0019
SELF_CHECK_TOLERANCE = 0.0005

_lock = threading.Lock()
_loaded: tuple | None = None


def status() -> dict:
    return imaging.model_status(f"{MODEL_NAME} {MODEL_VERSION}", MODEL_PATH)


def _load() -> tuple:
    """Return (model giving feature maps and score, weights of the final layer)."""
    global _loaded
    with _lock:
        if _loaded is None:
            from importlib import import_module

            state = status()
            layers = import_module(".thyroid_layers", __package__) if state["available"] else None
            model = imaging.load_keras_model(
                state, MODEL_PATH, layers.CUSTOM_OBJECTS if layers else {}
            )
            import keras

            last_conv = [x for x in model.layers if isinstance(x, layers.DepthwiseSeparableConv)][-1]
            # The saved file wraps its single input and output in lists; unwrap both.
            scorer = keras.Model(model.inputs[0], [last_conv.output, model.outputs[0]])
            check = np.asarray(scorer(imaging.self_check_input(224), training=False)[1])[0, 0]
            imaging.require_expected(MODEL_NAME, check, SELF_CHECK_SCORE, SELF_CHECK_TOLERANCE)
            weights = np.asarray(model.layers[-1].get_weights()[0])[:, 0]
            _loaded = (scorer, weights)
        return _loaded


def preprocess(image: Image.Image) -> np.ndarray:
    """Match training exactly: nearest-neighbour resize, then scale to 0-1."""
    resized = image.resize(INPUT_SIZE, Image.NEAREST)
    return np.asarray(resized, dtype="float32")[None] / 255.0


def class_activation(features: np.ndarray, weights: np.ndarray, above: bool) -> np.ndarray | None:
    """Grad-CAM heatmap (0-1) for the side of the threshold the score fell on.

    The network ends in global average pooling and one dense unit. For that shape
    the Grad-CAM gradient is the dense weights times a positive constant, which
    normalising removes, so no gradient pass is needed. Below the threshold the
    sign is flipped: the map then shows what lowered the score.
    """
    heat = np.maximum((features @ weights) * (1 if above else -1), 0)
    peak = float(heat.max())
    return heat / peak if peak > 1e-8 else None


def describe(score: float) -> dict:
    above = score > THRESHOLD
    return {
        "kind": KIND,
        "title": "Thyroid ultrasound",
        "score": round(score, 4),
        "threshold": THRESHOLD,
        "flagged": above,
        "outcome": "Above the cut-off" if above else "Not above the cut-off",
        "classes": [],
        "headline": f"The image model gave this scan a score of {score:.2f} on a scale from 0 to 1. "
        f"The cut-off is {THRESHOLD:.2f}.",
        "meaning": "The score is above the cut-off. The image looked more like the scans labelled "
        "malignant in the model's training set than the ones labelled benign."
        if above
        else "The score is not above the cut-off. The image looked more like the scans labelled "
        "benign in the model's training set than the ones labelled malignant.",
        "action": "This is not a finding of cancer. Show the scan and its radiology report to a "
        "doctor, who can decide whether anything further is needed."
        if above
        else "This does not rule out cancer. Keep any follow-up your doctor has advised, and rely "
        "on the radiology report rather than this score.",
        "heatmapNote": f"Warmer areas did more to {'raise' if above else 'lower'} the score. The "
        "heatmap is coarse and does not outline a nodule.",
        "model": MODEL_NAME,
        "modelVersion": MODEL_VERSION,
        "limitations": LIMITATIONS,
    }


def analyse_scan(data: bytes) -> dict:
    started = time.perf_counter()
    image = imaging.open_scan(data, "an ultrasound image")
    scorer, weights = _load()
    features, prediction = scorer(preprocess(image), training=False)
    score = float(np.asarray(prediction)[0, 0])
    if not np.isfinite(score):
        raise InvalidScan("The model could not produce a score for this image.")
    heat = class_activation(np.asarray(features)[0], weights, score > THRESHOLD)
    return imaging.build_reply(describe(score), image, heat, started)