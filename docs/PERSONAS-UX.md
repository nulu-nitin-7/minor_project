# Health Buddy: Users, Personas and UX Decisions

**Status:** working document, October 2026. Personas are *composites built from published research and stated assumptions*. They are **not** the result of interviews with real users. Section 6 says what real testing would still be needed.

## 1. Who this product is for

Health Buddy lets a person keep their lab reports in one place, see which values fall outside the typical range, read a plain-language explanation, and let a doctor see selected records for a limited time. It informs; it never diagnoses.

That puts two very different groups in the same product: **patients**, who range from confident to barely digital, and **clinicians**, who have seconds, not minutes.

## 2. Evidence base (and how far it can be trusted)

| Source | What it says | What we took from it | Caveat |
|---|---|---|---|
| van der Mee et al., *J Med Internet Res* 2024, systematic review of 18 studies on how patients read numeric lab results | Horizontal bars with a reference range gave the best satisfaction and ease of use. Plain-language labels and takeaway messages improved understanding. Too many colours or too much information can overwhelm. For near-normal values, format changes how worried people are. | Range bars on every value; evaluative words (High / Low) next to colour; one short takeaway per report; restraint with colour. | Mostly US, mostly volunteers, 16 of 18 used mock results. |
| DAHLIA study of older people in rural India (as summarised by PRmoment) | About 11% digital literacy, health literacy 3-27% depending on domain, about 50% own any mobile phone, very few use a smartphone. Vision loss and low general literacy named as barriers. Social support from family and local health staff recommended. | Larger readable text on demand, short plain sentences, no unexplained jargon, a path a family member can help with. | Rural, 60+, secondhand summary; the original paper could not be opened here. Our likely early users are more urban and younger. |
| Ayushman Bharat Digital Mission figures reported by GKToday, July 2026 | Over 93.95 crore ABHA numbers and over 105 crore linked records. | India's health-record system is large and consent-based; our consent model should feel familiar. | Secondhand news report. ABHA integration is **not** built here. |

**Not research-backed (stated as design assumptions):** target reading level of roughly school grade 6-8 for patient-facing text; clinicians wanting a 30-second review; trust being built by showing where each number came from.

## 3. Personas

### P1. Ananya, 28, urban professional (the demo patient)
- **Context:** smartphone-first, gets a blood test yearly, receives a PDF on email or WhatsApp.
- **Wants:** "Am I okay? What changed since last time?" Quick, private, no clutter.
- **Fears:** a scary label she can't interpret; her data being shared without her say.
- **Needs from the product:** scannable summary, trend over time, clear consent control.

### P2. Ramesh, 64, retired, type 2 diabetes
- **Context:** older phone, reading glasses, a family member helps with apps. Reads some English; prefers simple words.
- **Wants:** to know which numbers matter and what to bring to the doctor.
- **Fears:** doing something wrong, jargon, small text, being told he has a disease by an app.
- **Needs:** large text on demand, plain wording, one obvious next step, big tap targets, a path where a relative can sit beside him.

### P3. Dr. Menon, 45, general physician
- **Context:** many patients a day, little time per record, wary of unverified data.
- **Wants:** the flagged values first, in context, and to know the file came from the patient and what was machine-read.
- **Fears:** acting on a misread number, liability for data they weren't meant to see.
- **Needs:** read-only access, expiry, a "latest report at a glance", provenance, a clear warning that values are machine-extracted.

### P4. First-time visitor / reviewer
- **Context:** opens the app cold, possibly registers a fresh account, has five minutes.
- **Needs:** an obvious start, honest empty states, and nothing that looks broken or overclaims.

### Known gap: Sunita, 41, caregiver for a parent
Manages a parent's records. **Not supported**: there is no delegated or family access. Listed in Section 5.

## 4. Principles that follow

1. **Say it in plain words first, the number second.** "10 test results are outside the typical range", not "10 biomarkers outside standard reference range".
2. **One obvious next step.** New users get three steps; returning users get an "Action Required" list with verbs.
3. **Never colour alone.** Every status has a word and an icon; ranges are shown as bars.
4. **Never diagnose.** Every AI-written text carries the disclaimer; urgent symptoms and medication questions are redirected to humans.
5. **Control stays with the patient and is reversible.** Grant, expiry, revoke, audit trail.
6. **Readable by default, scalable on demand.** A text-size control sits in every header.
7. **Be honest about what is machine-read.** Provenance on each report; clinicians see the same warning.

## 5. Decisions and their status

| Need | Decision | Status |
|---|---|---|
| P2: small text | Three-step text size control (100 / 115 / 130%), remembered, tested at phone width | **Done** |
| P2, P4: jargon | Plain wording on dashboard alerts and actions | **Done** |
| P4, P2: no guidance | "Get started in three steps" for accounts with no records | **Done** |
| P1, P2: too much on dashboard | Clinical Watch evidence shown as short value chips; explanation behind "Why this was flagged" | **Done** |
| P1: trust the range | Range bars on every value, flagged first | Already existed |
| P3: provenance and warning | Clinician page warns values are machine-read | **Done** |
| P2, P4: jargon on report page | Headings and tiles reworded ("Outside the typical range", "All results in this report", "Could not be checked"); a not-a-diagnosis line on flagged results | **Done** |
| P3: fast review | "Latest report at a glance" on the clinician patient page | **Done** |
| P1-P3: consent | Grant, revoke, expiry, audit, read-only clinician view | Already existed |
| P2: language | Hindi and other Indian languages | **Postponed.** The biggest gap for P2; needs translation and review by clinicians |
| Sunita: caregiver | Delegated or family access | **Postponed.** Needs a consent model for proxies |
| P2: low literacy | Voice reading of results | **Postponed** |
| All: ABHA | Link an ABHA number, import from ABDM | **Postponed.** Field exists; no integration |

## 6. What has not been validated

- No interviews or usability tests with real patients or doctors were done. Everything above is inference from literature and judgement.
- Suggested next step: five short sessions (two older adults with a relative, one young adult, two clinicians). Tasks: upload a report, say which values are high, find how to stop a doctor seeing it. Measure time to complete, errors, and whether the person can restate in their own words what the report says. Fix what three or more people trip on.
- Reading level of the app's text has not been measured with a tool.
