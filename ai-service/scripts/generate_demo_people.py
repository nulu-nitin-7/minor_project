"""Generate the SYNTHETIC reports behind the demo patients, and files to upload live.

Every name, ID and value is invented. generate_samples.py calls write_all(), so
the one command makes everything in sample-data/:

  demo-people/  reports that `npm run seed` puts in the demo patients' accounts.
                The file names must match backend/prisma/demo-people.ts.
  to-upload/    files to add by hand while showing the project.
"""
from __future__ import annotations

import random
from pathlib import Path

import fitz  # PyMuPDF
from PIL import Image, ImageChops, ImageFilter

from generate_samples import _report_lines, render_pdf, render_png, render_scanned_pdf

# short key: (name printed on the report, unit, interval for men, interval for women)
TESTS = {
    "HB":  ("Hemoglobin", "g/dL", "13.0 - 17.0", "12.0 - 15.0"),
    "WBC": ("Total Leukocyte Count", "/cumm", "4000 - 11000", "4000 - 11000"),
    "RBC": ("Red Blood Cell Count", "million/cumm", "4.5 - 5.9", "4.1 - 5.1"),
    "PLT": ("Platelet Count", "/cumm", "150000 - 450000", "150000 - 450000"),
    "GLU": ("Fasting Blood Glucose", "mg/dL", "70 - 99", "70 - 99"),
    "A1C": ("HbA1c", "%", "4.0 - 5.6", "4.0 - 5.6"),
    "TC":  ("Total Cholesterol", "mg/dL", "< 200", "< 200"),
    "LDL": ("LDL Cholesterol", "mg/dL", "< 100", "< 100"),
    "HDL": ("HDL Cholesterol", "mg/dL", "> 40", "> 50"),
    "TG":  ("Triglycerides", "mg/dL", "< 150", "< 150"),
    "ALT": ("SGPT (ALT)", "U/L", "7 - 56", "7 - 56"),
    "AST": ("SGOT (AST)", "U/L", "10 - 40", "10 - 40"),
    "CRE": ("Serum Creatinine", "mg/dL", "0.7 - 1.3", "0.6 - 1.1"),
    "TSH": ("TSH", "mIU/L", "0.4 - 4.0", "0.4 - 4.0"),
}

SECTIONS = [
    ("COMPLETE BLOOD COUNT", ("HB", "WBC", "RBC", "PLT")),
    ("DIABETES PROFILE", ("GLU", "A1C")),
    ("LIPID PROFILE", ("TC", "LDL", "HDL", "TG")),
    ("LIVER FUNCTION", ("ALT", "AST")),
    ("KIDNEY FUNCTION", ("CRE",)),
    ("THYROID FUNCTION", ("TSH",)),
]

RAHUL = dict(patient="Rahul Deshmukh (synthetic)", patient_id="HB-DEMO-2001", age="47 Years", sex="Male")
PRIYA = dict(patient="Priya Nair (synthetic)", patient_id="HB-DEMO-2002", age="29 Years", sex="Female")
SURESH = dict(patient="Suresh Patil (synthetic)", patient_id="HB-DEMO-2003", age="68 Years", sex="Male")
MEERA = dict(patient="Meera Iyer (synthetic)", patient_id="HB-DEMO-2004", age="54 Years", sex="Female")
VISITOR = dict(patient="Demo Person (synthetic)", patient_id="HB-DEMO-3001", age="34 Years", sex="Female")

DR_RAO = "Dr. Kavita Rao (synthetic)"

