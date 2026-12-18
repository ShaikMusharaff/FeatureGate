import { Router } from "express";
import { createApiKey, listApiKeys, revokeApiKey } from "../controllers/apiKeyController.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireCsrfToken, requireTrustedOrigin } from "../middleware/csrfProtection.js";
import { validateBody } from "../middleware/validateBody.js";
import { createApiKeySchema } from "../validators/apiKeySchemas.js";

const router = Router({ mergeParams: true });

router.use(requireAuth);
router.get("/", listApiKeys);
router.post("/", requireTrustedOrigin, requireCsrfToken, validateBody(createApiKeySchema), createApiKey);
router.delete("/:keyId", requireTrustedOrigin, requireCsrfToken, revokeApiKey);

export default router;
