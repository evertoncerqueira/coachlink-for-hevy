# ADR 0001 — Deterministic parsing before AI

- Status: Accepted
- Date: 2026-12-18

## Context
Workout prescriptions often arrive as plain text, copied Markdown tables or CSV/TSV. Their fields can usually be identified with deterministic parsing.

## Decision
Use header normalization, aliases, deterministic parsing and fuzzy matching. Do not add an LLM to the import path unless real input examples demonstrate a requirement that deterministic parsing cannot satisfy.

## Consequences
- Lower runtime cost and fewer dependencies.
- Reproducible and testable behavior.
- Ambiguous inputs should be rejected or reviewed, not guessed.
- OCR and arbitrary unstructured document understanding remain out of scope.