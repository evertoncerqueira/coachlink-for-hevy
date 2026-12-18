<div align="center">

# CoachLink for Hevy

**Your coach's plan, ready in Hevy.**

Import prescribed workouts, review exercise matches, create routines, and turn training history into a coach-ready report.

[Live app](https://coachlink.evertonlima.net/) · [Documentation](.ia/README.md) · [Deployment](DEPLOY.md)

![Cloudflare Workers](https://img.shields.io/badge/runtime-Cloudflare%20Workers-f38020?logo=cloudflare&logoColor=white)
![Status](https://img.shields.io/badge/status-in%20development-orange)

</div>

---

## Why CoachLink?

Training plans often arrive as WhatsApp messages, copied tables or spreadsheets. Re-entering every exercise by hand in Hevy is repetitive and makes it easy to lose details.

CoachLink is an independent companion that bridges that gap:
1. Bring in the workout your coach prescribed.
2. Parse sets, reps, rest periods and exercise names.
3. Review the proposed Hevy exercise matches and correct them when needed.
4. Approve the routine before it is sent to Hevy.
5. Review recent training history in a concise report you can share with your coach.

Guiding principle: **simple, deterministic and reviewable**. The import flow does not require generative AI.

## Features

### Workout import
- Paste plain-text workout prescriptions.
- Paste Markdown-style tables, including weekly columns such as Semana 1 and Semana 2.
- Upload CSV, TSV or TXT files (up to 2 MB).
- Select the week to import.
- Match exercise names using aliases, exact matching and fuzzy similarity.
- Review confidence, alternatives, sets, reps and rest before approval.
- Search the Hevy catalog manually in the preview when no suggestion fits, or create a custom exercise (scope `modify-exercise`, requested on reconnect).
- Choose the routine folder in the preview: an existing folder, no folder (My Routines), or a new folder.

### Hevy integration
- OAuth authorization flow.
- Reads Hevy's exercise catalog.
- Creates a routine after explicit approval when live mode is enabled.
- Uses an encrypted HttpOnly session cookie for the current token/session model.

### Training report
- Reads workout history from Hevy on demand.
- Supports 7-, 15- and 30-day windows.
- Summarizes sessions, valid sets, estimated volume and exercise-level activity.
- Excludes warm-up sets from set and volume totals.
- Produces a copyable text report.

### Language
English is the first-visit default, with an EN / PT-BR selector persisted in the encrypted session cookie (PR #2, merged). The generated report body follows the selected language (PR #3, merged).

## Current status and limitations

**Development and validation stage.** PR #1 delivered the import/report foundation, PR #2 the EN-default language switch, PR #3 the localized report body, and PR #4 the final review (flicker fix, Markdown-table parsing fix, CSRF, localized errors, report previous-period fetch), PR #5 mock mode off in production, and PR #6 manual catalog search, custom-exercise creation, shoulder-press aliases and the routine folder selector — all merged to master and deployed on 2026-12-18. Validation with real Hevy data, the integration review and the Hevy Labs submission are still pending.

- Mock mode is **off in production** (COACHLINK_MOCK_MODE=0 in wrangler.jsonc, disabled 2026-12-18 with the owner's explicit authorization): approving a preview creates a real routine in the connected Hevy account. Preview builds keep COACHLINK_MOCK_MODE=1, where approval only shows the payload.
- XLSX upload is not supported. Export as CSV UTF-8 or copy the table.
- The webhook validates HMAC and acknowledges supported events; it does not fetch workout details or generate reports.
- Webhook duplicate detection is in-memory and not durable.
- OAuth tokens are held in an encrypted session cookie, not a persistent server-side token store.
- Report body and main UI follow the selected language; exercise names stay as returned by Hevy.
- Run tests and validation before production promotion.

## Quick start

Requirements: Node.js 24+, npm and a Cloudflare account for deployment.

```bash
npm install
cp .env.example .dev.vars
npm run dev
```

Run tests:

```bash
npm test
```

Manual deployment:

```bash
npx wrangler login
npm run deploy
```

See [DEPLOY.md](DEPLOY.md) and [.ia/operations.md](.ia/operations.md).

## Project structure

```text
.
├── .ia/                  # Product, architecture, decisions, status and AI handoff
├── src/
│   ├── index.ts          # Worker, routes, OAuth, parser/matcher and UI
│   ├── spreadsheet.ts    # CSV/TSV/Markdown table parsing
│   └── report.ts         # Workout report aggregation
├── test/                 # Node built-in tests
├── wrangler.jsonc        # Cloudflare Worker configuration
├── DEPLOY.md             # Deployment and secrets
└── package.json
```

## Documentation

Start at [.ia/README.md](.ia/README.md). The .ia directory contains product motivation, functional specification, architecture, data flows, testing, operations, project status, AI handoff and ADRs.

## Independence

CoachLink is an independent project and is not affiliated with, endorsed by or sponsored by Hevy. Hevy and related marks belong to their respective owners. Use of the Hevy API is subject to applicable developer terms.

## License

No open-source license has been declared. Unless a license is added, treat the repository as all-rights-reserved.