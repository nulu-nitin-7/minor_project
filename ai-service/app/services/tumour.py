"""Brain MRI and breast ultrasound scoring with the TrigConv image model.

One network with five categories covers both body parts. The patient says which
kind of scan it is, so an answer from the other body part means the picture does
not fit, and the scan is refused instead of being given a misleading result.
"""
from __future__ import annotations

import threading
import time
from dataclasses import dataclass

import numpy as np
from PIL import Image

from . import imaging
from .imaging import InvalidScan

MODEL_PATH = imaging.MODELS_DIR / "brain_breast_model.keras"
MODEL_NAME = "TrigConv CNN"
MODEL_VERSION = "1.0"
INPUT_SIDE = 128
# Output order of the network: the training labels sorted alphabetically,
# capitals first ("No tumor", "Tumor", "benign", "malignant", "normal").


@dataclass(frozen=True)
class Scan:
    kind: str
    title: str
    noun: str
    # label shown -> position in the network's output
    classes: dict[str, int]
    flagged: str
    meaning: dict[str, str]
    concern: str
    accuracy: str


BRAIN = Scan(
    kind="BRAIN_MRI",
    title="Brain MRI",
    noun="a brain MRI image",
    classes={"Tumour": 1, "No tumour": 0},
    flagged="Tumour",
    meaning={
        "Tumour": "The image looked most like the brain scans labelled tumour in the model's training set.",
        "No tumour": "The image looked most like the brain scans labelled no tumour in the model's training set.",
    },
    concern="a tumour",
    accuracy="On 253 brain MRI images from a different public collection it missed 63 of 155 tumours "
    "(about 4 in 10). It wrongly flagged 1 of 98 scans without a tumour.",
)
BREAST = Scan(
    kind="BREAST_ULTRASOUND",
    title="Breast ultrasound",
    noun="a breast ultrasound image",
    classes={"Malignant": 3, "Benign": 2, "Normal": 4},
    flagged="Malignant",
    meaning={
        "Malignant": "The image looked most like the breast scans labelled malignant in the model's training set.",
        "Benign": "The image looked most like the breast scans labelled benign in the model's training set. "
        "Those scans do show a lump, one that was judged not to be cancer.",
        "Normal": "The image looked most like the breast scans labelled normal in the model's training set.",
    },
    concern="cancer",
    accuracy="On breast scans from outside its training source it missed 211 of 248 malignant ones "
    "(more than 8 in 10). A result other than malignant tells you nothing about whether cancer is present.",
)
SCANS = {scan.kind: scan for scan in (BRAIN, BREAST)}

# Outputs for the generated test pattern, identical on Keras 3.10 to 3.16.0. Checked
# at every load, so a future release that computes something else is noticed.
SELF_CHECK_OUTPUT = [0.0035, 0.0005, 0.9798, 0.0157, 0.0005]
SELF_CHECK_TOLERANCE = 0.005

_lock = threading.Lock()
_loaded: tuple | None = None


def status() -> dict:
    return imaging.model_status(f"{MODEL_NAME} {MODEL_VERSION}", MODEL_PATH)


def _load() -> tuple:
    """Return (image -> feature maps, feature maps -> raw class values)."""
    global _loaded
    with _lock:
        if _loaded is None:
            state = status()
            custom = {}
            if state["available"]:
                from .tumour_layers import CUSTOM_OBJECTS as custom
            model = imaging.load_keras_model(state, MODEL_PATH, custom)
            import keras

            last_conv = [i for i, x in enumerate(model.layers) if isinstance(x, keras.layers.Conv2D)][-1]
            features = keras.Model(model.inputs[0], model.layers[last_conv].output)
            head = model.layers[last_conv + 1 :]
            # Work with the values before softmax: once a class nears 100% the
            # softmax gradient vanishes and the heatmap would be empty.
            head[-1].activation = keras.activations.linear

            def classify(maps):
                for layer in head:
                    maps = layer(maps)
                return maps

            loaded = (features, classify)
            check = _probabilities(classify(features(imaging.self_check_input(INPUT_SIDE))))
            imaging.require_expected(MODEL_NAME, check, SELF_CHECK_OUTPUT, SELF_CHECK_TOLERANCE)
            _loaded = loaded
        return _loaded


