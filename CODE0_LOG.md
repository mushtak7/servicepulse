# ServicePulse — Code0 Engineering Log

Local engineering log mirroring the 5 Code0-assisted milestones summarized in [README.md](README.md).

> **Note before submission:** Update each _How Code0 Helped_ line with the exact Code0 workflows used in your own session (e.g., Code Graph, Feature Mapping, Planned Mode, Git Tree, or chat-assisted debugging) and verify each check matches what you ran.

## Entry 1 — Zod SSRF Validation & Centralized Error Handler
- **Files:** `server/src/validators/serviceValidator.js`, `server/src/middleware/validate.js`, `server/src/middleware/errorHandler.js`, `server/src/app.js`
- **Task:** Prevent monitored endpoint URLs from probing loopback, RFC1918 private networks, IPv6-mapped loopback, or cloud metadata endpoints, and return uniform error envelopes.
- **How Code0 Helped:** _[Fill exact Code0 workflow used]_ Drafted the Zod URL refinement and centralized Express error handler mapping for `AppError`, `ZodError`, `CastError`, `ValidationError`, duplicate keys, and malformed JSON.
- **What I Independently Verified / Changed:** Expanded IPv4/IPv6 CIDR coverage (CGNAT, NAT64, `::ffff:127.0.0.1`, URL credentials, `.local`/`.internal`), reused `assertSafeUrl` across manual redirect hops, added DNS lookup checks, and mapped rejected CORS origins to `403 CORS_FORBIDDEN` instead of `500`.
- **Final Outcome:** Consistent `{ success: false, error: { code, message, details } }` envelope with 18 parameterized SSRF URL tests plus redirect-SSRF coverage passing in `server/tests/services.test.js`.

## Entry 2 — MongoDB 24-Hour Uptime Aggregation Pipeline
- **Files:** `server/src/services/serviceService.js`
- **Task:** Compute 24-hour uptime percentage and average latency across all monitored services without N+1 queries or unbounded arrays inside `Service`.
- **How Code0 Helped:** _[Fill exact Code0 workflow used]_ Structured the `$match` + `$group` aggregation pipeline over `HealthCheck` keyed by `serviceId` plus the global summary aggregation powering `GET /api/dashboard/summary`.
- **What I Independently Verified / Changed:** Added `escapeRegex` for safe `?search=` queries, added `p95`/`min`/`max`/`avg` latency statistics in `getServiceChecks`, and reversed descending `limit` results so charts render chronologically left-to-right.
- **Final Outcome:** Single-roundtrip metrics enrichment verified in `server/tests/services.test.js`.

## Entry 3 — Flap-Protected Incident State Machine & Background Poller
- **Files:** `server/src/services/monitorService.js`, `server/src/jobs/poller.js`
- **Task:** Avoid opening duplicate incidents on single network blips while guaranteeing auto-open and auto-resolve lifecycles with accurate `durationSec`.
- **How Code0 Helped:** _[Fill exact Code0 workflow used]_ Outlined threshold-based state transitions (`pending`/`up` → `degraded` → `down` → `up`) and the bounded-concurrency 15-second poller loop.
- **What I Independently Verified / Changed:** Used `Service.findByIdAndUpdate` to avoid overwriting concurrent edits, pre-reserved `nextCheckAt` before probing to prevent overlap on slow targets, handled intentional redirect status codes cleanly, and cancelled response bodies to prevent socket leaks.
- **Final Outcome:** Deterministic auto-open/auto-resolve behavior (from both `open` and `acknowledged` states) verified in `server/tests/incidents.test.js`.

## Entry 4 — Dashboard Decomposition, Deep-Link Fix & Vite Chunking
- **Files:** `client/src/hooks/usePolling.js`, `client/src/hooks/useServices.js`, `client/src/pages/DashboardPage.jsx`, `client/src/pages/IncidentsPage.jsx`, `client/src/components/`, `client/vite.config.js`
- **Task:** Keep React components free of raw `fetch` boilerplate, prevent leaked timers or overlapping requests across route transitions, and keep the production bundle warning-free.
- **How Code0 Helped:** _[Fill exact Code0 workflow used]_ Decomposed the UI into centralized API modules, an AbortController-aware visibility-sensitive `usePolling` hook, domain hooks, 3 pages, and 19 modular components.
- **What I Independently Verified / Changed:** Gated fallback detail fetching on `!loading` in `IncidentsPage.jsx` to avoid duplicate error toasts on deep links, and added `manualChunks` (`react`, `recharts`, `icons`) in `client/vite.config.js`.
- **Final Outcome:** Cleanly separated React architecture and warning-free Vite production build (`npm run build`).

## Entry 5 — Supertest Integration & Edge-Case Suite
- **Files:** `server/tests/services.test.js`, `server/tests/incidents.test.js`
- **Task:** Verify API contracts, cascade deletion, ObjectId validation, SSRF blocking, and incident transitions without external network dependencies.
- **How Code0 Helped:** _[Fill exact Code0 workflow used]_ Scaffolded Vitest + Supertest integration suites against `mongodb-memory-server` with mocked `fetch` responses.
- **What I Independently Verified / Changed:** Added edge-case tests for regex metacharacters in search, malformed JSON, empty `PATCH` payloads, timeout `AbortError` handling, `409 INVALID_TRANSITION` on resolved incidents, and redirect-based SSRF.
- **Final Outcome:** 35/35 integration tests passing locally in ~4s.
