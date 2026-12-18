import request from "supertest";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import app from "../app.js";
import { disconnectDatabase, getDatabaseStatus } from "../config/database.js";
import { errorHandler } from "../middleware/errorHandler.js";

vi.mock("../config/database.js", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    getDatabaseStatus: vi.fn(() => "disconnected"),
  };
});

afterEach(() => {
  vi.clearAllMocks();
});

afterAll(async () => {
  await disconnectDatabase();
});

describe("GET /api/health", () => {
  it("returns 200 with ok status and timestamp when MongoDB is connected", async () => {
    vi.mocked(getDatabaseStatus).mockReturnValueOnce("connected");

    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: "ok",
      database: "connected",
      timestamp: expect.any(String),
    });
    expect(Number.isNaN(Date.parse(response.body.timestamp))).toBe(false);
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
  });

  it("returns 503 with not_ready status and timestamp when MongoDB is disconnected", async () => {
    vi.mocked(getDatabaseStatus).mockReturnValueOnce("disconnected");

    const response = await request(app).get("/api/health");

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      status: "not_ready",
      database: "disconnected",
      timestamp: expect.any(String),
    });
    expect(Number.isNaN(Date.parse(response.body.timestamp))).toBe(false);
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
  });
});

describe("unknown routes and error handling", () => {
  it("returns a consistent JSON 404 response for unknown API routes", async () => {
    const response = await request(app).get("/api/unknown");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: {
        message: "Route not found: GET /api/unknown",
      },
    });
  });

  it("returns a consistent JSON 400 response for malformed JSON payloads", async () => {
    const response = await request(app)
      .post("/api/health")
      .set("Content-Type", "application/json")
      .send("{invalid-json");

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        message: expect.any(String),
      },
    });
  });

  it("returns a consistent JSON 403 response for disallowed CORS origins", async () => {
    const response = await request(app)
      .get("/api/health")
      .set("Origin", "https://disallowed.example.test");

    expect(response.status).toBe(403);
    expect(response.body).toEqual({
      error: {
        message: "Origin is not allowed by CORS",
      },
    });
  });

  it("formats unexpected errors consistently through errorHandler", () => {
    const json = vi.fn();
    const status = vi.fn(() => ({ json }));
    const res = { headersSent: false, status };

    errorHandler(new Error("Unexpected failure"), {}, res, vi.fn());

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith({
      error: {
        message: "Internal server error",
      },
    });
  });
});
