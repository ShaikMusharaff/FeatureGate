export const AUDIT_ACTIONS = [
  ["", "All actions"],
  ["PROJECT_CREATED", "Project created"],
  ["PROJECT_UPDATED", "Project updated"],
  ["FLAG_CREATED", "Feature flag created"],
  ["FLAG_UPDATED", "Feature flag updated"],
  ["FLAG_CONFIGURATION_UPDATED", "Feature configuration updated"],
  ["FLAG_DELETED", "Feature flag deleted"],
  ["API_KEY_CREATED", "API key generated"],
  ["API_KEY_REVOKED", "API key revoked"],
];

export const AUDIT_RESOURCE_TYPES = [
  ["", "All resource types"],
  ["PROJECT", "Project"],
  ["FEATURE_FLAG", "Feature flag"],
  ["API_KEY", "API key"],
];

export function formatAuditActionLabel(log) {
  if (log.action === "FLAG_CONFIGURATION_UPDATED") {
    if (log.changedFields?.length === 1 && log.changedFields[0] === "enabled") {
      return log.newValue?.enabled ? "Feature enabled" : "Feature disabled";
    }
    if (log.changedFields?.length === 1 && log.changedFields[0] === "rolloutPercentage") {
      return "Rollout percentage updated";
    }
    return "Feature configuration updated";
  }
  return AUDIT_ACTIONS.find(([action]) => action === log.action)?.[1] ?? log.action;
}

export function formatAuditFieldLabel(field) {
  return (
    {
      enabled: "Enabled",
      rolloutPercentage: "Rollout",
      name: "Name",
      description: "Description",
      key: "Key",
      status: "Status",
      prefix: "Key prefix",
      revokedAt: "Revoked at",
      configurations: "Configurations",
      environments: "Environments",
    }[field] ?? field
  );
}

export function formatAuditValue(value, field) {
  if (value === null || value === undefined) return "—";
  if (field === "enabled") return value ? "Enabled" : "Disabled";
  if (field === "rolloutPercentage") return `${value}%`;
  if (field === "revokedAt" || field === "createdAt") return new Date(value).toLocaleString();
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}
