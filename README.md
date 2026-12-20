# ServicePulse

Full-stack **MERN** service uptime, response latency, and incident management monitor with an in-process background health poller, multi-layer SSRF guardrails, flap-protected incident automation, and a real-time React observability dashboard.

## Features & Tech Stack

### Key Features
- **Automated Background Health Polling:** 15-second in-process poller reserves due active targets, executes bounded concurrent HTTP/HTTPS probes with `AbortController` timeouts, and updates denormalized service snapshots for single-query dashboard loads.
- **Flap-Protected Incident State Machine:** Marks endpoints `degraded` on transient sub-threshold failures, transitions to `down` and auto-opens an `Incident` only when `consecutiveFailures >= failureThreshold`, prevents duplicate active incidents, and auto-resolves with calculated `durationSec` on recovery.
- **3-Layer SSRF Defense:** Zod input validation blocks non-HTTP(S) protocols, embedded credentials, loopback/private/metadata hosts and IPv4/IPv6 ranges (including IPv4-mapped IPv6 and hex/decimal encodings); runtime probes add DNS resolution checks and manual hop-by-hop redirect validation.
- **Real-Time Telemetry & Time-Range Charts:** Interactive Recharts latency area chart (`1h`, `24h`, `7d`) with failure markers, average reference line, P95/min/max/avg stats, segmented uptime bar, and chronological probe logs backed by a 7-day MongoDB TTL index.
- **Incident Investigation Workflow:** Filterable incident console (`open`, `acknowledged`, `resolved`, severity levels) with status transition guards (`409` on reopening resolved incidents) and timestamped engineer investigation notes.
- **Clean Responsive UI & Safe Polling:** Search, status, and tag filters; create/edit/pause/resume/delete flows with inline server validation errors and toast notifications; memory-safe `usePolling` hook with `AbortController` cancellation and tab-visibility awareness.

### Tech Stack
- **Backend (`server/`):** Node.js (ESM), Express 4, Mongoose 8, MongoDB / Atlas, Zod 3, Helmet 8, CORS, Morgan, dotenv
- **Frontend (`client/`):** React 18, Vite 6, React Router 7, Recharts 2, Lucide React
- **Testing:** Vitest 3, Supertest 7, `mongodb-memory-server`

---

## Screenshots & Demo

> **Demo walkthrough (60–90s):** _[Add unlisted YouTube / Loom / GitHub-hosted MP4 link showing: Add service → SSRF block → Manual Check → Latency chart → Incident acknowledge/resolve]_

### 1. Dashboard Overview
KPI summary strip, status/search/tag filters, monitored services table with 24h uptime bars, and active incidents panel.

![ServicePulse Dashboard Overview](docs/screenshots/dashboard.png)

### 2. Service Detail & Latency Telemetry
Per-service KPIs, segmented recent-checks uptime bar, Recharts latency chart (`1h`/`24h`/`7d`) with failure markers, check history log, and incident history.

![ServicePulse Service Detail View](docs/screenshots/service-detail.png)

### 3. Incident Console & Investigation Notes
Filterable incident feed with trigger reason, elapsed/resolved duration, severity selector, acknowledge/resolve actions, and chronological notes timeline.

![ServicePulse Incident Console](docs/screenshots/incidents.png)

### 4. SSRF Guardrail & Inline Validation
Create/Edit service modal displaying inline server-side Zod validation feedback when attempting to register a blocked loopback or metadata endpoint.

![ServicePulse SSRF Validation Feedback](docs/screenshots/ssrf-validation.png)

---

## Architecture