# (file name, person, collection date, values, referring doctor)
DEMO_PEOPLE = [
    # Type 2 diabetes coming under control.
    ("Diabetes check Feb 2026.pdf", RAHUL, "12-Feb-2026",
     dict(GLU="212", A1C="9.1", TC="238", LDL="156", HDL="36", TG="264", ALT="61", AST="42", CRE="0.9"), DR_RAO),
    ("Diabetes check May 2026.pdf", RAHUL, "14-May-2026",
     dict(GLU="168", A1C="8.0", TC="214", LDL="132", HDL="38", TG="208", ALT="52", AST="37", CRE="0.9"), DR_RAO),
    ("Diabetes check Aug 2026.pdf", RAHUL, "13-Aug-2026",
     dict(GLU="134", A1C="7.0", TC="188", LDL="108", HDL="41", TG="164", ALT="44", AST="33", CRE="1.0"), DR_RAO),
    ("Full check-up Nov 2026.pdf", RAHUL, "19-Nov-2026",
     dict(HB="14.8", WBC="7400", RBC="5.0", PLT="2,52,000", GLU="108", A1C="6.3", TC="172", LDL="94",
          HDL="44", TG="138", ALT="36", AST="29", CRE="1.0", TSH="2.3"), DR_RAO),

    # Low haemoglobin recovering. The second report is a phone photo.
    ("Blood count Mar 2026.pdf", PRIYA, "09-Mar-2026",
     dict(HB="8.9", WBC="6800", RBC="3.6", PLT="3,98,000"), None),
    ("Blood count Apr 2026 (phone photo).jpg", PRIYA, "20-Apr-2026",
     dict(HB="10.3", WBC="7100", RBC="3.9", PLT="3,62,000"), None),
    ("Blood count Jun 2026.pdf", PRIYA, "15-Jun-2026",
     dict(HB="11.6", WBC="6500", RBC="4.2", PLT="3,21,000"), None),
    ("Full check-up Sep 2026.pdf", PRIYA, "21-Sep-2026",
     dict(HB="12.9", WBC="6900", RBC="4.5", PLT="2,88,000", GLU="86", A1C="5.3", TC="176", LDL="96",
          HDL="56", TG="112", ALT="22", AST="21", CRE="0.7", TSH="2.0"), None),

    # Creatinine creeping up while haemoglobin falls: the one a doctor should look at.
    ("Kidney check Jul 2025.pdf", SURESH, "10-Jul-2025",
     dict(HB="13.6", WBC="7600", RBC="4.8", PLT="2,34,000", GLU="94", CRE="1.2"), None),
    ("Kidney check Dec 2025.pdf", SURESH, "11-Dec-2025",
     dict(HB="13.1", WBC="7200", RBC="4.6", PLT="2,28,000", GLU="96", CRE="1.4"), None),
    ("Kidney check May 2026.pdf", SURESH, "07-May-2026",
     dict(HB="12.6", WBC="7900", RBC="4.4", PLT="2,19,000", GLU="95", CRE="1.6"), None),
    ("Kidney check Nov 2026.pdf", SURESH, "12-Nov-2026",
     dict(HB="11.9", WBC="7300", RBC="4.2", PLT="2,11,000", GLU="97", TC="184", LDL="98", HDL="42",
          TG="146", CRE="1.9"), None),

    # Underactive thyroid settling. The second report is an image-only scan.
    ("Thyroid profile Jan 2026.pdf", MEERA, "22-Jan-2026",
     dict(TC="246", LDL="162", HDL="52", TG="172", ALT="72", AST="48", TSH="11.2"), DR_RAO),
    ("Thyroid profile Apr 2026 (scanned).pdf", MEERA, "16-Apr-2026",
     dict(TC="221", LDL="138", HDL="53", TG="154", ALT="51", AST="36", TSH="6.4"), DR_RAO),
    ("Thyroid profile Jul 2026.pdf", MEERA, "16-Jul-2026",
     dict(TC="192", LDL="98", HDL="55", TG="138", ALT="38", AST="29", TSH="3.1"), DR_RAO),
]

TO_UPLOAD = [
    ("Healthy check-up.pdf", VISITOR, "14-Dec-2026",
     dict(HB="13.4", WBC="6700", RBC="4.6", PLT="2,74,000", GLU="84", A1C="5.1", TC="168", LDL="88",
          HDL="61", TG="96", ALT="24", AST="22", CRE="0.8", TSH="1.8"), None),
    ("Diabetes - before treatment.pdf", VISITOR, "11-Mar-2026",
     dict(GLU="186", A1C="8.4", TC="228", LDL="148", HDL="42", TG="218", CRE="0.8"), None),
    ("Diabetes - after treatment.pdf", VISITOR, "10-Dec-2026",
     dict(GLU="112", A1C="6.2", TC="184", LDL="96", HDL="52", TG="142", CRE="0.8"), None),
    ("Low haemoglobin.pdf", VISITOR, "07-Dec-2026",
     dict(HB="7.8", WBC="6200", RBC="3.3", PLT="4,12,000"), None),
    ("Phone photo of a report.jpg", VISITOR, "09-Dec-2026",
     dict(HB="11.2", GLU="118", TC="212", LDL="134", HDL="47", TG="158", TSH="5.6"), None),
    ("Scanned report.pdf", VISITOR, "02-Dec-2026",
     dict(HB="12.6", WBC="12400", RBC="4.3", PLT="2,95,000", ALT="68", AST="44", CRE="0.9"), None),
]

