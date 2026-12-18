import mongoose from "mongoose";
import { auditLogQuerySchema } from "../validators/auditSchemas.js";
import { listOwnedAuditLogs } from "../services/auditQueryService.js";

export async function getProjectAuditLogs(req, res, next) {
  if (!mongoose.isObjectIdOrHexString(req.params.projectId)) {
    return res.status(400).json({ error: { message: "Invalid project ID" } });
  }
  const parsed = auditLogQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return res.status(400).json({
      error: {
        message: "Invalid audit log filters",
        details: parsed.error.issues.map(({ path, message }) => ({
          field: path.join("."),
          message,
        })),
      },
    });
  }

  try {
    const result = await listOwnedAuditLogs(
      req.user.id,
      req.params.projectId,
      parsed.data,
    );
    if (!result) return res.status(404).json({ error: { message: "Project not found" } });
    if (result.invalidEnvironment) {
      return res.status(400).json({ error: { message: "Environment does not belong to this project" } });
    }
    return res.status(200).json({ data: result });
  } catch (error) {
    return next(error);
  }
}
