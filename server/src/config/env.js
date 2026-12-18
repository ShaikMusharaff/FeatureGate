import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z.string().min(1).default("mongodb://127.0.0.1:27017/featuregate"),
  CLIENT_URL: z.string().optional(),
  CLIENT_ORIGINS: z.string().optional(),
  JWT_SECRET: z.string().min(32, "must be at least 32 characters"),
  JWT_EXPIRES_IN: z.string().min(1).default("1d"),
  EVALUATION_RATE_LIMIT: z.coerce.number().int().min(1).default(600),
  EVALUATION_AUTH_FAILURE_LIMIT: z.coerce.number().int().min(1).default(30),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map(({ path, message }) => `${path.join(".")}: ${message}`)
    .join("; ");
  throw new Error(`Invalid environment configuration: ${details}`);
}

const rawOrigins = parsed.data.CLIENT_ORIGINS ?? parsed.data.CLIENT_URL ?? "http://localhost:5173";
const clientOrigins = rawOrigins
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

if (
  clientOrigins.length === 0 ||
  clientOrigins.some((origin) => origin === "*" || !/^https?:\/\/[^/\s]+$/i.test(origin))
) {
  throw new Error(
    "Invalid environment configuration: CLIENT_URL/CLIENT_ORIGINS must contain explicit http(s) origins without wildcards or paths",
  );
}

export const config = Object.freeze({
  ...parsed.data,
  CLIENT_URL: parsed.data.CLIENT_URL ?? "http://localhost:5173",
  clientOrigins,
  authCookieName: "featuregate_session",
  csrfCookieName: "featuregate_csrf",
});
