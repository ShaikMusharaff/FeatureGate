import mongoose from "mongoose";
import { AUDIT_ACTIONS, AUDIT_RESOURCE_TYPES } from "../constants/auditActions.js";
import Environment from "../models/Environment.js";
import FeatureFlag from "../models/FeatureFlag.js";
import Project from "../models/Project.js";
import { createAuditLog } from "./auditService.js";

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
        "Feature flag changes require a MongoDB replica set or sharded cluster with transaction support",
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

export async function createProjectFlag(ownerId, projectId, values, actorName) {
  const key = values.key ?? keyFromName(values.name);

  return inTransaction(async (session) => {
    // This parent write serializes flag creation against project deletion.
    const project = await Project.findOneAndUpdate(
      { _id: projectId, ownerId },
      { $inc: { flagMutationVersion: 1 } },
      { new: true, session },
    );
    if (!project) return null;

    const environments = await Environment.find({ projectId }, null, { session });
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
    await createAuditLog({
      projectId,
      actorId: ownerId,
      actorName,
      action: AUDIT_ACTIONS.FLAG_CREATED,
      resourceType: AUDIT_RESOURCE_TYPES.FEATURE_FLAG,
      resourceId: flag._id,
      resourceName: flag.name,
      resourceKey: flag.key,
      previousValue: null,
      newValue: {
        name: flag.name,
        key: flag.key,
        description: flag.description,
        configurations: flag.configurations.map((configuration) => {
          const environment = environments.find(
            ({ _id }) => String(_id) === String(configuration.environmentId),
          );
          return {
            environmentId: String(configuration.environmentId),
            environmentName: environment.name,
            enabled: configuration.enabled,
            rolloutPercentage: configuration.rolloutPercentage,
          };
        }),
      },
    }, session);
    return toPlain(flag);
  });
}

export async function updateProjectFlag(ownerId, projectId, flagId, updates, actorName) {
  return inTransaction(async (session) => {
    if (!await ownedProject(ownerId, projectId, { session })) return null;
    const previous = await FeatureFlag.findOne({ _id: flagId, projectId }, null, { session });
    if (!previous) return null;
    const changed = Object.fromEntries(
      Object.entries(updates).filter(([field, value]) => previous[field] !== value),
    );
    if (Object.keys(changed).length === 0) return toPlain(previous);
    const previousValue = Object.fromEntries(
      Object.keys(changed).map((field) => [field, previous[field]]),
    );

    const flag = await FeatureFlag.findOneAndUpdate(
      { _id: flagId, projectId },
      { $set: changed },
      { new: true, runValidators: true, session },
    );
    if (!flag) return null;
    await createAuditLog({
      projectId,
      actorId: ownerId,
      actorName,
      action: AUDIT_ACTIONS.FLAG_UPDATED,
      resourceType: AUDIT_RESOURCE_TYPES.FEATURE_FLAG,
      resourceId: flag._id,
      resourceName: flag.name,
      resourceKey: flag.key,
      previousValue,
      newValue: Object.fromEntries(Object.keys(changed).map((field) => [field, flag[field]])),
    }, session);
    return toPlain(flag);
  });
}

export async function deleteProjectFlag(ownerId, projectId, flagId, actorName) {
  return inTransaction(async (session) => {
    if (!await ownedProject(ownerId, projectId, { session })) return null;
    const flag = await FeatureFlag.findOne({ _id: flagId, projectId }, null, { session });
    if (!flag) return false;
    const environments = await Environment.find({ projectId }, null, { session });
    await createAuditLog({
      projectId,
      actorId: ownerId,
      actorName,
      action: AUDIT_ACTIONS.FLAG_DELETED,
      resourceType: AUDIT_RESOURCE_TYPES.FEATURE_FLAG,
      resourceId: flag._id,
      resourceName: flag.name,
      resourceKey: flag.key,
      previousValue: {
        name: flag.name,
        key: flag.key,
        description: flag.description,
        configurations: flag.configurations.map((configuration) => ({
          environmentId: String(configuration.environmentId),
          environmentName: environments.find(
            ({ _id }) => String(_id) === String(configuration.environmentId),
          )?.name ?? "Unknown",
          enabled: configuration.enabled,
          rolloutPercentage: configuration.rolloutPercentage,
        })),
      },
      newValue: null,
    }, session);
    await FeatureFlag.findOneAndDelete({ _id: flagId, projectId }, { session });
    return true;
  });
}

export async function updateProjectFlagEnvironment(
  ownerId,
  projectId,
  flagId,
  environmentId,
  updates,
  actorName,
) {
  return inTransaction(async (session) => {
    if (!await ownedProject(ownerId, projectId, { session })) return null;
    const environment = await Environment.findOne({ _id: environmentId, projectId }, null, { session });
    if (!environment) return null;
    const previous = await FeatureFlag.findOne({
      _id: flagId,
      projectId,
      "configurations.environmentId": environmentId,
    }, null, { session });
    if (!previous) return null;

    const previousConfiguration = previous.configurations.find(
      ({ environmentId: currentId }) => String(currentId) === String(environmentId),
    );
    const changed = Object.fromEntries(
      Object.entries(updates).filter(([field, value]) => previousConfiguration[field] !== value),
    );
    if (Object.keys(changed).length === 0) return toPlain(previous);
    const previousValue = Object.fromEntries(
      Object.keys(changed).map((field) => [field, previousConfiguration[field]]),
    );

    const flag = await FeatureFlag.findOneAndUpdate(
      {
        _id: flagId,
        projectId,
        "configurations.environmentId": environmentId,
      },
      {
        $set: Object.fromEntries(
          Object.entries(changed).map(([field, value]) => [
            `configurations.$[configuration].${field}`,
            value,
          ]),
        ),
      },
      {
        new: true,
        runValidators: true,
        arrayFilters: [{ "configuration.environmentId": environmentId }],
        session,
      },
    );
    if (!flag) return null;
    const nextConfiguration = flag.configurations.find(
      ({ environmentId: currentId }) => String(currentId) === String(environmentId),
    );
    const newValue = Object.fromEntries(
      Object.keys(changed).map((field) => [field, nextConfiguration[field]]),
    );
    await createAuditLog({
      projectId,
      environmentId,
      actorId: ownerId,
      actorName,
      action: AUDIT_ACTIONS.FLAG_CONFIGURATION_UPDATED,
      resourceType: AUDIT_RESOURCE_TYPES.FEATURE_FLAG,
      resourceId: flag._id,
      resourceName: flag.name,
      resourceKey: flag.key,
      environmentName: environment.name,
      previousValue,
      newValue,
      changedFields: Object.keys(changed),
    }, session);
    return toPlain(flag);
  });
}

export function isValidFeatureFlagId(id) {
  return mongoose.isObjectIdOrHexString(id);
}
