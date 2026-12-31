# Learn the code through one payment

Start with the [local demo](../README.md#run-locally). Follow a transfer of ₦1,250.25 from Ada to Amina. Before opening a file, predict what you expect to find. Then use the tests to check your prediction.

## 1. Why a double click matters

**Original behaviour.** Every POST created a new reference. A browser retry after a lost response could create another payment.

**Concept.** Idempotency means repeating the same instruction has the same effect as submitting it once. The instruction needs an identity that survives the retry.

**Implementation.** [Transfer.jsx](../frontend/src/pages/Transfer.jsx) creates a UUID at review and saves the instruction in session storage before sending. The [controller](../backend/src/controllers/transactionController.js) validates the request. The [service](../backend/src/services/transactionService.js) reserves a PENDING document before calling the bank. The [unique index](../backend/src/models/Transaction.js) covers the customer and the payment key together. Two requests can both find no existing payment. Only one can win the database insert. The other returns the saved record. Changed instructions under that key get a conflict.

**Try it.** From the repository root run the isolated concurrency check.

```bash
cd backend
node --test --test-name-pattern="concurrent submissions" test/app.test.js
```

Read the two calls inside Promise.all in [app.test.js](../backend/test/app.test.js). Check the two references, the fake bank's call count and the recipient's balance. For a practice exercise on a disposable branch, change the second request to use a different UUID. Predict the number of calls and run the test again. Undo that single edit in your editor.

**Interview question.** Why wouldn't disabling the button be sufficient? A browser can lose the response after the bank processed the transfer. A disabled button cannot protect a second request or another server process. A unique key protects the same instruction. Two different keys can still represent two valid payments.

## 2. Why a timeout is a business state

**Original behaviour.** The interface treated an absent HTTP response as failure. The status endpoint returned the stored transaction without contacting the bank.

**Concept.** A timeout describes the connection. Reconciliation checks whether the provider completed the payment.

**Implementation.** The [transfer service](../backend/src/services/transactionService.js) records confirmed SUCCESS or FAILED outcomes. It preserves PENDING for uncertain or inconsistent evidence. History offers a status check. An atomic update reserves a short interval for one lookup. Only a pending row may change to a final outcome. If no usable reference arrives, someone must investigate with the provider.

**Try it.** Run the backend tests named “provider pending”, “timeout without provider reference” and “conflicting provider receipt”. Find their different provider responses. Verify that the code consults the status endpoint and never repeats the original bank call to discover what happened.

**Interview question.** Can you guarantee exactly-once delivery across MongoDB and the provider? The database and provider commit independently. The local key prevents duplicate dispatch for a stored instruction. The provider must support compatible identifiers or recovery mechanisms to guarantee more.

## 3. How much is ₦1,250.25?

**Original behaviour.** Number conversion accepted booleans and fractions smaller than a kobo. Binary floating point can round decimal values unexpectedly.

**Concept.** Validate at the API boundary and represent money in the smallest unit. Browser validation gives immediate feedback. The server enforces the rule for every client.

**Implementation.** [Zod schemas](../backend/src/validators/input.js) validate request shapes and limits. [money.js](../backend/src/utils/money.js) splits decimal digits, producing 125025 kobo. The API formats this as the string 1250.25. New monetary records use integer kobo. The bank remains responsible for available funds.

**Try it.** In the backend directory, run the following and predict each result.

```bash
node -e "const m=require('./src/utils/money'); console.log(['1250.25','0.001',true,'1.5'].map(m.toKobo))"
```

**Interview question.** Why reject a third decimal instead of rounding it? Rounding would change the submitted instruction without asking the sender.

## 4. How a late response can show the wrong recipient

**Original behaviour.** A slow response for account A could overwrite the name after the input changed to B.

**Concept.** An asynchronous response is useful only while it belongs to the current request.

**Implementation.** Editing the account number advances a sequence counter and clears the verified details. Only a matching response can populate the form. The user reviews the number, name and amount. The API confirms the name again.

**Try it.** Read [Transfer.test.jsx](../frontend/test/Transfer.test.jsx). Its controlled promise keeps A pending until the form has changed to B. The test asserts that the amount field remains disabled. The second test simulates a lost response, remounts the page and compares the two submissions.

**Interview question.** Why have two checks? The UI protects what the user sees. The server protects the submitted instruction even if a client skips the UI.

## 5. Who can read a receipt?

**Original behaviour.** Customer data was cached in the browser, and login returned less information than onboarding needed. A verified user could be sent back to step one.

**Concept.** Authentication establishes identity. Authorization determines access. Browser state helps render a page and can become stale.

**Implementation.** The [session provider](../frontend/src/context/AuthContext.jsx) restores the profile via /auth/me. The [middleware](../backend/src/middleware/authMiddleware.js) verifies the JWT and customer session version. The transfer query checks the sender or local recipient. The API sends the same 404 for unrelated and missing transactions. Logout revokes the customer's previous tokens when it reaches the server.

**Try it.** The integration suite uses three customers. Find the assertions that allow both participants and deny the unrelated customer. Compare the login and profile responses.

**Interview question.** Why keep checking authorization when React has a protected route? API requests can arrive without React. The server must enforce the rule itself. Session storage remains accessible to scripts in that origin, a risk to address when choosing a production session design.

## 6. What if account creation stops halfway?

**Original behaviour.** The provider could create an account before MongoDB stored it. Retrying could issue another remote request.

**Concept.** A partial failure leaves two systems with different information. A recoverable workflow saves progress between independent operations.

**Implementation.** [accountService.js](../backend/src/services/accountService.js) reserves the operation, saves a snapshot of a successful response and inserts the account locally. Retrying can reuse that snapshot. If the response was lost before saving the snapshot, further submission is blocked for investigation. [useAccount.js](../frontend/src/hooks/useAccount.js) requests a current balance and warns when it can only display old data.

**Try it.** In the account recovery test, a mocked database method throws once. The second attempt finishes locally. The bank's opening counter rises by one. A separate test checks the timeout case.

**Interview question.** Would a MongoDB transaction alone solve this? It can group local writes, but it cannot roll back a request accepted by an independent provider.

## 7. What the green check means

**Original behaviour.** The earlier test command exited without running a suite. A developer had to remember every manual check.

**Concept.** Continuous integration (CI) runs repeatable checks on a clean machine whenever changes are proposed. A pull request is the review page for a branch. CI is separate from deployment.

**Implementation.** Open [the workflow](../.github/workflows/checks.yml) alongside [GitHub Actions](https://github.com/captaink01/mz_fintech/actions/workflows/checks.yml). Choose a run, open the test job and expand a step. The two lockfiles pin dependencies. The runner installs them with npm ci, executes Node tests with MongoDB and a fake provider, checks React with ESLint and Vitest, builds the web app, then drives Chromium using Playwright.

| If this fails | First place to look |
| --- | --- |
| npm ci | Check Node 24 and whether package.json and its lockfile changed together |
| Backend | Read the first failing assertion and the expected HTTP status |
| Component | Check form state, asynchronous responses and accessible labels |
| Build | Check imports and API URL configuration |
| Browser | Read the failing step, page snapshot and local trace |
| Hosting | Check the host's logs, build settings, origin and environment variables |

**Try it.** Run `npm test --prefix backend` from the root. The simulated database failure deliberately emits a structured error. Look at the test's pass or fail result. Seeing a controlled failure in a test demonstrates the recovery path.

**Interview question.** What does the green check prove? The tested scenarios passed in an isolated environment. The live provider, hosted database, public release and regulatory obligations still require separate verification.

## A useful way to practice

Draw the payment flow from memory. Explain one failed request in your own words, point to the test that reproduces it and describe the remaining limitation. When discussing AI-assisted development, describe your actual role in defining the behaviour, reviewing generated changes, running checks and understanding trade-offs. Avoid claiming work or experience you cannot demonstrate.
