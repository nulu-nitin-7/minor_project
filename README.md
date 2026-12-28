# Health Buddy

**One website to keep your medical reports, understand them, check for signs of common diseases, and share everything safely with a doctor.**

A lab report is full of numbers that few people can read. Health Buddy reads the report, marks what is out of range and explains it in plain words. It also has trained prediction models for eleven conditions, and shows for every result what it is based on. The patient decides which doctor may look, and for how long.

<p align="center"><img src="docs/screenshots/dashboard.png" width="900" alt="Home page of a patient"></p>

## Contents

1. [Quick start](#quick-start)
2. [Features](#features)
3. [The prediction models](#the-prediction-models)
4. [Built with](#built-with)
5. [How it works](#how-it-works)
6. [First run on a new laptop](#first-run-on-a-new-laptop)
7. [Demo accounts and things to try](#demo-accounts-and-things-to-try)
8. [Folders](#folders)
9. [Set it up by hand](#set-it-up-by-hand)
10. [Settings](#settings)
11. [API](#api)
12. [Tests](#tests)
13. [Security and privacy](#security-and-privacy)
14. [If something goes wrong](#if-something-goes-wrong)
15. [What is not finished](#what-is-not-finished)
16. [More documents](#more-documents)
17. [Data sources and licence](#data-sources-and-licence)

## Quick start

On a new laptop, do the [first run](#first-run-on-a-new-laptop) once. After that, everything is a double-click in the `codegenerated` folder. Use Windows File Explorer for this: in VS Code, a double-click only shows the text of the file.

| To | Double-click |
|---|---|
| **Start it**, also after restarting the laptop | **`START-ALL.bat`** |
| **Close it** | **`STOP-ALL.bat`** |

**After a restart, or after you closed it:**

1. Open the `codegenerated` folder and double-click `START-ALL.bat`.
2. Wait until the browser opens http://localhost:5173 by itself.
3. Select **Patient demo**, then **Sign in**. The password is filled in (`Demo@12345`).
4. Leave the three small windows in the taskbar open while you use it. They are Health Buddy.
5. When you are done, double-click `STOP-ALL.bat`.

Closing the browser does not close Health Buddy. To get back, open http://localhost:5173 again. Accounts, reports and results are kept when you close it or restart the laptop.

## Features

### For patients

| Page | What it does |
|---|---|
| **Home** | The latest report at a glance, what is waiting for you, values worth watching, links to all health checks, and a PDF summary to download. |
| **MedLens** | Reads lab reports. Add a PDF, a scan or a photo, up to ten files at once. MedLens finds 14 lab values, compares each with its reference range, marks what is high or low, and explains the report in plain words. |
| **Health checks** | Seven short forms: heart disease, diabetes, kidney disease, depression, anxiety, OCD and Parkinson's disease. A trained model gives a score from 1 to 99 and shows how much every answer raised or lowered it. Values from your own reports are filled in for you. |
| **Scan check** | Scores a picture of a chest X-ray, thyroid ultrasound, breast ultrasound or brain MRI, and shows a heatmap of where the model looked. |
| **Trends** | A chart for every test that appears in more than one report, with the reference range shaded and one sentence that says what changed. |
| **Compare** | Two reports side by side, test by test. |
| **Assistant** | Answers questions about your own results, such as "How has my HbA1c changed?", and names the report behind each answer. It refuses to diagnose or prescribe. |
| **Sharing** | Give a doctor access for 24 hours to 30 days, answer requests, make a one-time QR code, and end access at any time. |
| **Access history** | Every time someone opened, changed or shared your records, with name and time. |
| **Reminders** | Notes to yourself about tests and visits. |
| **Profile** | Blood group, allergies, conditions and emergency contact. From these you can make an **emergency card**: a QR code that any phone can read without internet. |

**Worth watching**, on the home page, compares the newest value of each test with published guidelines (ADA, WHO, NCEP) and says which ones to talk about with a doctor.

### For doctors

| Page | What it does |
|---|---|
| **Patients** | Only the patients who currently allow access. Reports, trends and profile, to read and not to change. |
| **Requests** | Requests sent to patients, and their answers. |
| **Connect a patient** | Scan or type a patient's QR code, or send a request with a share code. |

### Everywhere

Works on a computer and on a phone, has a dark mode and a larger text size, and can be used with the keyboard. Every summary and every score says that it is not a diagnosis.

<table>
<tr><td align="center"><img src="docs/screenshots/health-checks.png" width="480" alt="List of health checks"><br><sub>Health checks</sub></td><td align="center"><img src="docs/screenshots/health-check-result.png" width="480" alt="Result of the heart disease check"><br><sub>What moved the score</sub></td></tr>
<tr><td align="center"><img src="docs/screenshots/scan-check.png" width="480" alt="Scan check"><br><sub>Scan check</sub></td><td align="center"><img src="docs/screenshots/scan-result.png" width="480" alt="Result of a chest X-ray with a heatmap"><br><sub>Where the model looked</sub></td></tr>
<tr><td align="center"><img src="docs/screenshots/report-detail.png" width="480" alt="A report read by MedLens"><br><sub>MedLens: a report</sub></td><td align="center"><img src="docs/screenshots/trends.png" width="480" alt="Trends"><br><sub>Trends</sub></td></tr>
<tr><td align="center"><img src="docs/screenshots/compare.png" width="480" alt="Compare two reports"><br><sub>Compare</sub></td><td align="center"><img src="docs/screenshots/assistant.png" width="480" alt="Assistant"><br><sub>Assistant</sub></td></tr>
<tr><td align="center"><img src="docs/screenshots/sharing.png" width="480" alt="Sharing"><br><sub>Sharing</sub></td><td align="center"><img src="docs/screenshots/clinician.png" width="480" alt="The doctor's view of a patient"><br><sub>The doctor's view</sub></td></tr>
<tr><td align="center" colspan="2"><img src="docs/screenshots/sign-in.png" width="480" alt="Sign-in page with a 3D lens over a sample report"><br><sub>Sign in, with a 3D lens over a sample report</sub></td></tr>
</table>

## The prediction models

These eight models were trained for this project on public research data. The last column is the final test, on people or pictures the model had never seen.

| Check | Works from | Model | Data | Right in the final test |
|---|---|---|---|---|
| Chest X-ray: pneumonia (children) | A picture | EfficientNetB0 | 5,856 X-rays | **96.2%** (600 of 624) |
| Depression | 7 questions | Logistic regression | 34,576 people | **95.6%** (6,609 of 6,916) |
| Anxiety | 7 questions | Logistic regression | 34,576 people | **93.6%** (6,471 of 6,916) |
| Kidney disease | 10 blood, urine and health answers | Logistic regression | 400 patients | **100%** (80 of 80) |
| Diabetes | Age and 12 yes or no answers | Support vector machine | 251 patients | **86.3%** (44 of 51) |
| Heart disease | 16 answers, ECG and lab values | Logistic regression | 303 patients | **83.6%** (51 of 61) |
| Parkinson's disease | 10 voice measurements | Logistic regression | 80 people | **81.2%** (13 of 16) |
| OCD | 18 questions | Logistic regression | 276 people | **80.4%** (45 of 56) |

Small tests can be lucky or unlucky, so each health check was tested again many times with other people held back. Those averages, and how to read each number, are in [model-training/README.md](model-training/README.md).

**Thyroid, breast and brain scans** use two models from earlier projects: FibonacciNet and TrigConv CNN. They are experimental and clearly weaker on scans from other collections. The measured figures are in the same document.

**Every result is explained.**

- *Health checks:* SHAP values show how many points each answer added to the score or took from it, compared with an average person in the study.
- *Scans:* a heatmap shows which areas of the picture counted most.

**All the training work is in [`model-training`](model-training/README.md):** one notebook per model, with cleaning, exploring the data (EDA), feature engineering, comparing models, training, testing and explaining. The results are saved inside, so you can read them without running anything.

## Built with

| Part | Tools |
|---|---|
| Website | React 19, TypeScript, Vite, Tailwind CSS, three.js for the 3D scene |
| Server | Node.js, Express 5, TypeScript, Prisma, PostgreSQL |
| AI service | Python 3.12, FastAPI, PyMuPDF and Tesseract (reading reports), spaCy and medspaCy (language), scikit-learn (health checks), TensorFlow and Keras (scans) |
| Training | Jupyter notebooks, pandas, matplotlib, SHAP |

## How it works

```
Website      React                                       localhost:5173
   │
Server       Express + Prisma                            localhost:3001
   │            └─ PostgreSQL database, uploaded files
   │
AI service   FastAPI                                     localhost:8001
                reads reports · scores health checks · scores scans
```

**What happens to a report:**

1. The server stores the file. It never gets a public address.
2. The AI service takes the text from the PDF, or reads a photo or scan with Tesseract.
3. It finds the lab values by name, converts the units and compares each value with a fixed reference range.
4. Fixed rules write the explanation, with a disclaimer.
5. The website shows the result as soon as it is ready.

**Choices behind it:**

- **A language model never reads the numbers.** It could invent them. Values are found by fixed rules, and each one keeps the line it came from. A language model (OpenAI) is optional and may only reword what was already found.
- **"No sign of anaemia" must not become "anaemia".** A language step (medspaCy) checks whether a finding is stated or ruled out.
- **It keeps working when a part is missing.** Without an OpenAI key, fixed rules write the summary. Without Tesseract, PDFs still work.
- **There is no single score for "your health".** Such a number would be invented. Each health check answers one question and shows its reasons.

The 14 lab values are haemoglobin, red cells, white cells, platelets, fasting glucose, HbA1c, creatinine, TSH, total cholesterol, LDL, HDL, triglycerides, ALT and AST. Their ranges and sources are in `ai-service/app/data/reference_ranges.py`.

## First run on a new laptop

You need Windows, about 5 GB of free space and an internet connection.

1. Install [Node.js](https://nodejs.org) 20.19 or newer.
2. Install one of these: Anaconda, Miniconda, or [Python 3.12](https://www.python.org/downloads/) with "Add python.exe to PATH" ticked. Python 3.13 works too. If you have another version and conda, the setup makes its own Python 3.12 inside this folder and leaves yours alone.
3. Double-click **`RUN-SETUP.bat`**. Do not use "Run as administrator", because PostgreSQL refuses to start that way.

The setup creates the database, installs everything, runs the tests, adds the demo data, starts Health Buddy and opens it in the browser. How long it takes depends mostly on your internet connection. You do not need to install PostgreSQL, Docker or Redis.

Reading photos and scanned reports also needs Tesseract. With conda, the setup adds it inside this folder. Without conda, install [Tesseract](https://github.com/UB-Mannheim/tesseract/wiki) yourself, or upload only PDFs.

From then on, use [`START-ALL.bat` and `STOP-ALL.bat`](#quick-start).

`codegenerated` needs no other folder. You can move or rename it while Health Buddy is closed; the next start adjusts to the new place. If you copied it from another laptop, follow the steps above there too.

## Demo accounts and things to try

Every account uses the password `Demo@12345`. All of these people and their results are invented. The buttons **Patient demo** and **Clinician demo** on the sign-in page fill in Ananya and Dr. Menon.

| Who | Email | What it shows |
|---|---|---|
| Ananya Sharma, patient | `patient@healthbuddy.ai` | A doctor's request waiting for an answer |
| Rahul Deshmukh, patient | `rahul@healthbuddy.ai` | Blood sugar coming down over four reports |
| Priya Nair, patient | `priya@healthbuddy.ai` | Low haemoglobin back in range. One report is a phone photo. |
| Suresh Patil, patient | `suresh@healthbuddy.ai` | A kidney result that keeps rising, and an overdue reminder |
| Meera Iyer, patient | `meera@healthbuddy.ai` | A thyroid result settling. One report is a scanned PDF. |
| Dr. A. Menon, doctor | `doctor@healthbuddy.ai` | Can read Rahul, Priya and Suresh. Waiting for Ananya. |
| Dr. Kavita Rao, doctor | `dr.rao@healthbuddy.ai` | Can read Rahul and Meera |
| Dr. Farhan Sheikh, doctor | `dr.sheikh@healthbuddy.ai` | Can read nobody yet: one request waiting, one declined |

Each patient also has one or two earlier health checks.

**Things to try:**

| Try this | With these files |
|---|---|
| **MedLens:** select **Add a report** and drop in a file | `sample-data\to-upload` (7 reports) |
| **Health checks:** choose one and press **Person 1** to **Person 6**, or select **Load answers from a file** | `sample-data\health-checks` (6 people for each check) |
| **Scan check:** choose the kind of scan and add a picture | `sample-data\scans` (6 pictures of each kind) |
| **Sharing:** as Ananya, approve Dr. Menon's request. Then sign in as Dr. Menon and open Ananya's reports. | |

The first scan after a start takes up to a minute, because the model has to load. The next ones take a few seconds. What each sample file shows is written in [`sample-data`](sample-data/README.md), and a full walkthrough for a presentation is in [docs/DEMO-SCRIPT.md](docs/DEMO-SCRIPT.md).

**After showing it to people,** double-click `RESET-DEMO.bat` while Health Buddy is running. It puts the demo accounts back to how they started and deletes everything that was uploaded to them. Other accounts are not touched.

## Folders

```
codegenerated/
├── START-ALL.bat, STOP-ALL.bat      start and close Health Buddy
├── RUN-SETUP.bat, RESET-DEMO.bat    first setup, and a fresh demo
├── frontend/         the website (React)
├── backend/          the server (Express), database schema and demo accounts
├── ai-service/       reading reports, health checks and scans (FastAPI), with the trained models
├── model-training/   the notebooks and data behind every prediction model
├── sample-data/      reports, scans and health check answers to try
├── docs/             all other documents, and the screenshots
├── scripts/          end-to-end tests, and what the .bat files run
└── infra/            Docker and nginx files (written, not yet used)
```

## Set it up by hand

For macOS and Linux, or to run each part yourself. You need Node.js 20.19+, Python 3.12 or 3.13 and PostgreSQL 14+. Tesseract and Redis are optional.

**1. Database.** Pick one:

- *Windows, nothing to install:* double-click `SETUP-DATABASE.bat`. It puts PostgreSQL into `.local-postgres/` and writes `DATABASE_URL` into `backend/.env`.
- *Docker:* `cd infra && docker compose up -d`, then set `DATABASE_URL=postgresql://postgres:password@127.0.0.1:5433/healthcareai`.
- *Your own PostgreSQL:* point `DATABASE_URL` at it.

**2. Server**

```bash
cd backend
cp .env.example .env      # then change the secrets in it
npm install
npx prisma generate
npm run migrate
npm run dev               # http://localhost:3001
```

**3. AI service**

```bash
cd ai-service
python -m venv .venv
source .venv/bin/activate                  # Windows: .venv\Scripts\activate
pip install -r requirements.txt            # reports and health checks
pip install -r requirements-imaging.txt    # scans (TensorFlow, large)
python -m spacy download en_core_web_sm    # language model
uvicorn app.main:app --port 8001           # http://localhost:8001/health shows what is available
```

**4. Website**

```bash
cd frontend
npm install
npm run dev               # http://localhost:5173
```

**5. Demo data,** while the AI service is running

```bash
cd backend
npm run seed              # adds the demo accounts, their reports and health checks
npm run demo:reset        # later: puts them back to how they started
```

## Settings

They are in `backend/.env` and are checked when the server starts. Never share or commit that file.

| Setting | Default | What it is for |
|---|---|---|
| `DATABASE_URL` | set by the setup | Where the database is |
| `JWT_SECRET`, `JWT_REFRESH_SECRET` | set by the setup | Sign the sign-in tokens |
| `PII_ENCRYPTION_KEY`, `PII_HMAC_SECRET` | set by the setup | Encrypt personal details. If you change them, existing accounts stop working. |
| `STORAGE_DRIVER` | `local` | `local` keeps files in `backend/storage/`, `s3` uses Amazon S3 |
| `MAX_UPLOAD_MB` | `25` | Largest file |
| `AI_SERVICE_URL` | `http://127.0.0.1:8001` | Where the AI service is |
| `REDIS_ENABLED` | `true` | `false` works without Redis |

For the AI service, both optional: `OPENAI_API_KEY` rewords summaries, and `TESSERACT_CMD` helps if Tesseract is in an unusual place.

## API

| Area | Routes |
|---|---|
| Sign-in | `POST /api/auth/register`, `login`, `refresh`, `logout`; `GET /api/auth/me` |
| Records and scans | `POST /api/records/upload`; `GET /api/records`, `/:id`, `/:id/file`, `/:id/heatmap`, `/stats`, `/trends`, `/indicators`, `/compare`, `/activity`, `/summary.pdf`; `POST /:id/reprocess`; `PATCH`, `DELETE /:id` |
| Health checks | `GET /api/checks`; `POST /api/checks/:kind`; `GET`, `DELETE /api/checks/results/:id` |
| Sharing | `GET /api/consents`, `/directory`, `/patients`, `/patients/:id`; `POST /grant`, `/request`, `/:id/approve`, `/:id/reject`, `/:id/revoke`; `POST /api/share/sessions`, `/api/share/redeem` |
| Other | `/api/users/me/profile`, `/api/users/me/emergency-card`, `/api/reminders`, `/api/assistant/ask`, `/api/health` |

AI service: `POST /api/analyze`, `/api/checks/:kind`, `/api/scans/:kind`, `/api/ocr`, `/api/summarise`, `/api/assistant`; `GET /api/checks`, `/api/reference-ranges`, `/health`.

## Tests

| What | Command | Result |
|---|---|---|
| Reading reports, language, assistant, all models | `cd ai-service`, `.venv\Scripts\python.exe -m pytest tests -q` | 133 passed, 1 skipped |
| Upload, reading, access rules | `node scripts/smoke-test.js` | 42 passed |
| Sharing with doctors, QR codes, assistant | `node scripts/smoke-test-consent.js` | 95 passed |
| Worth watching, emergency card | `node scripts/smoke-test-features.js` | 29 passed |
| Scans | `node scripts/smoke-test-scans.js` | 33 passed |
| Health checks | `node scripts/smoke-test-checks.js` | 37 passed |
| Types and build | `npm run typecheck` in `backend`, `npm run build` in `frontend` | No errors |

The five `smoke-test` scripts use the running app from start to finish, 236 checks in total. They create test accounts; `npm run qa:cleanup -- --apply` in `backend` removes them.

**How well MedLens reads values,** measured on 1,090 invented values: 100% for digital PDFs, 97.3% for clear scans and 58.7% for phone photos. That is why a photo comes with a warning to compare each value with the original. Details: [docs/EVALUATION.md](docs/EVALUATION.md).

## Security and privacy

- **Passwords** are stored as bcrypt hashes and cannot be read by anyone.
- **Email, phone number and health check results** are encrypted in the database (AES-256-GCM).
- **Files** have no public address. Every request checks again whether the person owns the file or has access.
- **Doctors** need a permission that has not run out or been ended. The server checks this, so hiding a button is not what protects the data.
- **Health check results** are only for the patient. Doctors, the summary and the assistant never see them.
- **Every access** to a record is written to the access history.
- **Sign-in** is limited to five tries a minute.

## If something goes wrong

| What you see | What to do |
|---|---|
| Double-clicking a `.bat` file only shows its text | You are in VS Code. Right-click the file, choose **Reveal in File Explorer**, and double-click it there. |
| A page does not load, or nothing opens | Double-click `STOP-ALL.bat`, then `START-ALL.bat`. If a part does not start, the window says which one and why. |
| "Port … is used by another program" | Close the program that the message names, then start again. |
| A report stays on "Being read" | Close and start Health Buddy. The report is then read by itself. |
| A photo or scanned report fails, but PDFs work | Tesseract is missing. Install it, or install conda and run `RUN-SETUP.bat` again. |
| "Too many attempts" at sign-in | Wait a minute and try again. |
| "Scan analysis is not available" | Run `RUN-SETUP.bat` again. It installs what is missing. |
| The setup stops with `FAILED` | The reason is in `scripts\setup-log.txt`. You can run `RUN-SETUP.bat` again at any time; it skips what it already has. |

## What is not finished

- Health Buddy is a college project. It has not been tested by doctors or with real patients, and it must not be used for medical decisions.
- Values read from phone photos are not reliable.
- Not built: resetting a password by email, sending reminders by email or text, checking a doctor's registration number, and connecting to India's ABDM health network (the ABHA number is only stored).
- It runs on one computer. The files for hosting it are written but have not been tried.

## More documents

| Document | What is in it |
|---|---|
| [model-training/README.md](model-training/README.md) | The notebooks, and how often each model is right |
| [sample-data/README.md](sample-data/README.md) | Every sample file and what it shows |
| [docs/USER-MANUAL.md](docs/USER-MANUAL.md) | How to use each page |
| [docs/DEMO-SCRIPT.md](docs/DEMO-SCRIPT.md) | A walkthrough for presenting it |
| [docs/QA-SHEET.md](docs/QA-SHEET.md) | Questions people may ask, with answers |
| [docs/FINAL-FEATURE-MATRIX.md](docs/FINAL-FEATURE-MATRIX.md) | Every feature, and whether it is complete |
| [docs/EVALUATION.md](docs/EVALUATION.md), [docs/ABLATION.md](docs/ABLATION.md) | How well MedLens reads values |
| [docs/THYROID-MODEL.md](docs/THYROID-MODEL.md), [docs/BRAIN-BREAST-MODEL.md](docs/BRAIN-BREAST-MODEL.md) | The two older scan models |
| [docs/SRS.md](docs/SRS.md) | Requirements and UML diagrams |
| [docs/SEM7-REPORT.md](docs/SEM7-REPORT.md), [docs/LITERATURE-SURVEY.md](docs/LITERATURE-SURVEY.md), [docs/paper](docs/paper/) | Report, literature survey and draft paper |
| [docs/PROJECT-STATUS.md](docs/PROJECT-STATUS.md) | Progress against the proposal |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Hosting it with Docker |
| [DESIGN.md](DESIGN.md) | Colours, type and layout |

## Data sources and licence

The models learned from public research data without names: the UCI Machine Learning Repository, the University of Edinburgh, the Open-Source Psychometrics Project and MedMNIST. The sample scans come from MedMNIST, TN5000, BUSI and BRISC. Every source and its licence is listed in [model-training/data/README.md](model-training/data/README.md) and [sample-data/scans/README.md](sample-data/scans/README.md).

The code has the MIT licence, see [LICENSE](LICENSE).
