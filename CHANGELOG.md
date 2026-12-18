# Changelog

All notable project changes are documented here. This project is under active development; entries describe delivered code, not necessarily deployed production behavior.

## Unreleased

### Added
- Manual catalog search in the preview (accent-insensitive autocomplete over the loaded Hevy catalog) plus "create new exercise" via `POST /v1/exercise_templates` (scope `modify-exercise`, already enabled on the Hevy app and requested at login — it also covers reading exercises, so `read-exercise` is no longer requested; reconnect fallback kept for tokens issued before this change). Routine folder selector in the preview (existing folders via `GET /v1/routine_folders`, no-folder/My Routines default, or create a new folder via `POST /v1/routine_folders`; covered by the existing read-routine/modify-routine scopes). Shoulder-press aliases: "desenvolvimento com halteres/militar" and EN equivalents now match Desenvolvimento Militar (Halter) / Shoulder Press (Dumbbell).
- English-first locale and EN / PT-BR language selector (PR #2, merged).
- Localized generated report body (PR #3, merged).
- Final-review fixes (PR #4, merged and deployed 2026-12-18): no-webfont flicker fix, Markdown weekly-table cell parsing, CSRF protection on POST forms, localized spreadsheet/OAuth errors, report fetching the previous comparison period, copy-to-clipboard fallback.
- Project knowledge base under .ia/: product overview/specification, architecture, data flows, testing, operations, status, AI handoff and ADRs.
- Architecture Decision Records for deterministic parsing, human approval, on-demand reporting, Cloudflare Worker runtime and mock-mode safety.

### Fixed
- PT exercise names now match Hevy's official English catalog instead of the account's own PT custom exercises: comprehensive PT→EN alias dictionary (supino, puxada, remada, rosca, tríceps, elevação, desenvolvimento, leg press, cadeira extensora/flexora, mesa flexora, stiff, panturrilha, crucifixo, abdominal, …) with official titles tried before PT fallbacks, official templates preferred over `is_custom` ones in alias/exact/fuzzy matching and manual search, PT keywords in catalog search (typing "supino" finds "Bench Press"), custom matches badged "personalizado/custom" in the preview, and exercises with no reasonable match are no longer auto-picked — the preview forces an explicit choice (search or create custom) and approval is blocked with a clear message until resolved.

### Changed
- Preview redesigned as Hevy-style exercise cards: aligned sets/reps/rest cells with clear labels, confidence chip, comfortable manual-search field with clear button, and a proper autocomplete dropdown (equipment/muscle meta when available, separator before "create new exercise", internal scroll, Esc/outside-click close, arrow-key navigation); responsive single-column cards on mobile.
- Reworked README with product motivation, feature overview, current limitations, quick start and documentation links.
- Mock mode disabled in production on 2026-12-18 with the owner's explicit authorization (COACHLINK_MOCK_MODE=0): approving a preview now creates a real routine in the connected Hevy account. Preview builds keep mock mode on.

## 2026-12-18 — Import and reporting foundation (PR #1)
- Added CSV/TSV import and pasted Markdown weekly-table parsing.
- Added week selection for weekly training prescriptions.
- Added on-demand 7-, 15- and 30-day workout report.
- Added report aggregation and copyable report text.
- Added webhook HMAC validation and acknowledgement.
- Refreshed the main interface and added automated tests.

## Notes
- Merge and deployment dates must be confirmed from GitHub/Cloudflare; do not infer deployment from a commit or PR merge.
- Keep this file updated when user-visible functionality is merged.
