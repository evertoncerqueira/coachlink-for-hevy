# Product specification

## Main user journey: import a workout
1. Open CoachLink and connect Hevy when needed.
2. Paste plain workout text, paste a Markdown table, or upload CSV/TSV/TXT.
3. Choose a week when the table contains weekly columns.
4. CoachLink parses exercise names, sets, reps, rest and notes.
5. Exercise names are matched against Hevy's catalog.
6. Review the proposed Hevy exercise, confidence, alternatives and prescription.
7. Correct any match or editable prescription fields.
8. Explicitly approve the routine.
9. In live mode the routine is sent to Hevy; in mock mode only the payload is shown.

## Supported input
| Format | Support |
|---|---|
| Plain text, one exercise per line | Yes |
| Markdown pipe table copied from chat | Yes, including weekly columns |
| CSV / TSV / TXT | Yes, upload limit 2 MB |
| XLSX | Not supported |
| PDF / image / OCR | Not supported |

Recognized header concepts include exercise/name/movement, sets, reps, prescription, rest and notes. Headers are normalized for case and diacritics. Weekly headers such as Semana 1 and Week 2 are recognized.

## Exercise matching
- Normalize casing, accents and punctuation.
- Try configured aliases, exact normalized matches, then fuzzy similarity.
- Confidence and alternatives are visible in the preview.
- Low-confidence matches or missing template IDs require attention.
- User can select an alternative before approval.

## Routine payload
- Fixed reps become numeric reps.
- A rep range such as 8-12 becomes a range on each set.
- Set type is normal.
- Weight, distance, duration and custom metric remain unset unless explicitly supported.
- Rest and notes are carried over when present.
- Mock mode must never call the live routine creation endpoint.

## Training report
Route: GET /report?days=7|15|30. It requires a Hevy OAuth session, reads workout history on demand, compares the selected window with the previous window of equal length, and presents sessions, valid sets, estimated volume and exercise-level details. Warm-up sets are excluded. Estimated volume is the sum of weight multiplied by reps. The athlete copies and shares the report manually.

Important: the report generator currently formats its report body in Portuguese. The language work in PR #2 localizes portions of the page UI but does not yet constitute complete report-body localization.

## Language requirements
- New sessions default to English.
- Header offers EN and PT-BR.
- Selected locale persists in the encrypted session cookie.
- HTML language metadata and page title/description follow the selected locale.
- Audit all visible content: intro, import form, errors, OAuth feedback, preview table, approval/dry-run, report body and fallback pages.

## UX and accessibility
- Professional dark visual style, restrained accents and responsive mobile layout.
- Clear primary action and secondary links.
- Semantic labels and visible keyboard focus.
- Clear errors and recovery guidance.
- Review before write; reduced-motion preference respected.