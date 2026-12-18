import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../app.js";
import { config } from "../config/env.js";
import ApiKey from "../models/ApiKey.js";
import AuditLog from "../models/AuditLog.js";
import Environment from "../models/Environment.js";
import FeatureFlag from "../models/FeatureFlag.js";
import Project from "../models/Project.js";
import User from "../models/User.js";
import { generateApiKey, hashApiKey } from "../utils/apiKey.js";

const developerId = new mongoose.Types.ObjectId().toString();
const projectId = new mongoose.Types.ObjectId().toString();
const environmentId = new mongoose.Types.ObjectId().toString();
const flagId = new mongoose.Types.ObjectId().toString();
const keyId = new mongoose.Types.ObjectId().toString();
const csrfToken = "phase9-csrf-token";

function authCookie(subject = developerId) {
  const token = jwt.sign({}, config.JWT_SECRET, {
    subject,
    expiresIn: "1h",
    issuer: "featuregate",
    audience: "featuregate-management",
    algorithm: "HS256",
  });
  return `featuregate_session=${token}; featuregate_csrf=${csrfToken}`;
}

function devRequest(method, path) {
  return request(app)[method](path)
    .set("Origin", "http://localhost:5173")
    .set("Cookie", authCookie())
    .set("X-CSRF-Token", csrfToken);
}

function makeQuery(value) {
  return {
    select: vi.fn().mockReturnThis(),
    lean: vi.fn(async () => value),
    sort: vi.fn().mockReturnThis(),
    session: vi.fn().mockReturnThis(),
    then(resolve, reject) {
      return Promise.resolve(value).then(resolve, reject);
    },
  };
}

