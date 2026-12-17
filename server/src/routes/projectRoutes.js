import { Router } from "express";
import {
  createProject,
  deleteProject,
  getProject,
  getProjectEnvironments,
  getProjects,
  updateProject,
} from "../controllers/projectController.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireCsrfToken, requireTrustedOrigin } from "../middleware/csrfProtection.js";
import { validateBody } from "../middleware/validateBody.js";
import { createProjectSchema, updateProjectSchema } from "../validators/projectSchemas.js";
import featureFlagRoutes from "./featureFlagRoutes.js";

const router = Router();

router.use(requireAuth);
router.use("/:projectId/flags", featureFlagRoutes);
router.get("/", getProjects);
router.post("/", requireTrustedOrigin, requireCsrfToken, validateBody(createProjectSchema), createProject);
router.get("/:projectId/environments", getProjectEnvironments);
router.get("/:projectId", getProject);
router.patch("/:projectId", requireTrustedOrigin, requireCsrfToken, validateBody(updateProjectSchema), updateProject);
router.delete("/:projectId", requireTrustedOrigin, requireCsrfToken, deleteProject);

export default router;
