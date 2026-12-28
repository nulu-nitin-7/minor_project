# Design system: Health Buddy

This replaces the earlier blue and glass design. Nothing from it is in use. The live values are in `frontend/src/index.css`; if this file and the code disagree, the code is right.

## The idea

People open Health Buddy to find out what a lab report says. So the main picture is a **lens over a report**. It is the logo (two circles that overlap to form a lens), the 3D scene on the entry pages, and the name of the report feature, MedLens.

The mood is calm and plain: a pale mist background, white panels without borders, one deep green-blue accent, and full sentences instead of labels in capitals.

## Colour

Every colour is a CSS variable with a light and a dark value. Use the Tailwind names (`bg-surface`, `text-muted`), never a fixed colour.

| Role | Light | Dark | Use |
|---|---|---|---|
| `canvas` | `#e9f2ef` | `#0b2020` | Page background |
| `surface` | `#ffffff` | `#122e2c` | Panels |
| `sunken` | `#f0f6f4` | `#193835` | Form fields and areas inside a panel |
| `ink`, `ink-soft`, `muted`, `faint` | `#12312f` to `#596f6c` | `#eaf4f1` to `#8ea6a1` | Text, strongest to weakest |
| `line-strong` | `#758f89` | `#6a8a86` | Borders of form fields |
| `primary` | `#0e6660` | `#7dd3c6` | Main buttons, links, the current page |
| `primary-soft` | `#d9ece7` | `#1a4542` | Selected rows and chips |
| `deep` | `#0c4a47` | `#14504c` | The one dark card on a page |
| `sky`, `sky-ink` | `#dfeaf5`, `#234a6d` | `#1b3a4c`, `#b9d8ee` | Side panels that explain or help |

### Result colours

| Status | Text | Background |
|---|---|---|
| In range | `normal` `#2a7042` | `normal-soft` `#e3f1e5` |
| High | `high` `#a63d4b` | `high-soft` `#fae9ea` |
| Low | `low` `#855508` | `low-soft` `#faf0da` |
| Not compared | `unknown` `#566a72` | `unknown-soft` `#ecf1f3` |

High is a muted clay red, not an alarm red, because an out-of-range value is something to ask about and not an emergency signal.

### What moved a score

| Role | Light | Dark | Use |
|---|---|---|---|
| `raised` | `#c9571b` | `#e07b3f` | Bar to the right: the answer raised the score |
| `lowered` | `#2a78d6` | `#3d8fd9` | Bar to the left: the answer lowered the score |

The two can be told apart with every common kind of colour blindness. The side of the bar and the sign of the number say the same thing.

**A colour never carries the meaning alone.** Each status also has a word, and usually an icon.

Text meets 4.5:1 and form borders meet 3:1 in both themes (WCAG 2.1 AA). Check again if you change a value.

## Type

One typeface: **Atkinson Hyperlegible Next**, made by the Braille Institute for people with low vision. It keeps similar characters apart, such as 1, l and I, or 0 and O, which matters when someone is reading a lab value. It is served from the app itself, so no request goes to a font service.

- Two weights: 400 for text and 600 for headings, buttons and values.
- Sentence case everywhere. No capitals for decoration.
- Numbers that people compare use `.tabular`, so digits line up.
- Readers can choose a larger text size from the "A" button.

## Shape and depth

- Panels: 24px corners (32px for the `deep` and `sky` cards), no border and no shadow. The background colour separates them.
- Buttons, tabs and chips: fully rounded.
- Form fields: 14px corners with a visible border.
- Shadows appear only on things that float, such as dialogs and messages.
- Do not put a panel inside a panel. Use `sunken` for an area inside one.

## Layout

- **1024px and wider:** a 17rem sidebar holds the main action, the pages, and the account.
- **Narrower:** a top bar and a bottom tab bar with Home, MedLens and Checks, the main action and "More".
- Each page starts with `PageHeader`: the page name and one sentence about it.
- A page has at most one `deep` card, for the single most important fact.
- Result tables become stacked rows on phones, so nothing scrolls sideways.

## The 3D scene

Files: `src/three/lensScene.ts`, `src/three/sampleReport.ts`, `src/components/ReportLens.tsx`.

- It shows a sample report with made-up values. Moving the lens reads one line, and the card below says the same thing in text.
- The buttons under the scene do the same job for keyboard and screen-reader users. The canvas is hidden from screen readers.
- All shapes are built in code. There are no model files to download or license.
- three.js loads separately (about 144 kB compressed) and only on the entry pages, so it does not delay the form.
- It draws only while something moves, and it does not follow the pointer if the system asks for reduced motion.
- Without WebGL, `src/assets/medlens-report.webp` is shown. Take that picture again if the scene changes.

## Components

Shared parts are in `src/components/ui.tsx`. Use them instead of new one-off versions.

- `Button`: primary, secondary, ghost, subtle and danger. One primary button per area.
- `Panel` and `PanelHeader`: a title and an optional sentence. No icon boxes.
- `StatusChip`, `RecordStatusChip`, `StatusBadge`, `FindingsBadge`: the only way to show a status.
- `RangeBar`: one value on its reference range. The band is the range and the dot is the value.
- `RangeShift`: an earlier and a later value on one range. A ring is the earlier value and a filled dot is the later one.
- `SegmentBar`: a total split into counted parts.

Every graphic has a text label with its numbers and a visible key.

## Words

- Say what happened and what to do next: "MedLens could not read this file", not "Processing error".
- Use the words people use: "Give a doctor access", "End access", "Read again".
- Do not claim more than the product does. Nothing is "verified", "certified" or "diagnosed".
- Anything that explains results says it is not a diagnosis.

## Do not add

- Gradient text, glows, blurred glass or purple "AI" styling.
- Stock photos of doctors, or pictures that suggest a diagnosis.
- One score for overall health, or figures the product did not measure.
- Colour as the only sign of a status.