LETTER = [
    ("title", "SUNRISE CLINIC, PUNE"),
    ("sub", "*** SYNTHETIC SAMPLE LETTER - GENERATED FOR SOFTWARE TESTING ONLY ***"),
    ("rule", ""),
    ("row", "To: Demo Person (synthetic)"),
    ("row", ""),
    ("row", "This is a reminder of your follow-up appointment with Dr. A. Menon."),
    ("row", ""),
    ("row", "Day   : Thursday, 14 January 2027"),
    ("row", "Time  : 10:30 in the morning"),
    ("row", "Place : Sunrise Clinic, first floor, room 4"),
    ("row", ""),
    ("row", "Please bring your earlier reports and a list of the medicines you take."),
    ("row", "If you cannot come, call the clinic at least one day before."),
    ("rule", ""),
    ("sub", "This letter is fictitious. For Health Buddy demonstration purposes only."),
]


def _rows(values: dict[str, str], sex: str) -> list:
    rows: list = []
    for title, keys in SECTIONS:
        present = [k for k in keys if k in values]
        if not present:
            continue
        rows.append(f"--- {title} ---")
        for key in present:
            name, unit, men, women = TESTS[key]
            rows.append((name, values[key], unit, men if sex == "Male" else women))
    return rows


def render_phone_photo(path: Path, lines: list[tuple[str, str]]) -> None:
    """The page lying on a desk, a little crooked and unevenly lit, as a phone sees it."""
    flat = path.with_suffix(".tmp.png")
    render_png(flat, lines, dpi=240)
    with Image.open(flat) as rendered:
        # Ink on paper is heavier than the thin font drawn on screen.
        page = rendered.convert("RGB").filter(ImageFilter.MinFilter(3))
    flat.unlink()
    # The report fills the upper part of the sheet; the photo is taken close to it.
    page = page.crop((0, 0, page.width, int(page.height * 0.62)))

    margin = 140
    photo = Image.new("RGB", (page.width + 2 * margin, page.height + 2 * margin), (121, 92, 70))
    shadow = Image.new("L", photo.size, 0)
    shadow.paste(150, (margin + 18, margin + 24, margin + 18 + page.width, margin + 24 + page.height))
    photo.paste((58, 42, 32), (0, 0), shadow.filter(ImageFilter.GaussianBlur(22)))
    photo.paste(ImageChops.multiply(page, Image.new("RGB", page.size, (253, 250, 243))), (margin, margin))

    # A slight tilt and lean: each corner of the picture moves by a different amount.
    width, height = photo.size
    photo = photo.transform(
        photo.size, Image.Transform.QUAD,
        (36, 14, 11, height - 22, width - 30, height - 6, width - 8, 46), Image.Resampling.BICUBIC,
    )

    # Light falling from one side. Only the middle of the turned gradient is used,
    # because turning it leaves empty corners.
    ramp = Image.linear_gradient("L").rotate(35, Image.Resampling.BICUBIC, expand=True)
    middle = ramp.width // 2
    ramp = ramp.crop((middle - 90, middle - 90, middle + 90, middle + 90))
    light = ramp.resize(photo.size, Image.Resampling.BICUBIC).point(lambda v: 190 + v * 65 // 255)
    photo = ImageChops.multiply(photo, Image.merge("RGB", (light, light, light)))

    # Seeded, so the file is the same every time it is made.
    grain = Image.frombytes("L", photo.size, random.Random(7).randbytes(photo.width * photo.height))
    photo = Image.blend(photo, Image.merge("RGB", (grain, grain, grain)), 0.035)
    photo.filter(ImageFilter.GaussianBlur(0.6)).save(path, "JPEG", quality=84, optimize=True)


def _write(folder: Path, entry: tuple) -> None:
    file_name, person, day, values, doctor = entry
    extra = {"referred_by": doctor} if doctor else {}
    lines = _report_lines(
        **person, collected=f"{day} 08:10", reported=f"{day} 16:30",
        rows=_rows(values, person["sex"]), **extra,
    )
    path = folder / file_name
    if path.suffix == ".jpg":
        render_phone_photo(path, lines)
    elif "scan" in file_name.lower():
        render_scanned_pdf(path, lines)
    else:
        render_pdf(path, lines)


def write_all(out_dir: Path) -> None:
    for name, entries in (("demo-people", DEMO_PEOPLE), ("to-upload", TO_UPLOAD)):
        folder = out_dir / name
        folder.mkdir(parents=True, exist_ok=True)
        for entry in entries:
            _write(folder, entry)
    render_pdf(out_dir / "to-upload" / "Appointment letter.pdf", LETTER)
