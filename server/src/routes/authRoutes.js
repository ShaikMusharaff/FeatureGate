import { Router } from "express";
import rateLimit from "express-rate-limit";
import { currentUser, login, logout, register } from "../controllers/authController.js";
import { requireCsrfToken, requireTrustedOrigin } from "../middleware/csrfProtection.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { validateBody } from "../middleware/validateBody.js";
import { loginSchema, registerSchema } from "../validators/authSchemas.js";

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});

router.post("/register", authLimiter, requireTrustedOrigin, validateBody(registerSchema), register);
router.post("/login", authLimiter, requireTrustedOrigin, validateBody(loginSchema), login);
router.get("/me", requireAuth, currentUser);
router.post("/logout", requireTrustedOrigin, requireAuth, requireCsrfToken, logout);

export default router;
