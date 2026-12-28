# Product

<!-- impeccable:product-schema 1 -->

## Register

product

## Platform

web

## Users

Two distinct roles, doing genuinely different jobs, so they get different products rather than one product with disabled buttons.

Primary: patients managing their own health record. A non-clinical person who has just collected a lab report (PDF or a phone photo) and wants to understand it — which values are outside the normal range, what that means in plain language, how a value has moved over time — and to keep those records in one place they control. Often on a phone, often anxious, rarely fluent in medical terminology.

Secondary: clinicians who have been granted time-boxed, consent-based access to a specific patient's records. They arrive to read, not to edit: patient identity, consent scope and expiry, record chronology, and abnormal findings, in a read-only clinical view whose every access is recorded in the patient's audit trail.

## Product Purpose

Health Buddy is a unified digital health record platform. **MedLens** is its report feature: uploading, reading, explaining and storing PDFs, report images and scans. Patients upload medical reports (including as a queue of up to ten files at once); the platform runs OCR / text extraction, deterministically extracts a fixed set of supported laboratory parameters with their units, reference ranges and a confidence per value, flags each value HIGH / LOW / NORMAL / UNKNOWN, and produces a patient-friendly explanation grounded strictly in the extracted data. Patients can view trends across reports, compare two reports, see watch indicators (guideline-threshold risk cards for blood sugar, haemoglobin, cholesterol and fats, kidney, thyroid, liver and blood counts — worded as "worth discussing with a clinician," never a diagnosis), share records with clinicians under explicit consent (with approve / decline / revoke, scope, expiry, QR hand-off, and a full audit trail), generate a printable emergency card (a QR holding only patient-chosen details — name, blood group, allergies, conditions, emergency contact — readable offline, with a warning that anyone holding it can read it), ask a health assistant grounded in their own records, export a PDF summary, and manage in-app reminders.

Success is a patient who opens the product and can honestly say: "I can understand my health record here" — the abnormal value is obvious, the plain-language explanation is trustworthy, and it is unmistakably clear who can see the record and for how long.

## Positioning

The health record that reads your reports honestly: laboratory values are extracted and compared against published reference ranges — never invented by a language model — and every sharing decision stays under the patient's explicit, revocable control.

## Brand Personality

Calm, clinical, precise, human. The voice is that of a trustworthy clinical instrument, not a consumer wellness app and not a marketing site. It states what it did ("Analysis completed", "3 values outside the reference range") rather than performing intelligence. It never exaggerates its own capability, never implies a diagnosis, and is explicit about the boundary between deterministic extraction and language-model interpretation. Warmth comes from clarity and control given back to the patient, not from decoration.

## Anti-references

Not a generic AI dashboard, not a startup landing page, not a Dribbble concept, not a template admin panel, not a futuristic sci-fi interface. No purple AI gradients, glassmorphism, glowing cards, neon accents, floating blobs, or "AI sparkle" aesthetics. No invented health scores, no invented clinical conclusions, no decorative statistics, no marketing slogans inside the product. No oversized hero cards or whitespace that hides functionality; density is a feature when a patient needs data. Color is never the only carrier of clinical meaning.

## Design Principles

Truth over performance. The UI communicates exactly what the product does — deterministic extraction is labelled as such, language-model interpretation is labelled as such, and unavailable data is shown as unavailable, never guessed or invented.

Medical information hierarchy first. Abnormal findings surface before the full table; report identity, clinical status, processing status, and user actions are visually distinct. Decoration never outranks data.

Discoverable breadth without overwhelm. The product has many features; a coherent information architecture makes them findable without turning the interface into a wall of widgets.

Control is legible. Consent, scope, expiry, and revocation are always visible and never buried. A patient can see who can access their record and end that access in one obvious step.

One designed system. Every screen composes from shared primitives so the product reads as a single instrument, not a set of similar-looking pages. Earned familiarity over novelty — the tool disappears into the task.

## Accessibility & Inclusion

Target WCAG 2.1 AA. Body text meets ≥4.5:1 contrast; status is always paired with a label or icon so color is never the sole signal. Semantic HTML, keyboard navigation, visible focus states, labelled form controls, accessible dialogs and tables, and appropriate touch targets on mobile. Every animation has a `prefers-reduced-motion` alternative. Responsive from 390px through 1440px, with structural (not merely stacked) changes at mobile widths and tables that stay usable.

## Operating Context

