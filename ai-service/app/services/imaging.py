"""What every scan model shares: input checks, the heatmap picture and the reply shape.

TensorFlow is optional and heavy, so nothing here imports it. Each model module
loads it on the first scan. Without it the rest of the service works as before.
"""
from __future__ import annotations

import base64
import importlib.util
import io
import logging
import os
import time
from pathlib import Path
from typing import Any, Callable

import numpy as np
from PIL import Image

from .vision import load_image

logger = logging.getLogger("healthbuddy.ai.imaging")

MODELS_DIR = Path(__file__).resolve().parents[2] / "models"
MIN_SIDE = 64
MAX_OVERLAY_SIDE = 1024

# Limits for the "is this even a scan?" check. An ultrasound or MRI is a mostly
# dark, mostly grey picture. Measured per pixel on a 0-255 scale.
COLOUR_SPREAD = 40
MAX_COLOURED_FRACTION = 0.35
MAX_MEAN_BRIGHTNESS = 170
MIN_CONTRAST = 5


class InvalidScan(Exception):
    """The file was received but is not an image this model should score."""


class ScanUnavailable(Exception):
    """The optional imaging dependencies or the model file are missing or faulty."""


def model_status(name: str, path: Path) -> dict:
    """Capability report for /health. Never imports TensorFlow."""
    reason = None
    if importlib.util.find_spec("tensorflow") is None:
        reason = "TensorFlow is not installed (pip install -r requirements-imaging.txt)"
    elif not path.is_file():
        reason = "The model file is missing"
    return {"available": reason is None, "model": name, "reason": reason}


def self_check_input(size: int) -> np.ndarray:
    """A fixed, generated pattern. No randomness, so every platform gets the same one."""
    y, x = np.mgrid[0:size, 0:size] / float(size)
    grey = 0.25 + 0.15 * np.sin(23 * x + 5 * y) * np.cos(17 * y)
    grey[((x - 0.5) / 0.2) ** 2 + ((y - 0.45) / 0.12) ** 2 < 1] *= 0.3
    return np.repeat(grey[None, ..., None], 3, axis=3).astype("float32")


def load_keras_model(status: dict, path: Path, custom_objects: dict) -> Any:
    if not status["available"]:
        raise ScanUnavailable(f"Scan analysis is not available on this server. {status['reason']}.")
    os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "3")
    os.environ.setdefault("TF_ENABLE_ONEDNN_OPTS", "0")
    try:
        import keras

        return keras.models.load_model(path, custom_objects=custom_objects, compile=False)
    except Exception as exc:
        logger.exception("Could not load %s", path.name)
        raise ScanUnavailable(
            "Scan analysis is not available: the image model could not be loaded."
        ) from exc


def require_expected(name: str, actual: np.ndarray, expected: Any, tolerance: float) -> None:
    """Refuse a model that loads but no longer computes what it should."""
    if np.abs(np.asarray(actual) - np.asarray(expected)).max() <= tolerance:
        return
    logger.error("%s self-check failed: got %s, expected %s", name, actual, expected)
    raise ScanUnavailable(
        "Scan analysis is switched off on this server: the image model failed its accuracy "
        "self-check. Reinstall requirements-imaging.txt."
    )


def open_scan(data: bytes, scan_name: str, brightest: float = MAX_MEAN_BRIGHTNESS) -> Image.Image:
    """Decode the upload and refuse pictures that are clearly not a scan."""
    try:
        image = load_image(data).convert("RGB")
    except Exception as exc:
        raise InvalidScan(
            "This file could not be opened as an image. Upload the scan as a JPEG, PNG, WebP or "
            "TIFF; PDFs are not supported for scan analysis."
        ) from exc

    if min(image.size) < MIN_SIDE:
        raise InvalidScan("This image is too small to analyse. Upload the original scan image.")

    sample = np.asarray(image.resize((224, 224)), dtype=np.int16)
    coloured = float(((sample.max(axis=2) - sample.min(axis=2)) > COLOUR_SPREAD).mean())
    if (
        coloured > MAX_COLOURED_FRACTION
        or sample.mean() > brightest
        or sample.std() < MIN_CONTRAST
    ):
        raise InvalidScan(
            f"This does not look like {scan_name}, so it was not scored. If it is a lab report "
            "or another document, change the record type and analyse it again."
        )
    return image


def render_overlay(image: Image.Image, heat: np.ndarray) -> bytes:
    """Blend the heatmap over the scan. Areas with no influence stay untouched."""
    base = image.copy()
    base.thumbnail((MAX_OVERLAY_SIDE, MAX_OVERLAY_SIDE))
    big = Image.fromarray(heat.astype("float32")).resize(base.size, Image.BILINEAR)
    h = np.clip(np.asarray(big), 0, 1)[..., None]
    # Blue -> green -> red, the usual heatmap colours.
    colour = np.clip(1.5 - np.abs(4 * h - np.array([3.0, 2.0, 1.0])), 0, 1) * 255
    alpha = 0.55 * h
    blended = np.asarray(base, dtype="float32") * (1 - alpha) + colour * alpha
    out = io.BytesIO()
    Image.fromarray(blended.astype("uint8")).save(out, format="PNG")
    return out.getvalue()


def build_reply(result: dict, image: Image.Image, heat: np.ndarray | None, started: float) -> dict:
    limits = "\n".join(f"- {item}" for item in result["limitations"])
    overlay = render_overlay(image, heat) if heat is not None else None
    return {
        "success": True,
        "result": result,
        "heatmapPng": base64.b64encode(overlay).decode("ascii") if overlay else None,
        "summary": (
            f"{result['headline']}\n{result['meaning']}\n{result['action']}\n"
            f"Limits of this model:\n{limits}"
        ),
        "processingMs": round((time.perf_counter() - started) * 1000),
    }


Analyser = Callable[[bytes], dict]