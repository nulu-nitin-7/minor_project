"""Which answers moved a result, and by how much (Shapley values).

Start from the average person in the study. Swap in this person's answers one at a
time and credit each answer with the change it makes, averaged over every order in
which the answers can be swapped in. The credits always add up to the gap between
the average result and this person's result.

With up to 10 answers every mix is tried, so the values are exact. With more there
are too many orders, and a few hundred of them give a close estimate.

It works with any model, because it only asks the model for results. The training
notebooks use this same file and compare it with the `shap` library.
"""
from __future__ import annotations

from math import comb
from typing import Callable

import numpy as np

EXACT_UP_TO = 10
ROUNDS = 100

Predict = Callable[[np.ndarray], np.ndarray]


def explain(predict: Predict, person: np.ndarray, people: np.ndarray) -> tuple[float, np.ndarray]:
    """Return the average result of `people`, and the change each answer of `person` makes.

    `predict` takes rows of answers and gives one number per row.
    """
    person, people = np.asarray(person, float), np.asarray(people, float)
    method = _every_mix if len(person) <= EXACT_UP_TO else _many_orders
    return float(predict(people).mean()), method(predict, person, people)


def _average_results(predict: Predict, swapped: np.ndarray, person: np.ndarray, people: np.ndarray) -> np.ndarray:
    """Average result when the `swapped` answers are this person's and the rest are other people's."""
    rows = np.where(swapped[..., None, :], person, people)
    return predict(rows.reshape(-1, len(person))).reshape(rows.shape[:-1]).mean(axis=-1)


def _every_mix(predict: Predict, person: np.ndarray, people: np.ndarray) -> np.ndarray:
    count = len(person)
    mixes = np.arange(2**count)
    swapped = (mixes[:, None] >> np.arange(count)) & 1 == 1
    results = _average_results(predict, swapped, person, people)
    share = 1 / (count * np.array([comb(count - 1, k) for k in range(count)]))
    change = np.zeros(count)
    for i in range(count):
        before = mixes[~swapped[:, i]]
        change[i] = share[swapped[before].sum(axis=1)] @ (results[before + 2**i] - results[before])
    return change


def _many_orders(predict: Predict, person: np.ndarray, people: np.ndarray) -> np.ndarray:
    count = len(person)
    dice = np.random.default_rng(0)
    # Every order is also walked backwards, which makes the estimate much steadier.
    orders = np.array([o for _ in range(ROUNDS) for way in [dice.permutation(count)] for o in (way, way[::-1])])
    # Step k of an order: its first k answers are this person's.
    place = np.argsort(orders, axis=1)
    swapped = place[:, None, :] < np.arange(count + 1)[None, :, None]
    # Many orders pass through the same mix, so each different mix is scored once.
    mixes, which = np.unique(swapped.reshape(-1, count), axis=0, return_inverse=True)
    results = _average_results(predict, mixes, person, people)[which].reshape(swapped.shape[:2])
    gains = np.diff(results, axis=1)
    return np.take_along_axis(gains, place, axis=1).mean(axis=0)
