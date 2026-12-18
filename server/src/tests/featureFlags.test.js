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

const ownerA = new mongoose.Types.ObjectId().toString();
const ownerB = new mongoose.Types.ObjectId().toString();
const csrfToken = "test-csrf-token";
const projects = new Map();
const environments = [];
const flags = new Map();
const auditLogs = [];
const projectId = new mongoose.Types.ObjectId().toString();
let session;
let failFlagCreate = false;
let failFlagDelete = false;
let failAuditInsert = false;

function document(values) {
  const result = { ...values };
  result.toObject = () => Object.fromEntries(
    Object.entries(result).filter(([key]) => key !== "toObject"),
  );
  return result;
}

function authCookie(ownerId = ownerA) {
  const token = jwt.sign({}, config.JWT_SECRET, {
    subject: ownerId,
    expiresIn: "1h",
    issuer: "featuregate",
    audience: "featuregate-management",
    algorithm: "HS256",
  });
  return `featuregate_session=${token}; featuregate_csrf=${csrfToken}`;
}

function writeRequest(method, path, ownerId = ownerA) {
  return request(app)[method](path)
    .set("Origin", "http://localhost:5173")
    .set("Cookie", authCookie(ownerId))
    .set("X-CSRF-Token", csrfToken);
}

function seedProject(id = projectId, ownerId = ownerA) {
  const project = document({
    _id: new mongoose.Types.ObjectId(id),
    ownerId: new mongoose.Types.ObjectId(ownerId),
    flagMutationVersion: 0,
  });
  projects.set(id, project);
  return project;
}

function seedEnvironments(id = projectId) {
  for (const [key, name] of [
    ["development", "Development"],
    ["staging", "Staging"],
    ["production", "Production"],
  ]) {
    environments.push(document({
      _id: new mongoose.Types.ObjectId(),
      projectId: new mongoose.Types.ObjectId(id),
      key,
      name,
    }));
  }
}

