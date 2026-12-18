import mongoose from "mongoose";
import { AUDIT_ACTIONS, AUDIT_RESOURCE_TYPES } from "../constants/auditActions.js";
import AuditLog from "../models/AuditLog.js";

const ACTION_SHAPES = Object.freeze({
  [AUDIT_ACTIONS.PROJECT_CREATED]: {
    resourceType: AUDIT_RESOURCE_TYPES.PROJECT,
    fields: ["name", "key", "description", "environments"],
  },
  [AUDIT_ACTIONS.PROJECT_UPDATED]: {
    resourceType: AUDIT_RESOURCE_TYPES.PROJECT,
    fields: ["name", "description"],
  },
  [AUDIT_ACTIONS.FLAG_CREATED]: {
    resourceType: AUDIT_RESOURCE_TYPES.FEATURE_FLAG,
    fields: ["name", "key", "description", "configurations"],
  },
  [AUDIT_ACTIONS.FLAG_UPDATED]: {
    resourceType: AUDIT_RESOURCE_TYPES.FEATURE_FLAG,
    fields: ["name", "description"],
  },
  [AUDIT_ACTIONS.FLAG_CONFIGURATION_UPDATED]: {
    resourceType: AUDIT_RESOURCE_TYPES.FEATURE_FLAG,
    fields: ["enabled", "rolloutPercentage"],
  },
  [AUDIT_ACTIONS.FLAG_DELETED]: {
    resourceType: AUDIT_RESOURCE_TYPES.FEATURE_FLAG,
    fields: ["name", "key", "description", "configurations"],
  },
  [AUDIT_ACTIONS.API_KEY_CREATED]: {
    resourceType: AUDIT_RESOURCE_TYPES.API_KEY,
    fields: ["name", "prefix", "environmentId", "environmentName", "createdAt", "status"],
  },
  [AUDIT_ACTIONS.API_KEY_REVOKED]: {
    resourceType: AUDIT_RESOURCE_TYPES.API_KEY,
    fields: ["name", "prefix", "environmentId", "environmentName", "status", "revokedAt"],
  },
});

function safeSnapshot(value, allowedFields) {
  if (value === null || value === undefined) return null;
  if (typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError("Audit snapshots must be plain objects");
  }

  const snapshot = {};
  for (const field of allowedFields) {
    if (!Object.hasOwn(value, field)) continue;
    const item = value[field];
    if (field === "configurations" || field === "environments") {
      if (!Array.isArray(item)) throw new TypeError("Invalid audit snapshot list");
      snapshot[field] = item.map((entry) => {
        const safeEntry = {};
        const fields = field === "environments"
          ? ["id", "name", "key"]
          : ["environmentId", "environmentName", "enabled", "rolloutPercentage"];
        for (const key of fields) {
          if (Object.hasOwn(entry, key)) safeEntry[key] = entry[key];
        }
        return safeEntry;
      });
    } else {
      snapshot[field] = item;
    }
  }
  return snapshot;
}

function changedFields(previousValue, newValue) {
  const keys = new Set([
    ...Object.keys(previousValue ?? {}),
    ...Object.keys(newValue ?? {}),
  ]);
  return [...keys].filter((key) =>
    JSON.stringify(previousValue?.[key] ?? null) !== JSON.stringify(newValue?.[key] ?? null),
  );
}

export async function createAuditLog(event, session) {
  const shape = ACTION_SHAPES[event?.action];
  if (!shape || event.resourceType !== shape.resourceType) {
    throw new TypeError("Unsupported audit event");
  }
  if (!session || typeof session.withTransaction !== "function") {
    throw new TypeError("Audit events must be written inside a transaction");
  }
  if (!mongoose.isValidObjectId(event.projectId) ||
      !mongoose.isValidObjectId(event.actorId) ||
      !mongoose.isValidObjectId(event.resourceId) ||
      (event.environmentId && !mongoose.isValidObjectId(event.environmentId))) {
    throw new TypeError("Audit event contains an invalid resource identifier");
  }
  if (typeof event.actorName !== "string" || !event.actorName.trim() ||
      typeof event.resourceName !== "string" || !event.resourceName.trim()) {
    throw new TypeError("Audit event requires trusted actor and resource names");
  }

  const previousValue = safeSnapshot(event.previousValue, shape.fields);
  const newValue = safeSnapshot(event.newValue, shape.fields);
  const document = {
    projectId: event.projectId,
    environmentId: event.environmentId ?? null,
    actorId: event.actorId,
    actorName: event.actorName.trim().slice(0, 80),
    action: event.action,
    resourceType: event.resourceType,
    resourceId: event.resourceId,
    resourceName: event.resourceName.trim().slice(0, 120),
    resourceKey: event.resourceKey ?? null,
    environmentName: event.environmentName ?? null,
    previousValue,
    newValue,
    changedFields: changedFields(previousValue, newValue),
  };
  const [created] = await AuditLog.create([document], { session });
  return created;
}
