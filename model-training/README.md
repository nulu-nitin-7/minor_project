# How the models were trained

There is one notebook for every model on the website. All results are saved inside them, so you can read everything without running anything.

## The notebooks

| Notebook | What the model looks for | Data | Model |
|---|---|---|---|
| [01-heart-disease](01-heart-disease.ipynb) | Narrowed heart arteries | 303 patients | Logistic regression |
| [02-diabetes](02-diabetes.ipynb) | Diabetes, from everyday symptoms | 251 patients | Support vector machine |
| [03-kidney-disease](03-kidney-disease.ipynb) | Chronic kidney disease, from a blood and urine report | 400 patients | Logistic regression |
| [04-chest-x-ray](04-chest-x-ray.ipynb) | Pneumonia (lungs) on a child's X-ray | 5,856 X-rays | EfficientNetB0 |
| [05-parkinsons](05-parkinsons.ipynb) | Parkinson's disease, from voice measurements | 80 people | Logistic regression |
| [06-depression](06-depression.ipynb) | Signs of depression, from 7 questions | 34,576 people | Logistic regression |
| [07-anxiety](07-anxiety.ipynb) | Signs of anxiety, from 7 questions | 34,576 people | Logistic regression |
| [08-ocd](08-ocd.ipynb) | OCD, from 18 questions | 276 people | Logistic regression |
| [09-thyroid-ultrasound](09-thyroid-ultrasound.ipynb) | A malignant lump in the thyroid | Kaggle collection | FibonacciNet |
| [10-brain-mri-breast-ultrasound](10-brain-mri-breast-ultrasound.ipynb) | A brain tumour, or a malignant lump in the breast | Kaggle collection | TrigConv CNN |

Notebooks 01 to 08 were made for Health Buddy. They all follow the same steps: cleaning, exploring the data (EDA), feature engineering or preprocessing, comparing several models, training, the final test, explaining the answers, limits, and saving the model for the website. Notebooks 09 and 10 are the original ones of the two earlier projects, unchanged.

**Explaining the answers.** For the seven health checks, SHAP values show how much each answer raised or lowered a score. For scans, a heatmap shows where the model looked. The website shows both next to every result.

## How often the models are right

**The final test** uses people the model has never seen. **The repeated test** does the whole test again 100 times (20 times for depression and anxiety), each time with other people held back, and gives the average. It is the steadier number when a data set is small.

| Model | Final test | Repeated test |
|---|---|---|
| Heart disease | 51 of 61 (83.6%) | 86.4% |
| Diabetes | 44 of 51 (86.3%) | 89.8% |
| Kidney disease | 80 of 80 (100%) | 99.7% |
| Chest X-ray | 600 of 624 (96.2%) | |
| Parkinson's disease | 13 of 16 (81.2%) | 84.6% |
| Depression | 6,609 of 6,916 (95.6%) | 95.4% |
| Anxiety | 6,471 of 6,916 (93.6%) | 93.1% |
| OCD | 45 of 56 (80.4%) | 82.7% |

How to read these numbers:

- **Heart, diabetes, Parkinson's and OCD** were tested on few people, so the true figure could be several points higher or lower.
- **Kidney disease** is an easy data set: most of the sick people in it are clearly ill, and the healthy ones have almost no other illness.
- **Depression and anxiety** are compared with the result of the full 14-question scale, not with a doctor's diagnosis.
- **OCD:** the model found 10 of the 18 people with OCD in the final test and was right about 35 of the 38 without it.

### Thyroid, brain and breast

The two original notebooks report 85% (thyroid) and 95% (brain and breast). Both figures are too high, because copies of the same picture ended up in the training part and in the test part. The details are in [THYROID-MODEL.md](../docs/THYROID-MODEL.md) and [BRAIN-BREAST-MODEL.md](../docs/BRAIN-BREAST-MODEL.md).

On public scans from other collections, the models were right for:

| Model | Scans | Right |
|---|---|---|
| Thyroid | 120 from TN5000, half of them malignant | 67 (56%) |
| Brain | 100 from BRISC, 75 of them with a tumour | 34, and 29 refused |

## Open and run a notebook

1. Open the `codegenerated` folder in VS Code and install the extensions **Python** and **Jupyter**.
2. Open a notebook. At the top right, choose **Select Kernel**, then **Python Environments**, then `model-training\.venv`.
3. Choose **Run All**. Notebooks 01 to 08 take a minute or less each, except the chest X-ray one, which takes about 15 minutes.

**Running a notebook replaces the model on the website.** The last step writes to `ai-service\models`. After that, close and start Health Buddy again, and run `.venv\Scripts\python.exe sample_files.py` so that the sample files match. The chest X-ray result will differ slightly from run to run.

Notebooks 09 and 10 were made on Kaggle and need its picture folders, so they do not run here as they are.

### On another laptop

The `.venv` folder (2 GB) is only for these notebooks. The website does not need it. To make it again, open a terminal in this folder:

```
..\ai-service\.python312\python.exe -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
```

If the first line does not find Python, use `py -3.12 -m venv .venv`.

## The other files

| File | What it does |
|---|---|
| `charts.py` | Draws the charts |
| `helpers.py` | The steps every notebook repeats: comparing, testing, SHAP values and saving |
| `sample_files.py` | Writes the sample people to `sample-data\health-checks` |
| `data\` | The data, with sources and licences in [data/README.md](data/README.md) |
