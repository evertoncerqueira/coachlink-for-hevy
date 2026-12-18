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
- wrangler.jsonc: Worker config; mock mode is off in production, on in preview builds.

## Implemented
- Plain-text workout parser.
- CSV/TSV/TXT upload (2 MB max; no XLSX).
- Markdown weekly tables and week selection.
- Alias, exact and fuzzy exercise matching.
- Preview with confidence and correction, manual catalog search, custom-exercise creation (scope `modify-exercise` on reconnect) and routine folder selector (PR #6).
- Routine payload and approval path.
- OAuth authorization-code flow and token refresh.
- On-demand 7/15/30-day report from Hevy history.
- Webhook HMAC verification and acknowledgement only.
- Dark responsive UI.

## Constraints that must not be missed
- COACHLINK_MOCK_MODE=0 in production (disabled 2026-12-18 with the owner's explicit authorization): approval creates a real routine in the connected Hevy account. Preview builds keep COACHLINK_MOCK_MODE=1 (dry-run).
- Webhook does not fetch workout details and is not used by the report.
- Webhook idempotency is in-memory, not durable.
- OAuth tokens are in encrypted HttpOnly cookie, not persistent server storage.
- Report body and main UI follow the selected language (PR #2/#3 merged); final-review fixes from PR #4 are merged and deployed, including the no-webfont flicker fix.
- No XLSX, no auto-send to coach, no planned-vs-actual set comparison.
- Do not change mock mode or deploy without explicit user approval.

## PRs at snapshot
- PR #1 merged to master: import/report foundation.
- PR #2 (EN default + selector) and PR #3 (localized report body) merged 2026-12-18.
- PR #4 (final review: flicker, Markdown parsing, CSRF, localized errors, report previous-period fetch) merged and deployed 2026-12-18.
- PR #5 disabled mock mode in production (owner-authorized); previews keep mock on.
- PR #6 (manual catalog search, custom-exercise creation, shoulder-press aliases, routine folder selector) merged and deployed 2026-12-18; tests 17/17. Real custom-exercise/folder creation against the API not yet validated.

## Recommended next steps
1. Inspect current master and open PRs.
2. Validate real routine creation end-to-end on Everton's account, including PR #6 custom exercise and folder selection.
3. Validate real sanitized Antifofista input and Hevy API responses.
4. Request the Hevy integration review early (lifts the 10-account limit) and prepare the Hevy Labs submission (deadline 2027-01-16 23:59 PST).
5. Plan D1/KV token storage and durable webhook idempotency before background webhook processing.
6. Keep .ia/status.md and this handoff updated.

## Rules for the next AI
- Read .ia/README.md, .ia/status.md and .ia/architecture.md first.
- Fetch current PR and branch state before editing.
- Prefer small reviewable PRs.
- Verify Hevy API behavior against current official docs.
- Never expose or commit secrets.
- Do not claim test, merge, deploy or live API write without evidence.