import { Router } from "express";
import rateLimit from "express-rate-limit";
import { evaluateApplicationFlag, evaluateApplicationFlags } from "../controllers/evaluationController.js";
import { requireApiKey } from "../middleware/apiKeyAuth.js";
import { validateBody } from "../middleware/validateBody.js";
import { bulkEvaluationSchema, singleEvaluationSchema } from "../validators/evaluationSchemas.js";
import { config } from "../config/env.js";

const router = Router();

const invalidKeyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.EVALUATION_AUTH_FAILURE_LIMIT,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  requestWasSuccessful: (_req, res) => res.statusCode !== 401,
  message: { error: { message: "Too many evaluation authentication attempts" } },
});

const authenticatedKeyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.EVALUATION_RATE_LIMIT,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator(req) {
    return req.evaluationContext.apiKeyId;
  },
  message: { error: { message: "Evaluation request rate limit exceeded" } },
});

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  return next();
});
router.use(invalidKeyLimiter, requireApiKey, authenticatedKeyLimiter);
router.post("/", validateBody(singleEvaluationSchema), evaluateApplicationFlag);
router.post("/bulk", validateBody(bulkEvaluationSchema), evaluateApplicationFlags);

export default router;
