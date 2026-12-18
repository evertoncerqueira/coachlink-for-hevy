# Data flows

## Import flow
1. Athlete pastes text/table or uploads CSV/TSV/TXT.
2. POST /preview receives form data.
3. Tabular content is converted by spreadsheetToCoachText when applicable.
4. parseCoachText extracts exercise, sets, reps, rest and notes.
5. buildPreview normalizes and matches exercise names against Hevy or mock catalog.
6. The user reviews and can change the selected catalog item and prescription.
7. POST /approve builds the routine payload.
8. Mock mode displays JSON only; live mode calls Hevy POST /v1/routines.

## Matching flow
Normalize → aliases → exact normalized match → fuzzy similarity → confidence/alternatives → human review. Do not silently accept uncertain matches.

## Report flow
GET /report?days=N → require OAuth session → refresh token if needed → fetch paginated workouts → filter current and previous windows → exclude warm-up sets → aggregate by exercise → render stats and copyable report. Report is generated on demand and does not depend on webhook processing or a database.

## Webhook flow
POST /hevy-webhook → read raw body → compute HMAC-SHA256 → compare Hevy-Signature → parse event → validate workout.created/workoutId/userId → acknowledge. No workout fetch or report update occurs.

## Language preference
New session defaults to English in PR #2. Selecting EN or PT-BR updates the session locale and redirects to a safe local route. Localization still requires a complete visible-string audit.