Built and evaluated as a university capstone project: scored against a written proposal and a broader feature roadmap, with periodic milestone evaluations and an eventual viva/demo rather than a live launch. Nothing is deployed to any hosting environment yet — containers exist but are unbuilt. Design and copy must stay honest about this: no claims of scale, uptime, production hosting, or real-world clinical adoption the project hasn't earned.

## Capabilities and Constraints

- Extraction is deterministic: a fixed set of 14 laboratory parameters, matched to units and published reference ranges. A language model is optional and only explains values that were already extracted. If it is unavailable, the product falls back to a deterministic explanation rather than failing.
- Extraction reliability depends heavily on input quality and is not uniform — a confidence signal, not a single "it works" claim: digital PDF text is fully reliable (100% recall and value accuracy in the project's own benchmark); a lightly degraded scan is close (97.3% value accuracy); a phone photo is not reliable (58.7% value accuracy, 7.2% of values silently wrong). The UI must carry an OCR-quality notice and a per-value "check this value" cue rather than presenting a phone-photo extraction with the same confidence as a digital PDF.
- A separate, optional NLP engine (spaCy + medspaCy) can run the extraction step when its language model (`en_core_web_sm`) is installed; without it, extraction silently falls back to the rule-based engine. This is distinct from the optional LLM explainer above — two independent "optional AI, deterministic fallback" paths, both of which the UI should be able to label honestly rather than present as one monolithic AI.
- Seven health checks (heart disease, diabetes, kidney disease, depression, anxiety, OCD, Parkinson's disease) score a person's answers with models trained in `model-training/`. The UI must show the score as a pattern score and never as a diagnosis or a probability of being ill, must never present a low score as an all-clear, and must always show how much each answer raised or lowered it. The mental health checks always show a free helpline. Results are private to the patient: clinicians, the health summary and the assistant never see them.
- Chest X-ray, thyroid ultrasound, breast ultrasound and brain MRI images can be scored by optional, experimental image models, under the same rules for wording. A heatmap always goes with the score.
- The models' limits and measured error rates are kept in `model-training/README.md`, `docs/THYROID-MODEL.md` and `docs/BRAIN-BREAST-MODEL.md`, not on the pages. The Health checks pages show no accuracy figures (the owner's decisions, December 2026).
- OCR: embedded PDF text first, Tesseract for scanned pages and photos.
- Every AI-generated explanation carries a medical disclaimer. The product is informational decision support, never a diagnosis.
- Local-first by default: local file storage, in-memory cache when Redis is off, and local PostgreSQL. S3, Redis and OpenAI are optional and off unless configured. No secrets are committed.
- ABHA is a profile field only (a validated 14-digit number or `name@abdm` address). There is no ABDM integration. Design must not imply one.
- Roles are patient and doctor, enforced by RBAC, plus a third ADMIN role that is not self-assignable and has no dedicated product surface documented here — design must not invent an admin dashboard for it.
- Doctor access is read-only, consent-scoped and time-boxed, and every access is logged. A clinician's registration number is collected and displayed to patients but not verified against any medical-council registry — design must not imply verified credentialing.
- Roadmap items not built, which design must not imply: MongoDB storage of extracted data, ABDM/ABHA linkage, version history, Google sign-in, authenticator-app 2FA, ZIP upload, one composite score for overall health (deliberately omitted), blood-pressure-based risk indicators (blood pressure isn't a lab value this system reads), and any production hosting.

## Evidence on Hand

- Synthetic lab reports in `sample-data/`: general samples, the demo patients' reports (`demo-people/`), and files to upload while showing the product (`to-upload/`).
- Public research data without names, for the prediction models only: sample scans (`sample-data/scans/`), sample people (`sample-data/health-checks/`) and training data (`model-training/data/`). Each has its source and licence next to it. Nothing else about real patients may be added.
- Measured test results for every model we trained, in `model-training/README.md`.
- Seeded demo accounts for five patients and three doctors (`backend/prisma/demo-people.ts`), used to show trends, sharing and the consent flow.
- A synthetic, team-authored accuracy and latency benchmark exists (1,090 values across digital-PDF, scanned, and phone-photo inputs; `docs/EVALUATION.md`). It supports "reliable on the layouts tested," not independent or clinical validation — future work must not present it as a third-party, regulatory, or clinically validated benchmark.
- No testimonials, customer logos, independent clinical validation, or regulatory approval exist. Future work must not fabricate or imply any.
