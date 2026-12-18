import crypto from "node:crypto";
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

const ownerId = new mongoose.Types.ObjectId().toString();
const projectId = new mongoose.Types.ObjectId().toString();
const otherProjectId = new mongoose.Types.ObjectId().toString();
const environmentId = new mongoose.Types.ObjectId().toString();
const otherEnvironmentId = new mongoose.Types.ObjectId().toString();
const csrfToken = "test-csrf-token";
const keys = new Map();
const auditLogs = [];
const flags = [
  {
    _id: new mongoose.Types.ObjectId(),
    projectId: new mongoose.Types.ObjectId(projectId),
    key: "career_chatbot",
    configurations: [
      { environmentId: new mongoose.Types.ObjectId(environmentId), enabled: true, rolloutPercentage: 100 },
      { environmentId: new mongoose.Types.ObjectId(otherEnvironmentId), enabled: false, rolloutPercentage: 0 },
    ],
  },
  {
    _id: new mongoose.Types.ObjectId(),
    projectId: new mongoose.Types.ObjectId(projectId),
    key: "resume_analyzer",
    configurations: [
      { environmentId: new mongoose.Types.ObjectId(environmentId), enabled: false, rolloutPercentage: 100 },
    ],
  },
];
let session;
let projectOwned = true;
let failEvaluationQuery = false;

function document(values) {
  const result = { ...values };
  result.toObject = () => ({ ...result });
  return result;
}

function developerCookie() {
  const token = jwt.sign({}, config.JWT_SECRET, {
    subject: ownerId,
    expiresIn: "1h",
    issuer: "featuregate",
    audience: "featuregate-management",
    algorithm: "HS256",
  });
  return `featuregate_session=${token}; featuregate_csrf=${csrfToken}`;
}

function developerWrite(method, path) {
  return request(app)[method](path)
    .set("Origin", "http://localhost:5173")
    .set("Cookie", developerCookie())
    .set("X-CSRF-Token", csrfToken);
}

function externalWrite(method, path, key = generateApiKey()) {
  return request(app)[method](path)
    .set("Authorization", `Bearer ${key}`);
}

