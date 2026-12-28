"""Write the sample people of every health check to ../sample-data/health-checks.

The website reads these files with "Load answers from a file". Run this again after a
notebook has saved a new model:  .venv\\Scripts\\python.exe sample_files.py
"""
import csv
import sys
from pathlib import Path

PROJECT = Path(__file__).resolve().parents[1]
sys.path.append(str(PROJECT / "ai-service"))

from app.data.health_checks import CHECKS  # noqa: E402
from app.services.checks import card  # noqa: E402

FOLDERS = {
    "heart": "Heart disease", "diabetes": "Diabetes", "kidney": "Kidney disease", "depression": "Depression",
    "anxiety": "Anxiety", "ocd": "OCD", "parkinsons": "Parkinsons disease",
}
INTRO = """# Sample people for the health checks

Six people for every check, ready to load. They come from the public studies the models were tested on. They are anonymous, and no model had seen them during training. The study knew who had the condition, so you can compare that with the score.

**How to use a file:** open **Health checks** on the website, choose a check, press **Load answers from a file** and pick a file from the folder with the same name. The buttons **Person 1** to **Person 6** on the same page load the same people without a file.

**How they were chosen:** the first three people with the condition and the first three without it that the model answers correctly. So all of them are right here. How often each model is right in general is in [model-training/README.md](../../model-training/README.md).

**How to read a file:** it opens in Excel. `answer` is the number the model gets, and the last column says the same in words. To make your own person, copy a file and change the `answer` column.

"""


def in_words(question, value):
    if value is None:
        return "not known"
    if question.options:
        return next(label for number, label, _ in question.options if number == value)
    return f"{plain(value)} {question.unit}".strip()


def plain(value):
    return "" if value is None else str(int(value)) if value == int(value) else str(value)


def main():
    target = PROJECT / "sample-data" / "health-checks"
    lines = [INTRO]
    for check_id, check in CHECKS.items():
        folder = target / FOLDERS[check_id]
        folder.mkdir(parents=True, exist_ok=True)
        for old in folder.glob("person-*.csv"):
            old.unlink()
        lines.append(f"## {check.title}\n\n| File | In the study, this person | Score on the website (50 or more counts as a sign) |\n|---|---|---|\n")
        for number, person in enumerate(card(check_id)["samples"], start=1):
            name = f"person-{number}-{'had-it' if person['hasCondition'] else 'did-not'}.csv"
            with (folder / name).open("w", newline="", encoding="utf-8-sig") as file:  # the mark at the start tells Excel it is UTF-8
                rows = csv.writer(file)
                rows.writerow(["question", "answer", "what the website asks", "the answer in words"])
                for question in check.questions:
                    value = person["answers"][question.key]
                    rows.writerow([question.key, plain(value), question.ask, in_words(question, value)])
            score = min(99, max(1, round(person["score"] * 100)))
            lines.append(f"| {name} | {check.had if person['hasCondition'] else check.had_not} | {score} of 100 |\n")
        lines.append("\n")
    (target / "README.md").write_text("".join(lines).rstrip() + "\n", encoding="utf-8", newline="\n")
    print(f"{len(list(target.glob('*/person-*.csv')))} files in {target}")


if __name__ == "__main__":
    main()