def _probabilities(values) -> np.ndarray:
    v = np.asarray(values, dtype="float64")[0]
    e = np.exp(v - v.max())
    return e / e.sum()


def preprocess(image: Image.Image) -> np.ndarray:
    """Match training: OpenCV's bilinear resize (no smoothing), then scale to 0-1.

    Pillow's bilinear filter averages when shrinking, which the model never saw,
    so the resize is written out here instead of adding OpenCV for one call.
    """
    source = np.asarray(image, dtype="float32")

    def axis(length: int):
        at = np.clip((np.arange(INPUT_SIDE) + 0.5) * length / INPUT_SIDE - 0.5, 0, length - 1)
        low = np.minimum(at.astype(int), length - 2)
        return low, (at - low).astype("float32")

    (y, fy), (x, fx) = axis(source.shape[0]), axis(source.shape[1])
    fy, fx = fy[:, None, None], fx[None, :, None]
    top = source[y][:, x] * (1 - fx) + source[y][:, x + 1] * fx
    bottom = source[y + 1][:, x] * (1 - fx) + source[y + 1][:, x + 1] * fx
    return (np.rint(top * (1 - fy) + bottom * fy) / 255.0)[None].astype("float32")


def score_image(image: Image.Image) -> tuple[np.ndarray, np.ndarray | None]:
    """Return (five class probabilities, Grad-CAM heatmap for the top class)."""
    import tensorflow as tf

    features, classify = _load()
    maps = tf.convert_to_tensor(features(preprocess(image)))
    with tf.GradientTape() as tape:
        tape.watch(maps)
        values = classify(maps)
        top = values[:, int(np.argmax(values[0]))]
    pooled = tf.reduce_mean(tape.gradient(top, maps), axis=(0, 1, 2)).numpy()
    heat = np.maximum(maps[0].numpy() @ pooled, 0)
    peak = float(heat.max())
    return _probabilities(values), (heat / peak if peak > 1e-8 else None)


def describe(scan: Scan, probabilities: np.ndarray) -> dict:
    if not np.isfinite(probabilities).all():
        raise InvalidScan("The model could not produce a score for this image.")
    if int(np.argmax(probabilities)) not in scan.classes.values():
        raise InvalidScan(
            f"The model did not recognise this as {scan.noun}, so no result is given. Check that "
            "the record type matches the scan."
        )
    classes = [
        {"label": label, "score": round(float(probabilities[i]), 4)} for label, i in scan.classes.items()
    ]
    label = max(scan.classes, key=lambda name: probabilities[scan.classes[name]])
    flagged = label == scan.flagged
    score = float(probabilities[scan.classes[scan.flagged]])
    return {
        "kind": scan.kind,
        "title": scan.title,
        "score": round(score, 4),
        "threshold": None,
        "flagged": flagged,
        "outcome": f"Closest match: {label.lower()}",
        "classes": classes,
        "headline": f"The image model's closest match for this scan was \"{label.lower()}\".",
        "meaning": scan.meaning[label],
        "action": f"This is not a finding of {scan.concern}. Show the scan and its radiology report "
        "to a doctor, who can decide whether anything further is needed."
        if flagged
        else f"This does not rule out {scan.concern}. Keep any follow-up your doctor has advised, and "
        "rely on the radiology report rather than this result.",
        "heatmapNote": "Warmer areas did more to produce the closest match. The heatmap is scattered "
        "and does not outline a tumour or lump.",
        "model": MODEL_NAME,
        "modelVersion": MODEL_VERSION,
        "limitations": [
            scan.accuracy,
            "It can give a confident answer that is wrong, and it cannot tell whether a scan is good "
            "enough to judge.",
            "It has not been clinically validated.",
        ],
    }


def analyse_scan(kind: str, data: bytes) -> dict:
    started = time.perf_counter()
    scan = SCANS[kind]
    image = imaging.open_scan(data, scan.noun)
    probabilities, heat = score_image(image)
    return imaging.build_reply(describe(scan, probabilities), image, heat, started)