import {
  loginDeveloper,
  registerDeveloper,
} from "../services/authService.js";
import { clearAuthCookies, setAuthCookies } from "../utils/authCookies.js";

export async function register(req, res, next) {
  try {
    const result = await registerDeveloper(req.validatedBody);
    setAuthCookies(res, result);
    return res.status(201).json({ data: { user: result.user } });
  } catch (error) {
    if (
      error?.code === 11000 &&
      (error?.keyPattern?.email || error?.keyValue?.email)
    ) {
      return res.status(409).json({
        error: { message: "An account with this email already exists" },
      });
    }
    return next(error);
  }
}

export async function login(req, res, next) {
  try {
    const result = await loginDeveloper(req.validatedBody);
    if (!result) {
      return res.status(401).json({
        error: { message: "Invalid email or password" },
      });
    }
    setAuthCookies(res, result);
    return res.status(200).json({ data: { user: result.user } });
  } catch (error) {
    return next(error);
  }
}

export async function currentUser(req, res, next) {
  try {
    return res.status(200).json({ data: { user: req.user } });
  } catch (error) {
    return next(error);
  }
}

export function logout(req, res) {
  clearAuthCookies(res);
  return res.status(200).json({ data: { message: "Logged out successfully" } });
}
