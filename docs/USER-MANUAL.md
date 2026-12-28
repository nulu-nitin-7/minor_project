# Health Buddy — User Manual

Health Buddy keeps your medical reports in one place, reads the laboratory values out of them, shows which values fall outside the usual range, explains them in plain language, and lets you share them with a clinician on your terms.

**Important.** Health Buddy is an information tool. It does not diagnose, prescribe or treat, and it cannot replace a clinician. If you feel unwell, contact a clinician or emergency services. The demonstration uses invented reports only.

---

## 1. Getting started

**Open the app** at the address your administrator gives you (locally: `http://localhost:5173`).

**Create an account.** Choose *Create an account*, pick **Patient** or **Clinician**, and enter your name, email and a password. Clinicians can also add their specialisation, city, clinic and licence number. Your email and phone number are stored encrypted. Your password cannot be recovered by anyone, including the administrator.

**Sign in.** Use your email and password. You stay signed in while you work; if your session expires the app renews it without losing what you were doing.

> Password reset by email is not available in this release.

**Demonstration accounts** (synthetic data):

| Role | Email | Password |
|---|---|---|
| Patient | `patient@healthbuddy.ai` | `Demo@12345` |
| Clinician | `doctor@healthbuddy.ai` | `Demo@12345` |

Six more demonstration people use the same password. They are listed in the project's README.

---

## 2. Home

*Home* shows, from your own data only:

- **Latest report:** how many values are in range, with one dot for each value.
- **Waiting for you:** access requests, overdue reminders or files that could not be read. Your share code is here too.
- **Outside the reference range:** the values to ask about in your newest report. It appears only if there are any.
- **Worth watching:** see section 6.
- **Check for signs of a disease:** a link to every health check and scan check, see section 7.
- **Recent in MedLens, reminders and access history.**

On a computer the pages are listed on the left. On a phone they are at the bottom, with the rest under **More**. The moon button switches to dark colours, and the **A** button makes the text larger.

---

## 3. MedLens: upload a report

**MedLens** is the part of Health Buddy that handles your PDFs and reports. It reads the file, picks out the results, compares them with reference ranges and explains them. Open it from *MedLens* in the menu.

1. Select **Add a report**, then drop files or choose them. PDF, JPEG, PNG, WebP and TIFF are accepted. You can add up to 10 files at once; each appears in a waiting list where you can remove it before uploading, and each is uploaded and read in turn with its own result.
2. Choose the record type. You can also add the date, the laboratory and tags.
3. Select **Upload and read report**. The report appears in the list with a status that updates by itself: *Waiting to be read*, *Being read*, then its result.

A digital PDF is read directly from its text. A scan or photo is read by text recognition, which takes a few seconds.

**If a report shows *Not read*,** open it and choose **Read again**. Your file is kept even when reading fails.

### Scan check: X-ray, ultrasound and MRI pictures
Scans have their own page, *Scan check*, in the menu.

1. Choose *Chest X-ray*, *Thyroid ultrasound*, *Breast ultrasound* or *Brain MRI*. The chest X-ray check is for children only.
2. Add the scan as a picture, not a PDF, and select **Upload and score scan**. The first scan after the app starts can take up to a minute.
3. The result shows a score or the closest match, and a heatmap of the areas that influenced it.

An experimental prediction model does this, and it can be wrong. The breast model misses most cancers in scans unlike the ones it was trained on. **A flagged scan is not a finding of disease, and any other result does not rule it out.** Always rely on the radiology report and your doctor.

Your earlier scans are listed at the bottom of the page. They are also in *MedLens* with your other reports.

---

## 4. MedLens: read your results

Open a report to see:

- **What this report says, in plain words:** a short summary with a medical disclaimer. It says whether fixed rules wrote it or a language model reworded it.
- **Outside the reference range:** only the values to ask about, if there are any.
- **All results in this report**, grouped by panel. Each row shows your value and unit, where it sits on the reference range, the source of that range, a status of **In range, High, Low** or **Not compared**, and a reading certainty.
- **How MedLens read this report:** file details, whether the text came from the PDF or from text recognition, and when it was read.
- **Original file:** opens the document you uploaded. Only you, and clinicians you gave access, can open it.

Some ranges differ for men and women. MedLens uses the sex printed on the report. If none is printed, it uses a wider combined range.

### If your report was a scan or a photo
A notice appears above the results: *Read from a photo or scan*. Text recognition can misread digits, especially in photos, so **compare each value with your original report before relying on it.** Values the system is not sure about are shown as **Not compared** rather than guessed, with the note that the number may have been misread.

### Edit and organise
Use **Edit details** to correct the report date, laboratory, notes, tags or type. The system guesses; you correct. Use **Delete** to remove a report from your list. The record of who accessed it is kept.

### Find reports
The *MedLens* page lets you search, sort and filter by status, type, tag and date, and see the reports as a list or as cards. The filter is in the page address, so you can bookmark it.

---

## 5. Trends and comparison

*Trends* draws a chart for each test that appears in at least two reports, with the reference range shaded and a one-line observation: increased, decreased, stable, newly abnormal, or returned to range. A single reading is not shown as a trend, and the page says so.

*Compare* places two of your reports side by side, test by test, including tests that were added or not repeated.

---

## 6. Worth watching

