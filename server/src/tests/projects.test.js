import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../app.js";
import { config } from "../config/env.js";
import ApiKey from "../models/ApiKey.js";
import Environment from "../models/Environment.js";
import FeatureFlag from "../models/FeatureFlag.js";
import Project from "../models/Project.js";
import User from "../models/User.js";

const ownerA = new mongoose.Types.ObjectId().toString();
const ownerB = new mongoose.Types.ObjectId().toString();
const csrfToken = "test-csrf-token";
const projects = new Map();
const environments = [];
let session;
let failInsert = false;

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

function seedProject({
  ownerId = ownerA,
  name = "Other Project",
  key = "other-project",
  description = "",
} = {}) {
  const id = new mongoose.Types.ObjectId();
  const project = document({
    _id: id,
    ownerId: new mongoose.Types.ObjectId(ownerId),
    name,
    key,
    description,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  projects.set(id.toString(), project);
  return project;
}

function seedEnvironments(projectId, keys = ["development", "staging", "production"]) {
  const names = { development: "Development", staging: "Staging", production: "Production" };
  for (const key of keys) {
    environments.push(document({
      _id: new mongoose.Types.ObjectId(),
      projectId: new mongoose.Types.ObjectId(projectId),
      name: names[key],
      key,
    }));
  }
}

beforeEach(() => {
  projects.clear();
  environments.splice(0);
  failInsert = false;
  session = {
    withTransaction: vi.fn(async (callback) => {
      const originalProjects = new Map(projects);
      const originalEnvironments = [...environments];
      try {
        return await callback();
      } catch (error) {
        projects.clear();
        for (const [id, project] of originalProjects) projects.set(id, project);
        environments.splice(0, environments.length, ...originalEnvironments);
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
  vi.spyOn(Project, "create").mockImplementation(async ([values]) => {
    const duplicate = Array.from(projects.values()).some(
      (project) => project.ownerId.toString() === values.ownerId &&
        project.key === values.key,
    );
    if (duplicate) {
      const error = new Error("duplicate key");
      error.code = 11000;
      throw error;
    }

    const created = seedProject(values);
    return [created];
  });
  vi.spyOn(Environment, "insertMany").mockImplementation(async (items) => {
    if (failInsert) throw new Error("environment insert failed");
    const created = items.map((item) => document({
      ...item,
      _id: new mongoose.Types.ObjectId(),
    }));
    environments.push(...created);
    return created;
  });
  vi.spyOn(Project, "find").mockImplementation((filter) => ({
    sort: vi.fn(async () => Array.from(projects.values())
      .filter((project) => project.ownerId.toString() === String(filter.ownerId))
      .sort((a, b) => b.createdAt - a.createdAt)),
  }));
  vi.spyOn(Environment, "find").mockImplementation(async (filter) => {
    if (filter.projectId?.$in) {
      const ids = new Set(filter.projectId.$in.map(String));
      return environments.filter((environment) => ids.has(environment.projectId.toString()));
    }
    return environments.filter(
      (environment) => environment.projectId.toString() === String(filter.projectId),
    );
  });
  vi.spyOn(Project, "findOne").mockImplementation(async (filter) => {
    const project = projects.get(String(filter._id));
    return project && project.ownerId.toString() === String(filter.ownerId) ? project : null;
  });
  vi.spyOn(Project, "findOneAndUpdate").mockImplementation(async (filter, update) => {
    const project = projects.get(String(filter._id));
    if (!project || project.ownerId.toString() !== String(filter.ownerId)) return null;
    Object.assign(project, update.$set, { updatedAt: new Date() });
    return project;
  });
  vi.spyOn(Project, "findOneAndDelete").mockImplementation(async (filter) => {
    const project = projects.get(String(filter._id));
    if (!project || project.ownerId.toString() !== String(filter.ownerId)) return null;
    projects.delete(String(filter._id));
    return project;
  });
  vi.spyOn(Project, "exists").mockImplementation(async (filter) => {
    const project = projects.get(String(filter._id));
    return project && project.ownerId.toString() === String(filter.ownerId) ? { _id: project._id } : null;
  });
  vi.spyOn(Environment, "deleteMany").mockImplementation(async (filter) => {
    const before = environments.length;
    for (let index = environments.length - 1; index >= 0; index -= 1) {
      if (environments[index].projectId.toString() === String(filter.projectId)) {
        environments.splice(index, 1);
      }
    }
    return { deletedCount: before - environments.length };
  });
  vi.spyOn(FeatureFlag, "deleteMany").mockResolvedValue({ deletedCount: 0 });
  vi.spyOn(ApiKey, "deleteMany").mockResolvedValue({ deletedCount: 0 });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("project and environment API", () => {
  it("creates an owned project and exactly three default environments in one transaction", async () => {
    const response = await writeRequest("post", "/api/v1/projects")
      .send({ name: " JobNest ", description: "Recruitment platform" });

    expect(response.status).toBe(201);
    expect(response.body.data.project).toMatchObject({
      name: "JobNest",
      key: "jobnest",
      description: "Recruitment platform",
      environments: [
        { name: "Development", key: "development" },
        { name: "Staging", key: "staging" },
        { name: "Production", key: "production" },
      ],
    });
    expect(response.body.data.project.ownerId.toString()).toBe(ownerA);
    expect(session.withTransaction).toHaveBeenCalledOnce();
    expect(Environment.insertMany).toHaveBeenCalledOnce();
  });

  it("requires authentication and rejects client-supplied ownership", async () => {
    expect((await request(app).post("/api/v1/projects").send({ name: "JobNest" })).status).toBe(401);

    const response = await writeRequest("post", "/api/v1/projects")
      .send({ name: "JobNest", ownerId: ownerB });
    expect(response.status).toBe(400);
  });

  it("rejects duplicate keys per owner but permits the same key for another owner", async () => {
    expect((await writeRequest("post", "/api/v1/projects")
      .send({ name: "JobNest" })).status).toBe(201);
    expect((await writeRequest("post", "/api/v1/projects")
      .send({ name: "JobNest" })).status).toBe(409);
    expect((await writeRequest("post", "/api/v1/projects", ownerB)
      .send({ name: "JobNest" })).status).toBe(201);
  });

  it("validates create and update requests and keeps project keys immutable", async () => {
    expect((await writeRequest("post", "/api/v1/projects")
      .send({ name: "!!" })).status).toBe(400);
    expect((await writeRequest("post", "/api/v1/projects")
      .send({ name: "Valid Name", description: "x".repeat(501) })).status).toBe(400);

    const project = seedProject({ name: "Original Name", key: "original-name" });
    const update = await writeRequest("patch", `/api/v1/projects/${project._id}`)
      .send({ name: "Renamed Project" });
    expect(update.status).toBe(200);
    expect(update.body.data.project).toMatchObject({
      name: "Renamed Project",
      key: "original-name",
    });

    expect((await writeRequest("patch", `/api/v1/projects/${project._id}`)
      .send({ key: "changed-key" })).status).toBe(400);
    expect((await writeRequest("patch", `/api/v1/projects/${project._id}`)
      .send({})).status).toBe(400);
  });

  it("lists only the authenticated owner's projects with environments", async () => {
    const owned = seedProject({ ownerId: ownerA });
    const foreign = seedProject({ ownerId: ownerB, key: "foreign" });
    seedEnvironments(owned._id);
    seedEnvironments(foreign._id);

    const response = await request(app)
      .get("/api/v1/projects")
      .set("Cookie", authCookie(ownerA));
    expect(response.status).toBe(200);
    expect(response.body.data.projects).toHaveLength(1);
    expect(response.body.data.projects[0].environments.map(({ key }) => key))
      .toEqual(["development", "staging", "production"]);
  });

  it("returns an empty list when the owner has no projects", async () => {
    const response = await request(app)
      .get("/api/v1/projects")
      .set("Cookie", authCookie(ownerA));
    expect(response.status).toBe(200);
    expect(response.body.data.projects).toEqual([]);
  });

  it("returns 404 for another owner's project and 400 for malformed IDs", async () => {
    const foreign = seedProject({ ownerId: ownerB });
    expect((await request(app)
      .get(`/api/v1/projects/${foreign._id}`)
      .set("Cookie", authCookie(ownerA))).status).toBe(404);
    expect((await request(app)
      .get("/api/v1/projects/not-an-object-id")
      .set("Cookie", authCookie(ownerA))).status).toBe(400);
  });

  it("deletes only an owned project and its environments transactionally", async () => {
    const owned = seedProject();
    const foreign = seedProject({ ownerId: ownerB, key: "foreign" });
    seedEnvironments(owned._id);
    seedEnvironments(foreign._id);

    const response = await writeRequest("delete", `/api/v1/projects/${owned._id}`);
    expect(response.status).toBe(204);
    expect(projects.has(owned._id.toString())).toBe(false);
    expect(environments).toHaveLength(3);
    expect(environments.every((environment) =>
      environment.projectId.toString() === foreign._id.toString(),
    )).toBe(true);
    expect(session.withTransaction).toHaveBeenCalledOnce();
  });

  it("returns environments only for an owned project in the default order", async () => {
    const owned = seedProject();
    const foreign = seedProject({ ownerId: ownerB, key: "foreign" });
    seedEnvironments(owned._id, ["production", "development", "staging"]);
    seedEnvironments(foreign._id);

    const response = await request(app)
      .get(`/api/v1/projects/${owned._id}/environments`)
      .set("Cookie", authCookie(ownerA));
    expect(response.status).toBe(200);
    expect(response.body.data.environments.map(({ key }) => key))
      .toEqual(["development", "staging", "production"]);
    expect((await request(app)
      .get(`/api/v1/projects/${foreign._id}/environments`)
      .set("Cookie", authCookie(ownerA))).status).toBe(404);
  });

  it("reports unsupported transactions without attempting partial writes", async () => {
    session.withTransaction.mockRejectedValueOnce(
      Object.assign(new Error("Transaction numbers are only allowed on a replica set"), {
        code: 20,
        codeName: "IllegalOperation",
      }),
    );

    const response = await writeRequest("post", "/api/v1/projects")
      .send({ name: "No Partial Writes" });
    expect(response.status).toBe(503);
    expect(response.body.error.message).toMatch(/replica set/i);
    expect(Project.create).not.toHaveBeenCalled();
    expect(Environment.insertMany).not.toHaveBeenCalled();
  });

  it("rolls back project creation if environment creation fails", async () => {
    failInsert = true;
    const response = await writeRequest("post", "/api/v1/projects")
      .send({ name: "Atomic Project" });

    expect(response.status).toBe(500);
    expect(projects.size).toBe(0);
    expect(environments).toHaveLength(0);
  });
});
