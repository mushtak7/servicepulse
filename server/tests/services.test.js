import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

process.env.NODE_ENV = "test";
process.env.POLLER_ENABLED = "false";

const { default: app } = await import("../src/app.js");
const { connectDB, disconnectDB } = await import("../src/config/db.js");
const { Service } = await import("../src/models/Service.js");
const { HealthCheck } = await import("../src/models/HealthCheck.js");
const { Incident } = await import("../src/models/Incident.js");

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
}, 120000);

afterEach(async () => {
  vi.restoreAllMocks();
});

beforeEach(async () => {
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

const validPayload = {
  name: "Payments API",
  url: "https://api.example.com/health",
  method: "GET",
  expectedStatus: 200,
  intervalSec: 60,
  timeoutMs: 5000,
  failureThreshold: 2,
  tags: ["prod", "billing"],
};

describe("System endpoints", () => {
  it("GET /api/health returns connected DB status", async () => {
    const res = await request(app).get("/api/health").expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe("ok");
    expect(res.body.data.database.connected).toBe(true);
    expect(res.body.data.poller.running).toBe(false);
  });

  it("GET /api/dashboard/summary returns aggregate metrics", async () => {
    const svc = await Service.create({
      ...validPayload,
      currentStatus: "up",
    });
    await Service.create({
      name: "Auth Service",
      url: "https://auth.example.com/health",
      currentStatus: "down",
      isActive: true,
    });
    await Service.create({
      name: "Batch Worker",
      url: "https://batch.example.com/health",
      currentStatus: "pending",
      isActive: false,
    });

    await HealthCheck.insertMany([
      { serviceId: svc._id, isUp: true, statusCode: 200, latencyMs: 120 },
      { serviceId: svc._id, isUp: true, statusCode: 200, latencyMs: 80 },
      { serviceId: svc._id, isUp: false, statusCode: 500, latencyMs: 250 },
      { serviceId: svc._id, isUp: true, statusCode: 200, latencyMs: 150 },
    ]);

    await Incident.create({
      serviceId: svc._id,
      title: "Payments blip",
      status: "open",
      severity: "major",
      triggerReason: "HTTP 500",
    });

    const res = await request(app).get("/api/dashboard/summary").expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data).toMatchObject({
      total: 3,
      up: 1,
      degraded: 0,
      down: 1,
      pending: 1,
      paused: 1,
      openIncidents: 1,
      acknowledgedIncidents: 0,
      activeIncidents: 1,
      avgUptime24h: 75,
      totalChecks24h: 4,
    });
  });

  it("returns 404 envelope for unknown routes", async () => {
    const res = await request(app).get("/api/does-not-exist").expect(404);
    expect(res.body).toMatchObject({
      success: false,
      error: {
        code: "NOT_FOUND",
      },
    });
  });
});

describe("Services CRUD & filtering", () => {
  it("creates, lists, updates, and deletes a service with cascade cleanup", async () => {
    const createRes = await request(app)
      .post("/api/services")
      .send(validPayload)
      .expect(201);

    expect(createRes.body.success).toBe(true);
    expect(createRes.body.data.name).toBe("Payments API");
    expect(createRes.body.data.currentStatus).toBe("pending");
    expect(createRes.body.data.tags).toEqual(["prod", "billing"]);

    const serviceId = createRes.body.data._id;

    // Seed telemetry and incident to verify 24h uptime and cascade deletion
    await HealthCheck.insertMany([
      { serviceId, isUp: true, statusCode: 200, latencyMs: 100 },
      { serviceId, isUp: false, statusCode: 503, latencyMs: 300 },
    ]);
    await Incident.create({
      serviceId,
      title: "Payments down",
      status: "open",
      triggerReason: "HTTP 503",
    });

    const listRes = await request(app)
      .get("/api/services?search=pay&tag=prod")
      .expect(200);

    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].uptime24h).toBe(50);
    expect(listRes.body.meta.count).toBe(1);

    const detailRes = await request(app)
      .get(`/api/services/${serviceId}`)
      .expect(200);

    expect(detailRes.body.data.activeIncident).not.toBeNull();
    expect(detailRes.body.data.activeIncident.status).toBe("open");

    const patchRes = await request(app)
      .patch(`/api/services/${serviceId}`)
      .send({ isActive: false, intervalSec: 120 })
      .expect(200);

    expect(patchRes.body.data.isActive).toBe(false);
    expect(patchRes.body.data.intervalSec).toBe(120);

    const deleteRes = await request(app)
      .delete(`/api/services/${serviceId}`)
      .expect(200);

    expect(deleteRes.body.data).toMatchObject({
      deletedServiceId: serviceId,
      deletedChecks: 2,
      deletedIncidents: 1,
    });

    expect(await HealthCheck.countDocuments({ serviceId })).toBe(0);
    expect(await Incident.countDocuments({ serviceId })).toBe(0);
  });

  it("handles regex special characters safely in search queries", async () => {
    await Service.create(validPayload);
    const res = await request(app)
      .get("/api/services?search=[invalid(regex")
      .expect(200);
    expect(res.body.data).toEqual([]);
  });

  it("returns 400 on malformed ObjectId and 404 on missing service", async () => {
    const badIdRes = await request(app)
      .get("/api/services/not-a-valid-id")
      .expect(400);

    expect(badIdRes.body.success).toBe(false);
    expect(badIdRes.body.error.code).toBe("INVALID_ID");

    const missingId = new mongoose.Types.ObjectId().toString();
    const notFoundRes = await request(app)
      .get(`/api/services/${missingId}`)
      .expect(404);

    expect(notFoundRes.body.success).toBe(false);
    expect(notFoundRes.body.error.code).toBe("SERVICE_NOT_FOUND");
  });

  it("rejects invalid payloads and empty PATCH body with 400", async () => {
    const invalidCreate = await request(app)
      .post("/api/services")
      .send({
        name: "A",
        url: "https://api.example.com",
        intervalSec: 5,
      })
      .expect(400);

    expect(invalidCreate.body.error.code).toBe("VALIDATION_ERROR");
    expect(invalidCreate.body.error.details.length).toBeGreaterThanOrEqual(1);

    const svc = await Service.create(validPayload);
    const emptyPatch = await request(app)
      .patch(`/api/services/${svc._id}`)
      .send({})
      .expect(400);

    expect(emptyPatch.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns malformed JSON error envelope", async () => {
    const res = await request(app)
      .post("/api/services")
      .set("Content-Type", "application/json")
      .send("{bad json")
      .expect(400);

    expect(res.body.error.code).toBe("INVALID_JSON");
  });
});

