import mongoose from "mongoose";
import { AUDIT_ACTIONS, AUDIT_RESOURCE_TYPES } from "../constants/auditActions.js";
import ApiKey from "../models/ApiKey.js";
import Environment from "../models/Environment.js";
import Project from "../models/Project.js";
import { getApiKeyPrefix, generateApiKey, hashApiKey } from "../utils/apiKey.js";
import { createAuditLog } from "./auditService.js";

export class ApiKeyOperationError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiKeyOperationError";
    this.status = status;
  }
}

function isUnsupportedTransaction(error) {
  return error?.code === 20 ||
    error?.codeName === "IllegalOperation" ||
    /transaction numbers are only allowed|does not support transactions/i.test(error?.message ?? "");
}

function serializeApiKey(apiKey) {
  return {
    id: String(apiKey._id),
    name: apiKey.name,
    prefix: apiKey.prefix,
    projectId: String(apiKey.projectId),
    environmentId: String(apiKey.environmentId),
    createdAt: apiKey.createdAt,
    revokedAt: apiKey.revokedAt ?? null,
    status: apiKey.revokedAt ? "revoked" : "active",
  };
}

async function ownedEnvironment(ownerId, projectId, environmentId, options = {}) {
  const project = await Project.findOne({ _id: projectId, ownerId }, null, options);
  if (!project) return null;

  const environment = await Environment.findOne({ _id: environmentId, projectId }, null, options);
  return environment ? { project, environment } : null;
}

export async function createEnvironmentApiKey(ownerId, projectId, environmentId, name, actorName) {
  const session = await mongoose.startSession();
  const plaintext = generateApiKey();
  try {
    let created;
    await session.withTransaction(async () => {
      // The parent write coordinates key creation with transactional project deletion.
      const project = await Project.findOneAndUpdate(
        { _id: projectId, ownerId },
        { $inc: { apiKeyMutationVersion: 1 } },
        { new: true, session },
      );
      if (!project) return;

      const environment = await Environment.findOne({
        _id: environmentId,
        projectId,
      }).session(session);
      if (!environment) {
        throw new ApiKeyOperationError("Project or environment not found", 404);
      }

      const [apiKey] = await ApiKey.create(
        [{
          projectId,
          environmentId,
          name,
          keyHash: hashApiKey(plaintext),
          prefix: getApiKeyPrefix(plaintext),
          createdBy: ownerId,
        }],
        { session },
      );
      await createAuditLog({
        projectId,
        environmentId,
        actorId: ownerId,
        actorName,
        action: AUDIT_ACTIONS.API_KEY_CREATED,
        resourceType: AUDIT_RESOURCE_TYPES.API_KEY,
        resourceId: apiKey._id,
        resourceName: apiKey.name,
        environmentName: environment.name,
        previousValue: null,
        newValue: {
          name: apiKey.name,
          prefix: apiKey.prefix,
          environmentId: String(environment._id),
          environmentName: environment.name,
          createdAt: apiKey.createdAt,
          status: "active",
        },
      }, session);
      created = apiKey;
    });

    return created
      ? { ...serializeApiKey(created), apiKey: plaintext }
      : null;
  } catch (error) {
    if (isUnsupportedTransaction(error)) {
      throw new ApiKeyOperationError(
        "API key creation requires MongoDB transaction support",
        503,
      );
    }
    if (error?.code === 11000) {
      throw new ApiKeyOperationError("Unable to create API key; please retry", 503);
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

export async function listEnvironmentApiKeys(ownerId, projectId, environmentId) {
  if (!await ownedEnvironment(ownerId, projectId, environmentId)) return null;
  const keys = await ApiKey.find({ projectId, environmentId })
    .sort({ createdAt: -1 })
    .select("_id name prefix projectId environmentId createdAt revokedAt");
  return keys.map(serializeApiKey);
}

export async function revokeEnvironmentApiKey(ownerId, projectId, environmentId, keyId, actorName) {
  const session = await mongoose.startSession();
  try {
    let result = false;
    await session.withTransaction(async () => {
      const owned = await ownedEnvironment(ownerId, projectId, environmentId, { session });
      if (!owned) return;
      const previous = await ApiKey.findOne(
        { _id: keyId, projectId, environmentId },
        null,
        { session },
      );
      if (!previous) return;
      if (previous.revokedAt) {
        result = true;
        return;
      }

      const revokedAt = new Date();
      const key = await ApiKey.findOneAndUpdate(
        { _id: keyId, projectId, environmentId, revokedAt: null },
        { $set: { revokedAt } },
        { new: true, session },
      );
      if (!key) return;
      await createAuditLog({
        projectId,
        environmentId,
        actorId: ownerId,
        actorName,
        action: AUDIT_ACTIONS.API_KEY_REVOKED,
        resourceType: AUDIT_RESOURCE_TYPES.API_KEY,
        resourceId: key._id,
        resourceName: key.name,
        environmentName: owned.environment.name,
        previousValue: {
          name: previous.name,
          prefix: previous.prefix,
          environmentId: String(environmentId),
          environmentName: owned.environment.name,
          status: "active",
          revokedAt: null,
        },
        newValue: {
          name: key.name,
          prefix: key.prefix,
          environmentId: String(environmentId),
          environmentName: owned.environment.name,
          status: "revoked",
          revokedAt,
        },
      }, session);
      result = true;
    });
    return result;
  } catch (error) {
    if (isUnsupportedTransaction(error)) {
      throw new ApiKeyOperationError(
        "API key revocation requires MongoDB transaction support",
        503,
      );
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

export async function authenticateApiKey(plaintext) {
  const keyHash = hashApiKey(plaintext);
  const apiKey = await ApiKey.findOne({ keyHash, revokedAt: null })
    .select("+keyHash")
    .lean();
  if (!apiKey) return null;

  const [project, environment] = await Promise.all([
    Project.exists({ _id: apiKey.projectId }),
    Environment.exists({ _id: apiKey.environmentId, projectId: apiKey.projectId }),
  ]);
  if (!project || !environment) return null;

  return {
    projectId: String(apiKey.projectId),
    environmentId: String(apiKey.environmentId),
    apiKeyId: String(apiKey._id),
  };
}

export async function getOwnedEvaluationContext(ownerId, projectId, environmentId) {
  const found = await ownedEnvironment(ownerId, projectId, environmentId);
  return found ? { projectId: String(projectId), environmentId: String(environmentId) } : null;
}

export function isValidApiResourceId(id) {
  return mongoose.isObjectIdOrHexString(id);
}

export function serializeApiKeyMetadata(apiKey) {
  return serializeApiKey(apiKey);
}
