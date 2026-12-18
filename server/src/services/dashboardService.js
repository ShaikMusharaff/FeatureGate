import ApiKey from "../models/ApiKey.js";
import AuditLog from "../models/AuditLog.js";
import Environment from "../models/Environment.js";
import FeatureFlag from "../models/FeatureFlag.js";
import Project from "../models/Project.js";

const DEFAULT_ENVIRONMENT_ORDER = ["development", "staging", "production"];

function toPlain(document) {
  return document?.toObject ? document.toObject() : document;
}

function serializeRecentLog(log) {
  return {
    id: String(log._id),
    projectId: String(log.projectId),
    action: log.action,
    resourceType: log.resourceType,
    resourceId: String(log.resourceId),
    resourceName: log.resourceName,
    resourceKey: log.resourceKey ?? null,
    environmentId: log.environmentId ? String(log.environmentId) : null,
    environmentName: log.environmentName ?? null,
    actorName: log.actorName,
    previousValue: log.previousValue ?? null,
    newValue: log.newValue ?? null,
    changedFields: Array.isArray(log.changedFields) ? log.changedFields : [],
    createdAt: log.createdAt,
  };
}

/**
 * Compute workspace-wide statistics and recent activity for the authenticated owner.
 */
export async function getWorkspaceSummary(ownerId) {
  const projects = await Project.find({ ownerId }).sort({ createdAt: -1 });
  const projectIds = projects.map((project) => project._id);

  if (projectIds.length === 0) {
    return {
      stats: {
        totalProjects: 0,
        totalFlags: 0,
        enabledConfigurations: 0,
        activeApiKeys: 0,
      },
      projects: [],
      recentLogs: [],
    };
  }

  const [environments, flags, activeApiKeys, recentLogs] = await Promise.all([
    Environment.find({ projectId: { $in: projectIds } }),
    FeatureFlag.find({ projectId: { $in: projectIds } })
      .select("_id projectId configurations")
      .lean(),
    ApiKey.countDocuments({ projectId: { $in: projectIds }, revokedAt: null }),
    AuditLog.find({ projectId: { $in: projectIds } })
      .sort({ createdAt: -1, _id: -1 })
      .limit(8)
      .lean(),
  ]);

  const environmentsByProject = new Map(projectIds.map((id) => [String(id), []]));
  for (const environment of environments) {
    environmentsByProject.get(String(environment.projectId))?.push(toPlain(environment));
  }
  for (const list of environmentsByProject.values()) {
    list.sort(
      (a, b) =>
        DEFAULT_ENVIRONMENT_ORDER.indexOf(a.key) -
        DEFAULT_ENVIRONMENT_ORDER.indexOf(b.key),
    );
  }

  const flagCountByProject = new Map();
  let enabledConfigurations = 0;

  for (const flag of flags) {
    const key = String(flag.projectId);
    flagCountByProject.set(key, (flagCountByProject.get(key) ?? 0) + 1);
    for (const configuration of flag.configurations ?? []) {
      if (configuration.enabled) {
        enabledConfigurations += 1;
      }
    }
  }

  const projectSummaries = projects.map((project) => {
    const plain = toPlain(project);
    const id = String(plain._id);
    return {
      ...plain,
      environments: environmentsByProject.get(id) ?? [],
      flagCount: flagCountByProject.get(id) ?? 0,
    };
  });

  return {
    stats: {
      totalProjects: projectSummaries.length,
      totalFlags: flags.length,
      enabledConfigurations,
      activeApiKeys,
    },
    projects: projectSummaries,
    recentLogs: recentLogs.map(serializeRecentLog),
  };
}
