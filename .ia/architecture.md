# Architecture

## Runtime
Cloudflare Worker serving server-rendered HTML. The implementation is dependency-light and uses Worker/Web Platform APIs.

| Area | Implementation |
|---|---|
| Entry point | src/index.ts |
| Table parsing | src/spreadsheet.ts |
| Report aggregation | src/report.ts |
| Worker config | wrangler.jsonc |
| Tests | Node built-in test runner |
| UI | HTML/CSS rendered by Worker |
| Hevy integration | OAuth + REST API |

## Module responsibilities
### src/index.ts
Worker routing, environment config, OAuth authorization-code flow and refresh, AES-GCM cookie session, Hevy HTTP helper, plain-text parser, exercise normalization/aliases/fuzzy matching, preview, routine payload generation, HTML/CSS, webhook HMAC validation.

### src/spreadsheet.ts
Header normalization, quoted delimited parsing, Markdown pipe-table parsing, weekly-column detection, selected-week conversion to plain text consumed by the workout parser.

### src/report.ts
Filters current and previous date windows, aggregates sessions/sets/reps/estimated volume/max load per exercise, and builds copyable report text.

## Routes
| Route | Method | Purpose |
|---|---|---|
| / | GET | Home and import form |
| /auth/login | GET | Start Hevy OAuth |
| /oauth/callback | GET | Validate state and exchange code |
| /auth/logout | GET | Clear local session |
| /preview | POST | Parse input and render review |
| /approve | POST | Create routine or show dry-run payload |
| /report?days=7\|15\|30 | GET | Build report from Hevy history |
| /hevy-webhook | POST | Verify signature and acknowledge event |
| /healthz | GET | Basic health/config response |
| /language?lang=en\|pt | GET | Language preference endpoint in PR #2 |

## Hevy API usage
Configured endpoints include OAuth authorization/token URLs and API base. Current API calls include GET /v1/exercise_templates, GET /v1/workouts and POST /v1/routines. Confirm current Hevy developer documentation and terms before changing scopes, endpoints or event behavior.

## OAuth and session
1. Login generates a random OAuth state and redirects to Hevy.
2. Callback validates state and exchanges the authorization code.
3. Tokens are stored in the session object.
4. Session JSON is encrypted using AES-GCM and placed in a Secure, HttpOnly, SameSite=Lax cookie.
5. Expired access tokens are refreshed when possible.

Current constraint: OAuth tokens are held in the encrypted browser cookie, not in a persistent server-side token store. This is not the desired final architecture for durable multi-user webhook processing. Refresh-token rotation and concurrent refreshes need careful handling.

## Webhook behavior
The Worker validates Hevy-Signature using HMAC-SHA256 over the raw body and HEVY_CLIENT_SECRET, then recognizes workout.created with workoutId and userId. It only acknowledges the event. It does not fetch workout details or update reports. Duplicate detection is an in-memory best-effort Set, not durable.

## Security boundaries
- Keep secrets in Cloudflare Worker secrets, never in source control.
- Preserve OAuth state validation.
- Keep session cookie HttpOnly, Secure and SameSite=Lax.
- Verify webhook signature before trusting event JSON.
- Restrict redirect destinations to safe local paths.
- Avoid logging tokens, private workout data or personal identifiers.
- Use minimum required OAuth scopes.
- Consider CSRF protections for state-changing form routes.

## Deployment topology
Worker: coachlink-for-hevy. Custom domain: coachlink.evertonlima.net. Production branch: master. Configuration: wrangler.jsonc. See DEPLOY.md and .ia/operations.md.