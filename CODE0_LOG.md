# ServicePulse — Code0 Engineering Log

Local engineering log mirroring the 5 Code0-assisted milestones summarized in [README.md](README.md).

## Entry 1 — Express Architecture Boundaries & `app.js` Isolation
- **Files:** `server/src/app.js`, `server/src/server.js`, `server/src/routes/`, `server/src/controllers/`, `server/src/services/`, `server/src/middleware/errorHandler.js`
- **Task:** Verify strict layered separation (`Routes -> Validation -> Controllers -> Services -> Models`) and ensure `app.js` stays isolated from DB startup, `app.listen()`, and background poller timers for Supertest.
- **How Code0 Helped:** Code0 Code Graph — traced Express route/controller/service boundaries to verify `app.js` isolation for Supertest.
- **What I Independently Verified / Changed:** Confirmed `server.js` owns `connectDB()`, `app.listen()`, `startPoller()`, and `SIGINT`/`SIGTERM` shutdown while `app.js` only registers middleware/routes and exports the Express app; mapped rejected CORS origins to `403 CORS_FORBIDDEN` instead of `500`.
- **Final Outcome:** Clean layered architecture where Supertest imports `app.js` directly with zero lingering open handles or timers.

## Entry 2 — Zod SSRF Validation & Redirect-Hop Guard
- **Files:** `server/src/validators/serviceValidator.js`, `server/src/services/monitorService.js`, `server/src/middleware/validate.js`, `server/src/middleware/errorHandler.js`
- **Task:** Prevent monitored endpoint URLs from probing loopback, RFC1918 private networks, IPv6-mapped loopback, cloud metadata hosts, or internal redirect targets, and enforce a uniform error envelope.
- **How Code0 Helped:** Code0 Feature Mapping — walked the SSRF URL validation and redirect-hop path across `serviceValidator.js` and `monitorService.js`.
- **What I Independently Verified / Changed:** Verified IPv4/IPv6 CIDR coverage (CGNAT, NAT64, `::ffff:127.0.0.1`, URL credentials, `.local`/`.internal`), reused `assertSafeUrl` across manual redirect hops (up to 5 hops), confirmed pre-request DNS checks run outside mocked tests, and checked uniform `AppError`/`ZodError`/`CastError` mapping.
- **Final Outcome:** Consistent `{ success: false, error: { code, message, details } }` envelope with 18 parameterized SSRF URL tests plus redirect-SSRF coverage passing in `server/tests/services.test.js`.

## Entry 3 — Flap-Protected Incident State Machine & Background Poller
- **Files:** `server/src/services/monitorService.js`, `server/src/jobs/poller.js`
- **Task:** Avoid opening duplicate incidents on single network blips while guaranteeing auto-open and auto-resolve lifecycles with accurate `durationSec`.
- **How Code0 Helped:** Code0 Chat / Planned Mode (with GitHub Copilot) — reviewed flap-protection state transitions and duplicate-incident guards in `monitorService.js`.
- **What I Independently Verified / Changed:** Checked `consecutiveFailures >= failureThreshold` transitions (`pending`/`up` → `degraded` → `down` → `up`), confirmed the active incident query (`status: { $in: ["open", "acknowledged"] }`) prevents duplicates, used `Service.findByIdAndUpdate` to avoid overwriting concurrent edits, pre-reserved `nextCheckAt` in `poller.js`, preserved intentional redirect status codes, and cancelled response bodies to prevent socket leaks.
- **Final Outcome:** Deterministic auto-open and auto-resolve behavior (from both `open` and `acknowledged` states) verified in `server/tests/incidents.test.js`.

## Entry 4 — React Polling Lifecycle & `AbortController` Cleanup
- **Files:** `client/src/hooks/usePolling.js`, `client/src/hooks/useServices.js`, `client/src/pages/DashboardPage.jsx`, `client/src/pages/IncidentsPage.jsx`, `client/src/components/`, `client/vite.config.js`
- **Task:** Keep React components free of raw `fetch` boilerplate, prevent leaked timers or overlapping requests across route transitions, and keep the production bundle warning-free.
- **How Code0 Helped:** Code0 Feature Mapping — inspected React polling lifecycle and `AbortController` cleanup across `usePolling.js` and `DashboardPage.jsx`.
- **What I Independently Verified / Changed:** Confirmed `usePolling` aborts in-flight requests on unmount, guards against overlapping ticks via `inFlightRef`, and pauses polling while `document.visibilityState === "hidden"`; gated fallback detail fetching on `!loading` in `IncidentsPage.jsx`; added `manualChunks` (`react`, `recharts`, `icons`) in `client/vite.config.js`.
- **Final Outcome:** Cleanly separated React architecture with safe route-change polling and a warning-free Vite production build (`npm run build`).

## Entry 5 — Vitest & Supertest Edge-Case Coverage
- **Files:** `server/tests/services.test.js`, `server/tests/incidents.test.js`
- **Task:** Verify API contracts, cascade deletion, ObjectId validation, SSRF blocking, and incident transitions without external network dependencies.
- **How Code0 Helped:** Code0 Code Graph & Diff Review — audited Vitest/Supertest edge-case coverage across `services.test.js` and `incidents.test.js`.
- **What I Independently Verified / Changed:** Reviewed coverage for regex metacharacters in `?search=`, malformed JSON bodies, empty `PATCH` payloads, `400` invalid ObjectIds, `404` missing resources, timeout `AbortError` handling, `409 INVALID_TRANSITION` on reopening resolved incidents, and redirect-based SSRF blocking.
- **Final Outcome:** 35/35 integration tests passing locally against `mongodb-memory-server` with zero external network dependencies.
