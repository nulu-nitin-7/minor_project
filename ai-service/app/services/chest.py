"""Chest X-ray scoring, with a network trained for this project on X-rays of children.

The training, the test and the numbers on the card are in
../model-training/04-chest-x-ray.ipynb. The network was trained on children only,
which is why every text here says so.
"""
from __future__ import annotations

import json
import threading
import time
from functools import lru_cache

import numpy as np
from PIL import Image

from . import imaging
from .imaging import InvalidScan
from .thyroid import class_activation

KIND = "CHEST_XRAY"
MODEL_PATH = imaging.MODELS_DIR / "chest_xray_model.keras"
CARD_PATH = MODEL_PATH.with_suffix(".json")
MODEL_NAME = "EfficientNetB0"
MODEL_VERSION = "1.0"
INPUT_SIDE = 224
# X-rays can be much brighter than ultrasound: the brightest training picture has
# a mean of 225 out of 255. The check below sorts out white pages.
MAX_BRIGHTNESS = 235
SCORE_TOLERANCE = 0.01
DISTANCE_TOLERANCE = 0.05

_lock = threading.Lock()
_loaded: tuple | None = None


@lru_cache
def card() -> dict:
    """Written by the notebook: measured accuracy, cut-off and the answers to the self-check."""
    return json.loads(CARD_PATH.read_text(encoding="utf-8"))


def status() -> dict:
    state = imaging.model_status(f"{MODEL_NAME} {MODEL_VERSION}", MODEL_PATH)
    if state["available"] and not CARD_PATH.is_file():
        state.update(available=False, reason="The model's card is missing")
    if state["available"]:
        state["test"] = card()["test"]  # how often it was right, shown on the website
    return state


def _load() -> tuple:
    """Return (model giving feature maps, score and directions, weights of the final layer)."""
    global _loaded
    with _lock:
        if _loaded is None:
            model = imaging.load_keras_model(status(), MODEL_PATH, {})
            _, score, directions = model(imaging.self_check_input(INPUT_SIDE) * 255, training=False)
            expected = card()["selfCheck"]
            imaging.require_expected(MODEL_NAME, np.asarray(score)[0, 0], expected["score"], SCORE_TOLERANCE)
            imaging.require_expected(MODEL_NAME, _distance(directions), expected["distance"], DISTANCE_TOLERANCE)
            _loaded = (model, np.asarray(model.get_layer("pneumonia").get_weights()[0])[:, 0])
        return _loaded


def _distance(directions) -> float:
    """How far this picture is from ordinary chest X-rays. 1 is typical, other scans start above 3."""
    return float(np.linalg.norm(np.asarray(directions)[0]))


def middle_square(size: tuple[int, int]) -> tuple[int, int, int, int]:
    width, height = size
    side = min(size)
    left, top = (width - side) // 2, (height - side) // 2
    return left, top, left + side, top + side


def preprocess(image: Image.Image) -> np.ndarray:
    """Match training: grey, the middle square, 224 x 224. The network scales the values itself."""
    square = image.convert("L").crop(middle_square(image.size)).resize((INPUT_SIDE, INPUT_SIDE), Image.BICUBIC)
    return np.repeat(np.asarray(square, dtype="float32")[None, ..., None], 3, axis=3)


def place(heat: np.ndarray, size: tuple[int, int]) -> np.ndarray:
    """The network only saw the middle square, so put its heat back there in the whole picture."""
    box = middle_square(size)
    side = box[2] - box[0]
    whole = Image.new("F", size, 0)
    whole.paste(Image.fromarray(heat.astype("float32")).resize((side, side), Image.BILINEAR), box)
    return np.asarray(whole)


def describe(score: float) -> dict:
    test = card()["test"]
    cutoff = card()["cutoff"]
    above = score >= cutoff
    return {
        "kind": KIND,
        "title": "Chest X-ray",
        "score": round(score, 4),
        "threshold": cutoff,
        "flagged": above,
        "outcome": "Above the cut-off" if above else "Not above the cut-off",
        "classes": [],
        "headline": f"The image model gave this X-ray a score of {score:.2f} on a scale from 0 to 1. "
        f"The cut-off is {cutoff:.2f}.",
        "meaning": "The score is above the cut-off. The picture looked more like the children's X-rays "
        "with pneumonia in the model's training set than the normal ones."
        if above
        else "The score is not above the cut-off. The picture looked more like the normal children's "
        "X-rays in the model's training set than the ones with pneumonia.",
        "action": "This is not a finding of pneumonia. Show the X-ray to a doctor soon. Trouble "
        "breathing or blue lips are an emergency: get help at once."
        if above
        else "This does not rule out pneumonia. With a fever, a cough that gets worse or trouble "
        "breathing, see a doctor whatever this score says.",
        "heatmapNote": f"Warmer areas did more to {'raise' if above else 'lower'} the score. The "
        "heatmap is coarse and does not outline an infection.",
        "model": MODEL_NAME,
        "modelVersion": MODEL_VERSION,
        "limitations": [
            "It was trained on X-rays of children only. Do not use it for adults.",
            f"In the final test it was right for {test['correct']} of {test['people']} X-rays. It found "
            f"{test['found']} of {test['with']} with pneumonia and wrongly flagged "
            f"{test['without'] - test['cleared']} of {test['without']} normal ones.",
            "It only knows normal lungs and pneumonia, and gives no warning about other lung diseases.",
            "It has not been clinically validated.",
        ],
    }


def analyse_scan(data: bytes) -> dict:
    started = time.perf_counter()
    image = imaging.open_scan(data, "a chest X-ray", brightest=MAX_BRIGHTNESS)
    model, weights = _load()
    maps, prediction, directions = model(preprocess(image), training=False)
    score, distance = float(np.asarray(prediction)[0, 0]), _distance(directions)
    if not np.isfinite([score, distance]).all():
        raise InvalidScan("The model could not produce a score for this image.")
    if distance > card()["farthest"]:
        raise InvalidScan(
            "This does not look like a chest X-ray, or the picture is too blurred, so it was not "
            "scored. Upload the X-ray picture itself, taken from the front, without a frame around it."
        )
    heat = class_activation(np.asarray(maps)[0], weights, score >= card()["cutoff"])
    return imaging.build_reply(describe(score), image, None if heat is None else place(heat, image.size), started)
