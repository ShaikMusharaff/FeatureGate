import { z } from "zod";

const flagName = z.string().trim().min(2).max(80);
const flagDescription = z.string().trim().max(500);
const flagKey = z.string().trim().min(2).max(64).regex(/^[a-z0-9]+(?:_[a-z0-9]+)*$/);

export const createFeatureFlagSchema = z.object({
  name: flagName,
  key: flagKey.optional(),
  description: flagDescription.optional().default(""),
}).strict();

export const updateFeatureFlagSchema = z.object({
  name: flagName.optional(),
  description: flagDescription.optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: "At least one feature flag field must be provided",
});

export const updateEnvironmentConfigurationSchema = z.object({
  enabled: z.boolean().optional(),
  rolloutPercentage: z.number().int().min(0).max(100).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: "At least one environment configuration field must be provided",
});
