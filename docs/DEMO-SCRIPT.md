# Health Buddy — demonstration runbook

The people and lab reports below are invented. The sample scans, and the sample
people in the health checks, come from public research data without names.

---

## Before you start

1. The first time on a laptop, double-click **`RUN-SETUP.bat`** in the project
   folder. It installs everything, adds the demo data, runs the tests and starts
   the app. Full log: `scripts\setup-log.txt`.
2. On the day, double-click **`START-ALL.bat`**. The browser opens when
   everything is ready.
3. Score one chest X-ray and one thyroid scan before people arrive (section 5).
   The first scan of a kind after a start takes longer because the model has to
   load.

Every demo account uses the password `Demo@12345`.

| Account | Email | Use it to show |
|---|---|---|
| Ananya, patient | `patient@healthbuddy.ai` | The walkthrough below: three reports and one doctor's request waiting |
| Rahul, patient | `rahul@healthbuddy.ai` | Trends: HbA1c from 9.1 to 6.3 over four reports |
| Priya, patient | `priya@healthbuddy.ai` | Low haemoglobin back in range, with one report read from a phone photo |
| Suresh, patient | `suresh@healthbuddy.ai` | A result getting worse: creatinine from 1.2 to 1.9, and an overdue reminder |
| Meera, patient | `meera@healthbuddy.ai` | A thyroid result settling, with one report read from a scanned PDF |
| Dr. Menon, clinician | `doctor@healthbuddy.ai` | The clinician side: three patients, and Ananya's answer waiting |
| Dr. Rao, clinician | `dr.rao@healthbuddy.ai` | A second doctor, who sees only Rahul and Meera |
| Dr. Sheikh, clinician | `dr.sheikh@healthbuddy.ai` | A doctor with no access: one request waiting, one declined |

The files for the live upload are in `sample-data\to-upload`, the scans in
`sample-data\scans` and the answers for the health checks in
`sample-data\health-checks`.

---

## The walkthrough (about 11 minutes)

### 1. Sign in (20s)
Move the lens over the sample report first: it shows what MedLens does before
anyone signs in. The values are made up, and the page says so. Then select
**Patient demo** and **Sign in**.

### 2. Home (45s)
- The large card counts the values in range in the latest report, one dot each.
- **Waiting for you** — built only from real state: a pending clinician request,
  overdue reminders, files that could not be read. If there is nothing, it says so.
- **Worth watching** — the newest value of each test against published
  thresholds, with the values, dates and guideline shown. If nothing crosses a
  threshold the panel says so. It is labelled as not a diagnosis. To show it
  filled in, sign in as Suresh.
- The share code and the access-history panel.

### 3. MedLens: open a report (90s) — *the core of the project*
Open **sample-blood-report-abnormal.pdf**.

- **What this report says, in plain words** comes first, with a line saying fixed
  rules wrote it and the medical disclaimer beneath it.
- **Outside the reference range** — the ten values to ask about, before the full
  table.
- **All results in this report** — every value with its unit, reference range,
  position within that range, status and reading certainty.

> The sentence to say out loud: *"The numbers are never produced by a language
> model. They are matched by name, parsed, and compared against published
> reference intervals that are hard-coded with their sources. The model is only
> ever allowed to rephrase findings that were already extracted — and with no API
> key configured, fixed rules write the summary instead, which is what that line
> is telling you."*

- Scroll to **How MedLens read this report**: text source (PDF text layer vs
  OCR), amount of text, when it was read.

### 4. MedLens: live upload (60s)
**Add a report** → drop in `Diabetes - before treatment.pdf` → **Upload and read report**.

Watch the status go from **Being read** to the result without a refresh. Open it:
7 values, 6 flagged. Refresh the browser to show it is persisted in PostgreSQL,
not client state. Then upload `Diabetes - after treatment.pdf` the same way: 7
values, 2 flagged. **Compare**, in the menu, now shows the two side by side.

(Optional: `Phone photo of a report.jpg` shows the warning that a photo can be
misread, and `Appointment letter.pdf` shows what happens when there are no lab
values. You can also drop several files at once; each reports its own result.)

### 5. The prediction models (3 min)
All eleven are listed under **Health checks** in the menu.

**A health check** (90s): **Health checks** → **Heart disease** → **Person 1**. The
result appears at once.

- The score from 1 to 99. 50 or more counts as a sign.
- What the study knew about this person, so everyone can see whether the model is right.
- **What moved this score** — every answer with the points it added or took away.
- Change one answer, such as the chest pain, and select **Update the result**. The score
  moves.

> *"The model learned from patients in a public study. For every answer we show how
> much it raised or lowered the score, so it is not a black box."*

Persons 1 to 3 had the disease, 4 to 6 did not, so press **Person 4** next. The same
works for diabetes, kidney disease, depression, anxiety, OCD and Parkinson's
disease.

**A scan** (90s): **Scan check** → **Chest X-ray** → add
`sample-data\scans\Chest X-ray\chest-pneumonia-1.png` → **Upload and score scan**.

- The score, and the cut-off it is compared with.
- **Where the model looked** — the heatmap next to the original picture.
- Then do the same with `chest-normal-1.png`.

> *"This is a pattern score, not a diagnosis. The heatmap shows which areas of the
> picture made the difference."*

A picture that is not a scan is refused, which is worth showing: try
`Phone photo of a report.jpg`. The folder `Answered wrongly` has four scans that the
models get wrong, for an honest answer to "Is it always right?".

If someone asks how accurate the models are, give the measured figures. They are in
`docs/QA-SHEET.md`, under "How good are they?". To show how they were trained, open
one of the notebooks in `model-training`.