- **Frontend (`client/`):** React 18 SPA communicating through a centralized API client (`VITE_API_URL`) and polling lightweight summary/list endpoints every 20 seconds via `usePolling`.
- **Backend (`server/`):** Express 4 REST API structured as `Routes -> Zod Validation / ObjectId Middleware -> Controllers -> Services -> Mongoose Models`. `src/app.js` is exported separately from `src/server.js` for fast, timer-free Supertest integration tests.
- **Background Poller (`server/src/jobs/poller.js`):** Runs on a 15-second tick (`POLLER_INTERVAL_MS`), prevents overlapping ticks, reserves `nextCheckAt` before probing to avoid duplicate runs on slow targets, and delegates state transitions to `monitorService.runCheck()`.
- **MongoDB Collections:**
  - `Service`: Endpoint config + denormalized snapshot fields (`currentStatus`, `consecutiveFailures`, `lastLatencyMs`, `lastStatusCode`, `lastCheckedAt`, `nextCheckAt`).
  - `HealthCheck`: Append-only telemetry log with compound index `{ serviceId: 1, checkedAt: -1 }` and **7-day TTL index** (`expireAfterSeconds: 604800`).
  - `Incident`: Automated downtime lifecycle (`open` → `acknowledged` → `resolved`), `durationSec`, and embedded `notes` subdocuments.

See [docs/architecture.md](docs/architecture.md) for Mermaid diagrams covering runtime flow, incident state transitions, SSRF defense-in-depth, and indexing.

## Folder Structure

```text
servicepulse/
├── server/
│   ├── src/
│   │   ├── config/        # env.js, db.js
│   │   ├── models/        # Service.js, HealthCheck.js, Incident.js
│   │   ├── validators/    # serviceValidator.js (SSRF + Zod), incidentValidator.js
│   │   ├── services/      # serviceService.js, monitorService.js, incidentService.js
│   │   ├── controllers/   # systemController.js, serviceController.js, incidentController.js
│   │   ├── routes/        # systemRoutes.js, serviceRoutes.js, incidentRoutes.js
│   │   ├── middleware/    # validate.js, validateObjectId.js, errorHandler.js
│   │   ├── jobs/          # poller.js
│   │   ├── utils/         # apiResponse.js
│   │   ├── app.js         # Express setup (exported for Supertest)
│   │   └── server.js      # DB connect, listen, graceful shutdown, poller start
│   ├── tests/
│   │   ├── services.test.js
│   │   └── incidents.test.js
│   ├── .env.example
│   └── package.json
├── client/
│   ├── src/
│   │   ├── api/           # client.js, servicesApi.js, incidentsApi.js
│   │   ├── components/    # 19 modular UI components
│   │   ├── hooks/         # usePolling.js, useServices.js, useIncidents.js
│   │   ├── pages/         # DashboardPage.jsx, ServiceDetailPage.jsx, IncidentsPage.jsx
│   │   ├── utils/         # formatters.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
├── docs/
│   ├── architecture.md
│   └── screenshots/
│       ├── dashboard.png
│       ├── service-detail.png
│       ├── incidents.png
│       └── ssrf-validation.png
├── CODE0_LOG.md
└── README.md
```

## REST API Reference

All responses use a consistent JSON envelope:
- **Success:** `{ "success": true, "data": ..., "meta": { ... } }`
- **Error:** `{ "success": false, "error": { "code": "...", "message": "...", "details": [...] } }`

| Method | Endpoint | Purpose | Success |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Liveness, MongoDB status, and poller status | `200` |
| `GET` | `/api/dashboard/summary` | Aggregate counts, active/open incidents, avg 24h uptime | `200` |
| `GET` | `/api/services` | List services with 24h uptime % (`?status=&search=&tag=`) | `200` |
| `POST` | `/api/services` | Create monitored service (Zod + SSRF check) | `201` |
| `GET` | `/api/services/:id` | Service details + active incident | `200` |
| `PATCH` | `/api/services/:id` | Update service config or pause/resume (`isActive`) | `200` |
| `DELETE` | `/api/services/:id` | Delete service & cascade-delete checks and incidents | `200` |
| `POST` | `/api/services/:id/check` | Trigger an immediate manual health check | `200` |
| `GET` | `/api/services/:id/checks` | Fetch telemetry points (`?range=1h\|24h\|7d&limit=100`) | `200` |
| `GET` | `/api/incidents` | List incidents (`?status=&severity=&serviceId=`) | `200` |
| `GET` | `/api/incidents/:id` | Incident details with populated service info & notes | `200` |
| `PATCH` | `/api/incidents/:id/status` | Update status/severity; computes `durationSec` on resolve | `200` |
| `POST` | `/api/incidents/:id/notes` | Append an investigation/postmortem note | `201` |