The **Worth watching** panel on *Home* compares the newest value of each test with published guideline thresholds: blood sugar (ADA), haemoglobin (WHO), cholesterol and blood fats (NCEP ATP III), and out-of-range kidney, thyroid, liver and blood-count markers.

Each item is labelled either **Worth keeping an eye on** or **Worth discussing with a clinician**. It shows the exact values it used, with their dates and a link to the report, and the guideline behind it.

This is **not a diagnosis.** It does not give treatment, diet or medication advice. Blood pressure is not part of laboratory reports, so it is not assessed. If nothing is flagged, the panel says so, and covers only the tests printed on your reports.

---

## 7. Health checks

*Health checks* has seven short forms: heart disease, diabetes, kidney disease, depression, anxiety, OCD and Parkinson's disease. A trained model compares your answers with those of people in a public study.

1. Choose a check. Anything Health Buddy already knows from your profile or your latest report is filled in, with a note saying where it comes from. You can change it.
2. Answer the questions. Skip what you do not know; at least half of the answers are needed.
3. Select **See the result**. You get a score from 1 to 99. 50 or more means that your answers look more like those of people with the condition.
4. **What moved this score** shows how much each answer raised or lowered it. Change an answer to see the difference.

To see how a check works without your own answers, press one of the buttons under **Try a sample person**, or use **Load answers from a file**. The Parkinson's check needs measurements from voice software, so a sample person is the easiest way to try it.

Your results are saved in your list only if *Keep the result in my list* is ticked. Clinicians, the health summary and the assistant never see them. You can delete a result at any time.

**A score is not a diagnosis, and a low score does not rule anything out.** If you feel unwell or worried, talk to a doctor. The depression, anxiety and OCD checks show a free helpline.

---

## 8. Ask the assistant

*Assistant* answers questions about **your own** results ("Which of my values are high?", "How has my HbA1c changed?"). Every answer names the report it came from. Requests for a diagnosis, a prescription, treatment or a prognosis are politely refused.

---

## 9. Share with a clinician

You decide who sees what, for how long. Open *Sharing*.

### When a clinician asks
A clinician asks with your **share code**. It is on *Home*, *Sharing* and *Profile*. It is not your email, and you can get a new one at any time. The request appears under **Requests** with their specialisation, clinic, licence number and reason. Choose how long they can read (24 hours to 30 days) and select **Approve**, or select **Decline**.

### Give access yourself
Select **Give a doctor access**, find the clinician and choose for how long.

### Share in person
Open **Share in person** and select **Make a QR code**. The code works for 5, 15 or 60 minutes and only once. The clinician scans it, or types the code under it, while signed in. You can cancel an unused code at any time.

### End access
Under **Has access**, select **End access**. It takes effect the next time the clinician opens anything. Access also ends by itself when the time runs out. Past access is listed under **Ended**.

### Who looked?
*Access history* lists every time your records were opened, changed or shared, including by clinicians, with the time.

---

## 10. Emergency card

On *Profile*, **Emergency card** makes a QR code that any phone camera can read with no sign-in and no internet.

1. Tick what you want on it: name, blood group, allergies, ongoing conditions, emergency contact. Only details you have entered in your profile can appear. Save your profile first so the card uses your latest details.
2. Select **Make the card**, then **Download the image** and print it.

**Anyone holding the printed code can read what is on it.** Include only what you are comfortable with and keep the printout somewhere you control. The card states that the details are entered by you and are not verified by a clinician. Making a card is recorded in your access history.

---

## 11. Export a summary

On *Home*, **Download summary** downloads a PDF built only from your stored values. Anything you have not entered prints as "Not provided", and the disclaimer is on the first page.

---

## 12. Reminders

*Reminders* holds notes to yourself about tests and visits. They appear in the app only. Health Buddy does not send emails, texts or alerts.

---

## 13. Your profile

Keep your date of birth, sex, blood group, allergies, conditions and emergency contact up to date. **Nothing is filled in for you.** A missing value stays blank. Your sex is used in the haemoglobin check under *Worth watching*.

---

## 14. For clinicians

After you register as a clinician:

1. **Connect a patient:** if the patient is with you, scan their QR code or type the code under it, and you get access straight away. If not, enter their share code and a reason, and the patient decides.
2. **Patients:** lists only patients who currently allow you access. The list empties for a patient the moment they end your access.
3. Open a patient to see the records, trends and profile fields they have shared, **read-only**. You cannot edit or delete anything. Each view is recorded in the patient's access history.

---

## 15. Privacy and security at a glance

- Passwords are stored as bcrypt hashes. Email and phone number are encrypted at rest.
- Documents have no public web address. Each request re-checks that you own the document or hold a live consent.
- Every read of your records is written to your access history.
- Deleted reports vanish from view without revealing that they existed.

---

## 16. Troubleshooting

| Problem | What to do |
|---|---|
| Report stays on *Being read* | The reading service may be down. Ask the administrator to restart Health Buddy. The report is then read by itself. |
| An image upload fails but PDFs work | The text-recognition engine is not installed on the server. Digital PDFs still work. |
| A value looks wrong on a scan | Compare it with your original; scans can be misread. Re-upload a clearer copy or a digital PDF. |
| A test is missing | The system recognises 14 tests: haemoglobin, red and white cell counts, platelets, fasting glucose, HbA1c, creatinine, TSH, total cholesterol, LDL, HDL, triglycerides, ALT and AST. |
| "Too many attempts" | Sign-up and sign-in are rate limited; wait a minute and try again. |
