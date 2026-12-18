# CoachLink documentation

This directory is the project knowledge base for maintainers and AI agents.

## Reading order
1. project-overview.md — motivation, problem, goals and non-goals.
2. product-spec.md — workflows and product behavior.
3. architecture.md — runtime, modules, routes, OAuth and security.
4. data-flows.md — import, routine creation, reporting and webhook flows.
5. testing.md — automated tests and release validation.
6. operations.md — environment, secrets and deployment.
7. status.md — verified delivery status, limitations and next steps.
8. AI_HANDOFF.md — context and prompt for the next AI session.
9. decisions/ — Architecture Decision Records (ADRs).

## Documentation rules
- Separate shipped behavior from planned behavior.
- Update status.md after meaningful implementation, merge, deployment or scope changes.
- Record non-trivial product/architecture choices as numbered ADRs.
- Use ISO dates (YYYY-MM-DD).
- Never store secrets, tokens, personal workout exports or private user data here.
- Verify repository and PR state before relying on this documentation; it can become stale.

## ADR format
Use NNNN-short-title.md with Status, Date, Context, Decision and Consequences. Do not silently rewrite a decision that has changed; supersede it with a new ADR.