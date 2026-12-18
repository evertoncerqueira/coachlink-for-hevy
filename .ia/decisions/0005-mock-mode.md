# ADR 0005 — Mock mode as a safety guard

- Status: Accepted
- Date: 2026-12-18

## Context
Routine creation writes to a real Hevy account. OAuth, exercise matching and payload shape need validation before live writes.

## Decision
Keep COACHLINK_MOCK_MODE=1 in Wrangler vars during development. Approval displays the payload and performs no routine-creation API request.

## Consequences
- Safer development and demos.
- Live writes require an explicit config change and redeployment.
- UI and docs must distinguish dry-run from successful creation.