import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

process.env.NODE_ENV = "test";
process.env.POLLER_ENABLED = "false";

const { default: app } = await import("../src/app.js");
const { connectDB, disconnectDB } = await import("../src/config/db.js");
const { Service } = await import("../src/models/Service.js");
const { HealthCheck } = await import("../src/models/HealthCheck.js");
const { Incident } = await import("../src/models/Incident.js");
const { runCheck } = await import("../src/services/monitorService.js");

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
}, 120000);

beforeEach(async () => {
  vi.restoreAllMocks();
  await Promise.all([
    Service.deleteMany({}),
    HealthCheck.deleteMany({}),
    Incident.deleteMany({}),
  ]);
});

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
}, 60000);

function mockHttpResponse(status) {
  return vi.fn().mockResolvedValue(new Response(null, { status }));
}

describe("Incident state machine (monitorService.runCheck)", () => {
  it("applies flap protection: degraded on first failure, down + auto-open on threshold, auto-resolve on recovery", async () => {
    let service = await Service.create({
      name: "Checkout API",
      url: "https://checkout.example.com/health",
      expectedStatus: 200,
      failureThreshold: 2,
      intervalSec: 60,
    });

    const t0 = new Date("2026-01-10T10:00:00.000Z");
    const t1 = new Date("2026-01-10T10:01:00.000Z");
    const t2 = new Date("2026-01-10T10:02:00.000Z");
    const t3 = new Date("2026-01-10T10:04:30.000Z");

    // 1st failure -> degraded, NO incident opened
    const firstFail = await runCheck(service, {
      now: t0,
      fetchImpl: mockHttpResponse(503),
      checkDns: false,
    });

    expect(firstFail.service.currentStatus).toBe("degraded");
    expect(firstFail.service.consecutiveFailures).toBe(1);
    expect(firstFail.incidentAction).toBe("none");
    expect(await Incident.countDocuments()).toBe(0);

    // 2nd failure -> reaches threshold (2), down, incident auto-opened
    const secondFail = await runCheck(firstFail.service, {
      now: t1,
      fetchImpl: mockHttpResponse(503),
      checkDns: false,
    });

    expect(secondFail.service.currentStatus).toBe("down");
    expect(secondFail.service.consecutiveFailures).toBe(2);
    expect(secondFail.incidentAction).toBe("opened");
    expect(secondFail.incident.status).toBe("open");
    expect(secondFail.incident.severity).toBe("critical");
    expect(secondFail.incident.triggerReason).toContain("503");

    // 3rd failure -> stays down, MUST NOT open duplicate incident
    const thirdFail = await runCheck(secondFail.service, {
      now: t2,
      fetchImpl: mockHttpResponse(502),
      checkDns: false,
    });

    expect(thirdFail.service.currentStatus).toBe("down");
    expect(thirdFail.service.consecutiveFailures).toBe(3);
    expect(thirdFail.incidentAction).toBe("none");
    expect(await Incident.countDocuments()).toBe(1);

    // First success after downtime -> resets failures, marks up, auto-resolves incident with durationSec
    const recovery = await runCheck(thirdFail.service, {
      now: t3,
      fetchImpl: mockHttpResponse(200),
      checkDns: false,
    });

    expect(recovery.service.currentStatus).toBe("up");
    expect(recovery.service.consecutiveFailures).toBe(0);
    expect(recovery.incidentAction).toBe("resolved");
    expect(recovery.incident.status).toBe("resolved");
    expect(recovery.incident.durationSec).toBe(210); // 3m30s from t1 to t3
    expect(recovery.incident.notes).toHaveLength(1);
    expect(recovery.incident.notes[0].message).toContain("Auto-resolved");
  });

  it("auto-resolves an acknowledged incident when the service recovers", async () => {
    const service = await Service.create({
      name: "Search API",
      url: "https://search.example.com/health",
      expectedStatus: 200,
      failureThreshold: 1,
    });

    const t0 = new Date("2026-01-10T12:00:00.000Z");
    const t1 = new Date("2026-01-10T12:05:00.000Z");

    const fail = await runCheck(service, {
      now: t0,
      fetchImpl: mockHttpResponse(500),
      checkDns: false,
    });

    expect(fail.service.currentStatus).toBe("down");
    expect(fail.incidentAction).toBe("opened");

    await request(app)
      .patch(`/api/incidents/${fail.incident._id}/status`)
      .send({ status: "acknowledged" })
      .expect(200);

    const recovery = await runCheck(fail.service, {
      now: t1,
      fetchImpl: mockHttpResponse(200),
      checkDns: false,
    });

    expect(recovery.incidentAction).toBe("resolved");
    expect(recovery.incident.status).toBe("resolved");
    expect(recovery.incident.durationSec).toBe(300);
  });

  it("records timeout failures gracefully using AbortController", async () => {
    const service = await Service.create({
      name: "Slow API",
      url: "https://slow.example.com/health",
      expectedStatus: 200,
      timeoutMs: 1000,
      failureThreshold: 1,
    });

    const timeoutFetch = vi.fn().mockImplementation(() => {
      const err = new Error("Aborted");
      err.name = "AbortError";
      return Promise.reject(err);
    });

    const result = await runCheck(service, {
      fetchImpl: timeoutFetch,
      checkDns: false,
    });

    expect(result.healthCheck.isUp).toBe(false);
    expect(result.healthCheck.statusCode).toBeNull();
    expect(result.healthCheck.errorMessage).toContain("timed out");
    expect(result.incidentAction).toBe("opened");
    expect(result.incident.severity).toBe("critical");
  });
});

