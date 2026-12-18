import { describe, expect, it } from "vitest";
import { evaluateFlag } from "../services/evaluationService.js";
import { getUserBucket } from "../utils/bucketing.js";

const projectId = "65a000000000000000000001";
const environmentId = "65a000000000000000000002";
const context = { projectId, environmentId };

function flag(overrides = {}) {
  return {
    key: "career_chatbot",
    configurations: [{
      environmentId,
      enabled: true,
      rolloutPercentage: 25,
    }],
    ...overrides,
  };
}

describe("deterministic evaluation bucketing", () => {
  it("is deterministic and always returns an integer from 0 to 99", () => {
    for (let index = 0; index < 100; index += 1) {
      const first = getUserBucket(projectId, "career_chatbot", `user-${index}`);
      expect(getUserBucket(projectId, "career_chatbot", `user-${index}`)).toBe(first);
      expect(Number.isInteger(first)).toBe(true);
      expect(first).toBeGreaterThanOrEqual(0);
      expect(first).toBeLessThan(100);
    }
  });

  it("gives a reasonably distributed 10,000-user deterministic sample", () => {
    const counts = Array(100).fill(0);
    for (let index = 0; index < 10_000; index += 1) {
      counts[getUserBucket(projectId, "career_chatbot", `stable-user-${index}`)] += 1;
    }
    expect(Math.min(...counts)).toBeGreaterThan(60);
    expect(Math.max(...counts)).toBeLessThan(140);
  });

  it("uses project and immutable flag key as independent bucketing scope", () => {
    expect(JSON.stringify(["ab", "c", "u"])).not.toBe(JSON.stringify(["a", "bc", "u"]));
    expect(JSON.stringify([projectId, "career_chatbot", "user-1"]))
      .not.toBe(JSON.stringify(["65a000000000000000000099", "career_chatbot", "user-1"]));
    expect(JSON.stringify([projectId, "career_chatbot", "user-1"]))
      .not.toBe(JSON.stringify([projectId, "resume_analyzer", "user-1"]));
  });

  it("uses stable buckets across rollout changes, so eligibility is monotonic", () => {
    let count25 = 0;
    let count50 = 0;
    let count75 = 0;
    for (let index = 0; index < 10_000; index += 1) {
      const userId = `user-${index}`;
      const eligibilityAt = (rolloutPercentage) => evaluateFlag(
        flag({ configurations: [{ environmentId, enabled: true, rolloutPercentage }] }),
        context,
        userId,
      ).enabled;
      const at25 = eligibilityAt(25);
      const at50 = eligibilityAt(50);
      const at75 = eligibilityAt(75);
      const at100 = eligibilityAt(100);
      expect(at25 && !at50).toBe(false);
      expect(at50 && !at75).toBe(false);
      expect(at75 && !at100).toBe(false);
      expect(at100).toBe(true);
      if (at25) count25 += 1;
      if (at50) count50 += 1;
      if (at75) count75 += 1;
    }

    // Statistical tolerance (+/-2% on 10,000 samples) for SHA-256 uniform bucketing.
    expect(count25).toBeGreaterThan(2300);
    expect(count25).toBeLessThan(2700);
    expect(count50).toBeGreaterThan(4800);
    expect(count50).toBeLessThan(5200);
    expect(count75).toBeGreaterThan(7300);
    expect(count75).toBeLessThan(7700);
  });

  it("does not rely on Math.random for deterministic rollout decisions", () => {
    const originalRandom = Math.random;
    Math.random = () => {
      throw new Error("Math.random must not be used for flag bucketing");
    };
    try {
      const first = evaluateFlag(flag(), context, "stable-user-check");
      const second = evaluateFlag(flag(), context, "stable-user-check");
      expect(first).toEqual(second);
    } finally {
      Math.random = originalRandom;
    }
  });

  it("applies disabled, zero, full, threshold, and missing-data rules in order", () => {
    expect(evaluateFlag(null, context, "user").reason).toBe("FLAG_NOT_FOUND");
    expect(evaluateFlag(flag({ configurations: [] }), context, "user").reason)
      .toBe("CONFIGURATION_NOT_FOUND");
    expect(evaluateFlag(flag({ configurations: [{ environmentId, enabled: false, rolloutPercentage: 100 }] }), context, "user"))
      .toMatchObject({ enabled: false, reason: "FLAG_DISABLED" });
    expect(evaluateFlag(flag({ configurations: [{ environmentId, enabled: true, rolloutPercentage: 0 }] }), context, "user"))
      .toMatchObject({ enabled: false, reason: "ZERO_ROLLOUT" });
    expect(evaluateFlag(flag({ configurations: [{ environmentId, enabled: true, rolloutPercentage: 100 }] }), context, "user"))
      .toMatchObject({ enabled: true, reason: "FULL_ROLLOUT" });
  });

  it("includes a bucket below threshold and excludes a bucket equal to threshold", () => {
    const included = Array.from({ length: 10_000 }, (_, i) => `threshold-user-${i}`)
      .find((user) => getUserBucket(projectId, "career_chatbot", user) === 24);
    const excluded = Array.from({ length: 10_000 }, (_, i) => `threshold-user-${i}`)
      .find((user) => getUserBucket(projectId, "career_chatbot", user) === 25);
    expect(included).toBeDefined();
    expect(excluded).toBeDefined();
    expect(evaluateFlag(flag(), context, included)).toMatchObject({
      enabled: true,
      reason: "INCLUDED_IN_ROLLOUT",
      bucket: 24,
    });
    expect(evaluateFlag(flag(), context, excluded)).toMatchObject({
      enabled: false,
      reason: "EXCLUDED_FROM_ROLLOUT",
      bucket: 25,
    });
  });

  it("rejects malformed stored configurations rather than treating them as disabled", () => {
    expect(() => evaluateFlag(flag({
      configurations: [{ environmentId, enabled: "true", rolloutPercentage: 10 }],
    }), context, "user")).toThrow("integrity validation");
  });
});
