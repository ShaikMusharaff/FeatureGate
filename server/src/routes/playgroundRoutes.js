import { Router } from "express";
import { evaluateDeveloperFlag } from "../controllers/evaluationController.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireCsrfToken, requireTrustedOrigin } from "../middleware/csrfProtection.js";
import { validateBody } from "../middleware/validateBody.js";
import { playgroundEvaluationSchema } from "../validators/evaluationSchemas.js";

const router = Router({ mergeParams: true });

router.post(
  "/evaluate",
  requireAuth,
  requireTrustedOrigin,
  requireCsrfToken,
  validateBody(playgroundEvaluationSchema),
  evaluateDeveloperFlag,
);

export default router;
