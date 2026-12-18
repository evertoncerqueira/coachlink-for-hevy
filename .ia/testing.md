# Testing and quality

## Commands
Install with Node.js 24+ and run:
```bash
npm install
npm test
npm run typecheck
```

The test script uses Node's built-in test runner: node --test test/*.test.mjs.

## Current automated coverage
| File | Coverage |
|---|---|
| test/worker.test.mjs | Parser, alias matching, routine payload, health/home, webhook HMAC, OAuth redirect, preview-to-dry-run |
| test/spreadsheet.test.mjs | Portuguese CSV, quoted delimiters/notes, Markdown weekly table and week selection |
| test/report.test.mjs | Deterministic report aggregation, warm-up exclusion and volume |

## Release checklist
- [ ] npm test
- [ ] npm run typecheck
- [ ] Wrangler dry-run/build validation
- [ ] English first visit and PT-BR switch/persistence
- [ ] Audit every visible string, including errors, preview, dry-run and report body
- [ ] Test plain text, CSV, TSV and Markdown weekly table
- [ ] Test invalid files and 2 MB limit
- [ ] Confirm exercise correction in preview
- [ ] Confirm mock approval never writes to Hevy
- [ ] Validate OAuth callback, token refresh and logout
- [ ] Validate live routine creation only after explicit approval
- [ ] Compare report totals with representative Hevy records
- [ ] Verify invalid webhook signatures are rejected
- [ ] Confirm production secrets and mock-mode setting before deployment

## Known test gaps
- Language default/switch/session persistence.
- End-to-end OAuth with controlled token endpoint.
- Routine creation request contract.
- Report pagination and date boundaries.
- Malformed and ambiguous import inputs.
- Webhook malformed payload, missing secret, duplicate and HMAC edge cases.
- Durable idempotency after persistent storage is implemented.
- Mobile and accessibility smoke tests.

Use synthetic test data. Never commit real tokens, secrets, identifiers or private workout exports.