function query(value) {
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

function storedKey(apiKey, { revokedAt = null, project = projectId, environment = environmentId } = {}) {
  const record = document({
    _id: new mongoose.Types.ObjectId(),
    projectId: new mongoose.Types.ObjectId(project),
    environmentId: new mongoose.Types.ObjectId(environment),
    name: "JobNest backend",
    keyHash: hashApiKey(apiKey),
    prefix: apiKey.slice(0, 16),
    createdBy: new mongoose.Types.ObjectId(ownerId),
    createdAt: new Date(),
    revokedAt,
  });
  keys.set(record.keyHash, record);
  return record;
}

beforeEach(() => {
  keys.clear();
  auditLogs.splice(0);
  projectOwned = true;
  failEvaluationQuery = false;
  session = {
    withTransaction: vi.fn(async (callback) => callback()),
    endSession: vi.fn(async () => {}),
  };
  vi.spyOn(mongoose, "startSession").mockResolvedValue(session);
  vi.spyOn(User, "findById").mockImplementation(async (id) => ({
    _id: new mongoose.Types.ObjectId(String(id)),
    name: "Developer",
    email: "developer@example.test",
  }));
  vi.spyOn(AuditLog, "create").mockImplementation(async ([values]) => {
    const record = document({ ...values, _id: new mongoose.Types.ObjectId(), createdAt: new Date() });
    auditLogs.push(record);
    return [record];
  });
  vi.spyOn(Project, "findOne").mockImplementation(async (filter) =>
    String(filter._id) === projectId && String(filter.ownerId) === ownerId && projectOwned
      ? { _id: new mongoose.Types.ObjectId(projectId) }
      : null,
  );
  vi.spyOn(Project, "findOneAndUpdate").mockImplementation(async (filter) =>
    String(filter._id) === projectId && String(filter.ownerId) === ownerId && projectOwned
      ? { _id: new mongoose.Types.ObjectId(projectId) }
      : null,
  );
  vi.spyOn(Project, "exists").mockImplementation(async ({ _id }) =>
    String(_id) === projectId && projectOwned ? { _id } : null,
  );
  vi.spyOn(Environment, "findOne").mockImplementation((filter) => query(
    String(filter._id) === environmentId && String(filter.projectId) === projectId
      ? {
          _id: new mongoose.Types.ObjectId(environmentId),
          projectId: new mongoose.Types.ObjectId(projectId),
          name: "Production",
        }
      : null,
  ));
  vi.spyOn(Environment, "exists").mockImplementation(async ({ _id, projectId: parentId }) =>
    [environmentId, otherEnvironmentId].includes(String(_id)) && String(parentId) === projectId
      ? { _id }
      : null,
  );
  vi.spyOn(ApiKey, "create").mockImplementation(async ([values]) => {
    const record = document({
      ...values,
      _id: new mongoose.Types.ObjectId(),
      createdAt: new Date(),
      revokedAt: null,
    });
    keys.set(record.keyHash, record);
    return [record];
  });
  vi.spyOn(ApiKey, "findOne").mockImplementation((filter) => {
    const record = filter.keyHash
      ? keys.get(filter.keyHash)
      : Array.from(keys.values()).find((key) => key._id.toString() === String(filter._id));
    return query(filter.keyHash && record?.revokedAt !== null ? null : record ?? null);
  });
  vi.spyOn(ApiKey, "find").mockImplementation((filter) => {
    const matching = Array.from(keys.values()).filter((key) =>
      key.projectId.toString() === String(filter.projectId) &&
      key.environmentId.toString() === String(filter.environmentId),
    );
    return {
      sort: vi.fn().mockReturnThis(),
      select: vi.fn(async () => matching),
    };
  });
  vi.spyOn(ApiKey, "findOneAndUpdate").mockImplementation(async (filter, update) => {
    const record = Array.from(keys.values()).find((key) =>
      key._id.toString() === String(filter._id) &&
      key.projectId.toString() === String(filter.projectId) &&
      key.environmentId.toString() === String(filter.environmentId) &&
      key.revokedAt === filter.revokedAt,
    );
    if (!record) return null;
    record.revokedAt = update.$set.revokedAt;
    return record;
  });
  vi.spyOn(ApiKey, "exists").mockImplementation(async (filter) =>
    Array.from(keys.values()).some((key) =>
      key._id.toString() === String(filter._id) &&
      key.projectId.toString() === String(filter.projectId) &&
      key.environmentId.toString() === String(filter.environmentId) &&
      key.revokedAt !== null,
    ) ? { _id: filter._id } : null,
  );
  vi.spyOn(FeatureFlag, "findOne").mockImplementation((filter) => {
    if (failEvaluationQuery) {
      const error = new Error("backend host and secret details");
      error.name = "MongoServerSelectionError";
      throw error;
    }
    return query(flags.find((flag) =>
      flag.projectId.toString() === String(filter.projectId) && flag.key === filter.key,
    ) ?? null);
  });
  vi.spyOn(FeatureFlag, "find").mockImplementation((filter) => {
    if (failEvaluationQuery) {
      const error = new Error("backend host and secret details");
      error.name = "MongoServerSelectionError";
      throw error;
    }
    return query(flags.filter((flag) =>
      flag.projectId.toString() === String(filter.projectId) && filter.key.$in.includes(flag.key),
    ));
  });
});

afterEach(() => vi.restoreAllMocks());

describe("environment API keys and evaluation endpoints", () => {
  it("generates 256-bit random keys and hashes the complete secret", () => {
    const first = generateApiKey();
    const second = generateApiKey();
    expect(first).toMatch(/^fg_live_[a-f0-9]{64}$/);
    expect(second).toMatch(/^fg_live_[a-f0-9]{64}$/);
    expect(second).not.toBe(first);
    expect(hashApiKey(first)).toBe(crypto.createHash("sha256").update(first).digest("hex"));
    expect(hashApiKey(first)).not.toContain(first);
  });

  it("returns plaintext exactly on creation, disables caching, and never lists hashes", async () => {
    const response = await developerWrite(
      "post",
      `/api/v1/projects/${projectId}/environments/${environmentId}/api-keys`,
    ).send({ name: "JobNest backend" });

    expect(response.status).toBe(201);
    expect(response.headers["cache-control"]).toBe("no-store");
    const secret = response.body.data.apiKey.apiKey;
    expect(secret).toMatch(/^fg_live_[a-f0-9]{64}$/);
    const stored = keys.get(hashApiKey(secret));
    expect(stored).toBeDefined();
    expect(stored).not.toHaveProperty("apiKey");
    expect(stored.keyHash).toBe(hashApiKey(secret));
    expect(auditLogs).toHaveLength(1);
    expect(auditLogs[0]).toMatchObject({
      action: "API_KEY_CREATED",
      actorName: "Developer",
      resourceName: "JobNest backend",
      environmentName: "Production",
      newValue: {
        name: "JobNest backend",
        prefix: secret.slice(0, 16),
        status: "active",
      },
    });
    expect(JSON.stringify(auditLogs[0])).not.toContain(secret);
    expect(JSON.stringify(auditLogs[0])).not.toContain(stored.keyHash);
    const listing = await request(app)
      .get(`/api/v1/projects/${projectId}/environments/${environmentId}/api-keys`)
      .set("Cookie", developerCookie());
    expect(listing.status).toBe(200);
    expect(JSON.stringify(listing.body)).not.toContain(secret);
    expect(JSON.stringify(listing.body)).not.toContain(stored.keyHash);
    expect(listing.body.data.apiKeys[0]).toMatchObject({
      id: stored._id.toString(),
      status: "active",
      prefix: secret.slice(0, 16),
    });
  });

  it("requires developer auth and rejects environments outside the owned project", async () => {
    expect((await request(app)
      .post(`/api/v1/projects/${projectId}/environments/${environmentId}/api-keys`)
      .send({ name: "JobNest backend" })).status).toBe(401);
    expect((await developerWrite(
      "post",
      `/api/v1/projects/${otherProjectId}/environments/${environmentId}/api-keys`,
    ).send({ name: "JobNest backend" })).status).toBe(404);
    expect((await developerWrite(
      "post",
      `/api/v1/projects/${projectId}/environments/${otherEnvironmentId}/api-keys`,
    ).send({ name: "JobNest backend" })).status).toBe(404);
  });

  it("revokes keys idempotently and rejects them for evaluation afterwards", async () => {
    const key = generateApiKey();
    const stored = storedKey(key);
    const path = `/api/v1/projects/${projectId}/environments/${environmentId}/api-keys/${stored._id}`;
    expect((await developerWrite("delete", path)).status).toBe(200);
    expect(auditLogs).toHaveLength(1);
    expect(auditLogs[0]).toMatchObject({
      action: "API_KEY_REVOKED",
      previousValue: { status: "active", prefix: stored.prefix },
      newValue: { status: "revoked" },
    });
    const revokedAt = stored.revokedAt;
    expect((await developerWrite("delete", path)).status).toBe(200);
    expect(stored.revokedAt).toEqual(revokedAt);
    expect(auditLogs).toHaveLength(1);
    expect((await externalWrite("post", "/api/v1/evaluate", key)
      .send({ flagKey: "career_chatbot", userId: "user-1" })).status).toBe(401);
  });

  it("accepts only a valid Bearer application key and never treats developer cookies as keys", async () => {
    const key = generateApiKey();
    storedKey(key);
    expect((await externalWrite("post", "/api/v1/evaluate", key)
      .send({ flagKey: "career_chatbot", userId: "user-1" })).status).toBe(200);
    expect((await request(app).post("/api/v1/evaluate")
      .set("Cookie", developerCookie())
      .send({ flagKey: "career_chatbot", userId: "user-1" })).status).toBe(401);
    expect((await request(app).get(`/api/v1/projects/${projectId}/flags`)
      .set("Authorization", `Bearer ${key}`)).status).toBe(401);
    expect((await request(app).post("/api/v1/evaluate")
      .set("Authorization", `Bearer ${key} trailing`)
      .send({ flagKey: "career_chatbot", userId: "user-1" })).status).toBe(401);
  });

  it("evaluates correct environment, boundaries, and missing flags without exposing other configurations", async () => {
    const key = generateApiKey();
    storedKey(key);
    const response = await externalWrite("post", "/api/v1/evaluate", key)
      .send({ flagKey: "career_chatbot", userId: "external-user" });
    expect(response.status).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.body).toEqual({
      success: true,
      data: { flagKey: "career_chatbot", enabled: true, reason: "FULL_ROLLOUT" },
    });
    expect(JSON.stringify(response.body)).not.toContain(otherEnvironmentId);
    expect(auditLogs).toHaveLength(0);
    const missing = await externalWrite("post", "/api/v1/evaluate", key)
      .send({ flagKey: "does_not_exist", userId: "external-user" });
    expect(missing.body.data).toMatchObject({ enabled: false, reason: "FLAG_NOT_FOUND" });
  });

  it("uses the API key's own environment configuration and denies cross-project lookup", async () => {
    const developmentKey = generateApiKey();
    const productionKey = generateApiKey();
    storedKey(developmentKey);
    storedKey(productionKey, { environment: otherEnvironmentId });

    const development = await externalWrite("post", "/api/v1/evaluate", developmentKey)
      .send({ flagKey: "career_chatbot", userId: "external-user" });
    const production = await externalWrite("post", "/api/v1/evaluate", productionKey)
      .send({ flagKey: "career_chatbot", userId: "external-user" });
    expect(development.body.data).toMatchObject({ enabled: true, reason: "FULL_ROLLOUT" });
    expect(production.body.data).toMatchObject({ enabled: false, reason: "FLAG_DISABLED" });

    const foreignScopeKey = generateApiKey();
    storedKey(foreignScopeKey, { project: otherProjectId });
    const foreignResult = await externalWrite("post", "/api/v1/evaluate", foreignScopeKey)
      .send({ flagKey: "career_chatbot", userId: "external-user" });
    expect(foreignResult.status).toBe(401);
  });

  it("returns identical single and bulk decisions with one bulk flag query", async () => {
    const key = generateApiKey();
    storedKey(key);
    const userId = "external-user";
    const single = await externalWrite("post", "/api/v1/evaluate", key)
      .send({ flagKey: "career_chatbot", userId });
    const before = FeatureFlag.find.mock.calls.length;
    const bulk = await externalWrite("post", "/api/v1/evaluate/bulk", key)
      .send({ flagKeys: ["career_chatbot", "resume_analyzer", "missing_flag"], userId });
    expect(bulk.status).toBe(200);
    expect(FeatureFlag.find).toHaveBeenCalledTimes(1);
    expect(FeatureFlag.find.mock.calls.length - before).toBe(1);
    expect(bulk.body.data.flags.career_chatbot).toBe(single.body.data.enabled);
    expect(bulk.body.data.reasons.career_chatbot).toBe(single.body.data.reason);
    expect(bulk.body.data).toMatchObject({
      flags: { resume_analyzer: false, missing_flag: false },
      reasons: { resume_analyzer: "FLAG_DISABLED", missing_flag: "FLAG_NOT_FOUND" },
    });
    expect(auditLogs).toHaveLength(0);
  });

  it("protects the developer playground with JWT and CSRF and uses the shared decision", async () => {
    const key = generateApiKey();
    storedKey(key);
    const single = await externalWrite("post", "/api/v1/evaluate", key)
      .send({ flagKey: "career_chatbot", userId: "same-user" });
    const path = `/api/v1/projects/${projectId}/environments/${environmentId}/evaluate`;
    const playground = await developerWrite("post", path)
      .send({ flagKey: "career_chatbot", userId: "same-user" });
    expect(playground.status).toBe(200);
    expect(playground.body.data).toMatchObject({
      enabled: single.body.data.enabled,
      reason: single.body.data.reason,
      configuredEnabled: true,
      rolloutPercentage: 100,
    });

    const withoutCsrf = await request(app).post(path)
      .set("Origin", "http://localhost:5173")
      .set("Cookie", developerCookie())
      .send({ flagKey: "career_chatbot", userId: "same-user" });
    expect(withoutCsrf.status).toBe(403);
    expect((await developerWrite(
      "post",
      `/api/v1/projects/${otherProjectId}/environments/${environmentId}/evaluate`,
    ).send({ flagKey: "career_chatbot", userId: "same-user" })).status).toBe(404);
  });

  it("rejects malformed, duplicate, over-limit, and client-scoped evaluation inputs", async () => {
    const key = generateApiKey();
    storedKey(key);
    const singlePath = "/api/v1/evaluate";
    for (const body of [
      { flagKey: "career_chatbot", userId: " padded " },
      { flagKey: "career-chatbot", userId: "user-1" },
      { flagKey: "career_chatbot", userId: "user-1", projectId },
    ]) {
      expect((await externalWrite("post", singlePath, key).send(body)).status).toBe(400);
    }
    expect((await externalWrite("post", "/api/v1/evaluate/bulk", key)
      .send({ userId: "u", flagKeys: ["career_chatbot", "career_chatbot"] })).status).toBe(400);
    expect((await externalWrite("post", "/api/v1/evaluate/bulk", key)
      .send({ userId: "u", flagKeys: Array.from({ length: 51 }, (_, i) => `flag_${i}`) })).status).toBe(400);
  });

  it("does not disguise database failures as ordinary disabled decisions or leak details", async () => {
    const key = generateApiKey();
    storedKey(key);
    failEvaluationQuery = true;
    const response = await externalWrite("post", "/api/v1/evaluate", key)
      .send({ flagKey: "career_chatbot", userId: "user-1" });
    expect(response.status).toBe(503);
    expect(response.body.error.message).toBe("Database is temporarily unavailable");
    expect(JSON.stringify(response.body)).not.toContain("backend host");
  });

  it("limits invalid evaluation authentication attempts", async () => {
    const responses = [];
    for (let attempt = 0; attempt < 32; attempt += 1) {
      responses.push(await request(app)
        .post("/api/v1/evaluate")
        .set("Authorization", `Bearer invalid-${attempt}`)
        .send({ flagKey: "career_chatbot", userId: "user-1" }));
    }
    expect(responses.some(({ status }) => status === 429)).toBe(true);
  });
});
