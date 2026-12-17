import { timingSafeEqual } from "node:crypto";
import { config } from "../config/env.js";

export function requireTrustedOrigin(req, res, next) {
  const origin = req.get("origin");

  if (!origin || !config.clientOrigins.includes(origin)) {
    return res.status(403).json({
      error: { message: "Request origin is not allowed" },
    });
  }

  return next();
}

export function requireCsrfToken(req, res, next) {
  const cookieToken = req.cookies?.[config.csrfCookieName];
  const headerToken = req.get("x-csrf-token");

  if (!cookieToken || !headerToken) {
    return res.status(403).json({
      error: { message: "CSRF token is required" },
    });
  }

  const cookieBuffer = Buffer.from(cookieToken);
  const headerBuffer = Buffer.from(headerToken);
  if (cookieBuffer.length !== headerBuffer.length ||
      !timingSafeEqual(cookieBuffer, headerBuffer)) {
    return res.status(403).json({
      error: { message: "CSRF token is invalid" },
    });
  }

  return next();
}
