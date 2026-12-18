import AuditLog from "../models/AuditLog.js";
import Environment from "../models/Environment.js";
import Project from "../models/Project.js";

function serializeAuditLog(log) {
  return {
    id: String(log._id),
    action: log.action,
    resourceType: log.resourceType,
    resourceId: String(log.resourceId),
    resourceName: log.resourceName,
    resourceKey: log.resourceKey,
    environmentId: log.environmentId ? String(log.environmentId) : null,
    environmentName: log.environmentName,
    actorName: log.actorName,
    previousValue: log.previousValue,
    newValue: log.newValue,
    changedFields: log.changedFields,
    createdAt: log.createdAt,
  };
}

export async function listOwnedAuditLogs(ownerId, projectId, filters) {
  const project = await Project.exists({ _id: projectId, ownerId });
  if (!project) return null;
  if (filters.environmentId) {
    const environment = await Environment.exists({
      _id: filters.environmentId,
      projectId,
    });
    if (!environment) return { invalidEnvironment: true };
  }

  const query = { projectId };
  if (filters.environmentId) query.environmentId = filters.environmentId;
  if (filters.action) query.action = filters.action;
  if (filters.resourceType) query.resourceType = filters.resourceType;
  if (filters.resourceId) query.resourceId = filters.resourceId;
  if (filters.startDate || filters.endDate) {
    query.createdAt = {};
    if (filters.startDate) query.createdAt.$gte = new Date(filters.startDate);
    if (filters.endDate) query.createdAt.$lte = new Date(filters.endDate);
  }

  const skip = (filters.page - 1) * filters.limit;
  const [logs, total] = await Promise.all([
    AuditLog.find(query)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(filters.limit)
      .lean(),
    AuditLog.countDocuments(query),
  ]);
  return {
    logs: logs.map(serializeAuditLog),
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.ceil(total / filters.limit),
    },
  };
}
