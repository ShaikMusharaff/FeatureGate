import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../app.js";
import { config } from "../config/env.js";
import User from "../models/User.js";

const usersById = new Map();

function buildQueryResult(user) {
  const select = async (fields = "") => {
    if (!user) return null;
    const includePassword = fields.includes("+passwordHash");
    const plain = user.toObject();
    if (!includePassword) {
      delete plain.passwordHash;
    }
    return {
      ...plain,
      _id: user._id,
    };
  };

  const promise = select("");
  promise.select = select;
  return promise;
}

beforeEach(() => {
  usersById.clear();

  vi.spyOn(User, "create").mockImplementation(async (doc) => {
    const instance = new User({
      ...doc,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const validationError = instance.validateSync();
    if (validationError) {
      throw validationError;
    }

    const duplicate = Array.from(usersById.values()).find(
      (existing) => existing.email === instance.email,
    );
    if (duplicate) {
      const error = new Error("Duplicate key");
      error.code = 11000;
      error.keyPattern = { email: 1 };
      throw error;
    }

    usersById.set(instance._id.toString(), instance);
    return instance;
  });

  vi.spyOn(User, "findOne").mockImplementation((query = {}) => {
    const found = Array.from(usersById.values()).find(
      (existing) => existing.email === query.email,
    );
    return buildQueryResult(found ?? null);
  });

  vi.spyOn(User, "findById").mockImplementation(async (id) => {
    const found = usersById.get(String(id));
    if (!found) return null;
    const plain = found.toObject();
    delete plain.passwordHash;
    return { ...plain, _id: found._id };
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

const developer = {
  name: "Test Developer",
  email: "developer@example.test",
  password: "correct-horse-42",
};
const allowedOrigin = "http://localhost:5173";

async function registerDeveloper(overrides = {}) {
  return request(app)
    .post("/api/v1/auth/register")
    .set("Origin", allowedOrigin)
    .send({ ...developer, ...overrides });
}

describe("developer authentication", () => {
  it("registers a developer and never returns or stores a plaintext password", async () => {
    const response = await registerDeveloper();

    expect(response.status).toBe(201);
    expect(response.body.data.user).toMatchObject({
      name: developer.name,
      email: developer.email,
    });
    expect(response.body.data.token).toBeUndefined();
    expect(response.body.data.user.passwordHash).toBeUndefined();
    const cookies = response.headers["set-cookie"];
    expect(cookies).toHaveLength(2);
    expect(cookies[0]).toMatch(/^featuregate_session=/);
    expect(cookies[0]).toMatch(/HttpOnly/i);
    expect(cookies[0]).toMatch(/Path=\//i);
    expect(cookies[0]).toMatch(/SameSite=Lax/i);
    expect(cookies[0]).toMatch(/Max-Age=/i);
    const cookieMaxAge = Number(cookies[0].match(/Max-Age=(\d+)/i)[1]);
    expect(cookieMaxAge).toBeGreaterThan(86000);
    expect(cookieMaxAge).toBeLessThanOrEqual(86400);
    expect(cookies[1]).toMatch(/^featuregate_csrf=/);
    expect(cookies[1]).not.toMatch(/HttpOnly/i);

    const stored = await User.findOne({ email: developer.email }).select("+passwordHash");
    expect(stored.passwordHash).not.toBe(developer.password);
  });

  it("normalizes email and rejects duplicate accounts", async () => {
    expect((await registerDeveloper()).status).toBe(201);

    const duplicate = await registerDeveloper({ email: "DEVELOPER@example.test" });
    expect(duplicate.status).toBe(409);
  });

  it("rejects malformed registration input", async () => {
    const invalidEmail = await registerDeveloper({ email: "not-an-email" });
    expect(invalidEmail.status).toBe(400);

    const response = await registerDeveloper({ password: "short" });
    expect(response.status).toBe(400);

    const oversizedUtf8Password = await registerDeveloper({
      password: "🙂".repeat(20),
    });
    expect(oversizedUtf8Password.status).toBe(400);
  });

  it("logs in with valid credentials and rejects an incorrect password", async () => {
    await registerDeveloper();

    const success = await request(app)
      .post("/api/v1/auth/login")
      .set("Origin", allowedOrigin)
      .send({ email: developer.email, password: developer.password });
    expect(success.status).toBe(200);
    expect(success.body.data.token).toBeUndefined();
    expect(success.headers["set-cookie"][0]).toMatch(/^featuregate_session=/);

    const failure = await request(app)
      .post("/api/v1/auth/login")
      .set("Origin", allowedOrigin)
      .send({ email: developer.email, password: "incorrect-password" });
    expect(failure.status).toBe(401);
    const unknownEmail = await request(app)
      .post("/api/v1/auth/login")
      .set("Origin", allowedOrigin)
      .send({ email: "missing@example.test", password: developer.password });
    expect(unknownEmail.status).toBe(401);
  });

  it("returns current user for a valid token and rejects missing or invalid tokens", async () => {
    const registration = await registerDeveloper();
    const authCookie = registration.headers["set-cookie"]
      .find((cookie) => cookie.startsWith("featuregate_session="))
      .split(";")[0];

    const success = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", authCookie);
    expect(success.status).toBe(200);
    expect(success.body.data.user.email).toBe(developer.email);
    expect(success.body.data.user.passwordHash).toBeUndefined();
    expect(success.headers["access-control-allow-credentials"]).toBe("true");

    expect((await request(app).get("/api/v1/auth/me")).status).toBe(401);
    expect((await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", "Bearer invalid.token.value")).status).toBe(401);
  });

  it("rejects expired tokens", async () => {
    const expiredToken = jwt.sign(
      {},
      config.JWT_SECRET,
      {
        subject: new mongoose.Types.ObjectId().toString(),
        expiresIn: -1,
        issuer: "featuregate",
        audience: "featuregate-management",
      },
    );

    const response = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", `featuregate_session=${expiredToken}`);
    expect(response.status).toBe(401);

    const wrongAlgorithm = jwt.sign(
      {},
      config.JWT_SECRET,
      {
        subject: new mongoose.Types.ObjectId().toString(),
        expiresIn: "1h",
        issuer: "featuregate",
        audience: "featuregate-management",
        algorithm: "HS384",
      },
    );
    const rejectedAlgorithm = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", `featuregate_session=${wrongAlgorithm}`);
    expect(rejectedAlgorithm.status).toBe(401);
  });

  it("rejects unknown fields in register and login payloads", async () => {
    const regResponse = await registerDeveloper({ role: "admin" });
    expect(regResponse.status).toBe(400);

    const loginResponse = await request(app)
      .post("/api/v1/auth/login")
      .set("Origin", allowedOrigin)
      .send({ email: developer.email, password: developer.password, extra: true });
    expect(loginResponse.status).toBe(400);
  });

  it("rejects malformed Authorization headers and tokens for deleted users", async () => {
    const badScheme = await request(app)
      .get("/api/v1/auth/me")
      .set("Origin", allowedOrigin)
      .set("Authorization", "Token abc.def.ghi");
    expect(badScheme.status).toBe(401);

    const missingUserToken = jwt.sign(
      {},
      config.JWT_SECRET,
      {
        subject: new mongoose.Types.ObjectId().toString(),
        expiresIn: "1h",
        issuer: "featuregate",
        audience: "featuregate-management",
      },
    );

    const missingUserRes = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", `featuregate_session=${missingUserToken}`);
    expect(missingUserRes.status).toBe(401);
  });

  it("rejects untrusted origins and missing or mismatched CSRF tokens on logout", async () => {
    const blocked = await request(app)
      .post("/api/v1/auth/login")
      .set("Origin", "https://attacker.example")
      .send({ email: developer.email, password: developer.password });
    expect(blocked.status).toBe(403);

    const registration = await registerDeveloper();
    const authCookie = registration.headers["set-cookie"]
      .find((cookie) => cookie.startsWith("featuregate_session="))
      .split(";")[0];
    const csrfCookie = registration.headers["set-cookie"]
      .find((cookie) => cookie.startsWith("featuregate_csrf="))
      .split(";")[0];
    const csrfValue = csrfCookie.split("=")[1];

    const missingCsrf = await request(app)
      .post("/api/v1/auth/logout")
      .set("Origin", allowedOrigin)
      .set("Cookie", `${authCookie}; ${csrfCookie}`);
    expect(missingCsrf.status).toBe(403);

    const mismatch = await request(app)
      .post("/api/v1/auth/logout")
      .set("Origin", allowedOrigin)
      .set("Cookie", `${authCookie}; ${csrfCookie}`)
      .set("X-CSRF-Token", "wrong-token");
    expect(mismatch.status).toBe(403);

    const logout = await request(app)
      .post("/api/v1/auth/logout")
      .set("Origin", allowedOrigin)
      .set("Cookie", `${authCookie}; ${csrfCookie}`)
      .set("X-CSRF-Token", csrfValue);
    expect(logout.status).toBe(200);
    expect(logout.headers["set-cookie"].some((cookie) =>
      cookie.startsWith("featuregate_session=;") && /Expires=/i.test(cookie),
    )).toBe(true);
  });
});
