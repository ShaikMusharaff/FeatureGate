import { Router } from "express";
import { getSummary } from "../controllers/dashboardController.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = Router();

router.use(requireAuth);
router.get("/summary", getSummary);

export default router;
