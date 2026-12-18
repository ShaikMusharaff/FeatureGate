import {
  createProjectFlag,
  deleteProjectFlag,
  getProjectFlag,
  isValidFeatureFlagId,
  listProjectFlags,
  updateProjectFlag,
  updateProjectFlagEnvironment,
} from "../services/featureFlagService.js";

function invalidId(res, label) {
  return res.status(400).json({ error: { message: `Invalid ${label} ID` } });
}

function validateIds(req, res, includeFlag = false) {
  if (!isValidFeatureFlagId(req.params.projectId)) {
    invalidId(res, "project");
    return false;
  }
  if (includeFlag && !isValidFeatureFlagId(req.params.flagId)) {
    invalidId(res, "feature flag");
    return false;
  }
  if (req.params.environmentId && !isValidFeatureFlagId(req.params.environmentId)) {
    invalidId(res, "environment");
    return false;
  }
  return true;
}

function notFound(res) {
  return res.status(404).json({ error: { message: "Feature flag or environment not found" } });
}

export async function getFlags(req, res, next) {
  if (!validateIds(req, res)) return;
  try {
    const flags = await listProjectFlags(req.user.id, req.params.projectId);
    if (!flags) return notFound(res);
    return res.status(200).json({ data: { flags } });
  } catch (error) {
    return next(error);
  }
}

export async function createFlag(req, res, next) {
  if (!validateIds(req, res)) return;
  try {
    const flag = await createProjectFlag(
      req.user.id,
      req.params.projectId,
      req.validatedBody,
      req.user.name,
    );
    if (!flag) return notFound(res);
    return res.status(201).json({ data: { flag } });
  } catch (error) {
    return next(error);
  }
}

export async function getFlag(req, res, next) {
  if (!validateIds(req, res, true)) return;
  try {
    const flag = await getProjectFlag(req.user.id, req.params.projectId, req.params.flagId);
    if (!flag) return notFound(res);
    return res.status(200).json({ data: { flag } });
  } catch (error) {
    return next(error);
  }
}

export async function updateFlag(req, res, next) {
  if (!validateIds(req, res, true)) return;
  try {
    const flag = await updateProjectFlag(
      req.user.id,
      req.params.projectId,
      req.params.flagId,
      req.validatedBody,
      req.user.name,
    );
    if (!flag) return notFound(res);
    return res.status(200).json({ data: { flag } });
  } catch (error) {
    return next(error);
  }
}

export async function deleteFlag(req, res, next) {
  if (!validateIds(req, res, true)) return;
  try {
    const deleted = await deleteProjectFlag(
      req.user.id,
      req.params.projectId,
      req.params.flagId,
      req.user.name,
    );
    if (!deleted) return notFound(res);
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
}

export async function updateFlagEnvironment(req, res, next) {
  if (!validateIds(req, res, true)) return;
  try {
    const flag = await updateProjectFlagEnvironment(
      req.user.id,
      req.params.projectId,
      req.params.flagId,
      req.params.environmentId,
      req.validatedBody,
      req.user.name,
    );
    if (!flag) return notFound(res);
    return res.status(200).json({ data: { flag } });
  } catch (error) {
    return next(error);
  }
}