describe("Incidents REST API", () => {
  it("lists, filters, populates, transitions status, and appends notes", async () => {
    const service = await Service.create({
      name: "Orders API",
      url: "https://orders.example.com/health",
      currentStatus: "down",
    });

    const incident = await Incident.create({
      serviceId: service._id,
      title: "Orders API is down",
      status: "open",
      severity: "major",
      triggerReason: "Expected HTTP 200, received 500",
      startedAt: new Date(Date.now() - 120_000),
    });

    // List with filters
    const listRes = await request(app)
      .get(`/api/incidents?status=open&severity=major&serviceId=${service._id}`)
      .expect(200);

    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].serviceId.name).toBe("Orders API");

    // Add investigation note
    const noteRes = await request(app)
      .post(`/api/incidents/${incident._id}/notes`)
      .send({ author: "Alex", message: "Checking database connection pool." })
      .expect(201);

    expect(noteRes.body.data.notes).toHaveLength(1);
    expect(noteRes.body.data.notes[0].author).toBe("Alex");

    // Reject blank note
    await request(app)
      .post(`/api/incidents/${incident._id}/notes`)
      .send({ author: "   ", message: "" })
      .expect(400);

    // Acknowledge + escalate severity
    const ackRes = await request(app)
      .patch(`/api/incidents/${incident._id}/status`)
      .send({ status: "acknowledged", severity: "critical" })
      .expect(200);

    expect(ackRes.body.data.status).toBe("acknowledged");
    expect(ackRes.body.data.severity).toBe("critical");
    expect(ackRes.body.data.acknowledgedAt).not.toBeNull();

    // Resolve -> calculates durationSec
    const resolveRes = await request(app)
      .patch(`/api/incidents/${incident._id}/status`)
      .send({ status: "resolved" })
      .expect(200);

    expect(resolveRes.body.data.status).toBe("resolved");
    expect(resolveRes.body.data.resolvedAt).not.toBeNull();
    expect(resolveRes.body.data.durationSec).toBeGreaterThanOrEqual(119);

    // Reject reopening a resolved incident
    const reopenRes = await request(app)
      .patch(`/api/incidents/${incident._id}/status`)
      .send({ status: "open" })
      .expect(409);

    expect(reopenRes.body.error.code).toBe("INVALID_TRANSITION");

    // Detail endpoint populates service info
    const detailRes = await request(app)
      .get(`/api/incidents/${incident._id}`)
      .expect(200);

    expect(detailRes.body.data.serviceId.url).toBe(
      "https://orders.example.com/health"
    );
  });

  it("returns 400 for malformed incident ID and 404 when missing", async () => {
    await request(app).get("/api/incidents/bad-id").expect(400);
    await request(app)
      .get(`/api/incidents/${new mongoose.Types.ObjectId()}`)
      .expect(404);
  });
});
