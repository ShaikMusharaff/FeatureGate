import { Router } from "express";
import { getProjectAuditLogs } from "../controllers/auditController.js";

const router = Router({ mergeParams: true });

router.get("/", getProjectAuditLogs);

export default router;