function seedFlag({ id = new mongoose.Types.ObjectId().toString(), project = projectId, key = "chatbot" } = {}) {
  const flag = document({
    _id: new mongoose.Types.ObjectId(id),
    projectId: new mongoose.Types.ObjectId(project),
    name: "Career Chatbot",
    key,
    description: "AI career assistant",
    configurations: environments
      .filter((environment) => environment.projectId.toString() === project)
      .map((environment) => ({
        environmentId: environment._id,
        enabled: false,
        rolloutPercentage: 0,
      })),
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  flags.set(id, flag);
  return flag;
}

function asQuery(value) {
  return {
    session: vi.fn().mockReturnThis(),
    then(resolve, reject) {
      return Promise.resolve(value).then(resolve, reject);
    },
  };
}

beforeEach(() => {
  projects.clear();
  environments.splice(0);
  flags.clear();
  auditLogs.splice(0);
  failFlagCreate = false;
  failFlagDelete = false;
  failAuditInsert = false;
  seedProject();
  seedEnvironments();
  seedProject(new mongoose.Types.ObjectId().toString(), ownerB);
  const foreignProjectId = Array.from(projects.keys()).find((id) => id !== projectId);
  seedEnvironments(foreignProjectId);

  session = {
    withTransaction: vi.fn(async (callback) => {
      const originalProjects = new Map(projects);
      const originalMutationVersions = new Map(
        Array.from(projects, ([id, project]) => [id, project.flagMutationVersion]),
      );
      const originalEnvironments = [...environments];
      const originalFlags = new Map(flags);
      const originalAuditLogs = [...auditLogs];
      try {
        return await callback();
      } catch (error) {
        projects.clear();
        for (const [id, project] of originalProjects) {
          project.flagMutationVersion = originalMutationVersions.get(id);
          projects.set(id, project);
        }
        environments.splice(0, environments.length, ...originalEnvironments);
        flags.clear();
        for (const [id, flag] of originalFlags) flags.set(id, flag);
        auditLogs.splice(0, auditLogs.length, ...originalAuditLogs);
        throw error;
      }
    }),
    endSession: vi.fn(async () => {}),
  };

  vi.spyOn(mongoose, "startSession").mockResolvedValue(session);
  vi.spyOn(User, "findById").mockImplementation(async (id) => ({
    _id: new mongoose.Types.ObjectId(String(id)),
    name: "Test Developer",
    email: "developer@example.test",
    createdAt: new Date(),
  }));
  vi.spyOn(AuditLog, "create").mockImplementation(async ([values]) => {
    if (failAuditInsert) throw new Error("audit insert failed");
    const created = document({ ...values, _id: new mongoose.Types.ObjectId(), createdAt: new Date() });
    auditLogs.push(created);
    return [created];
  });
  vi.spyOn(AuditLog, "deleteMany").mockImplementation(async (filter) => {
    const before = auditLogs.length;
    for (let index = auditLogs.length - 1; index >= 0; index -= 1) {
      if (auditLogs[index].projectId.toString() === String(filter.projectId)) auditLogs.splice(index, 1);
    }
    return { deletedCount: before - auditLogs.length };
  });
  vi.spyOn(Project, "findOne").mockImplementation(async (filter) => {
    const project = projects.get(String(filter._id));
    return project && project.ownerId.toString() === String(filter.ownerId) ? project : null;
  });
  vi.spyOn(Project, "findOneAndUpdate").mockImplementation(async (filter, update) => {
    const project = projects.get(String(filter._id));
    if (!project || project.ownerId.toString() !== String(filter.ownerId)) return null;
    if (update.$inc?.flagMutationVersion) {
      project.flagMutationVersion += update.$inc.flagMutationVersion;
    }
    return project;
  });
  vi.spyOn(Environment, "find").mockImplementation((filter) => {
    const selected = environments.filter((environment) =>
      environment.projectId.toString() === String(filter.projectId),
    );
    return asQuery(selected);
  });
  vi.spyOn(Environment, "exists").mockImplementation(async (filter) =>
    environments.some((environment) =>
      environment._id.toString() === String(filter._id) &&
      environment.projectId.toString() === String(filter.projectId),
    ) ? { _id: filter._id } : null,
  );
  vi.spyOn(Environment, "findOne").mockImplementation((filter) => asQuery(
    environments.find((environment) =>
      environment._id.toString() === String(filter._id) &&
      environment.projectId.toString() === String(filter.projectId),
    ) ?? null,
  ));
  vi.spyOn(FeatureFlag, "create").mockImplementation(async ([values]) => {
    if (failFlagCreate) throw new Error("flag insert failed");
    const duplicate = Array.from(flags.values()).some(
      (flag) => flag.projectId.toString() === String(values.projectId) && flag.key === values.key,
    );
    if (duplicate) throw Object.assign(new Error("duplicate key"), { code: 11000 });
    const flag = document({
      ...values,
      _id: new mongoose.Types.ObjectId(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    flags.set(flag._id.toString(), flag);
    return [flag];
  });
  vi.spyOn(FeatureFlag, "find").mockImplementation((filter) => ({
    sort: vi.fn(async () => Array.from(flags.values())
      .filter((flag) => flag.projectId.toString() === String(filter.projectId))
      .sort((a, b) => b.createdAt - a.createdAt)),
  }));
  vi.spyOn(FeatureFlag, "findOne").mockImplementation(async (filter) => {
    const flag = flags.get(String(filter._id));
    return flag && flag.projectId.toString() === String(filter.projectId) ? flag : null;
  });
  vi.spyOn(FeatureFlag, "findOneAndUpdate").mockImplementation(async (filter, update, options) => {
    const flag = flags.get(String(filter._id));
    if (!flag || flag.projectId.toString() !== String(filter.projectId)) return null;
    if (filter["configurations.environmentId"]) {
      const environmentId = String(filter["configurations.environmentId"]);
      const configuration = flag.configurations.find(
        (item) => item.environmentId.toString() === environmentId,
      );
      if (!configuration) return null;
      const fields = Object.keys(update.$set);
      for (const field of fields) {
        const property = field.split(".").at(-1);
        configuration[property] = update.$set[field];
      }
      return flag;
    }
    Object.assign(flag, update.$set, { updatedAt: new Date() });
    return flag;
  });
  vi.spyOn(FeatureFlag, "findOneAndDelete").mockImplementation(async (filter) => {
    const flag = flags.get(String(filter._id));
    if (!flag || flag.projectId.toString() !== String(filter.projectId)) return null;
    flags.delete(String(filter._id));
    return flag;
  });
  vi.spyOn(Project, "findOneAndDelete").mockImplementation(async (filter) => {
    const project = projects.get(String(filter._id));
    if (!project || project.ownerId.toString() !== String(filter.ownerId)) return null;
    projects.delete(String(filter._id));
    return project;
  });
  vi.spyOn(FeatureFlag, "deleteMany").mockImplementation(async (filter) => {
    if (failFlagDelete) throw new Error("flag cleanup failed");
    for (const [id, flag] of flags) {
      if (flag.projectId.toString() === String(filter.projectId)) flags.delete(id);
    }
    return { deletedCount: 0 };
  });
  vi.spyOn(ApiKey, "deleteMany").mockResolvedValue({ deletedCount: 0 });
  vi.spyOn(Environment, "deleteMany").mockImplementation(async (filter) => {
    for (let index = environments.length - 1; index >= 0; index -= 1) {
      if (environments[index].projectId.toString() === String(filter.projectId)) {
        environments.splice(index, 1);
      }
    }
    return { deletedCount: 0 };
  });
});

afterEach(() => vi.restoreAllMocks());

describe("feature flag API", () => {
  it("creates a flag with a generated key and safe configurations for all environments", async () => {
    const response = await writeRequest("post", `/api/v1/projects/${projectId}/flags`)
      .send({ name: "AI Career Chatbot", description: "A test flag" });

    expect(response.status).toBe(201);
    expect(response.body.data.flag).toMatchObject({
      name: "AI Career Chatbot",
      key: "ai_career_chatbot",
      configurations: [
        { enabled: false, rolloutPercentage: 0 },
        { enabled: false, rolloutPercentage: 0 },
        { enabled: false, rolloutPercentage: 0 },
      ],
    });
    expect(response.body.data.flag.configurations).toHaveLength(3);
    expect(new Set(response.body.data.flag.configurations.map(({ environmentId }) => environmentId))).toHaveProperty("size", 3);
    expect(response.body.data.flag.configurations.map(({ environmentId }) => environmentId).sort())
      .toEqual(environments.filter((environment) => environment.projectId.toString() === projectId)
        .map(({ _id }) => _id.toString()).sort());
    expect(Project.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: projectId, ownerId: ownerA },
      { $inc: { flagMutationVersion: 1 } },
      expect.objectContaining({ session }),
    );
    expect(auditLogs).toHaveLength(1);
    expect(auditLogs[0]).toMatchObject({
      action: "FLAG_CREATED",
      actorName: "Test Developer",
      resourceName: "AI Career Chatbot",
      newValue: {
        key: "ai_career_chatbot",
        configurations: expect.arrayContaining([
          expect.objectContaining({ environmentName: "Development", enabled: false }),
        ]),
      },
    });
  });

  it("allows custom keys and rejects duplicate keys in the same project", async () => {
    const create = () => writeRequest("post", `/api/v1/projects/${projectId}/flags`)
      .send({ name: "Custom Flag", key: "custom_key" });
    expect((await create()).status).toBe(201);
    expect((await create()).status).toBe(409);
  });

  it("allows the same feature key in a different project", async () => {
    const foreignId = Array.from(projects.keys()).find((id) => id !== projectId);
    const ownerBRequest = () => writeRequest("post", `/api/v1/projects/${foreignId}/flags`, ownerB)
      .send({ name: "Custom Flag", key: "custom_key" });
    expect((await writeRequest("post", `/api/v1/projects/${projectId}/flags`)
      .send({ name: "Custom Flag", key: "custom_key" })).status).toBe(201);
    expect((await ownerBRequest()).status).toBe(201);
  });

  it("rejects unauthenticated, foreign-project, and unsupported-field requests", async () => {
    expect((await request(app).post(`/api/v1/projects/${projectId}/flags`).send({ name: "Flag" })).status).toBe(401);
    const foreignId = Array.from(projects.keys()).find((id) => id !== projectId);
    expect((await writeRequest("post", `/api/v1/projects/${foreignId}/flags`).send({ name: "Flag" })).status).toBe(404);
    expect((await writeRequest("post", `/api/v1/projects/${projectId}/flags`)
      .send({ name: "Flag", projectId })).status).toBe(400);
  });

  it("rejects invalid generated/custom keys and malformed IDs", async () => {
    expect((await writeRequest("post", `/api/v1/projects/${projectId}/flags`)
      .send({ name: "A" })).status).toBe(400);
    expect((await writeRequest("post", `/api/v1/projects/${projectId}/flags`)
      .send({ name: "Valid Name", key: "Bad-Key" })).status).toBe(400);
    expect((await request(app).get("/api/v1/projects/not-an-id/flags")
      .set("Cookie", authCookie())).status).toBe(400);
  });

  it("truncates generated keys to the supported maximum length", async () => {
    const response = await writeRequest("post", `/api/v1/projects/${projectId}/flags`)
      .send({ name: "a".repeat(80) });
    expect(response.status).toBe(201);
    expect(response.body.data.flag.key).toHaveLength(64);
  });

  it("lists owned flags and returns 404 for foreign or missing flags", async () => {
    const ownFlag = seedFlag();
    const foreignId = Array.from(projects.keys()).find((id) => id !== projectId);
    const foreignFlag = seedFlag({ project: foreignId });
    const response = await request(app).get(`/api/v1/projects/${projectId}/flags`)
      .set("Cookie", authCookie());
    expect(response.status).toBe(200);
    expect(response.body.data.flags.map(({ _id }) => _id)).toContain(ownFlag._id.toString());
    expect(response.body.data.flags).toHaveLength(1);
    expect((await request(app).get(`/api/v1/projects/${projectId}/flags/${foreignFlag._id}`)
      .set("Cookie", authCookie())).status).toBe(404);
    expect((await request(app).get(`/api/v1/projects/${projectId}/flags/${new mongoose.Types.ObjectId()}`)
      .set("Cookie", authCookie())).status).toBe(404);
  });

  it("updates only metadata and rejects immutable or empty updates", async () => {
    const flag = seedFlag();
    const response = await writeRequest("patch", `/api/v1/projects/${projectId}/flags/${flag._id}`)
      .send({ name: "New name", description: "Updated" });
    expect(response.status).toBe(200);
    expect(response.body.data.flag).toMatchObject({ name: "New name", key: "chatbot" });
    expect(auditLogs).toHaveLength(1);
    expect(auditLogs[0]).toMatchObject({
      action: "FLAG_UPDATED",
      previousValue: { name: "Career Chatbot", description: "AI career assistant" },
      newValue: { name: "New name", description: "Updated" },
    });
    await writeRequest("patch", `/api/v1/projects/${projectId}/flags/${flag._id}`)
      .send({ name: "New name", description: "Updated" });
    expect(auditLogs).toHaveLength(1);
    expect((await writeRequest("patch", `/api/v1/projects/${projectId}/flags/${flag._id}`)
      .send({ key: "other_key" })).status).toBe(400);
    expect((await writeRequest("patch", `/api/v1/projects/${projectId}/flags/${flag._id}`)
      .send({})).status).toBe(400);
  });

  it("updates one environment atomically and preserves unspecified and other settings", async () => {
    const flag = seedFlag();
    const [development, staging, production] = flag.configurations;
    const response = await writeRequest(
      "patch",
      `/api/v1/projects/${projectId}/flags/${flag._id}/environments/${development.environmentId}`,
    ).send({ enabled: true, rolloutPercentage: 25 });

    expect(response.status).toBe(200);
    expect(response.body.data.flag.configurations).toEqual([
      expect.objectContaining({ enabled: true, rolloutPercentage: 25 }),
      expect.objectContaining({ enabled: false, rolloutPercentage: 0 }),
      expect.objectContaining({ enabled: false, rolloutPercentage: 0 }),
    ]);
    expect(auditLogs).toHaveLength(1);
    expect(auditLogs[0]).toMatchObject({
      action: "FLAG_CONFIGURATION_UPDATED",
      environmentName: "Development",
      previousValue: { enabled: false, rolloutPercentage: 0 },
      newValue: { enabled: true, rolloutPercentage: 25 },
      changedFields: ["enabled", "rolloutPercentage"],
    });
    await writeRequest(
      "patch",
      `/api/v1/projects/${projectId}/flags/${flag._id}/environments/${development.environmentId}`,
    ).send({ enabled: true, rolloutPercentage: 25 });
    expect(auditLogs).toHaveLength(1);
    expect(FeatureFlag.findOneAndUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ "configurations.environmentId": development.environmentId.toString() }),
      { $set: expect.objectContaining({
        "configurations.$[configuration].enabled": true,
        "configurations.$[configuration].rolloutPercentage": 25,
      }) },
      expect.objectContaining({
        arrayFilters: [{ "configuration.environmentId": development.environmentId.toString() }],
      }),
    );

    const disableResponse = await writeRequest(
      "patch",
      `/api/v1/projects/${projectId}/flags/${flag._id}/environments/${development.environmentId}`,
    ).send({ enabled: false });
    expect(disableResponse.body.data.flag.configurations[0])
      .toMatchObject({ enabled: false, rolloutPercentage: 25 });
    expect(staging.rolloutPercentage).toBe(0);
    expect(production.rolloutPercentage).toBe(0);
    expect(auditLogs).toHaveLength(2);
  });

  it("records each persisted configuration transition from the preceding state", async () => {
    const flag = seedFlag();
    const development = flag.configurations[0];
    const path = `/api/v1/projects/${projectId}/flags/${flag._id}/environments/${development.environmentId}`;

    await writeRequest("patch", path).send({ rolloutPercentage: 25 });
    await writeRequest("patch", path).send({ rolloutPercentage: 50 });
    await writeRequest("patch", path).send({ rolloutPercentage: 75 });

    expect(auditLogs.map(({ previousValue, newValue }) => [
      previousValue.rolloutPercentage,
      newValue.rolloutPercentage,
    ])).toEqual([[0, 25], [25, 50], [50, 75]]);
  });

  it("rejects invalid configuration values, empty updates, and environments from another project", async () => {
    const flag = seedFlag();
    const development = flag.configurations[0];
    const path = `/api/v1/projects/${projectId}/flags/${flag._id}/environments/${development.environmentId}`;
    for (const value of [-1, 101, 2.5, "25"]) {
      expect((await writeRequest("patch", path).send({ rolloutPercentage: value })).status).toBe(400);
    }
    expect((await writeRequest("patch", path).send({ enabled: "true" })).status).toBe(400);
    expect((await writeRequest("patch", path).send({})).status).toBe(400);
    const foreignEnvironment = environments.find((environment) =>
      environment.projectId.toString() !== projectId,
    );
    expect((await writeRequest(
      "patch",
      `/api/v1/projects/${projectId}/flags/${flag._id}/environments/${foreignEnvironment._id}`,
    ).send({ enabled: true })).status).toBe(404);
  });

  it("deletes only flags in the requested project", async () => {
    const own = seedFlag();
    const foreignId = Array.from(projects.keys()).find((id) => id !== projectId);
    const foreign = seedFlag({ project: foreignId });
    expect((await writeRequest("delete", `/api/v1/projects/${projectId}/flags/${own._id}`)).status).toBe(204);
    expect(flags.has(own._id.toString())).toBe(false);
    expect(flags.has(foreign._id.toString())).toBe(true);
    expect(auditLogs.some(({ action, resourceId }) =>
      action === "FLAG_DELETED" && String(resourceId) === String(own._id),
    )).toBe(true);
  });

  it("cascades project deletion to only its flags and environments in the same transaction", async () => {
    const ownFlag = seedFlag();
    const foreignId = Array.from(projects.keys()).find((id) => id !== projectId);
    const foreignFlag = seedFlag({ project: foreignId });
    const response = await writeRequest("delete", `/api/v1/projects/${projectId}`);
    expect(response.status).toBe(204);
    expect(flags.has(ownFlag._id.toString())).toBe(false);
    expect(flags.has(foreignFlag._id.toString())).toBe(true);
    expect(projects.has(projectId)).toBe(false);
    expect(environments.every((environment) => environment.projectId.toString() !== projectId)).toBe(true);
    expect(session.withTransaction).toHaveBeenCalledOnce();
    expect(FeatureFlag.deleteMany).toHaveBeenCalledWith(
      { projectId },
      expect.objectContaining({ session }),
    );
    expect(ApiKey.deleteMany).toHaveBeenCalledWith(
      { projectId },
      expect.objectContaining({ session }),
    );
  });

  it("rolls back project deletion if feature flag cleanup fails", async () => {
    const ownFlag = seedFlag();
    const ownEnvironments = environments.filter(
      (environment) => environment.projectId.toString() === projectId,
    );
    failFlagDelete = true;
    const response = await writeRequest("delete", `/api/v1/projects/${projectId}`);
    expect(response.status).toBe(500);
    expect(projects.has(projectId)).toBe(true);
    expect(flags.has(ownFlag._id.toString())).toBe(true);
    expect(environments.filter((environment) =>
      environment.projectId.toString() === projectId,
    )).toHaveLength(ownEnvironments.length);
  });

  it("rolls back flag creation on failed insert", async () => {
    failFlagCreate = true;
    const response = await writeRequest("post", `/api/v1/projects/${projectId}/flags`)
      .send({ name: "Failing Flag" });
    expect(response.status).toBe(500);
    expect(flags.size).toBe(0);
    expect(projects.get(projectId).flagMutationVersion).toBe(0);
  });

  it("rolls back flag creation when audit insertion fails", async () => {
    failAuditInsert = true;
    const response = await writeRequest("post", `/api/v1/projects/${projectId}/flags`)
      .send({ name: "Audit Failure" });
    expect(response.status).toBe(500);
    expect(flags.size).toBe(0);
    expect(projects.get(projectId).flagMutationVersion).toBe(0);
    expect(auditLogs).toHaveLength(0);
  });
});
