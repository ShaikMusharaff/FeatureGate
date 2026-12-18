import {
  createEnvironmentApiKey,
  isValidApiResourceId,
  listEnvironmentApiKeys,
  revokeEnvironmentApiKey,
} from "../services/apiKeyService.js";

function validateIds(req, res, includeKey = false) {
  if (!isValidApiResourceId(req.params.projectId)) {
    res.status(400).json({ error: { message: "Invalid project ID" } });
    return false;
  }
  if (!isValidApiResourceId(req.params.environmentId)) {
    res.status(400).json({ error: { message: "Invalid environment ID" } });
    return false;
  }
  if (includeKey && !isValidApiResourceId(req.params.keyId)) {
    res.status(400).json({ error: { message: "Invalid API key ID" } });
    return false;
  }
  return true;
}

export async function createApiKey(req, res, next) {
  if (!validateIds(req, res)) return;
  res.set("Cache-Control", "no-store");
  try {
    const key = await createEnvironmentApiKey(
      req.user.id,
      req.params.projectId,
      req.params.environmentId,
      req.validatedBody.name,
      req.user.name,
    );
    if (!key) return res.status(404).json({ error: { message: "Project or environment not found" } });
    return res.status(201).json({ data: { apiKey: key } });
  } catch (error) {
    return next(error);
  }
}

export async function listApiKeys(req, res, next) {
  if (!validateIds(req, res)) return;
  try {
    const apiKeys = await listEnvironmentApiKeys(
      req.user.id,
      req.params.projectId,
      req.params.environmentId,
    );
    if (!apiKeys) return res.status(404).json({ error: { message: "Project or environment not found" } });
    return res.status(200).json({ data: { apiKeys } });
  } catch (error) {
    return next(error);
  }
}

export async function revokeApiKey(req, res, next) {
  if (!validateIds(req, res, true)) return;
  try {
    const revoked = await revokeEnvironmentApiKey(
      req.user.id,
      req.params.projectId,
      req.params.environmentId,
      req.params.keyId,
      req.user.name,
    );
    if (!revoked) return res.status(404).json({ error: { message: "API key not found" } });
    return res.status(200).json({ data: { message: "API key revoked" } });
  } catch (error) {
    return next(error);
  }
}
