# Sandbox configuration and operations

## Choose a mode

The [local practice bank](../backend/test/sandbox.js) runs through `npm run demo --prefix backend`. It binds to loopback and creates disposable data. Never expose the practice server as a hosted financial service.

For the external sandbox, use a fresh, isolated MongoDB database and a NibssByPhoenix sandbox account. Copy the example files only if you have no local configuration yet.

```bash
cp -n backend/.env.example backend/.env
cp -n frontend/.env.example frontend/.env
```

Set the values privately. Start the API with `npm start --prefix backend` and the web app with `npm run dev --prefix frontend`. The fixed local practice recipient exists only in demo mode. Use two sandbox profiles when checking an external transfer.

| Variable | Location | Purpose |
| --- | --- | --- |
| MONGO_URI | Backend | Dedicated MongoDB URI including database name |
| JWT_SECRET | Backend | Unique random secret, at least 32 characters |
| NIBSS_BASE_URL | Backend | HTTPS sandbox origin without /api |
| NIBSS_API_KEY, NIBSS_API_SECRET | Backend | Issued by the sandbox provider |
| CLIENT_URL | Backend | Comma-separated allowed browser origins, default http://localhost:5173 |
| TRUST_PROXY_HOPS | Backend | Default 0. Configure the verified number of trusted proxies for rate limiting |
| PORT | Backend | Host supplied or 5000 |
| VITE_API_URL | Frontend | Public API URL ending in /api, required for a full build |

A Vercel preview defaults to the read-only tour. Set VITE_PREVIEW_API_URL only for a matching staged backend with the preview origin allowed. A standalone build without an API URL also runs the tour. A Vercel production build requires VITE_API_URL. Development defaults to the local API. This prevents a pull request preview from accidentally submitting payments to an incompatible production backend.

Use the host's secret manager. Never commit a filled environment file or put a secret in a VITE variable. Generate a signing secret privately with a password manager or `openssl rand -hex 32`.

## Endpoint contract

All application paths use the `/api` prefix. Registration and login are public. Other endpoints require an Authorization header with a Bearer token. Tokens last one hour. Logout increments the customer's session version and invalidates all their existing tokens. A local logout while offline only ends that browser session.

| Method and path | Request or result |
| --- | --- |
| POST /auth/register | firstName, lastName, email ending in @example.com, fictional 11-digit phone beginning with 0, past dob as YYYY-MM-DD and password of 10 or more characters up to 72 bytes |
| POST /auth/login | email and password. Returns token and customer |
| GET /auth/me | Customer profile including isVerified, hasBvn and hasNin |
| POST /auth/logout | Ends sessions, returns 204 |
| POST /onboarding/bvn or /onboarding/nin | Empty object. Server generates an identifier and registers it with the selected sandbox |
| POST /accounts | Creates or returns the verified customer's account |
| GET /accounts/me | Cached account details |
| GET /accounts/balance | Refreshes from the provider |
| GET /accounts/name-enquiry/:accountNumber | 10 digits. Returns account name and bank |
| POST /transfers | Requires an Idempotency-Key UUID and the body below |
| GET /transfers | Filters by type and status. Page starts at 1 and limit defaults to 20, maximum 100 |
| GET /transfers/:reference | Scoped receipt. An eligible pending payment triggers a provider status enquiry at most once per 15 seconds |

Example transfer body for the local practice bank

```json
{
  "toAccountNumber": "9999999999",
  "recipientName": "Amina Demo",
  "amount": "1250.25",
  "narration": "Dinner"
}
```

Send the verified recipient name exactly. The demo allows ₦1 to ₦1,000,000 with at most two decimal places and up to 120 narration characters. Reuse the same key and payload after a lost response. Different instructions under the same key return 409. Read `transaction.status` even on HTTP 200. SUCCESS and FAILED are final. PENDING returns 202 on submission.

Errors include message, code and requestId. Logs exclude passwords, tokens, identity numbers and raw provider payloads. A single API process limits registration and login together to 12 requests per IP per minute, transfer submissions to 10, all transfer routes to 90, account routes to 60 and onboarding to 12. Use a shared rate-limit store before scaling horizontally.

## Release checklist

1. Revoke and replace any previously exposed or reused credentials at their issuers. Include old database users, API credentials and signing secrets. Update hosting settings, review access logs and verify that retired credentials are disabled. Removing a tracked file cannot invalidate credentials.
2. Use a separate sandbox database and backup the previous database if retaining it. New balances and amounts use integer kobo. Older decimal naira fields are read as a fallback. Keep old and new writers separate. Never rely on an older build to read the new fields.
3. Deploy the backend to a staging Render web service with root `backend`, Node 24, build `npm ci --omit=dev`, start `npm start` and health path `/ready`. Configure the backend variables above. Verify the proxy path before setting TRUST_PROXY_HOPS. The API waits for indexes before listening.
4. Set Vercel's project root to `frontend`, use Node 24, install `npm ci`, build `npm run build` and output `dist`. Set VITE_API_URL to the matching staged API and rebuild. Add the exact frontend origin to CLIENT_URL. The rewrite in vercel.json supports direct links.
5. Confirm `/health` responds and `/ready` reports MongoDB up. These do not check provider availability. Test a direct reload of /history, onboarding, login, a two-profile transfer and both final balances. Verify the provider's amount format, recipient fields and reference lookup against its current sandbox. The adapter retains the original string amount convention while the published schema describes a number.
6. Switch the browser and API together after checks pass. This version removes the duplicate /api/transactions route, changes identity and transfer requests, and expires old sessions. Roll back both services and their matching configuration together. Preserve all pending records for investigation.

## Uncertain outcomes

- If the browser loses a response, first inspect History. Within the same tab, retrying the saved instruction uses its original key. Closing the tab can lose that key. A fresh form is a new instruction.
- For a pending row with a provider reference, expand it and choose **Check status**. On lookup failure the record stays pending. There is no background worker.
- With no provider reference, compare the local reference, amount, time and parties to the provider's records using authorized support channels. Do not guess the outcome or repeat the payment. Retain evidence and resolve through a reviewed operational process.
- Account opening saves the returned account snapshot before local insertion. Retrying can complete that insertion. If no snapshot was saved after a remote request, setup remains blocked for review. Verify the remote record before any manual correction.
- Monitor 5xx errors, pending payments, setup reviews and failed health checks. The repository provides structured events. Alert routing, backup retention and recovery drills belong to the host operator.
