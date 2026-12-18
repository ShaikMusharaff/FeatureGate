import { AUDIT_ACTIONS, AUDIT_RESOURCE_TYPES } from "../constants/auditActions.js";
import AuditLog from "../models/AuditLog.js";
import Environment from "../models/Environment.js";
import FeatureFlag from "../models/FeatureFlag.js";
import ApiKey from "../models/ApiKey.js";
import Project from "../models/Project.js";
import {
  DEFAULT_ENVIRONMENTS,
  isValidObjectIdHex,
  sortEnvironments,
  toPlain,
} from "../utils/modelHelpers.js";
import { runInTransaction } from "../utils/transaction.js";
import { createAuditLog } from "./auditService.js";

export class ProjectOperationError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ProjectOperationError";
    this.status = status;
  }
}

function projectKeyFromName(name) {
  const key = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (!key) {
    throw new ProjectOperationError(
      "Project name must include letters or numbers to generate a project key",
      400,
    );
  }

  return key;
}

async function withTransaction(operation) {
  return runInTransaction(operation, {
    ErrorClass: ProjectOperationError,
    unsupportedMessage:
      "Project and environment changes require a MongoDB replica set or sharded cluster with transaction support",
    onDuplicateKey: () => new ProjectOperationError("A project with this key already exists", 409),
  });
}

async function getEnvironmentsByProjectIds(projectIds) {
  if (projectIds.length === 0) return new Map();

  const environments = sortEnvironments(
    await Environment.find({
      projectId: { $in: projectIds },
    }),
  );

  const grouped = new Map(projectIds.map((id) => [id.toString(), []]));
  for (const environment of environments) {
    const projectId = environment.projectId.toString();
    grouped.get(projectId)?.push(toPlain(environment));
  }
  return grouped;
}

export async function createProject({ ownerId, actorName, name, description }) {
  const key = projectKeyFromName(name);

  return withTransaction(async (session) => {
    const [project] = await Project.create(
      [{ ownerId, name, key, description }],
      { session },
    );
    const environments = await Environment.insertMany(
      DEFAULT_ENVIRONMENTS.map((environment) => ({
        ...environment,
        projectId: project._id,
      })),
      { session, ordered: true },
    );

    await createAuditLog({
      projectId: project._id,
      actorId: ownerId,
      actorName,
      action: AUDIT_ACTIONS.PROJECT_CREATED,
      resourceType: AUDIT_RESOURCE_TYPES.PROJECT,
      resourceId: project._id,
      resourceName: project.name,
      resourceKey: project.key,
      previousValue: null,
      newValue: {
        name: project.name,
        key: project.key,
        description: project.description,
        environments: environments.map((environment) => ({
          id: String(environment._id),
          name: environment.name,
          key: environment.key,
        })),
      },
    }, session);

    return {
      ...toPlain(project),
      environments: environments.map(toPlain),
    };
  });
}

export async function listProjects(ownerId) {
  const projects = await Project.find({ ownerId }).sort({ createdAt: -1 });
  const environmentsByProject = await getEnvironmentsByProjectIds(
    projects.map((project) => project._id),
  );

  return projects.map((project) => ({
    ...toPlain(project),
    environments: environmentsByProject.get(project._id.toString()) ?? [],
  }));
}

export async function getOwnedProject(ownerId, projectId) {
  const project = await Project.findOne({ _id: projectId, ownerId });
  if (!project) return null;

  const environments = sortEnvironments(await Environment.find({ projectId }));

  return {
    ...toPlain(project),
    environments: environments.map(toPlain),
  };
}

export async function updateOwnedProject(ownerId, projectId, updates, actorName) {
  return withTransaction(async (session) => {
    const previous = await Project.findOne({ _id: projectId, ownerId }, null, { session });
    if (!previous) return null;

    const changed = Object.fromEntries(
      Object.entries(updates).filter(([field, value]) => previous[field] !== value),
    );
    let project = previous;
    if (Object.keys(changed).length > 0) {
      const previousValue = Object.fromEntries(
        Object.keys(changed).map((field) => [field, previous[field]]),
      );
      project = await Project.findOneAndUpdate(
        { _id: projectId, ownerId },
        { $set: changed },
        { new: true, runValidators: true, session },
      );
      if (!project) return null;

      const newValue = Object.fromEntries(
        Object.keys(changed).map((field) => [field, project[field]]),
      );
      await createAuditLog({
        projectId: project._id,
        actorId: ownerId,
        actorName,
        action: AUDIT_ACTIONS.PROJECT_UPDATED,
        resourceType: AUDIT_RESOURCE_TYPES.PROJECT,
        resourceId: project._id,
        resourceName: project.name,
        resourceKey: project.key,
        previousValue,
        newValue,
      }, session);
    }

    const environments = sortEnvironments(
      await Environment.find({ projectId }, null, { session }),
    );
    return {
      ...toPlain(project),
      environments: environments.map(toPlain),
    };
  });
}

export async function deleteOwnedProject(ownerId, projectId) {
  return withTransaction(async (session) => {
    const project = await Project.findOneAndDelete(
      { _id: projectId, ownerId },
      { session },
    );
    if (!project) return false;

    await ApiKey.deleteMany({ projectId }, { session });
    await FeatureFlag.deleteMany({ projectId }, { session });
    await Environment.deleteMany({ projectId }, { session });
    await AuditLog.deleteMany({ projectId }, { session });
    return true;
  });
}

export async function listOwnedEnvironments(ownerId, projectId) {
  const projectExists = await Project.exists({ _id: projectId, ownerId });
  if (!projectExists) return null;

  const environments = sortEnvironments(await Environment.find({ projectId }));
  return environments.map(toPlain);
}

export function isValidProjectId(projectId) {
  return isValidObjectIdHex(projectId);
}