---

## AI Development Experience (Code0)

Full engineering notes are tracked in [CODE0_LOG.md](CODE0_LOG.md).

> **Note before submission:** Confirm each entry below reflects the exact Code0 workflow (e.g., Planned Mode, Code Graph, Feature Mapping, Git Tree, or chat-assisted debugging) and manual verification you performed in your session.

### 1. Zod SSRF Validation & Centralized Error Handler
- **Task:** Harden `POST`/`PATCH /api/services` against SSRF targets and enforce a single error envelope across the API.
- **How Code0 Helped:** _[Code0 workflow used, e.g., Planned Mode / chat-assisted generation]_ Drafted initial Zod URL refinement rules and centralized Express error mapping for `AppError`, `ZodError`, `CastError`, and Mongoose validation failures.
- **What I Independently Verified / Changed:** Expanded checks beyond literal `localhost`/`127.0.0.1`/`169.254.169.254` to cover RFC1918 ranges, CGNAT (`100.64.0.0/10`), URL credentials, IPv4-mapped IPv6 (`::ffff:127.0.0.1`), NAT64 prefixes, DNS resolution, and manual redirect hops; mapped disallowed CORS origins to `403 CORS_FORBIDDEN` instead of `500`.
- **Final Outcome:** Uniform error responses across routes and 18 parameterized SSRF URL tests plus redirect-SSRF test passing in `server/tests/services.test.js`.

### 2. MongoDB 24-Hour Uptime Aggregation Pipeline
- **Task:** Compute per-service 24h uptime % and dashboard-wide KPIs without N+1 queries or unbounded embedded arrays.
- **How Code0 Helped:** _[Code0 workflow used, e.g., Feature Mapping / chat-assisted design]_ Outlined the `$match` → `$group` aggregation over `HealthCheck` keyed by `serviceId` and parallel summary aggregations.
- **What I Independently Verified / Changed:** Added regex escaping on search terms (`escapeRegex`), computed `p95`/`min`/`max`/`avg` latency metadata on time-range queries, and reversed descending `limit` results so Recharts renders chronologically left-to-right.
- **Final Outcome:** Single-roundtrip 24h metrics enrichment on `/api/services` and `/api/dashboard/summary`, verified in integration tests.

### 3. Flap-Protected Incident State Machine & Background Poller
- **Task:** Prevent false-positive outages on transient single failures while automating incident creation and resolution with accurate `durationSec`.
- **How Code0 Helped:** _[Code0 workflow used, e.g., Code Graph / Planned Mode]_ Structured the `monitorService.runCheck()` transition branches alongside a bounded-concurrency 15-second poller job.
- **What I Independently Verified / Changed:** Switched snapshot updates to `Service.findByIdAndUpdate` to avoid overwriting concurrent config edits, reserved `nextCheckAt` ahead of probe execution to avoid duplicate runs on slow targets, preserved `301`/`302` responses when `expectedStatus` intentionally matches a redirect, and ensured response bodies are always cancelled to prevent socket leaks.
- **Final Outcome:** Deterministic `pending/up → degraded → down → up` transitions with zero duplicate active incidents and automatic resolution from both `open` and `acknowledged` states.

### 4. Frontend Decomposition & Memory-Safe Polling
- **Task:** Keep React pages free of raw `fetch` boilerplate and prevent leaked timers, overlapping requests, or stale route fetches.
- **How Code0 Helped:** _[Code0 workflow used, e.g., Feature Mapping / Git Tree]_ Decomposed the UI into `api/` clients, domain hooks (`usePolling`, `useServices`, `useIncidents`), 3 route pages, and 19 modular components.
- **What I Independently Verified / Changed:** Added `loading` gating in `IncidentsPage` before falling back to single-incident fetch to avoid duplicate error toasts on deep links; added `manualChunks` in `client/vite.config.js` to eliminate the Vite bundle-size warning.
- **Final Outcome:** Clean separation of concerns across `client/src/` and a warning-free production Vite build.

