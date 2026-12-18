# ADR 0004 — Cloudflare Worker and minimal dependencies

- Status: Accepted
- Date: 2026-12-18

## Context
The app is a small server-rendered workflow orchestrating Hevy API calls. A separate frontend build and database would add complexity before validating the core workflow.

## Decision
Use a Cloudflare Worker, HTML/CSS rendered by the Worker and Web Platform APIs. Keep runtime dependencies at zero.

## Consequences
- Simple deployment and small runtime surface.
- No separate frontend hosting/build pipeline.
- src/index.ts currently has multiple responsibilities and may be split as complexity grows.