describe("SSRF URL validation guardrail", () => {
  const blockedUrls = [
    "http://localhost:3000/health",
    "http://api.localhost/health",
    "http://127.0.0.1/status",
    "http://127.0.0.42:8080/health",
    "http://169.254.169.254/latest/meta-data/",
    "http://10.0.0.5/internal",
    "http://172.16.0.1/admin",
    "http://192.168.1.1/router",
    "http://0.0.0.0:5000",
    "http://0x7f000001/health",
    "http://2130706433/health",
    "http://[::1]:5000/health",
    "http://[::ffff:127.0.0.1]/health",
    "http://metadata.google.internal/computeMetadata/v1/",
    "http://internal.local/api",
    "ftp://example.com/file",
    "file:///etc/passwd",
    "https://user:pass@example.com/health",
  ];

  it.each(blockedUrls)("rejects blocked URL: %s", async (url) => {
    const res = await request(app)
      .post("/api/services")
      .send({ ...validPayload, url })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects SSRF URLs during PATCH updates too", async () => {
    const svc = await Service.create(validPayload);
    const res = await request(app)
      .patch(`/api/services/${svc._id}`)
      .send({ url: "http://169.254.169.254/latest/meta-data/" })
      .expect(400);

    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("Manual checks & telemetry chart endpoints", () => {
  it("POST /api/services/:id/check runs immediate check and updates snapshot", async () => {
    const svc = await Service.create(validPayload);

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(null, { status: 200 })
    );

    const res = await request(app)
      .post(`/api/services/${svc._id}/check`)
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.service.currentStatus).toBe("up");
    expect(res.body.data.service.lastStatusCode).toBe(200);
    expect(res.body.data.healthCheck.isUp).toBe(true);
    expect(res.body.data.incidentAction).toBe("none");
  });

  it("GET /api/services/:id/checks filters by range and returns ascending stats", async () => {
    const svc = await Service.create(validPayload);
    const now = Date.now();

    await HealthCheck.insertMany([
      {
        serviceId: svc._id,
        isUp: true,
        statusCode: 200,
        latencyMs: 110,
        checkedAt: new Date(now - 30 * 60 * 1000), // 30m ago
      },
      {
        serviceId: svc._id,
        isUp: false,
        statusCode: 500,
        latencyMs: 420,
        checkedAt: new Date(now - 10 * 60 * 1000), // 10m ago
      },
      {
        serviceId: svc._id,
        isUp: true,
        statusCode: 200,
        latencyMs: 90,
        checkedAt: new Date(now - 3 * 60 * 60 * 1000), // 3h ago
      },
    ]);

    const res1h = await request(app)
      .get(`/api/services/${svc._id}/checks?range=1h&limit=10`)
      .expect(200);

    expect(res1h.body.data).toHaveLength(2);
    expect(new Date(res1h.body.data[0].checkedAt).getTime()).toBeLessThan(
      new Date(res1h.body.data[1].checkedAt).getTime()
    );
    expect(res1h.body.meta.stats).toMatchObject({
      uptimePct: 50,
      avgLatencyMs: 265,
      minLatencyMs: 110,
      maxLatencyMs: 420,
    });

    const res24h = await request(app)
      .get(`/api/services/${svc._id}/checks?range=24h`)
      .expect(200);

    expect(res24h.body.data).toHaveLength(3);
  });

  it("blocks redirect-based SSRF inside monitorService.runCheck", async () => {
    const svc = await Service.create(validPayload);

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: { location: "http://127.0.0.1:8080/secret" },
      })
    );

    const res = await request(app)
      .post(`/api/services/${svc._id}/check`)
      .expect(200);

    expect(res.body.data.healthCheck.isUp).toBe(false);
    expect(res.body.data.healthCheck.errorMessage).toMatch(/SSRF policy/i);
  });
});
