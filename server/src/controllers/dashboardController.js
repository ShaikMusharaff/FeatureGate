import { getWorkspaceSummary } from "../services/dashboardService.js";

export async function getSummary(req, res, next) {
  try {
    const summary = await getWorkspaceSummary(req.user.id);
    return res.status(200).json({ data: summary });
  } catch (error) {
    return next(error);
  }
}