describe("Phase 9 security, rate-limit precision, validation, and rollback regressions", () => {
  let userLookupCount;
  const validApiKey = generateApiKey();
  const validKeyHash = hashApiKey(validApiKey);

  beforeEach(() => {
    userLookupCount = 0;

    vi.spyOn(User, "findById").mockImplementation((id) => {
      userLookupCount += 1;
      const user = String(id) === developerId
        ? {
            _id: new mongoose.Types.ObjectId(developerId),
            name: "Phase 9 Tester",
            email: "phase9@example.com",
            createdAt: new Date("2026-01-01T00:00:00.000Z"),
          }
        : null;
      return makeQuery(user);
    });

    vi.spyOn(Project, "findOne").mockImplementation((filter) => {
      if (
        String(filter?._id) === projectId &&
        String(filter?.ownerId) === developerId
      ) {
        return makeQuery({
          _id: new mongoose.Types.ObjectId(projectId),
          ownerId: new mongoose.Types.ObjectId(developerId),
          name: "JobNest",
          key: "jobnest",
          toObject() {
            return { _id: this._id, ownerId: this.ownerId, name: this.name, key: this.key };
          },
        });
      }
      return makeQuery(null);
    });

    vi.spyOn(Project, "exists").mockImplementation(async (filter) =>
      String(filter?._id) === projectId ? { _id: filter._id } : null,
    );

    vi.spyOn(Environment, "findOne").mockImplementation((filter) => {
      if (
        String(filter?._id) === environmentId &&
        String(filter?.projectId) === projectId
      ) {
        return makeQuery({
          _id: new mongoose.Types.ObjectId(environmentId),
          projectId: new mongoose.Types.ObjectId(projectId),
          name: "Production",
          key: "production",
        });
      }
      return makeQuery(null);
    });

    vi.spyOn(Environment, "exists").mockImplementation(async (filter) =>
      String(filter?._id) === environmentId && String(filter?.projectId) === projectId
        ? { _id: filter._id }
        : null,
    );

    vi.spyOn(ApiKey, "findOne").mockImplementation((filter) => {
      const matched =
        filter?.keyHash === validKeyHash && filter?.revokedAt === null
          ? {
              _id: new mongoose.Types.ObjectId(keyId),
              projectId: new mongoose.Types.ObjectId(projectId),
              environmentId: new mongoose.Types.ObjectId(environmentId),
              name: "JobNest Prod",
            }
          : null;
      return makeQuery(matched);
    });

    vi.spyOn(ApiKey, "find").mockImplementation(() => makeQuery([]));
    vi.spyOn(FeatureFlag, "findOne").mockImplementation(() => makeQuery(null));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("does not exhaust authLimiter when polling GET /api/v1/auth/me", async () => {
    for (let i = 0; i < 35; i += 1) {
      const res = await request(app)
        .get("/api/v1/auth/me")
        .set("Cookie", authCookie());
      expect(res.status).toBe(200);
    }

    const loginAttempt = await request(app)
      .post("/api/v1/auth/login")
      .set("Origin", "http://localhost:5173")
      .send({ email: "", password: "" });
    expect(loginAttempt.status).toBe(400);
  });

  it("deduplicates requireAuth lookups across nested project sub-routers", async () => {
    const res = await devRequest(
      "get",
      `/api/v1/projects/${projectId}/environments/${environmentId}/api-keys`,
    );
    expect(res.status).toBe(200);
    expect(userLookupCount).toBe(1);
  });

  it("does not burn invalidKeyLimiter when a valid API key fails request body validation", async () => {
    for (let i = 0; i < 35; i += 1) {
      const res = await request(app)
        .post("/api/v1/evaluate")
        .set("Authorization", `Bearer ${validApiKey}`)
        .send({ flagKey: "INVALID!", userId: "u1" });
      expect(res.status).toBe(400);
    }

    const validFollowUp = await request(app)
      .post("/api/v1/evaluate")
      .set("Authorization", `Bearer ${validApiKey}`)
      .send({ flagKey: "job_recommendations", userId: "u1" });
    expect(validFollowUp.status).toBe(200);
  });

  it("enforces Origin and CSRF token across all management mutations and rejects cookies on evaluation API", async () => {
    const endpoints = [
      ["post", "/api/v1/projects", { name: "Demo App" }],
      ["patch", `/api/v1/projects/${projectId}`, { name: "Updated" }],
      ["delete", `/api/v1/projects/${projectId}`, undefined],
      ["post", `/api/v1/projects/${projectId}/flags`, { name: "Test Flag" }],
      ["patch", `/api/v1/projects/${projectId}/flags/${flagId}`, { name: "Updated Flag" }],
      ["delete", `/api/v1/projects/${projectId}/flags/${flagId}`, undefined],
      ["patch", `/api/v1/projects/${projectId}/flags/${flagId}/environments/${environmentId}`, { enabled: true }],
      ["post", `/api/v1/projects/${projectId}/environments/${environmentId}/api-keys`, { name: "Prod Key" }],
      ["delete", `/api/v1/projects/${projectId}/environments/${environmentId}/api-keys/${keyId}`, undefined],
      ["post", `/api/v1/projects/${projectId}/environments/${environmentId}/evaluate`, { flagKey: "job_recommendations", userId: "u1" }],
    ];

    for (const [method, path, payload] of endpoints) {
      const missingOrigin = await request(app)[method](path)
        .set("Cookie", authCookie())
        .set("X-CSRF-Token", csrfToken)
        .send(payload);
      expect(missingOrigin.status).toBe(403);

      const badCsrf = await request(app)[method](path)
        .set("Origin", "http://localhost:5173")
        .set("Cookie", authCookie())
        .set("X-CSRF-Token", "wrong-csrf-token")
        .send(payload);
      expect(badCsrf.status).toBe(403);
    }

    const cookieOnEvaluate = await request(app)
      .post("/api/v1/evaluate")
      .set("Origin", "http://localhost:5173")
      .set("Cookie", authCookie())
      .set("X-CSRF-Token", csrfToken)
      .send({ flagKey: "job_recommendations", userId: "u1" });
    expect(cookieOnEvaluate.status).toBe(401);
  });

  it("rejects invalid rollout values, mass-assignment fields, oversized payloads, and audit mutations", async () => {
    const configPath = `/api/v1/projects/${projectId}/flags/${flagId}/environments/${environmentId}`;
    for (const badRollout of [-1, 101, 25.5, "50", null]) {
      const res = await devRequest("patch", configPath).send({ rolloutPercentage: badRollout });
      expect(res.status).toBe(400);
    }
    expect((await devRequest("patch", configPath).send({})).status).toBe(400);

    expect((await devRequest("patch", configPath).send({ enabled: true, projectId })).status).toBe(400);
    expect((await devRequest("post", `/api/v1/projects/${projectId}/flags`).send({ name: "My Flag", configurations: [] })).status).toBe(400);
    expect((await devRequest("post", `/api/v1/projects/${projectId}/environments/${environmentId}/api-keys`).send({ name: "Key", keyHash: "hijack" })).status).toBe(400);

    const oversized = await devRequest("post", "/api/v1/projects").send({
      name: "Big",
      description: "a".repeat(12 * 1024),
    });
    expect(oversized.status).toBe(413);
    expect(oversized.text).not.toContain("Error:");

    for (const method of ["post", "put", "patch", "delete"]) {
      const res = await devRequest(method, `/api/v1/projects/${projectId}/audit-logs`);
      expect(res.status).toBe(404);
    }
  });

  it("rolls back project creation and API key creation when AuditLog insertion fails", async () => {
    const session = {
      withTransaction: vi.fn(async (fn) => fn()),
      endSession: vi.fn(async () => {}),
    };
    vi.spyOn(mongoose, "startSession").mockResolvedValue(session);

    const createdProjects = [];
    const createdEnvs = [];
    vi.spyOn(Project, "create").mockImplementation(async (docs) => {
      createdProjects.push(...docs);
      return [{ _id: new mongoose.Types.ObjectId(projectId), ...docs[0] }];
    });
    vi.spyOn(Environment, "insertMany").mockImplementation(async (docs) => {
      createdEnvs.push(...docs);
      return docs.map((d) => ({ _id: new mongoose.Types.ObjectId(), ...d }));
    });
    vi.spyOn(AuditLog, "create").mockRejectedValue(new Error("Simulated audit failure"));

    const failedProject = await devRequest("post", "/api/v1/projects").send({ name: "Atomic App" });
    expect(failedProject.status).toBe(500);
    expect(failedProject.body).toEqual({ error: { message: "Internal server error" } });

    vi.spyOn(Project, "findOneAndUpdate").mockReturnValue(
      makeQuery({ _id: new mongoose.Types.ObjectId(projectId), ownerId: new mongoose.Types.ObjectId(developerId) }),
    );
    vi.spyOn(ApiKey, "create").mockImplementation(async (docs) => [
      { _id: new mongoose.Types.ObjectId(keyId), createdAt: new Date(), ...docs[0] },
    ]);

    const failedKey = await devRequest(
      "post",
      `/api/v1/projects/${projectId}/environments/${environmentId}/api-keys`,
    ).send({ name: "Atomic Key" });
    expect(failedKey.status).toBe(500);
    expect(failedKey.body).toEqual({ error: { message: "Internal server error" } });
    expect(createdProjects).toHaveLength(1);
    expect(createdEnvs).toHaveLength(3);
  });
});
