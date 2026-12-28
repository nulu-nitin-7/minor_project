"""Tests for the health checks: the questions, the scores and the reasons behind them.

The sample people come from the public study data each model was tested on. They
are stored on the model's card, together with the score they got in the notebook.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fastapi.testclient import TestClient  # noqa: E402

from app.data.health_checks import CHECKS  # noqa: E402
from app.main import app  # noqa: E402
from app.services import checks  # noqa: E402

client = TestClient(app)
EACH_CHECK = pytest.mark.parametrize("check_id", CHECKS)


def run(check_id: str, answers: dict):
    return client.post(f"/api/checks/{check_id}", json={"answers": answers})


def sample(check_id: str, number: int = 0) -> dict:
    return dict(checks.card(check_id)["samples"][number]["answers"])


@pytest.fixture(scope="module")
def catalogue() -> dict[str, dict]:
    response = client.get("/api/checks")
    assert response.status_code == 200, response.text
    return {check["id"]: check for check in response.json()["checks"]}


# --- What the website shows ---------------------------------------------------

@EACH_CHECK
def test_the_form_asks_exactly_what_the_model_was_trained_on(check_id):
    assert {q.key for q in CHECKS[check_id].questions} == set(checks.card(check_id)["questions"])


@EACH_CHECK
def test_every_answer_from_the_study_fits_the_form(check_id):
    for question in CHECKS[check_id].questions:
        low, high = checks.card(check_id)["ranges"][question.key]
        if question.options:
            values = [value for value, _, _ in question.options]
            assert values == sorted(set(values)) and min(values) <= low and high <= max(values), question.key
        else:
            assert question.low <= low and high <= question.high, (question.key, low, high)


@EACH_CHECK
def test_the_list_holds_everything_a_page_needs(catalogue, check_id):
    check = catalogue[check_id]
    assert check["available"], check["reason"]
    assert len(check["samples"]) >= 5
    assert {person["hasCondition"] for person in check["samples"]} == {True, False}
    model = check["model"]
    assert model["algorithm"] and model["source"]["link"].startswith("https://") and model["trainedOn"] > 0
    assert 0.5 < model["accuracy"] <= 1 and model["test"]["correct"] <= model["test"]["people"]
    assert [q["key"] for s in check["sections"] for q in s["questions"]] == [q.key for q in CHECKS[check_id].questions]
    points = [item["points"] for item in check["influence"]]
    assert points == sorted(points, reverse=True) and len(points) == len(CHECKS[check_id].questions)


# --- Scores and reasons -------------------------------------------------------

@EACH_CHECK
def test_sample_people_score_as_in_the_notebook_and_the_reasons_add_up(check_id):
    for number, person in enumerate(checks.card(check_id)["samples"]):
        response = run(check_id, person["answers"])
        assert response.status_code == 200, response.text
        result = response.json()["result"]
        assert result["score"] == pytest.approx(person["score"] * 100, abs=0.3), number
        assert result["above"] == person["hasCondition"], number
        assert len(result["reasons"]) == len(person["answers"])
        total = result["average"] + sum(reason["points"] for reason in result["reasons"])
        assert total == pytest.approx(result["score"], abs=0.05 * (len(result["reasons"]) + 2)), number


def test_the_same_answers_always_give_the_same_result():
    assert run("heart", sample("heart")).json() == run("heart", sample("heart")).json()


def test_a_worse_kidney_value_raises_the_score_and_is_named_as_a_reason():
    healthy = next(s for s in checks.card("kidney")["samples"] if not s["hasCondition"])["answers"]
    before = run("kidney", healthy).json()["result"]
    after = run("kidney", {**healthy, "sc": 9.0}).json()["result"]
    assert after["score"] > before["score"]
    creatinine = next(reason for reason in after["reasons"] if reason["key"] == "sc")
    assert creatinine["answer"] == "9 mg/dL" and creatinine["points"] > 0


# --- Skipped and impossible answers -------------------------------------------

@EACH_CHECK
def test_half_of_the_questions_are_enough_but_fewer_are_not(check_id):
    answers = {key: value for key, value in sample(check_id).items() if value is not None}
    needed = -(-len(CHECKS[check_id].questions) // 2)
    enough = dict(list(answers.items())[:needed])
    result = run(check_id, enough)
    assert result.status_code == 200, result.text
    assert len(result.json()["result"]["skipped"]) == len(CHECKS[check_id].questions) - needed
    too_few = run(check_id, {**dict(list(enough.items())[1:]), list(enough)[0]: None})
    assert too_few.status_code == 422
    assert f"at least {needed}" in too_few.json()["detail"]


@pytest.mark.parametrize(
    "check_id,change,words",
    [
        ("heart", {"age": 400}, "Age must be between"),
        ("heart", {"chest_pain": 7}, "Chest pain: choose one of the answers"),
        ("heart", {"shoe_size": 42}, "no question called shoe_size"),
        ("diabetes", {"very_thirsty": 0.5}, "Very thirsty: choose one"),
    ],
)
def test_impossible_answers_are_refused_with_a_clear_message(check_id, change, words):
    response = run(check_id, {**sample(check_id), **change})
    assert response.status_code == 422
    assert words in response.json()["detail"]


def test_broken_requests_are_refused():
    assert run("kidney", {"sc": "high"}).status_code == 422
    assert client.post("/api/checks/kidney", content='{"answers": {"sc": NaN}}').status_code == 422
    assert client.post("/api/checks/kidney", json={}).status_code == 422
    assert run("flat-feet", {}).status_code == 404


def test_a_value_outside_the_study_is_pointed_out():
    _, highest = checks.card("heart")["ranges"]["age"]
    result = run("heart", {**sample("heart"), "age": highest + 10}).json()["result"]
    assert len(result["outside"]) == 1 and result["outside"][0].startswith("Age")
    assert run("heart", sample("heart")).json()["result"]["outside"] == []


# --- Words --------------------------------------------------------------------

@EACH_CHECK
def test_wording_never_diagnoses_or_reassures(check_id):
    check = CHECKS[check_id]
    text = " ".join([check.above, check.below, check.next_above, check.next_below, check.note, check.summary])
    assert not re.search(r"\byou (do not |don't )?have (heart|kidney|diabetes|parkinson|depression|anxiety|ocd)", text, re.I)
    assert not re.search(r"all.clear|nothing to worry|you are (fine|healthy|ill|sick)", text, re.I)
    assert "rule out" in check.next_below or "whatever this score says" in check.next_below or "no reason to wait" in check.next_below


def test_mental_health_checks_offer_someone_to_talk_to():
    for check_id in CHECKS:
        result = run(check_id, sample(check_id, 5)).json()["result"]
        assert result["support"] == ("offer" if check_id in ("depression", "anxiety", "ocd") else "none"), check_id


def test_feeling_that_life_is_meaningless_always_brings_help_to_the_front():
    calm = {question.key: 0 for question in CHECKS["depression"].questions}
    result = run("depression", {**calm, "life_meaningless": 2}).json()["result"]
    assert result["above"] is False and result["support"] == "urgent"


# --- When something is wrong with the server ----------------------------------

def test_a_model_that_scores_wrongly_is_switched_off(monkeypatch):
    broken = {**checks.card("kidney")}
    broken["samples"] = [{**person, "score": person["score"] + 0.1} for person in broken["samples"]]
    answers = sample("kidney")
    monkeypatch.setattr(checks, "_models", {})
    monkeypatch.setattr(checks, "card", lambda check_id: broken)
    response = run("kidney", answers)
    assert response.status_code == 503
    assert "self-check" in response.json()["detail"]


def test_missing_scikit_learn_is_reported_not_raised(monkeypatch):
    answers = sample("kidney")
    monkeypatch.setattr(checks, "_models", {})
    monkeypatch.setattr(checks.importlib.util, "find_spec", lambda name: None)
    response = run("kidney", answers)
    assert response.status_code == 503
    assert "not available" in response.json()["detail"]
    state = client.get("/health").json()["capabilities"]["checks"]["kidney"]
    assert state["available"] is False and state["reason"]
