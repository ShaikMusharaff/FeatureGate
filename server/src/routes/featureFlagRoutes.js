import { Router } from "express";
import {
  createFlag,
  deleteFlag,
  getFlag,
  getFlags,
  updateFlag,
  updateFlagEnvironment,
} from "../controllers/featureFlagController.js";
import { requireCsrfToken, requireTrustedOrigin } from "../middleware/csrfProtection.js";
import { validateBody } from "../middleware/validateBody.js";
import {
  createFeatureFlagSchema,
  updateEnvironmentConfigurationSchema,
  updateFeatureFlagSchema,
} from "../validators/featureFlagSchemas.js";

const router = Router({ mergeParams: true });

router.get("/", getFlags);
router.post("/", requireTrustedOrigin, requireCsrfToken, validateBody(createFeatureFlagSchema), createFlag);
router.get("/:flagId", getFlag);
router.patch("/:flagId", requireTrustedOrigin, requireCsrfToken, validateBody(updateFeatureFlagSchema), updateFlag);
router.delete("/:flagId", requireTrustedOrigin, requireCsrfToken, deleteFlag);
router.patch(
  "/:flagId/environments/:environmentId",
  requireTrustedOrigin,
  requireCsrfToken,
  validateBody(updateEnvironmentConfigurationSchema),
  updateFlagEnvironment,
);

export default router;
