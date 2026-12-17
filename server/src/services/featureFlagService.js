import mongoose from "mongoose";
import Environment from "../models/Environment.js";
import FeatureFlag from "../models/FeatureFlag.js";
import Project from "../models/Project.js";

const ENVIRONMENT_ORDER = ["development", "staging", "production"];

export class FeatureFlagOperationError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "FeatureFlagOperationError";
    this.status = status;
  }
}

function toPlain(document) {
  return document?.toObject ? document.toObject() : document;
}

function keyFromName(name) {
  const key = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64)
    .replace(/_+$/g, "");

  if (!/^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(key) || key.length < 2 || key.length > 64) {
    throw new FeatureFlagOperationError(
      "The feature name cannot produce a valid key; provide a custom key",
      400,
    );
  }
  return key;
}

function isTransactionUnsupported(error) {
  return error?.code === 20 ||
    error?.codeName === "IllegalOperation" ||
    /transaction numbers are only allowed|does not support transactions/i.test(error?.message ?? "");
}

async function inTransaction(operation) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await operation(session);
    });
    return result;
  } catch (error) {
    if (isTransactionUnsupported(error)) {
      throw new FeatureFlagOperationError(
        "Feature flag creation requires a MongoDB replica set or sharded cluster with transaction support",
        503,
      );
    }
    if (error?.code === 11000) {
      throw new FeatureFlagOperationError("A feature flag with this key already exists in this project", 409);
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

async function ownedProject(ownerId, projectId, options = {}) {
  return Project.findOne({ _id: projectId, ownerId }, null, options);
}

export async function listProjectFlags(ownerId, projectId) {
  if (!await ownedProject(ownerId, projectId)) return null;
  const flags = await FeatureFlag.find({ projectId }).sort({ createdAt: -1 });
  return flags.map(toPlain);
}

export async function getProjectFlag(ownerId, projectId, flagId) {
  if (!await ownedProject(ownerId, projectId)) return null;
  const flag = await FeatureFlag.findOne({ _id: flagId, projectId });
  return flag ? toPlain(flag) : null;
}

export async function createProjectFlag(ownerId, projectId, values) {
  const key = values.key ?? keyFromName(values.name);

  return inTransaction(async (session) => {
    // This parent write serializes flag creation against project deletion.
    const project = await Project.findOneAndUpdate(
      { _id: projectId, ownerId },
      { $inc: { flagMutationVersion: 1 } },
      { new: true, session },
    );
    if (!project) return null;

    const environments = await Environment.find({ projectId }).session(session);
    environments.sort((a, b) => ENVIRONMENT_ORDER.indexOf(a.key) - ENVIRONMENT_ORDER.indexOf(b.key));
    if (
      environments.length !== ENVIRONMENT_ORDER.length ||
      environments.some((environment, index) => environment.key !== ENVIRONMENT_ORDER[index])
    ) {
      throw new FeatureFlagOperationError(
        "The project must have Development, Staging, and Production environments before creating flags",
        409,
      );
    }

    const [flag] = await FeatureFlag.create(
      [{
        projectId,
        name: values.name,
        key,
        description: values.description,
        configurations: environments.map(({ _id: environmentId }) => ({
          environmentId,
          enabled: false,
          rolloutPercentage: 0,
        })),
      }],
      { session },
    );
    return toPlain(flag);
  });
}

export async function updateProjectFlag(ownerId, projectId, flagId, updates) {
  if (!await ownedProject(ownerId, projectId)) return null;
  const flag = await FeatureFlag.findOneAndUpdate(
    { _id: flagId, projectId },
    { $set: updates },
    { new: true, runValidators: true },
  );
  return flag ? toPlain(flag) : null;
}

export async function deleteProjectFlag(ownerId, projectId, flagId) {
  if (!await ownedProject(ownerId, projectId)) return null;
  const flag = await FeatureFlag.findOneAndDelete({ _id: flagId, projectId });
  return Boolean(flag);
}

export async function updateProjectFlagEnvironment(
  ownerId,
  projectId,
  flagId,
  environmentId,
  updates,
) {
  if (!await ownedProject(ownerId, projectId)) return null;

  const environment = await Environment.exists({ _id: environmentId, projectId });
  if (!environment) return null;

  const flag = await FeatureFlag.findOneAndUpdate(
    {
      _id: flagId,
      projectId,
      "configurations.environmentId": environmentId,
    },
    {
      $set: Object.fromEntries(
        Object.entries(updates).map(([field, value]) => [
          `configurations.$[configuration].${field}`,
          value,
        ]),
      ),
    },
    {
      new: true,
      runValidators: true,
      arrayFilters: [{ "configuration.environmentId": environmentId }],
    },
  );

  return flag ? toPlain(flag) : null;
}

export function isValidFeatureFlagId(id) {
  return mongoose.isObjectIdOrHexString(id);
}
