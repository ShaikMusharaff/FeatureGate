import {
  createProject as createProjectService,
  deleteOwnedProject,
  getOwnedProject,
  isValidProjectId,
  listOwnedEnvironments,
  listProjects,
  updateOwnedProject,
} from "../services/projectService.js";

function invalidProjectId(res) {
  return res.status(400).json({ error: { message: "Invalid project ID" } });
}

export async function createProject(req, res, next) {
  try {
    const project = await createProjectService({
      ownerId: req.user.id,
      actorName: req.user.name,
      ...req.validatedBody,
    });
    return res.status(201).json({ data: { project } });
  } catch (error) {
    return next(error);
  }
}

export async function getProjects(req, res, next) {
  try {
    const projects = await listProjects(req.user.id);
    return res.status(200).json({ data: { projects } });
  } catch (error) {
    return next(error);
  }
}

export async function getProject(req, res, next) {
  if (!isValidProjectId(req.params.projectId)) return invalidProjectId(res);
  try {
    const project = await getOwnedProject(req.user.id, req.params.projectId);
    if (!project) return res.status(404).json({ error: { message: "Project not found" } });
    return res.status(200).json({ data: { project } });
  } catch (error) {
    return next(error);
  }
}

export async function updateProject(req, res, next) {
  if (!isValidProjectId(req.params.projectId)) return invalidProjectId(res);
  try {
    const project = await updateOwnedProject(
      req.user.id,
      req.params.projectId,
      req.validatedBody,
      req.user.name,
    );
    if (!project) return res.status(404).json({ error: { message: "Project not found" } });
    return res.status(200).json({ data: { project } });
  } catch (error) {
    return next(error);
  }
}

export async function deleteProject(req, res, next) {
  if (!isValidProjectId(req.params.projectId)) return invalidProjectId(res);
  try {
    const deleted = await deleteOwnedProject(req.user.id, req.params.projectId);
    if (!deleted) return res.status(404).json({ error: { message: "Project not found" } });
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
}

export async function getProjectEnvironments(req, res, next) {
  if (!isValidProjectId(req.params.projectId)) return invalidProjectId(res);
  try {
    const environments = await listOwnedEnvironments(req.user.id, req.params.projectId);
    if (!environments) {
      return res.status(404).json({ error: { message: "Project not found" } });
    }
    return res.status(200).json({ data: { environments } });
  } catch (error) {
    return next(error);
  }
}
