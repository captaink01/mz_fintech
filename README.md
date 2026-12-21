# Mz Fintech — Full-Stack Banking System

A  full-stack banking application built from scratch, integrating with the **NibssByPhoenix** sandbox API for KYC verification, account creation, name enquiry, and fund transfers.
link to the NibssByPhoenix documentation:https://nibssbyphoenix.onrender.com/api/docs/#/

The goal was to build every layer of a real bank backend — customer onboarding, account management, intra/inter-bank transfers, and customer-scoped transaction history and pair it with a React frontend that exercises the full flow.

**Live demo:** (https://mz-fintech.vercel.app/)
**API:** (https://mz-fintech.onrender.com)

---

## Table of Contents

- [Features](#features)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Backend Setup](#backend-setup)
  - [Frontend Setup](#frontend-setup)
- [Environment Variables](#environment-variables)
- [API Reference](#api-reference)
- [Frontend Routes](#frontend-routes)
- [Transfer Lifecycle](#transfer-lifecycle)
- [Design Decisions](#design-decisions)
- [Project Structure](#project-structure)
- [Testing the Full Flow](#testing-the-full-flow)
- [Known Limitations & Future Work](#known-limitations--future-work)

---

## Features

### Backend
- **Authentication** — Register (email, phone, password, first/last name, DOB), login, JWT-protected routes, `GET /me` for customer profile
- **KYC Onboarding** — Register an 11-digit BVN **or** NIN via NibssByPhoenix; sets `isVerified` on success
- **Account Creation** — One account per customer (enforced at the DB level with a unique index on `customerId`); pre-funded with **₦15,000** for testing
- **Name Enquiry** — Proxy to Nibss to confirm recipient details before initiating a transfer
- **Funds Transfer** — Intra-bank (between accounts in this bank) and inter-bank (to other banks), with a full `PENDING → SUCCESS/FAILED` lifecycle
- **Balance Check** — Live balance from Nibss (source of truth), with local cache sync
- **Transaction History** — Customer-scoped list with pagination + filtering by type and status; single transaction lookup by reference
- **Data Isolation** — Every lookup is scoped to the authenticated customer. Cross-tenant access returns **404**, not 403, so transaction existence is never leaked

### Frontend
- **Auth pages** — Register (with auto-login after signup) and Login
- **Onboarding** — Two-step: verify BVN/NIN → create account. Auto-redirects to dashboard if the user already has an account
- **Dashboard** — Live balance card (refreshable from Nibss) + last 5 transactions with `+`/`−` signs and colored status badges
- **Transfer** — Name-enquiry auto-fill for the recipient, amount gating until recipient is verified, receipt view, and honest error UX (5xx shows an "unknown status" message, not a false failure)
- **History** — Paginated, filterable by type and status; expandable rows with full transaction details

---

## Architecture

```
┌────────────────────┐        ┌────────────────────┐        ┌────────────────────┐
│   React (Vite)     │  HTTPS │  Express + MongoDB │  HTTPS │  NibssByPhoenix    │
│  localhost:5173    │───────▶│   localhost:5000   │───────▶│    Sandbox API     │
└────────────────────┘  JWT   └────────────────────┘  API   └────────────────────┘
        │                                │
        │ localStorage                   │ Mongoose
        │ (token + customer)             │
        ▼                                ▼
   Browser cache                   ┌────────────┐
                                   │  MongoDB   │
                                   │ localhost  │
                                   └────────────┘
```

**Request path for a transfer:**

1. Frontend calls `GET /api/accounts/name-enquiry/:accountNumber` → backend proxies to Nibss → returns recipient name
2. Frontend calls `POST /api/transfers` → backend creates a **PENDING** transaction locally → calls Nibss → updates to **SUCCESS** or **FAILED** → best-effort balance sync → returns receipt

---

## Tech Stack

### Backend
| | |
|---|---|
| Runtime | Node.js |
| Framework | Express |
| Database | MongoDB + Mongoose |
| Auth | JWT (`jsonwebtoken`), bcrypt password hashing via Mongoose hook |
| Config | `dotenv` |
| Dev server | `nodemon` |

### Frontend
| | |
|---|---|
| Framework | React 18 |
| Build tool | Vite |
| Styling | Tailwind CSS v4 |
| Routing | React Router v6 |
| HTTP | Axios (with JWT + 401 interceptors) |

---

## Getting Started

### Prerequisites
- **Node.js** ≥ 18
- **MongoDB** running locally (or a connection string to Atlas)
- A **NibssByPhoenix** sandbox account — register with your email + bank name to receive API credentials

### Backend Setup

```bash
cd backend
npm install
cp .env.example .env   # then fill in the values (see Environment Variables below)
npm run dev
```

Expected output:
```
MongoDB connected: 127.0.0.1
Server running on port 5000
```

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

Expected output:
```
Local: http://localhost:5173/
```

Open **http://localhost:5173** in your browser.

---

## Environment Variables

### Backend — `backend/.env`

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/mz_fintech
JWT_SECRET=your_long_random_secret_here
JWT_EXPIRES_IN=7d

# NibssByPhoenix sandbox credentials (from onboarding email)
NIBSS_BASE_URL=https://nibss-sandbox.example.com
NIBSS_CLIENT_ID=your_client_id
NIBSS_CLIENT_SECRET=your_client_secret
```

### Frontend — `frontend/.env`

```env
VITE_API_URL=http://localhost:5000/api
```

---

## API Reference

All routes below `/api` except `/health`. Routes marked 🔒 require `Authorization: Bearer <token>`.

### Health

| Method | Path | Description |
|---|---|---|
| GET | `/health` | Server liveness check |

### Auth

| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/api/auth/register` | `{ email, phone, password, firstName, lastName, dob }` | `{ message, customer }` |
| POST | `/api/auth/login` | `{ email, password }` | `{ message, token, customer }` |
| GET | `/api/auth/me` 🔒 | — | `{ customer }` |

> **Note:** `/auth/register` does **not** return a token. The frontend chains it with `/auth/login` to auto-login.

### Onboarding

| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/api/onboarding/bvn` 🔒 | `{ bvn }` (11 digits) | `{ message, customer }` |
| POST | `/api/onboarding/nin` 🔒 | `{ nin }` (11 digits) | `{ message, customer }` |

Sets `isVerified = true` on success.

### Accounts

| Method | Path | Description |
|---|---|---|
| POST | `/api/accounts` 🔒 | Create the customer's account (requires `isVerified`). Pre-funded with ₦15,000 |
| GET | `/api/accounts/me` 🔒 | Get the logged-in customer's account |
| GET | `/api/accounts/balance` 🔒 | Live balance from Nibss (syncs local cache) |
| GET | `/api/accounts/name-enquiry/:accountNumber` 🔒 | Verify recipient details (10-digit account) |

### Transfers

| Method | Path | Description |
|---|---|---|
| POST | `/api/transfers` 🔒 | Initiate a transfer. Body: `{ toAccountNumber, amount, narration? }` |
| GET | `/api/transfers` 🔒 | List the customer's transactions. Query: `page`, `limit`, `type`, `status` |
| GET | `/api/transfers/:reference` 🔒 | Single transaction lookup. Polls Nibss if `PENDING` |

**List response shape:**

```json
{
  "transactions": [
    {
      "id": "…",
      "reference": "TX-…",
      "type": "INTRA_BANK",
      "status": "SUCCESS",
      "amount": 1000,
      "narration": "test",
      "senderAccountNumber": "0123456789",
      "senderName": "Imran A",
      "receiverAccountNumber": "9876543210",
      "receiverName": "Kolade B",
      "receiverBankName": "Mz Fintech",
      "nibssTransactionId": "…",
      "failureReason": null,
      "createdAt": "2025-11-15T…"
    }
  ],
  "pagination": { "page": 1, "limit": 20, "total": 1, "pages": 1 }
}
```

---

## Frontend Routes

| Path | Component | Access |
|---|---|---|
| `/login` | `Login` | Public |
| `/register` | `Register` | Public |
| `/onboarding` | `Onboarding` | Protected — BVN/NIN verify + account creation |
| `/dashboard` | `Dashboard` | Protected — balance + last 5 transactions |
| `/transfer` | `Transfer` | Protected — name-enquiry + send money |
| `/history` | `History` | Protected — paginated, filterable transaction list |

`ProtectedRoute` redirects unauthenticated users to `/login`. `Onboarding` redirects to `/dashboard` if the customer already has an account.

---

## Transfer Lifecycle

Every transfer follows the same state machine:

```
    ┌─────────┐  Nibss ACCEPT  ┌──────────┐  Balance sync  ┌──────────┐
    │ PENDING │───────────────▶│ SUCCESS  │───────────────▶│ COMPLETE │
    └────┬────┘                └──────────┘                └──────────┘
         │  Nibss REJECT
         ▼
    ┌────────┐
    │ FAILED │
    └────────┘

    Ambiguous result (timeout / 5xx from Nibss):
    ┌─────────┐
    │ PENDING │  ← stays here; GET /transfers/:reference polls Nibss again
    └─────────┘
```

**Why PENDING before the call?**

> If our process dies between creating the local record and receiving Nibss's response, we still have a document to investigate. Without this, a crashed server = no trace of a transfer that might have happened.

**Why leave ambiguous results as PENDING instead of FAILED?**

> A 5xx from Nibss means "we don't know what happened", not "the money didn't move". Marking it FAILED would mislead the user. Leaving it PENDING lets the status endpoint self-heal on the next poll.

---

## Design Decisions

**Single external client module.** Every Nibss call goes through `src/clients/nibssClient.js`. Errors from Nibss are normalized into `ApiError` instances with consistent status codes so controllers never see raw Axios errors.

**Response shape functions.** `customerView`, `accountView`, and `transactionView` live next to their controllers. Whenever a document is returned to the frontend, it's passed through one of these — the API contract stays stable even if the Mongo schema changes.

**404, not 403, for cross-tenant access.** When a customer tries to view a transaction that belongs to someone else, the API returns `404 Transaction not found` — not `403 Forbidden`. This prevents leaking whether a reference exists.

**Owner-scoped transaction query.** A transaction "belongs" to a customer if they were the sender (`customerId`) **or** the receiver (via their account's `_id` in `receiverAccountId`). This is what makes intra-bank incoming transfers visible to both parties.

**JWT interceptor on the frontend.** `src/lib/api.js` attaches the token to every request and redirects to `/login` on any 401. Pages never handle tokens directly.

**Shared formatters.** `formatNaira` and `formatDate` live in `src/lib/format.js` so Dashboard, Transfer, and History all render amounts and timestamps identically.

**Auto-login after registration.** The backend doesn't return a token from `/auth/register`, so the frontend chains it with `/auth/login`. One fewer round-trip in the user's flow.

---

## Project Structure

```
backend/
├── src/
│   ├── clients/
│   │   └── nibssClient.js          # All external API calls in one place
│   ├── config/
│   │   └── db.js                   # MongoDB connection
│   ├── controllers/
│   │   ├── authController.js       # register, login, me
│   │   ├── onboardingController.js # BVN, NIN
│   │   ├── accountController.js    # createAccount, getMyAccount, getBalance, nameEnquiry
│   │   └── transactionController.js# initiateTransfer, listTransactions, getTransactionStatus
│   ├── middleware/
│   │   ├── authMiddleware.js       # JWT verification → req.customer
│   │   └── errorHandler.js         # Centralized error response
│   ├── models/
│   │   ├── Customer.js
│   │   ├── Account.js              # unique index on customerId
│   │   └── Transaction.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── onboardingRoutes.js
│   │   ├── accountRoutes.js
│   │   └── transactionRoutes.js
│   ├── utils/
│   │   ├── ApiError.js
│   │   └── generateToken.js
│   ├── app.js
│   └── server.js
├── .env
└── package.json

frontend/
├── src/
│   ├── components/
│   │   └── ProtectedRoute.jsx
│   ├── context/
│   │   └── AuthContext.jsx
│   ├── lib/
│   │   ├── api.js                  # Axios + JWT + 401 interceptors
│   │   └── format.js               # formatNaira, formatDate
│   ├── pages/
│   │   ├── Login.jsx
│   │   ├── Register.jsx
│   │   ├── Onboarding.jsx
│   │   ├── Dashboard.jsx
│   │   ├── Transfer.jsx
│   │   └── History.jsx
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── .env
└── package.json
```

---

## Testing the Full Flow

### End-to-end (browser)

1. **Register** a new user → auto-redirects to `/onboarding`
2. **Verify BVN** (enter any 11 digits in sandbox) → step 1 shows ✓, step 2 activates
3. **Create account** → lands on `/dashboard`, balance shows **₦15,000.00**
4. **Register a second user** (repeat 1–3) so you have someone to send to
5. **Send money:** as user A → `/transfer` → enter B's account number → **Verify** → recipient name appears → enter amount → **Send** → receipt card
6. **Check history:** as A → `/history` → `To B −₦1,000` appears with `SUCCESS` badge
7. **As B:** dashboard shows **+₦1,000** in green and `From A +₦1,000` in the recent list
8. **heres an account number from the NibssByPhoenix database to test inter bank transfer** account number: 2009378339 name: Emmanuel Tom

### Isolation check (the important one)

- As B, try to view one of A's outgoing transfers that didn't involve B: `GET /api/transfers/<reference>` → should return **404**
- As B, `GET /api/transfers` should **not** include A's unrelated transactions

### Error cases to verify

| Scenario | Expected |
|---|---|
| Send to yourself | `"Cannot transfer to yourself"` (400, client-side guard) |
| Invalid recipient (account doesn't exist) | `"Recipient not found"` (404) |
| Amount > balance | Backend error surfaced in red box |
| Duplicate BVN | `"BVN already registered for this account"` (409) |
| Register with existing email | `"Email or phone already registered"` (409) |
| Create account without verifying | Backend returns 403, button is disabled client-side |
| Visit `/onboarding` with existing account | Auto-redirect to `/dashboard` |



## Known Limitations & Future Work

These don't block the deliverable but are worth tackling in a follow-up pass:

### 1. `receiverCustomerId` on `Transaction`
Currently, "transactions belonging to a customer" is computed by joining against the customer's `Account._id`. Adding a `receiverCustomerId` field (set when `recipientAccount?.customerId` exists) turns the scope query into a simple `$or` on two indexed fields — no extra `Account.findOne` per list call.

### 2. Auto-poll PENDING transactions on `/history`
A `useEffect` in `History.jsx` that calls `GET /transfers/:reference` every 5s for any row still in PENDING. This turns ambiguous results into self-healing — no manual refresh needed.

### 3. Debounced name enquiry
The `/transfer` form currently requires a **Verify** click. Auto-firing `name-enquiry` on the 10th digit with a 400ms debounce would remove that friction.

### 4. Real bank codes
Inter-bank transfers currently send the recipient's account number to Nibss without an explicit bank code. In a production integration, this would be required.

### 5. Rate limiting + audit log
- Add `express-rate-limit` on `/auth` (brute-force protection) and `/transfers` (abuse protection)
- Add an audit log for admin-level actions (investigating ambiguous transactions)

### 6. Webhook for PENDING resolution
Instead of polling, register a Nibss webhook that resolves PENDING transactions in real time.

### 7. Deployment
- **Backend:** Render  
- **Database:** Atlas
- **Frontend:** Vercel 

---

