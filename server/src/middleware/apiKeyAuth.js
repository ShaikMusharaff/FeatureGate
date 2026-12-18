import { authenticateApiKey } from "../services/apiKeyService.js";

function unauthorized(res) {
  return res.status(401).json({ error: { message: "Invalid or missing application API key" } });
}

export async function requireApiKey(req, res, next) {
  const authorization = req.get("authorization");
  const match = typeof authorization === "string"
    ? /^Bearer (fg_live_[a-f0-9]{64})$/.exec(authorization)
    : null;
  if (!match) return unauthorized(res);

  try {
    const context = await authenticateApiKey(match[1]);
    if (!context) return unauthorized(res);
    req.evaluationContext = context;
    return next();
  } catch (error) {
    return next(error);
  }
}
