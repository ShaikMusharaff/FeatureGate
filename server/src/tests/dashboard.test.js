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

function authCookie(ownerId = ownerA) {
  const token = jwt.sign({}, config.JWT_SECRET, {
    subject: ownerId,
    expiresIn: "1h",
    issuer: "featuregate",
    audience: "featuregate-management",
    algorithm: "HS256",
  });
  return `featuregate_session=${token}`;
}

function doc(values) {
  return {
    ...values,
    toObject() {
      return { ...values };
    },
  };
}

let projectsData = [];
let environmentsData = [];
let flagsData = [];
let activeKeyCount = 0;
let logsData = [];

beforeEach(() => {
  projectsData = [];
  environmentsData = [];
  flagsData = [];
  activeKeyCount = 0;
  logsData = [];

  vi.spyOn(User, "findById").mockImplementation(async (id) => ({
    _id: new mongoose.Types.ObjectId(String(id)),
    name: "Developer",
    email: "developer@example.test",
    createdAt: new Date(),
  }));

  vi.spyOn(Project, "find").mockImplementation((filter) => ({
    sort: vi.fn(async () =>
      projectsData.filter((project) => String(project.ownerId) === String(filter.ownerId)),
    ),
  }));

  vi.spyOn(Environment, "find").mockImplementation(async (filter) => {
    const ids = new Set((filter.projectId?.$in ?? []).map(String));
    return environmentsData.filter((environment) => ids.has(String(environment.projectId)));
  });

  vi.spyOn(FeatureFlag, "find").mockImplementation((filter) => {
    const ids = new Set((filter.projectId?.$in ?? []).map(String));
    const selected = flagsData.filter((flag) => ids.has(String(flag.projectId)));
    return {
      select: vi.fn().mockReturnThis(),
      lean: vi.fn(async () => selected),
    };
  });

  vi.spyOn(ApiKey, "countDocuments").mockImplementation(async () => activeKeyCount);

  vi.spyOn(AuditLog, "find").mockImplementation((filter) => {
    const ids = new Set((filter.projectId?.$in ?? []).map(String));
    const selected = logsData.filter((log) => ids.has(String(log.projectId)));
    return {
      sort: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      lean: vi.fn(async () => selected),
    };
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("GET /api/v1/dashboard/summary", () => {
  it("requires developer authentication and ignores API keys", async () => {
    expect((await request(app).get("/api/v1/dashboard/summary")).status).toBe(401);
    expect((await request(app)
      .get("/api/v1/dashboard/summary")
      .set("Authorization", "Bearer fg_live_abc")).status).toBe(401);
  });

  it("returns empty summary without extra queries when the developer owns no projects", async () => {
    const response = await request(app)
      .get("/api/v1/dashboard/summary")
      .set("Cookie", authCookie(ownerA));

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({
      stats: {
        totalProjects: 0,
        totalFlags: 0,
        enabledConfigurations: 0,
        activeApiKeys: 0,
      },
      projects: [],
      recentLogs: [],
    });
    expect(FeatureFlag.find).not.toHaveBeenCalled();
    expect(ApiKey.countDocuments).not.toHaveBeenCalled();
  });

  it("aggregates owner-scoped projects, flags, enabled configurations, active keys, and recent logs", async () => {
    const projectA1 = new mongoose.Types.ObjectId();
    const projectB1 = new mongoose.Types.ObjectId();
    const devId = new mongoose.Types.ObjectId();
    const prodId = new mongoose.Types.ObjectId();

    projectsData = [
      doc({
        _id: projectA1,
        ownerId: ownerA,
        name: "JobNest",
        key: "jobnest",
        description: "Recruitment",
        createdAt: new Date(),
      }),
      doc({
        _id: projectB1,
        ownerId: ownerB,
        name: "Foreign",
        key: "foreign",
        description: "",
        createdAt: new Date(),
      }),
    ];

    environmentsData = [
      doc({ _id: prodId, projectId: projectA1, name: "Production", key: "production" }),
      doc({ _id: devId, projectId: projectA1, name: "Development", key: "development" }),
    ];

    flagsData = [
      {
        _id: new mongoose.Types.ObjectId(),
        projectId: projectA1,
        configurations: [
          { environmentId: devId, enabled: true, rolloutPercentage: 100 },
          { environmentId: prodId, enabled: true, rolloutPercentage: 25 },
        ],
      },
      {
        _id: new mongoose.Types.ObjectId(),
        projectId: projectB1,
        configurations: [
          { environmentId: new mongoose.Types.ObjectId(), enabled: true, rolloutPercentage: 100 },
        ],
      },
    ];
    activeKeyCount = 2;
    logsData = [
      {
        _id: new mongoose.Types.ObjectId(),
        projectId: projectA1,
        action: "FLAG_CONFIGURATION_UPDATED",
        resourceType: "FEATURE_FLAG",
        resourceId: flagsData[0]._id,
        resourceName: "AI Chatbot",
        resourceKey: "ai_chatbot",
        environmentId: prodId,
        environmentName: "Production",
        actorName: "Developer",
        previousValue: { enabled: false },
        newValue: { enabled: true },
        changedFields: ["enabled"],
        createdAt: new Date(),
      },
    ];

    const response = await request(app)
      .get("/api/v1/dashboard/summary")
      .set("Cookie", authCookie(ownerA));

    expect(response.status).toBe(200);
    expect(response.body.data.stats).toEqual({
      totalProjects: 1,
      totalFlags: 1,
      enabledConfigurations: 2,
      activeApiKeys: 2,
    });
    expect(response.body.data.projects).toHaveLength(1);
    expect(response.body.data.projects[0].flagCount).toBe(1);
    expect(response.body.data.projects[0].environments.map(({ key }) => key)).toEqual([
      "development",
      "production",
    ]);
    expect(response.body.data.recentLogs).toHaveLength(1);
  });
});
