"""The steps every notebook repeats: a fair comparison, the final test, SHAP values and saving for the website."""
import json
import sys
import urllib.request
import warnings
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import RepeatedStratifiedKFold, cross_validate

warnings.filterwarnings("ignore", message="IProgress not found")
import shap  # noqa: E402

SEED = 42
CUTOFF = 0.5
AI_SERVICE = Path(__file__).resolve().parents[1] / "ai-service"
sys.path.append(str(AI_SERVICE))

from app.services.shapley import explain  # noqa: E402  (the website's own explanation code)


def download(url, path):
    """Fetch a large data file the first time it is needed. Afterwards it stays in the data folder."""
    path = Path(path)
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        print("Downloading", url)
        unfinished = path.with_suffix(".part")
        urllib.request.urlretrieve(url, unfinished)
        unfinished.rename(path)
    return path


def compare(models, X, y, repeats=4):
    """Train every model on 4/5 of the people and score it on the other 1/5, for every fifth, `repeats` times over."""
    rounds = RepeatedStratifiedKFold(n_splits=5, n_repeats=repeats, random_state=SEED)
    measures = {"AUC": "roc_auc", "accuracy": "accuracy", "balanced accuracy": "balanced_accuracy"}
    table, auc = {}, {}
    for name, model in models.items():
        scores = cross_validate(model, X, y, cv=rounds, scoring=measures)
        table[name] = {m: scores[f"test_{m}"].mean() for m in measures}
        auc[name] = scores["test_AUC"]
    return pd.DataFrame(table).T.sort_values("AUC", ascending=False).round(3), auc


def push(model, X, questions):
    """How many points the average result changes when one answer goes from low to high and the rest stay the same."""
    changes = {}
    for i, question in enumerate(questions):
        known = X[~np.isnan(X[:, i]), i]
        low, high = (0, 1) if set(np.unique(known)) <= {0, 1} else np.quantile(known, [0.1, 0.9], method="nearest")
        before, after = X.copy(), X.copy()
        before[:, i], after[:, i] = low, high
        changes[question] = float((model.predict_proba(after)[:, 1] - model.predict_proba(before)[:, 1]).mean() * 100)
    return changes


def score_people(truth, score):
    """How often the model is right, in numbers anyone can check by counting."""
    truth, said = np.asarray(truth) == 1, np.asarray(score) >= CUTOFF
    return {
        "people": len(truth), "correct": int((truth == said).sum()), "accuracy": round(float((truth == said).mean()), 4),
        "with": int(truth.sum()), "found": int((said & truth).sum()),
        "without": int((~truth).sum()), "cleared": int((~said & ~truth).sum()),
        "auc": round(float(roc_auc_score(truth, score)), 4),
    }


def repeat_test(model, X, y, repeats=20):
    """Repeat the whole test with other people held back, to see whether one test result was lucky."""
    rounds = RepeatedStratifiedKFold(n_splits=5, n_repeats=repeats, random_state=SEED + 1)
    rows = []
    for train, test in rounds.split(X, y):
        score = clone(model).fit(X[train], y[train]).predict_proba(X[test])[:, 1]
        result = score_people(y[test], score)
        rows.append({"accuracy": result["accuracy"], "found": result["found"] / result["with"],
                     "cleared": result["cleared"] / result["without"], "AUC": result["auc"]})
    return pd.DataFrame(rows)


def labelled(names, words, row):
    """Labels for one person's chart, such as 'Diabetes: yes' or 'Age: 67'."""
    text = lambda q, v: "skipped" if np.isnan(v) else words[q][int(v)] if q in words else f"{v:.4g}"
    return [f"{name}: {text(q, v)}" for (q, name), v in zip(names.items(), row)]


def shap_values(predict, people, background):
    """Average result, and how much each answer of each person moves the result away from it (SHAP library)."""
    answers = people.shape[1]
    crowd = shap.maskers.Independent(background, max_samples=len(background))
    if answers <= 10:
        values = shap.Explainer(predict, crowd, algorithm="exact")(people, silent=True)
    else:  # too many combinations to try them all, so 50 random orders are used
        values = shap.Explainer(predict, crowd, algorithm="permutation", seed=SEED)(people, max_evals=50 * (2 * answers + 1), silent=True)
    return float(values.base_values[0]), values.values


def website_agrees(predict, people, background, values):
    """The website explains results with its own short code. Largest difference from the SHAP library, in points."""
    own = np.array([explain(predict, person, background)[1] for person in people])
    return np.abs(own - values).max() * 100


def save_for_website(name, model, card, questions, X_train, X_test, y_test, background, influence):
    """Write the trained model and a card that describes it. The website reads both."""
    folder = AI_SERVICE / "models" / "checks"
    folder.mkdir(parents=True, exist_ok=True)
    score = model.predict_proba(X_test)[:, 1]
    right = (score >= CUTOFF) == (y_test == 1)
    samples = []
    for has_it in (1, 0):
        for i in np.flatnonzero(right & (y_test == has_it))[:3]:
            answers = {q: None if np.isnan(v) else round(float(v), 4) for q, v in zip(questions, X_test[i])}
            samples.append({"hasCondition": bool(has_it), "score": round(float(score[i]), 4), "answers": answers})
    joblib.dump({"model": model, "people": background}, folder / f"{name}.joblib", compress=3)
    ranges = {q: [round(float(v), 4) for v in (np.nanmin(X_train[:, i]), np.nanmax(X_train[:, i]))] for i, q in enumerate(questions)}
    card = {"id": name, **card, "trainedOn": len(X_train), "questions": questions, "ranges": ranges, "cutoff": CUTOFF,
            "influence": {q: round(float(v) * 100, 1) for q, v in zip(questions, influence)}, "samples": samples}
    (folder / f"{name}.json").write_text(json.dumps(card, indent=2) + "\n", encoding="utf-8")
    size = (folder / f"{name}.joblib").stat().st_size / 1024
    print(f"Saved {name}.joblib ({size:.0f} KB) and {name}.json with {len(samples)} sample people.")
