import {
  buildEvaluationContext,
  evaluateMany,
  evaluateOne,
} from "../services/evaluationService.js";
import { getOwnedEvaluationContext, isValidApiResourceId } from "../services/apiKeyService.js";

function noStore(res) {
  res.set("Cache-Control", "no-store");
}

export async function evaluateApplicationFlag(req, res, next) {
  noStore(res);
  try {
    const decision = await evaluateOne(
      buildEvaluationContext(req.evaluationContext),
      req.validatedBody.flagKey,
      req.validatedBody.userId,
    );
    return res.status(200).json({
      success: true,
      data: {
        flagKey: decision.flagKey,
        enabled: decision.enabled,
        reason: decision.reason,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function evaluateApplicationFlags(req, res, next) {
  noStore(res);
  try {
    const decisions = await evaluateMany(
      buildEvaluationContext(req.evaluationContext),
      req.validatedBody.flagKeys,
      req.validatedBody.userId,
    );
    const flags = Object.create(null);
    const reasons = Object.create(null);
    for (const [key, decision] of decisions) {
      flags[key] = decision.enabled;
      reasons[key] = decision.reason;
    }
    return res.status(200).json({ success: true, data: { flags, reasons } });
  } catch (error) {
    return next(error);
  }
}

export async function evaluateDeveloperFlag(req, res, next) {
  noStore(res);
  if (!isValidApiResourceId(req.params.projectId) ||
      !isValidApiResourceId(req.params.environmentId)) {
    return res.status(400).json({ error: { message: "Invalid project or environment ID" } });
  }

  try {
    const context = await getOwnedEvaluationContext(
      req.user.id,
      req.params.projectId,
      req.params.environmentId,
    );
    if (!context) {
      return res.status(404).json({ error: { message: "Project or environment not found" } });
    }
    const decision = await evaluateOne(
      buildEvaluationContext(context),
      req.validatedBody.flagKey,
      req.validatedBody.userId,
    );
    return res.status(200).json({
      data: {
        flagKey: decision.flagKey,
        enabled: decision.enabled,
        reason: decision.reason,
        bucket: decision.bucket,
        configuredEnabled: decision.configuration?.enabled ?? false,
        rolloutPercentage: decision.configuration?.rolloutPercentage ?? 0,
        environmentId: context.environmentId,
      },
    });
  } catch (error) {
    return next(error);
  }
}
