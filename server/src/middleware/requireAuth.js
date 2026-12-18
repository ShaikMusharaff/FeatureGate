import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { config } from "../config/env.js";
import { findDeveloperById, toPublicUser } from "../services/authService.js";

function unauthorized(res) {
  return res.status(401).json({ error: { message: "Authentication required" } });
}

export async function requireAuth(req, res, next) {
  if (req.user) {
    return next();
  }

  const token = req.cookies?.[config.authCookieName];
  if (!token) {
    return unauthorized(res);
  }

  let claims;
  try {
    claims = jwt.verify(token, config.JWT_SECRET, {
      issuer: "featuregate",
      audience: "featuregate-management",
      algorithms: ["HS256"],
    });
  } catch {
    return unauthorized(res);
  }

  if (typeof claims !== "object" || typeof claims.sub !== "string" ||
      !mongoose.isValidObjectId(claims.sub)) {
    return unauthorized(res);
  }

  try {
    const user = await findDeveloperById(claims.sub);
    if (!user) {
      return unauthorized(res);
    }

    req.user = toPublicUser(user);
    return next();
  } catch (error) {
    return next(error);
  }
}
