# Project status

Last updated: 2026-12-18. Verify live GitHub state before relying on this snapshot.

## Overall status
Active development and validation. Do not describe the project as production-validated.

Repository: https://github.com/evertoncerqueira/coachlink-for-hevy
Live domain: https://coachlink.evertonlima.net/
Production branch: master.

## Merged: PR #1
PR #1 was merged to master (merge commit begins 156974c8). It delivered CSV/TSV and pasted Markdown weekly-table import, week selection, on-demand 7/15/30-day report, report aggregation, webhook HMAC validation, UI refresh and automated tests.

## Merged: PR #2, PR #3 and PR #4
PR #2 (English first-visit default, EN/PT-BR selector persisted in encrypted session), PR #3 (generated report body localized by selected language) and PR #4 (final review: flicker fix with system font stack, Markdown weekly-table parsing fix, CSRF on POST forms, localized errors, report previous-period fetch, copy fallback, docs refresh) were merged to master and deployed on 2026-12-18. Tests: 12/12 passing locally; typecheck passes with @ts-nocheck on the plain-JS modules (types still incremental).

## Merged: PR #6
PR #6 (manual catalog search in the preview, custom-exercise creation via `POST /v1/exercise_templates` with the `modify-exercise` scope requested on reconnect, shoulder-press aliases, and the routine folder selector) was merged to master and deployed on 2026-12-18. Tests: 17/17 passing locally. Real creation of a custom exercise/folder against the API still needs validation on a real account.

## Mock mode disabled in production (PR #5)
On 2026-12-18, after Everton tested the flow, he explicitly authorized disabling mock mode. Production `COACHLINK_MOCK_MODE=0`: approving a preview now creates a real routine in the connected Hevy account. Preview builds keep `COACHLINK_MOCK_MODE=1`. Real routine creation still needs Everton's own end-to-end test on his account.

## Feature matrix
| Feature | State |
|---|---|
| Plain text import | Implemented |
| Markdown weekly table | Implemented |
| CSV/TSV/TXT upload, 2 MB | Implemented |
| XLSX | Not implemented |
| Exercise alias/exact/fuzzy matching | Implemented |
| Review and correction preview | Implemented |
| Manual catalog search / create custom exercise | Implemented (PR #6); real-API creation not yet validated |
| Routine folder selector | Implemented (PR #6) |
| Routine creation code path | Implemented, live in production (mock off); previews keep mock on |
| 7/15/30-day report | Implemented, on-demand |
| Manual copy/share report | Implemented |
| Webhook signature verification | Implemented |
| Webhook workout processing | Not implemented |
| Persistent OAuth token store | Not implemented |
| Durable webhook idempotency | Not implemented |
| Complete localization | Implemented for main UI + report body |
| Planned-vs-actual comparison | Not implemented |

## Critical constraints
- COACHLINK_MOCK_MODE=0 in production (wrangler.jsonc vars): routine approval creates a real routine in the connected Hevy account. Preview builds keep COACHLINK_MOCK_MODE=1 (dry-run only).
- Report reads Hevy workout history directly; it does not depend on webhook processing.
- Webhook only validates and acknowledges; it does not fetch workouts.
- Webhook duplicate Set is in-memory and not durable.
- OAuth tokens are in encrypted cookie, not persistent server-side storage.
- XLSX and automatic report delivery are not supported.

## Next steps
1. Everton validates real routine creation end-to-end on his own Hevy account (mock now off in production), including custom-exercise creation and folder selection from PR #6.
2. Validate import using a sanitized real Antifofista table/export.
3. Request Hevy integration review early (lifts the 10-account limit).
4. Design durable token storage and webhook idempotency before processing events asynchronously.
5. Update this document and AI_HANDOFF.md after milestones.