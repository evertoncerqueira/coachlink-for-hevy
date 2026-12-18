# Operations and deployment

## Environment variables
| Name | Type | Purpose |
|---|---|---|
| HEVY_CLIENT_ID | Variable | OAuth app ID |
| HEVY_CLIENT_SECRET | Secret | OAuth exchange and webhook HMAC |
| COACHLINK_SESSION_SECRET | Secret | Independent AES-GCM session encryption secret |
| HEVY_REDIRECT_URI | Variable | OAuth callback URL |
| HEVY_AUTHORIZE_URL | Variable | OAuth authorization endpoint |
| HEVY_TOKEN_URL | Variable | OAuth token endpoint |
| HEVY_API_BASE | Variable | Hevy API base URL |
| HEVY_SCOPES | Variable | OAuth scopes |
| COACHLINK_MOCK_MODE | Variable | 1 = dry-run; 0 = live routine writes |

Do not create HEVY_WEBHOOK_SECRET. Current webhook verification uses HEVY_CLIENT_SECRET.

## Local development
```bash
npm install
cp .env.example .dev.vars
npm run dev
```

.dev.vars is gitignored. Never commit secrets.

## Deployment
See DEPLOY.md. The documented options are Cloudflare Workers Builds connected to master or manual Wrangler deployment. Before deploy: verify commit, run tests/typecheck, confirm secrets, OAuth redirect URI, custom domain, and mock mode. Verify health, home, OAuth, report and logs after deploy.

## Safety posture
wrangler.jsonc currently sets COACHLINK_MOCK_MODE=1. Do not disable it during documentation/UI-only changes. In mock mode approval displays payload and does not create a routine.

## Known operational risks
- Tokens live in encrypted session cookie, not persistent server storage.
- Refresh token rotation needs concurrency-safe design.
- Webhook acknowledgement only; no background processing.
- Webhook duplicate tracking is in-memory and non-durable.
- Durable processing requires persistent userId-to-token mapping and D1/KV/Queue-backed idempotency.

## Credential incident
Rotate compromised credentials at the provider, update Cloudflare secrets, revoke affected sessions/tokens where possible, inspect Git history and logs, and never paste secrets into an AI prompt. Removing a secret from the latest commit is not sufficient.