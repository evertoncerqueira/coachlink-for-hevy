# AI handoff — CoachLink for Hevy

Use this file to brief the next AI assistant. First inspect current repository, branch, PR and deployment state; this snapshot can be stale.

## Project
- Repository: https://github.com/evertoncerqueira/coachlink-for-hevy
- Live site: https://coachlink.evertonlima.net/
- Cloudflare Worker, zero runtime dependencies.
- Production branch: master.

## Product goal
An independent Hevy companion that (1) imports a coach's prescribed workout from text/WhatsApp tables/CSV into a reviewable Hevy routine and (2) generates a concise report from completed Hevy workouts for the athlete to share with the coach.

## Product principles
Keep it simple and deterministic. Avoid AI if a parser solves the problem. Never create a routine without user approval. Be explicit about limitations and never claim unshipped functionality.

## Code map
- src/index.ts: Worker routes, OAuth, encrypted session, text parser/matcher, preview, routine payload, UI, webhook signature.
- src/spreadsheet.ts: CSV/TSV and Markdown weekly table parsing.
- src/report.ts: report aggregation and copyable report text.
- test/*.test.mjs: Node built-in tests.
- wrangler.jsonc: Worker config; mock mode is enabled.

## Implemented
- Plain-text workout parser.
- CSV/TSV/TXT upload (2 MB max; no XLSX).
- Markdown weekly tables and week selection.
- Alias, exact and fuzzy exercise matching.
- Preview with confidence and correction.
- Routine payload and approval path.
- OAuth authorization-code flow and token refresh.
- On-demand 7/15/30-day report from Hevy history.
- Webhook HMAC verification and acknowledgement only.
- Dark responsive UI.

## Constraints that must not be missed
- COACHLINK_MOCK_MODE=1: approval shows payload; it does not write a routine to Hevy.
- Webhook does not fetch workout details and is not used by the report.
- Webhook idempotency is in-memory, not durable.
- OAuth tokens are in encrypted HttpOnly cookie, not persistent server storage.
- Generated report body is Portuguese; UI language changes do not yet equal complete localization.
- No XLSX, no auto-send to coach, no planned-vs-actual set comparison.
- Do not disable mock mode or deploy without explicit user approval.

## PRs at snapshot
- PR #1 merged to master: import/report foundation.
- PR #2: https://github.com/evertoncerqueira/coachlink-for-hevy/pull/2 — English default and EN/PT-BR selector. Branch feat/english-default-language-switch. Open at snapshot; tests/build not confirmed. Verify current state.

## Recommended next steps
1. Inspect PR #2 and current master.
2. Complete localization for all visible strings, including report body, parser errors, OAuth errors, preview labels and dry-run/success messages.
3. Add tests for locale default, switching and cookie persistence.
4. Run npm test, npm run typecheck and Wrangler dry-run.
5. Validate real sanitized Antifofista input and Hevy API responses.
6. Keep mock mode enabled until end-to-end validation is complete.
7. Plan D1/KV token storage and durable webhook idempotency before background webhook processing.
8. Keep .ia/status.md and this handoff updated.

## Rules for the next AI
- Read .ia/README.md, .ia/status.md and .ia/architecture.md first.
- Fetch current PR and branch state before editing.
- Prefer small reviewable PRs.
- Verify Hevy API behavior against current official docs.
- Never expose or commit secrets.
- Do not claim test, merge, deploy or live API write without evidence.