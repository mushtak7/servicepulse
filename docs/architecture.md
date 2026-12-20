# ServicePulse Architecture

ServicePulse uses a layered MERN architecture with an in-process background health poller so the backend runs as a single Node.js process paired with a React SPA.

## High-Level Component Architecture

```mermaid
flowchart LR
  SPA["React SPA (client/)"] -->|HTTP JSON via VITE_API_URL| Routes["Express Routes"]
  Routes --> Val["Zod Validation & ObjectId Middleware"]
  Val --> Ctrl["Controllers (HTTP Mapping)"]
  Ctrl --> Svc["Services (Business Rules)"]
  Poller["Background Poller (15s tick)"] --> Monitor["monitorService.runCheck()"]
  Monitor -->|Native fetch + AbortController + SSRF Guard| Targets["Monitored HTTP/HTTPS Endpoints"]
  Svc --> Models["Mongoose Models"]
  Monitor --> Models
  Models --> DB[("MongoDB Atlas - Service, HealthCheck, Incident")]
```

## Incident State Machine & Flap Protection

```mermaid
stateDiagram-v2
  [*] --> pending: Service registered
  pending --> up: Check passes (status matches expected)
  pending --> degraded: Failure below threshold
  pending --> down: Failure meets threshold (e.g. threshold=1)
  up --> degraded: First failure below threshold
  degraded --> up: Passing check resets consecutiveFailures
  degraded --> down: Threshold reached - auto-open Incident
  down --> down: Further failures - no duplicate Incident
  down --> up: First passing check - auto-resolve Incident
```

## SSRF Defense-in-Depth

1. **Input validation (`serviceValidator.js`)**: Allows only `http://` and `https://`, rejects embedded URL credentials (`user:pass@`), blocks `localhost`, `.local`, `.internal`, `.home.arpa`, cloud metadata hosts (`metadata.google.internal`), and loopback/private/link-local/CGNAT/multicast/reserved IPv4 & IPv6 literals (including IPv4-mapped IPv6 `::ffff:127.0.0.1` and hex/decimal encoded IPv4).
2. **Pre-request DNS check (`monitorService.js`)**: Outside unit tests, resolves hostnames via `dns.lookup(..., { all: true })` and verifies every returned address is public before issuing the request.
3. **Manual redirect validation (`monitorService.js`)**: Uses `redirect: "manual"` and validates each `Location` redirect hop (up to 5 hops) through the same SSRF guard before following.

## MongoDB Indexing Strategy

| Collection | Index | Purpose |
| --- | --- | --- |
| `services` | `{ isActive: 1, nextCheckAt: 1 }` | Poller lookup for due active monitors |
| `services` | `{ currentStatus: 1 }` | Fast status filtering & summary counts |
| `healthchecks` | `{ serviceId: 1, checkedAt: -1 }` | Fast time-series latency chart queries |
| `healthchecks` | `{ checkedAt: 1 }` (`expireAfterSeconds: 604800`) | Automatic 7-day TTL retention |
| `incidents` | `{ serviceId: 1, status: 1 }` | Lookup active incidents per service |
| `incidents` | `{ status: 1, startedAt: -1 }` | Sorted incident console feed |
