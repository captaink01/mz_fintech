# Mz Fintech

A full-stack Nigerian banking sandbox. Open a demo account, verify a recipient, send simulated naira and trace the payment through a receipt and filterable history.

**Use fictional details only.** The local demo starts with ₦15,000 in simulated funds, generates its own test identity numbers and works without banking credentials.

[Run locally](#run-locally) · [Checks](https://github.com/captaink01/mz_fintech/actions/workflows/checks.yml) · [Engineering walkthrough](docs/engineering.md) · [API and deployment](docs/operations.md)

![Dashboard after a sandbox transfer, with the updated balance and receipt summary](docs/screens/desktop-dashboard.png)

## Run locally

Use Node 24 and npm in Linux or WSL. From the repository root, start the API in your first terminal.

```bash
npm ci --prefix backend
npm ci --prefix frontend
npm run demo --prefix backend
```

Start the web app in a second terminal from the same directory.

```bash
npm run dev --prefix frontend
```

Open [localhost:5173](http://localhost:5173). The local API listens on port 5000. No environment files are needed for a clean checkout. If an existing `frontend/.env` points to another service, explicitly set `VITE_API_URL=http://localhost:5000/api` for the dev command.

The first start downloads MongoDB 8.0.14 for your platform. The demo runs a real temporary database and an in-process simulated bank. Stopping the API discards both. The optional [NibssByPhoenix sandbox integration](https://nibssbyphoenix.onrender.com/api/docs/) uses a separate start command and requires credentials.

## Guided tour

Open [the local tour](http://localhost:5173/tour) or select **Take a guided tour** on the login page. The three steps use screenshots from the browser tests and work without a login or a provider connection.

## Try a transfer

1. Select **Create a demo account**. Keep the sample profile, note its example.com email and choose a unique test password of at least ten characters.
2. Select **Verify demo BVN** or **Verify demo NIN**, then **Create account**. These buttons simulate identity registration.
3. Open **Send money**. In the local demo, verify account `9999999999` and check that **Amina Demo** appears.
4. Enter **₦1,250.25**, review the details and confirm once. Check that the balance becomes **₦13,749.75**.
5. Open **History**, filter by **Success** and expand the payment. Match its reference to the receipt. For an incoming transfer, create another demo profile in a separate browser session and send to its new account number.

<p align="center">
  <img src="frontend/public/tour/mobile-transfer.png" width="30%" alt="Verified practice recipient and amount" />
  <img src="frontend/public/tour/mobile-receipt.png" width="30%" alt="Successful transfer receipt and reference" />
  <img src="frontend/public/tour/mobile-history.png" width="30%" alt="Filtered transaction history with details" />
</p>

## How a transfer works

```mermaid
flowchart LR
  UI[React 19 + Vite] -->|Bearer token| API[Express 5 + Zod]
  API --> S[Account and transfer services]
  S -->|Reserve payment key| DB[(MongoDB)]
  S -->|One submission| P{Provider}
  P --> Local[Local practice bank]
  P --> Sandbox[NibssByPhoenix sandbox]
  S -->|Record outcome| DB
```

- **Money** is stored as integer kobo. The API returns fixed two-decimal strings for display.
- **Retries** reuse the payment key. A unique MongoDB index on customer and key chooses a single sender even when requests arrive together.
- **Recovery** keeps uncertain transfers pending. Expand a pending entry and select **Check status** to request an update. Missing provider references need manual review. Never resend as a fresh payment to resolve uncertainty.
- **Access** is scoped to the authenticated sender and local recipient. Unrelated users receive 404 for a transaction lookup.
- **Balances** refresh from the provider when opening the dashboard or transfer screen. A failed refresh labels the cached amount.

See the [transfer service](backend/src/services/transactionService.js), [bank adapter](backend/src/clients/nibssClient.js), [React transfer flow](frontend/src/pages/Transfer.jsx) and [integration tests](backend/test/app.test.js).

## Verify a change

Run these from the root after installing dependencies. Playwright starts its own API and frontend on ports 5017 and 4173.

```bash
npm test --prefix backend
npm run lint --prefix frontend
npm test --prefix frontend
VITE_API_URL=http://localhost:5000/api npm run build --prefix frontend
(cd frontend && npx playwright install --with-deps chromium)
npm run e2e --prefix frontend
```

[GitHub Actions](.github/workflows/checks.yml) runs these checks on pull requests and pushes to main. Browser tests cover desktop and mobile-sized Chromium. The provider contract test uses a loopback HTTP server. External provider availability and hosting configuration require separate checks.

## Scope

This is a learning project for simulated payments. The provider owns balances. It has no independent accounting ledger, real identity verification, verified ownership of email addresses or real bank routing. Rate limits are per process. The external sandbox does not document a client-supplied payment key, so the application cannot promise exactly-once settlement across systems.

[Desktop login screenshot](docs/screens/desktop-login.png) · [Setup, limits and recovery procedures](docs/operations.md)
