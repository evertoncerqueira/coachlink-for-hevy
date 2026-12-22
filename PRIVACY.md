# CoachLink for Hevy — Privacy Policy

Last updated: December 22, 2026

CoachLink for Hevy (https://coachlink.evertonlima.net/) is an independent
companion application built by Everton Cerqueira. It is not affiliated with,
sponsored by, or endorsed by Hevy.

## What the app does

CoachLink helps you turn a coach-prescribed workout (pasted text or a
CSV/TSV/TXT file) into a Hevy routine after you review and approve the
preview. It can also read your saved Hevy workouts to create a 7-, 15-, or
30-day training report and generate a workout sticker/Stories card for you.

## Data processed

- **OAuth tokens:** after you authorize Hevy, access and refresh tokens are
  stored in an AES-GCM-encrypted browser session cookie with HttpOnly,
  Secure, and SameSite=Lax attributes. CoachLink does not ask for your
  Hevy password and does not maintain a server-side account/token database.
- **Hevy API data:** exercise templates, routine folders, workout history,
  and workout details are requested when you use the related features.
- **Workout text and files:** pasted or uploaded workout content is processed
  to build an import preview. The app does not intentionally persist this
  content in a server-side database.
- **Reports and stickers:** generated from workout records requested from
  Hevy. The Stories/sticker image is rendered in your browser.
- **Webhook notifications:** the endpoint validates Hevy's HMAC signature
  and acknowledges notifications. It does not send messages to your coach.

## Changes to your Hevy account

After you approve the import, CoachLink may create the routine and, if you
selected those options, a routine folder or custom exercise. These writes
are made through the Hevy API using the permissions you granted.

## Sharing

Reports are presented for you to copy and send to your coach. Stickers and
Stories cards can be downloaded or shared using your device's native
features. CoachLink does not automatically send workout data to coaches,
social networks, or other recipients.

## Storage, caching, and control

OAuth tokens are held in the encrypted browser cookie. API responses may be
cached temporarily in Worker-instance memory to reduce repeat requests; this
cache is short-lived and is not a durable user history. Submitted workout
content is processed to provide the requested feature and is not intentionally
stored in a server-side database.

You can disconnect in CoachLink or revoke access in your Hevy account
settings. Disconnecting removes the session tokens from that browser.
Routines, folders, and exercises already created in Hevy remain in your Hevy
account and are managed there.

## AI, advertising, and analytics

Exercise matching is deterministic and does not use a generative AI model to
process workout data. CoachLink does not sell personal data or use
behavioral advertising profiles.

## Contact

For questions about CoachLink, visit https://evertonlima.net/.
