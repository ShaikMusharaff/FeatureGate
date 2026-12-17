import { randomBytes } from "node:crypto";
import { config } from "../config/env.js";

function cookieOptions() {
  return {
    httpOnly: true,
    secure: config.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  };
}

export function setAuthCookies(res, { token, expiresAt }) {
  const csrfToken = randomBytes(32).toString("base64url");
  const options = cookieOptions();
  const maxAge = Math.max(0, expiresAt - Date.now());

  res.cookie(config.authCookieName, token, { ...options, maxAge });
  res.cookie(config.csrfCookieName, csrfToken, {
    ...options,
    httpOnly: false,
    maxAge,
  });
}

export function clearAuthCookies(res) {
  const options = cookieOptions();
  res.clearCookie(config.authCookieName, options);
  res.clearCookie(config.csrfCookieName, { ...options, httpOnly: false });
}
