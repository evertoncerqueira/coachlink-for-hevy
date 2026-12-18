# Project overview

## What is CoachLink?
CoachLink for Hevy is an independent companion that converts a coach's workout prescription into a reviewed Hevy routine and summarizes completed training for the athlete to share with the coach.

## Motivation
Training prescriptions often arrive through WhatsApp messages, copied tables or spreadsheet-like formats, while completed workouts are tracked separately in Hevy. The athlete has to re-enter exercises by hand and later assemble a progress summary manually. This creates friction, consumes time and can introduce transcription errors.

CoachLink bridges two directions:
- Coach prescription → structured preview → athlete-approved Hevy routine.
- Hevy workout history → readable report → athlete shares it with the coach.

## Product vision
A small, dependable bridge between coach and athlete. The product should remove clerical work without taking control away from the athlete.

## Principles
1. Simple before clever.
2. Deterministic parsing before AI when the source is structured.
3. Human approval before any write to Hevy.
4. Transparent exercise matching with confidence and alternatives.
5. Useful two-way workflow: bring plans in and take results out.
6. Privacy, least-privilege scopes and explicit sharing.
7. Never describe planned functionality as already shipped.

## Primary user
An athlete who receives structured workouts from a coach, uses Hevy to log training, and wants to avoid retyping prescriptions or manually compiling reports. The coach is currently a recipient of copied reports, not a separately authenticated CoachLink user.

## Goals
- Import plain text, copied weekly tables and CSV/TSV.
- Match prescribed exercises to Hevy exercise template IDs.
- Let the athlete review and correct the preview.
- Create routines only after explicit approval.
- Generate 7-, 15- and 30-day summaries from Hevy history.
- Offer English as the default and Brazilian Portuguese as an option.
- Keep operational complexity low while validating the workflow.

## Non-goals for the current scope
- Replacing Hevy or the coach's programming platform.
- Automatically sending reports by email or messaging apps.
- Fully automated planned-vs-completed set comparison.
- AI coaching, diagnosis or training recommendations.
- Direct XLSX, PDF, image or OCR import.
- Heart-rate or wearable ingestion.
- Multi-tenant coach accounts and team management.

## Success signals
- Real prescriptions import with little manual cleanup.
- Exercise matches are understandable and correctable.
- No routine is written without user approval.
- Reports agree with Hevy workout records.
- Reports are easy to copy and share.
- New users understand the product quickly in English or PT-BR.

## Positioning
Product name: CoachLink for Hevy. Promise: Your coach's plan, ready in Hevy. CoachLink is independent and is not affiliated with, endorsed by or sponsored by Hevy.