### 6. Trends (45s)
- Rahul has the best story: sign in as him and pick HbA1c or glucose.
- The shaded band is the reference interval; each point is a real report.
- The sentence under the chart is deterministic: "increased by…", "returned to range".

### 7. Consent and the provider portal (2 min) — *the strongest section*

**As the patient** (Ananya), go to **Sharing → Requests**. There is a pending
request from Dr. Menon with a stated purpose.

Before approving, open a second browser (or a private window) and sign in as the
**clinician** (Dr. Menon). Ananya is not in their patient list, and *Requests*
shows the request waiting.

> *"Nothing of this patient is visible to the clinician right now. That is not
> the UI hiding a button — the API refuses the request."*

Back **as the patient**: choose a duration and **Approve**.

**As the clinician**: refresh — the patient now appears. Open them:
- **Your access**: what they can read, that they cannot change it, and until when.
- Allergies and long-term conditions.
- Open one of their records: the same clinical view, marked read-only.

Back **as the patient**: **Access history** now shows *"Dr. A. Menon (Demo
Doctor) opened sample-blood-report-abnormal.pdf"*.

> *"The audit records who acted and whose data it was, which is what makes it
> meaningful to the patient rather than invisible."*

Then **Sharing → Has access → End access**. Refresh the clinician's page — the patient is gone.

### 8. QR sharing (30s)
**Sharing → Share in person → Make a QR code**. Point out:
- The QR carries a random token only — no name, no identifier, no medical data.
- It expires in minutes, is single-use, and can be cancelled.
- A clinician redeems it at **Connect a patient**, which creates an ordinary
  revocable consent.

### 9. Health assistant (45s)
Ask **"What is my hemoglobin?"** — a real value, a comparison with the previous
report, and citation chips linking back to the source records.

Then ask **"Do I have diabetes?"** — the assistant refuses, and explains why.

> *"The refusal runs before any answer is composed, so no phrasing can get
> around it. And the context is assembled from this patient's rows only — the AI
> service has no database access at all."*

### 10. Emergency card (30s)
Profile → **Emergency card** → tick the fields → **Make the card**. Point out the QR
is plain text readable by any phone camera with no sign-in, that it says the
details are unverified, and that anyone holding the printout can read it.

### 11. Export (20s)
Home → **Download summary** → a PDF built only from stored values, with the
disclaimer on page one and "Not provided" wherever the patient has entered
nothing.

---

## After the demo

- **`RESET-DEMO.bat`** puts the eight demo accounts back to how they started. Run
  it while the app is open. Accounts that people made themselves are not touched.
- **`STOP-ALL.bat`** closes everything. Accounts and reports are kept.

---

## Questions you are likely to be asked

**"How do you know the extracted values are correct?"**
Extraction is deterministic — alias matching, number parsing, unit
normalisation — and every parameter carries the exact source line it came from.
`ai-service/tests` asserts specific values from the sample reports, including
the Indian lakh notation case (2,45,000 /cumm → 245 x10³/µL).

**"What stops the AI hallucinating a value?"**
It never produces values. It receives values that were already extracted. In the
assistant, a model response is discarded outright if it contains a number the
deterministic draft did not contain.

**"Could a doctor just navigate to a patient's URL?"**
No. Authorisation is server-side and re-evaluated on every request against a live
consent. `scripts/smoke-test-consent.js` calls the API directly to prove refusal
while pending, after decline, after revocation and after expiry.

**"Where is the data stored, and is it secure?"**
PostgreSQL via Prisma. Email and phone are AES-256-GCM encrypted at rest with a
separate HMAC hash for lookup; passwords are bcrypt at cost 12. Uploaded
documents have no unauthenticated URL — every fetch re-checks ownership or
consent. Secrets come only from validated environment variables and the process
refuses to start in production with development secrets.

**"Is this ABDM integrated?"**
No, and the profile page says so. The ABHA identifier is stored as profile
metadata. A real integration needs sandbox credentials and a consent-manager
flow, which is roadmap, not this build.

**"Why no health score?"**
Because one number for "your health" would have to be invented. The health checks are
different: each one answers a single question, was tested on people it had never seen,
and shows which answers moved its score.

**"How accurate is it on scans?"**
Measured on 1,090 synthetic values (`docs/EVALUATION.md`): digital PDFs 100%,
clear scans 97.3% value accuracy, phone-photo quality 58.7% with 7.2% silent
errors. The UI warns on scans and shows doubtful values as Not compared. The
benchmark is synthetic and written by the team; say so before being asked.

**"What isn't finished?"**
Password reset (needs a mail service), OTP delivery (console stub), ABDM
integration, and any notification delivery. All four are named in
`docs/FINAL-FEATURE-MATRIX.md` rather than hidden.

---

## If something goes wrong mid-demo

| Symptom | Action |
|---|---|
| A page will not load | Double-click `STOP-ALL.bat`, then `START-ALL.bat`. If something does not start, its window shows why. |
| Upload stays "Being read" | The AI service is down. Close and start the app as above; the report is then read by itself. The demo accounts' reports still show the full pipeline. |
| A photo or scanned report fails | Tesseract was not found. **PDFs with real text still work** — use `Healthy check-up.pdf`. |
| Someone changed a demo account | Double-click `RESET-DEMO.bat`. |
| The database will not start | Double-click `SETUP-DATABASE.bat`, then `RUN-SETUP.bat`. |

Fallback: `node scripts/smoke-test.js` and `node scripts/smoke-test-consent.js`
exercise the entire stack from the command line and print 42 and 95 passing
assertions — a working demonstration even without the browser. The other three
(`smoke-test-features.js`, `smoke-test-scans.js`, `smoke-test-checks.js`) cover the
watch indicators and emergency card, the scans and the health checks.
