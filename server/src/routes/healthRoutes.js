import { Router } from "express";
import { getDatabaseStatus } from "../config/database.js";

const router = Router();

router.get("/", (req, res) => {
  const database = getDatabaseStatus();
  const ready = database === "connected";

  return res.status(ready ? 200 : 503).json({
    status: ready ? "ok" : "not_ready",
    database,
  });
});

export default router;
