import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import app from "../app.js";
import { disconnectDatabase } from "../config/database.js";

afterAll(async () => {
  await disconnectDatabase();
});

describe("GET /api/health", () => {
  it("reports the API as not ready while MongoDB is disconnected", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      status: "not_ready",
      database: "disconnected",
    });
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
  });
});

describe("unknown routes", () => {
  it("returns a JSON 404 response", async () => {
    const response = await request(app).get("/api/unknown");

    expect(response.status).toBe(404);
    expect(response.body.error.message).toMatch(/Route not found/);
  });
});
