# Sample people for the health checks

Six people for every check, ready to load. They come from the public studies the models were tested on. They are anonymous, and no model had seen them during training. The study knew who had the condition, so you can compare that with the score.

**How to use a file:** open **Health checks** on the website, choose a check, press **Load answers from a file** and pick a file from the folder with the same name. The buttons **Person 1** to **Person 6** on the same page load the same people without a file.

**How they were chosen:** the first three people with the condition and the first three without it that the model answers correctly. So all of them are right here. How often each model is right in general is in [model-training/README.md](../../model-training/README.md).

**How to read a file:** it opens in Excel. `answer` is the number the model gets, and the last column says the same in words. To make your own person, copy a file and change the `answer` column.

## Heart disease

| File | In the study, this person | Score on the website (50 or more counts as a sign) |
|---|---|---|
| person-1-had-it.csv | had narrowed heart arteries | 99 of 100 |
| person-2-had-it.csv | had narrowed heart arteries | 90 of 100 |
| person-3-had-it.csv | had narrowed heart arteries | 98 of 100 |
| person-4-did-not.csv | had no narrowed heart arteries | 19 of 100 |
| person-5-did-not.csv | had no narrowed heart arteries | 39 of 100 |
| person-6-did-not.csv | had no narrowed heart arteries | 13 of 100 |

## Diabetes

| File | In the study, this person | Score on the website (50 or more counts as a sign) |
|---|---|---|
| person-1-had-it.csv | had diabetes | 99 of 100 |
| person-2-had-it.csv | had diabetes | 95 of 100 |
| person-3-had-it.csv | had diabetes | 98 of 100 |
| person-4-did-not.csv | did not have diabetes | 3 of 100 |
| person-5-did-not.csv | did not have diabetes | 30 of 100 |
| person-6-did-not.csv | did not have diabetes | 46 of 100 |

## Kidney disease

| File | In the study, this person | Score on the website (50 or more counts as a sign) |
|---|---|---|
| person-1-had-it.csv | had chronic kidney disease | 99 of 100 |
| person-2-had-it.csv | had chronic kidney disease | 99 of 100 |
| person-3-had-it.csv | had chronic kidney disease | 99 of 100 |
| person-4-did-not.csv | did not have kidney disease | 1 of 100 |
| person-5-did-not.csv | did not have kidney disease | 1 of 100 |
| person-6-did-not.csv | did not have kidney disease | 1 of 100 |

## Depression

| File | In the study, this person | Score on the website (50 or more counts as a sign) |
|---|---|---|
| person-1-had-it.csv | had moderate or stronger signs of depression | 99 of 100 |
| person-2-had-it.csv | had moderate or stronger signs of depression | 99 of 100 |
| person-3-had-it.csv | had moderate or stronger signs of depression | 99 of 100 |
| person-4-did-not.csv | had few or mild signs of depression | 6 of 100 |
| person-5-did-not.csv | had few or mild signs of depression | 1 of 100 |
| person-6-did-not.csv | had few or mild signs of depression | 2 of 100 |

## Anxiety

| File | In the study, this person | Score on the website (50 or more counts as a sign) |
|---|---|---|
| person-1-had-it.csv | had moderate or stronger signs of anxiety | 99 of 100 |
| person-2-had-it.csv | had moderate or stronger signs of anxiety | 85 of 100 |
| person-3-had-it.csv | had moderate or stronger signs of anxiety | 99 of 100 |
| person-4-did-not.csv | had few or mild signs of anxiety | 4 of 100 |
| person-5-did-not.csv | had few or mild signs of anxiety | 2 of 100 |
| person-6-did-not.csv | had few or mild signs of anxiety | 1 of 100 |

## Obsessive-compulsive disorder (OCD)

| File | In the study, this person | Score on the website (50 or more counts as a sign) |
|---|---|---|
| person-1-had-it.csv | had been diagnosed with OCD | 56 of 100 |
| person-2-had-it.csv | had been diagnosed with OCD | 71 of 100 |
| person-3-had-it.csv | had been diagnosed with OCD | 69 of 100 |
| person-4-did-not.csv | did not have OCD | 17 of 100 |
| person-5-did-not.csv | did not have OCD | 11 of 100 |
| person-6-did-not.csv | did not have OCD | 37 of 100 |

## Parkinson's disease

| File | In the study, this person | Score on the website (50 or more counts as a sign) |
|---|---|---|
| person-1-had-it.csv | had Parkinson's disease | 93 of 100 |
| person-2-had-it.csv | had Parkinson's disease | 93 of 100 |
| person-3-had-it.csv | had Parkinson's disease | 60 of 100 |
| person-4-did-not.csv | did not have Parkinson's disease | 9 of 100 |
| person-5-did-not.csv | did not have Parkinson's disease | 15 of 100 |
| person-6-did-not.csv | did not have Parkinson's disease | 20 of 100 |
