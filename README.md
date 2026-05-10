# Hubby Backend Challenge — Bulk SMS Campaign Service

## Overview

This service allows a marketing operator to:

* Create SMS campaigns with a message template
* Upload a CSV file of recipients
* Send SMS messages in the background
* Track campaign progress (queued, sent, failed)

The system simulates a real-world SMS provider with intermittent failures and includes retry logic, validation, and persistence.

---

## Tech Stack

* Node.js + TypeScript
* Express
* SQLite (`better-sqlite3`)
* Multer (file uploads)
* Vitest (testing)

---

## Getting Started

### Install

```bash
npm install
```

### Run

```bash
npm run dev
```

Server runs on `http://localhost:3000`.

### Test

```bash
npm test
```

---

## API

### 1. Create Campaign

```http
POST /campaigns
```

**Body**

```json
{
  "messageTemplate": "Hi {{first_name}}, your plan expires on {{expiry}}",
  "sender": "Hubby"
}
```

---

### 2. Upload Recipients (CSV) + Start Sending

```http
POST /campaigns/:id/recipients
```

Uses **multipart/form-data** with a file field named `file`.

**Postman setup:** Body → form-data, key: `file`, type: File, select your CSV.

**Response (immediate):**
```json
{ "accepted": 1000 }
```

Sending continues in the background. Recipients that fail template rendering are immediately marked as failed.

---

### CSV format

```csv
iccid,first_name,expiry
1000000000000000001,User1,2026-06-02
1000000000000000002,User2,2026-06-03
```

* Required column: `iccid`
* Additional columns map to `{{template_variables}}`

---

### 3. Get Campaign Status

```http
GET /campaigns/:id
```

**Response**

```json
{
  "total": 1000,
  "queued": 100,
  "sent": 810,
  "failed": 90
}
```

Returns 404 if the campaign does not exist.

---

## CSV Handling

CSV files are parsed and normalized:

* Removes BOM (`\uFEFF`)
* Handles Windows line endings (`\r\n`)
* Trims header and value whitespace
* Rows are collected into memory before processing (acceptable for the ~10k row ceiling; true streaming would require an async-iterator-based pipeline)

---

## SMS Sending Logic

* **Background processing** — the upload request returns immediately; sending is fire-and-forget
* **Bounded concurrency** — 5 concurrent sends at a time via a simple in-process semaphore (`pLimit`). No inter-send delay beyond the fake client's random 50–200ms latency.
* **Retry strategy:**
  * Transient errors → up to 3 retries with exponential backoff (100ms, 200ms, 400ms)
  * Permanent errors → fail immediately with no retry
  * Unknown errors → treated as non-retryable (fail on first attempt)

The fake SMS client simulates ~10% failure: 5% transient (retryable), 5% permanent (non-retryable). The split is arbitrary but exercises both code paths.

---

## Persistence

SQLite stores campaigns, recipients, and per-recipient send status (`queued`, `sent`, `failed`) with `last_error`. Data survives a restart (verified by tests). In-flight sends do **not** resume after a crash — the campaign processor is in-process and stateless on restart.

---

## Testing

Per the spec guidance ("pick one or two areas you found genuinely tricky"), tests focus on two areas:

### Retry logic (7 tests)
* Success on first attempt
* Retries transient errors and eventually succeeds (with fake timers verifying exponential backoff: 100ms, 200ms, 400ms)
* Does NOT retry permanent errors
* Fails after exhausting max retries
* Does not retry non-SmsError exceptions
* Respects custom `maxRetries` parameter
* Uses `vi.useFakeTimers()` for deterministic, fast backoff verification

### Persistence (4 tests)
* Campaign survives re-read (tested through CampaignRepo)
* Recipient insert + mixed status transitions + stats aggregation (tested through RecipientRepo)
* Failed recipients retain error messages
* Stats returns correct counts as statuses change (queued → sent)

All persistence tests exercise the actual repository layer (`CampaignRepo`, `RecipientRepo`) against the real SQLite database with per-test cleanup.

---

## Design Notes (Key Trade-offs)

**1. In-process background jobs vs. external queue**
SMS sending runs in the same Node.js process rather than using an external job queue (BullMQ + Redis). A job queue would add infrastructure (Redis setup, worker management) with no proportional benefit for a single-instance demo. The trade-off: jobs do not survive process crashes, and there's no visibility into queue depth.

**2. Multipart upload (multer) vs. JSON file path**
File upload via multipart/form-data reflects real-world API patterns where a frontend directly posts a user-selected file. The alternative — passing a server-side file path in JSON — is simpler but less realistic. Multer buffers the entire file into memory, which is fine for the stated 10k-row ceiling.

**3. SQLite vs. in-memory storage**
SQLite via `better-sqlite3` gives persistence (survives restarts) with zero setup. In-memory storage would be simpler but violates the "survive a restart" requirement.

**4. Collected CSV rows vs. true streaming**
CSV rows are parsed via a streaming library (`csv-parser`) but collected into an array before processing rather than being piped directly to the sender. This keeps the code simple but means peak memory grows with file size. For the 10k-row ceiling this is negligible; a true streaming-to-sender pipeline would be needed at 100k+ rows.

**5. Explicit retry abstraction**
Retry logic is extracted into a standalone `sendWithRetry(…)` function rather than inlined in the campaign processor. This makes it independently testable and swappable without touching the send loop.

---

## Time Spent

Approximately 4 hours total:

* Core implementation (endpoints, repos, CSV, template, retry, concurrency): ~2.5 hours
* Testing (retry logic, persistence): ~45 min
* Documentation, sample data, and polish: ~45 min

---

## What I Would Do With More Time

* Resume in-flight campaigns after restart by marking remaining `queued` recipients on startup
* Add idempotent recipient uploads (skip already-processed ICCIDs on re-upload)
* Add per-row ICCID validation — currently only the header is checked, but individual rows with empty ICCIDs pass through
* Add duplicate ICCID detection within a single CSV upload
* Introduce a `sending` status between `queued` and `sent`/`failed` for better observability into in-flight campaigns
* Add request body validation with Zod schemas — the interfaces are already in place, Zod would replace the manual `typeof` checks in handlers
* Add integration tests for all three HTTP endpoints
* Add structured logging with levels and context (campaign ID, recipient ID) instead of `console.log`/`console.warn`/`console.error`
* Add a `GET /health` endpoint for basic liveness checking
* Add recipient-level `GET /campaigns/:id/recipients` with pagination and status filtering
* Introduce a proper job queue (BullMQ) for production deployment with retry policies and dead-letter queues
* True streaming CSV-to-sender pipeline for files beyond the 10k-row ceiling
