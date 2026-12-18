# Project status

Last updated: 2026-12-18. Verify live GitHub state before relying on this snapshot.

## Overall status
Active development and validation. Do not describe the project as production-validated.

Repository: https://github.com/evertoncerqueira/coachlink-for-hevy
Live domain: https://coachlink.evertonlima.net/
Production branch: master.

## Merged: PR #1
PR #1 was merged to master (merge commit begins 156974c8). It delivered CSV/TSV and pasted Markdown weekly-table import, week selection, on-demand 7/15/30-day report, report aggregation, webhook HMAC validation, UI refresh and automated tests.

## Open at snapshot: PR #2
PR: https://github.com/evertoncerqueira/coachlink-for-hevy/pull/2
Branch: feat/english-default-language-switch
Head at snapshot: 47d89dab296e72ce9807f09547e16c2a3d3cba13.
Changes: English first-visit default, EN/PT-BR header selector, locale persisted in encrypted session, localized main intro/import labels/report interface, and locale-specific HTML language/title/description. PR was open and not merged at the time of writing. Automated test/build was not confirmed.

## Feature matrix
| Feature | State |
|---|---|
| Plain text import | Implemented |
| Markdown weekly table | Implemented |
| CSV/TSV/TXT upload, 2 MB | Implemented |
| XLSX | Not implemented |
| Exercise alias/exact/fuzzy matching | Implemented |
| Review and correction preview | Implemented |
| Routine creation code path | Implemented, mock enabled |
| 7/15/30-day report | Implemented, on-demand |
| Manual copy/share report | Implemented |
| Webhook signature verification | Implemented |
| Webhook workout processing | Not implemented |
| Persistent OAuth token store | Not implemented |
| Durable webhook idempotency | Not implemented |
| Complete localization | In progress |
| Planned-vs-actual comparison | Not implemented |

## Critical constraints
- COACHLINK_MOCK_MODE=1 in wrangler.jsonc: routine approval is dry-run only.
- Report reads Hevy workout history directly; it does not depend on webhook processing.
- Webhook only validates and acknowledges; it does not fetch workouts.
- Webhook duplicate Set is in-memory and not durable.
- OAuth tokens are in encrypted cookie, not persistent server-side storage.
- Report body is still Portuguese even though PR #2 localizes parts of the UI.
- XLSX and automatic report delivery are not supported.

## Next steps
1. Review PR #2 and run tests/typecheck before merge.
2. Finish localization audit, including generated report body and all error/preview/approval text.
3. Validate import using a sanitized real Antifofista table/export.
4. Validate OAuth, report and routine payload against Hevy test data.
5. Keep mock mode enabled until the complete workflow is verified.
6. Design durable token storage and webhook idempotency before processing events asynchronously.
7. Update this document and AI_HANDOFF.md after milestones.