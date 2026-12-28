"""The health checks: a trained model turns answers into a score, and every answer gets its share of it.

Each model comes with a card (models/checks/<id>.json) that says how it was trained
and how often it was right. Both are written by the notebooks in ../model-training.
Nothing is stored here: answers come in, a result goes out.
"""
from __future__ import annotations

import importlib.util
import json
import logging
import threading
from functools import lru_cache
from typing import Any

import numpy as np

from ..data.health_checks import CHECKS, GROUPS, Check, Question
from .imaging import MODELS_DIR
from .shapley import explain

logger = logging.getLogger("healthbuddy.ai.checks")

CHECKS_DIR = MODELS_DIR / "checks"
# Largest difference allowed between a sample person's score now and in the notebook.
TOLERANCE = 0.002

_lock = threading.Lock()
_models: dict[str, tuple[Any, np.ndarray]] = {}


class InvalidAnswers(Exception):
    """The answers cannot be scored. The message says what to change."""


class CheckUnavailable(Exception):
    """scikit-learn or the model file is missing, or the model no longer computes what it should."""


@lru_cache
def card(check_id: str) -> dict:
    return json.loads((CHECKS_DIR / f"{check_id}.json").read_text(encoding="utf-8"))


def status(check_id: str) -> dict:
    """Capability report for /health. Never imports scikit-learn."""
    reason = None
    if importlib.util.find_spec("sklearn") is None:
        reason = "scikit-learn is not installed (pip install -r requirements.txt)"
    elif not all((CHECKS_DIR / f"{check_id}{ending}").is_file() for ending in (".joblib", ".json")):
        reason = "The model file is missing"
    return {"available": reason is None, "reason": reason}


def _load(check_id: str) -> tuple[Any, np.ndarray]:
    """The model, and 100 people from the study to compare a person with."""
    with _lock:
        if check_id not in _models:
            state = status(check_id)
            if not state["available"]:
                raise CheckUnavailable(f"This check is not available on this server. {state['reason']}.")
            try:
                import joblib

                saved = joblib.load(CHECKS_DIR / f"{check_id}.joblib")
                model, people = saved["model"], saved["people"]
                samples = card(check_id)["samples"]
                rows = np.array([[np.nan if v is None else v for v in s["answers"].values()] for s in samples], float)
                gap = np.abs(model.predict_proba(rows)[:, 1] - [s["score"] for s in samples]).max()
            except Exception as exc:
                logger.exception("Could not load the %s model", check_id)
                raise CheckUnavailable("This check is not available: its model could not be loaded.") from exc
            if gap > TOLERANCE:
                logger.error("%s self-check failed: a sample person is off by %.4f", check_id, gap)
                raise CheckUnavailable("This check is switched off: its model failed the self-check. Reinstall requirements.txt.")
            _models[check_id] = (model, people)
        return _models[check_id]


def catalogue() -> list[dict]:
    """Everything the website needs to draw the checks: questions, sample people and measured accuracy."""
    return [_describe(check) for check in CHECKS.values()]


def _describe(check: Check) -> dict:
    state = status(check.id)
    about = card(check.id) if (CHECKS_DIR / f"{check.id}.json").is_file() else {}
    names = {q.key: q.name for q in check.questions}
    influence = sorted(about.get("influence", {}).items(), key=lambda item: -item[1])
    return {
        "id": check.id,
        "title": check.title,
        "group": check.group,
        "groupTitle": GROUPS[check.group],
        "summary": check.summary,
        "intro": check.intro,
        "support": check.support,
        "truth": {"had": check.had, "hadNot": check.had_not},
        "available": state["available"],
        "reason": state["reason"],
        "sections": [{"title": title, "questions": [_question(q) for q in questions]} for title, questions in check.sections],
        "samples": about.get("samples", []),
        "model": {
            "algorithm": about.get("algorithm"),
            "source": about.get("source"),
            "trainedOn": about.get("trainedOn"),
            "accuracy": about.get("repeated", {}).get("accuracy"),
            "rounds": about.get("repeated", {}).get("rounds"),
            "test": about.get("test"),
        },
        "influence": [{"key": key, "name": names[key], "points": points} for key, points in influence],
    }


def _question(q: Question) -> dict:
    return {
        "key": q.key,
        "name": q.name,
        "ask": q.ask,
        "help": q.help,
        "options": [{"value": value, "label": label} for value, label, _ in q.options],
        "unit": q.unit,
        "low": q.low,
        "high": q.high,
        "step": q.step,
        "lab": q.lab,
        "profile": q.profile,
    }


def _read(check: Check, answers: dict[str, float | None]) -> np.ndarray:
    """The answers in the order the model expects, with NaN for the skipped ones."""
    questions = check.questions
    unknown = set(answers) - {q.key for q in questions}
    if unknown:
        raise InvalidAnswers(f"This check has no question called {', '.join(sorted(unknown))}.")
    for q in questions:
        value = answers.get(q.key)
        if value is None:
            continue
        if q.options:
            if value not in [option[0] for option in q.options]:
                raise InvalidAnswers(f"{q.name}: choose one of the answers.")
        elif not q.low <= value <= q.high:
            raise InvalidAnswers(f"{q.name} must be between {q.low:g} and {q.high:g}{' ' + q.unit if q.unit else ''}.")
    given = sum(answers.get(q.key) is not None for q in questions)
    needed = -(-len(questions) // 2)
    if given < needed:
        raise InvalidAnswers(f"Please answer at least {needed} of the {len(questions)} questions. You answered {given}.")
    order = card(check.id)["questions"]
    return np.array([np.nan if answers.get(key) is None else answers[key] for key in order], float)


def _in_words(q: Question, value: float) -> str:
    if np.isnan(value):
        return "skipped"
    if q.options:
        return next(words for number, _, words in q.options if number == value)
    return f"{value:g} {q.unit}".strip()


def run(check_id: str, answers: dict[str, float | None]) -> dict:
    """Score one person and say which answers raised or lowered the score."""
    check = CHECKS[check_id]
    model, people = _load(check_id)
    person = _read(check, answers)
    about = card(check_id)
    questions = {q.key: q for q in check.questions}

    def predict(rows: np.ndarray) -> np.ndarray:
        return model.predict_proba(rows)[:, 1]

    score = float(predict(person[None])[0])
    average, changes = explain(predict, person, people)
    above = score >= about["cutoff"]
    outside = [
        f"{questions[key].name} ({low:g} to {high:g})"
        for key, value in zip(about["questions"], person)
        for low, high in [about["ranges"][key]]
        if not questions[key].options and (value < low or value > high)
    ]
    reasons = [
        {"key": key, "name": questions[key].name, "answer": _in_words(questions[key], value), "points": round(change * 100, 1)}
        for key, value, change in zip(about["questions"], person, changes)
    ]
    urgent = any((answers.get(key) or 0) >= limit for key, limit in check.urgent.items())
    return {
        "id": check.id,
        "title": check.title,
        # From 0 to 100. A pattern score, not a chance of being ill.
        "score": round(score * 100, 1),
        "cutoff": round(about["cutoff"] * 100),
        "above": above,
        "headline": check.above if above else check.below,
        "next": check.next_above if above else check.next_below,
        "average": round(average * 100, 1),
        "reasons": sorted(reasons, key=lambda reason: -abs(reason["points"])),
        "note": check.note,
        "outside": outside,
        "skipped": [questions[key].name for key, value in zip(about["questions"], person) if np.isnan(value)],
        "support": "urgent" if urgent else "offer" if check.support else "none",
    }
