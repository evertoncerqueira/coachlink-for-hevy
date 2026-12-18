# ADR 0003 — On-demand report from Hevy history

- Status: Accepted
- Date: 2026-12-18

## Context
The initial report can be built from authenticated Hevy workout history without maintaining a duplicate database or relying on webhook processing.

## Decision
Generate reports on demand for 7-, 15- or 30-day windows.

## Consequences
- No database is needed for the first report iteration.
- API pagination, availability and token validity affect report generation.
- Webhook processing is not a prerequisite.
- Persistent analytics may justify storage later.