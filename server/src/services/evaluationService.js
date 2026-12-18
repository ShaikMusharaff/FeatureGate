import FeatureFlag from "../models/FeatureFlag.js";
import { getUserBucket } from "../utils/bucketing.js";

export function evaluateFlag(flag, context, userId) {
  if (!flag) {
    return { enabled: false, reason: "FLAG_NOT_FOUND", bucket: null, configuration: null };
  }

  const configuration = flag.configurations?.find(
    ({ environmentId }) => String(environmentId) === String(context.environmentId),
  );
  if (!configuration) {
    return { enabled: false, reason: "CONFIGURATION_NOT_FOUND", bucket: null, configuration: null };
  }

  if (typeof configuration.enabled !== "boolean" ||
      !Number.isInteger(configuration.rolloutPercentage) ||
      configuration.rolloutPercentage < 0 ||
      configuration.rolloutPercentage > 100) {
    const error = new Error("Stored feature configuration failed integrity validation");
    error.status = 500;
    throw error;
  }

  const configuredValues = {
    enabled: configuration.enabled,
    rolloutPercentage: configuration.rolloutPercentage,
  };
  if (!configuration.enabled) {
    return { enabled: false, reason: "FLAG_DISABLED", bucket: null, configuration: configuredValues };
  }
  if (configuration.rolloutPercentage === 0) {
    return { enabled: false, reason: "ZERO_ROLLOUT", bucket: null, configuration: configuredValues };
  }
  if (configuration.rolloutPercentage === 100) {
    return { enabled: true, reason: "FULL_ROLLOUT", bucket: null, configuration: configuredValues };
  }

  const bucket = getUserBucket(context.projectId, flag.key, userId);
  const enabled = bucket < configuration.rolloutPercentage;
  return {
    enabled,
    reason: enabled ? "INCLUDED_IN_ROLLOUT" : "EXCLUDED_FROM_ROLLOUT",
    bucket,
    configuration: configuredValues,
  };
}

export async function evaluateOne(context, flagKey, userId) {
  const flag = await FeatureFlag.findOne({
    projectId: context.projectId,
    key: flagKey,
  }).lean();
  return { flagKey, ...evaluateFlag(flag, context, userId) };
}

export async function evaluateMany(context, flagKeys, userId) {
  const flags = await FeatureFlag.find({
    projectId: context.projectId,
    key: { $in: flagKeys },
  }).lean();
  const flagsByKey = new Map(flags.map((flag) => [flag.key, flag]));
  const decisions = new Map(
    flagKeys.map((flagKey) => [
      flagKey,
      evaluateFlag(flagsByKey.get(flagKey), context, userId),
    ]),
  );
  return decisions;
}

export function buildEvaluationContext({ projectId, environmentId }) {
  return { projectId: String(projectId), environmentId: String(environmentId) };
}

export const evaluationReasons = Object.freeze([
  "FLAG_NOT_FOUND",
  "CONFIGURATION_NOT_FOUND",
  "FLAG_DISABLED",
  "ZERO_ROLLOUT",
  "FULL_ROLLOUT",
  "INCLUDED_IN_ROLLOUT",
  "EXCLUDED_FROM_ROLLOUT",
]);