### 5. Supertest Integration & Edge-Case Suite
- **Task:** Test CRUD contracts, cascade deletion, SSRF rejection, error envelopes, and incident lifecycles offline without polluting a live database.
- **How Code0 Helped:** _[Code0 workflow used, e.g., chat-assisted debugging]_ Scaffolded Vitest + Supertest suites backed by `mongodb-memory-server` with injected/mocked `fetch` calls.
- **What I Independently Verified / Changed:** Added edge-case assertions for regex metacharacters in `?search=`, malformed JSON bodies, empty `PATCH` payloads, timeout `AbortError` handling, `409 INVALID_TRANSITION` when attempting to reopen resolved incidents, and redirect-based SSRF blocking.
- **Final Outcome:** Fast, reproducible 35-test integration suite completing in ~4 seconds with zero external network dependencies.

---

## Testing & Known Limitations

### Automated Test Summary
Run `cd server && npm test` (Vitest 3 + Supertest 7 + `mongodb-memory-server`, isolated from production/Atlas data):

- **`tests/services.test.js` (30 tests):** `/api/health`, `/api/dashboard/summary`, 404 envelope, full CRUD + tag/search/status filters, safe regex search, cascade delete of checks & incidents, `400` malformed ObjectId / empty `PATCH` / malformed JSON, `404` missing service, 18 SSRF-blocked URLs + `PATCH` SSRF + redirect SSRF, manual check snapshot updates, and `1h`/`24h` chart range ordering & stats.
- **`tests/incidents.test.js` (5 tests):** Flap protection (`degraded` → `down` → auto-open), duplicate incident suppression, auto-resolve from `open` and `acknowledged` with exact `durationSec`, `AbortController` timeout handling, populated incident filtering, note validation/appending, and `409` rejection when reopening resolved incidents.
- **Last verified run:** **35 passed (35)** in 2 test files; frontend production build (`cd client && npm run build`) completes with **zero errors and zero warnings**.

### Known Limitations & Architectural Trade-Offs
- **Single-instance poller:** The background poller runs in-process with an in-memory overlap lock. Running multiple backend replicas horizontally would require a distributed lock or atomic MongoDB lease (e.g., Redis/Redlock or `findOneAndUpdate` claiming) to prevent duplicate probes.
- **No multi-tenant auth / RBAC:** Authentication was intentionally omitted for MVP scope; all endpoints assume a trusted workspace operator.
- **7-day raw telemetry retention:** Raw `HealthCheck` documents automatically expire after 7 days (`604,800s`) via a MongoDB TTL index to stay within free-tier Atlas storage limits. Historical rollups beyond 7 days are not aggregated.
- **In-app notifications only:** Incident alerts appear in the dashboard and incident console; outbound webhooks (Slack, email, PagerDuty) are out of scope for the MVP.
- **Free-tier cold starts (if deployed):** Hosting the API on a free tier (e.g., Render) introduces wake-up latency after inactivity and temporarily pauses in-process polling while sleeping.
- **Recharts v2 dependency:** `recharts@2.15.x` emits an npm deprecation notice in favor of v3; it builds and renders cleanly today, with a straightforward migration path later.

---

## Local Setup

### Prerequisites
- Node.js `>= 18`
- MongoDB Atlas connection string or local MongoDB instance

### 1. Backend (`server/`)
```bash
cd server
cp .env.example .env
# Edit .env with your MONGODB_URI
npm install
npm run dev
```

### 2. Frontend (`client/`)
```bash
cd client
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`.

### Running Tests & Production Build
```bash
# Backend integration tests
cd server && npm test

# Frontend production build
cd client && npm run build
```

## Key Environment Variables

### `server/.env`
- `PORT` (default `5000`)
- `NODE_ENV` (`development` | `test` | `production`)
- `MONGODB_URI` (Atlas or local MongoDB URI)
- `CORS_ORIGIN` (comma-separated allowed origins, default `http://localhost:5173`)
- `POLLER_ENABLED` (`true` | `false`)
- `POLLER_INTERVAL_MS` (default `15000`)
- `POLLER_CONCURRENCY` (default `5`)

### `client/.env`
- `VITE_API_URL` (default `http://localhost:5000/api`)
