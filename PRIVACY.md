# CoachLink for Hevy — Privacy Policy

Last updated: December 19, 2026

CoachLink for Hevy ("CoachLink", https://coachlink.evertonlima.net/) is an
independent companion app built by Everton Cerqueira. It is not affiliated
with or endorsed by Hevy. This policy explains what data CoachLink
processes and how.

## What CoachLink does

CoachLink converts a workout your coach sends you (plain text, CSV/TSV, or
a weekly Markdown table) into a Hevy routine, after you review and approve
a preview. It can also generate a copyable 7/15/30-day training report from
your saved Hevy workouts, which you send to your coach yourself.

## Data processed

- **Hevy OAuth tokens.** You connect through Hevy's OAuth flow; CoachLink
  never asks for or sees your Hevy password. Access and refresh tokens are
  stored only in an AES-GCM-encrypted cookie in your own browser (HttpOnly,
  Secure, SameSite=Lax). There is no server-side database of user tokens or
  accounts.
- **Hevy data read via the API**, only while you use the app: your exercise
  catalog view (official and custom exercise templates), routine folders,
  and saved workouts (to build the training report you request).
- **Workout text you paste or upload.** It is processed in memory to build
  the preview and is not stored server-side after the request.
- **Webhook events.** The webhook endpoint validates the HMAC signature of
  Hevy's notifications and acknowledges receipt. It does not store or
  process workout contents and does not trigger messages.

## Data written to your Hevy account

Only after your explicit approval of a preview: the routine you approved,
and — if you chose them in that preview — a new routine folder or a custom
exercise. Nothing is written without your approval.

## What CoachLink does not do

- No sale of personal data.
- No use of your data to train AI models. Exercise matching is
  deterministic; no LLM processes your training data.
- No advertising trackers, no analytics profiles, no server-side user
  database.
- No automatic messages to your coach or anyone else.

## Retention and control

Because tokens live only in your browser cookie, disconnecting in the app
(or clearing cookies) removes CoachLink's access from that browser. You can
also revoke the app's access in your Hevy account settings at any time.
Data already written to your Hevy account (routines, folders, custom
exercises you approved) remains in Hevy under Hevy's own terms.

## Contact

Everton Cerqueira — evertonlcerqueira@gmail.com
