# FeatureGate REST API Reference

Base URL (local development): `http://localhost:5000/api`

## Authentication & Security Summary

| Auth Mechanism | Used By | Transport | CSRF / Origin Protection |
| --- | --- | --- | --- |
| **Developer JWT Cookie** | Dashboard management routes (`/api/v1/auth/me`, `/api/v1/auth/logout`, `/api/v1/dashboard/summary`, `/api/v1/projects*`) | `HttpOnly`, `SameSite=Lax`, `HS256` cookie (`featuregate_session`) | `POST`/`PATCH`/`DELETE` enforce allowlisted `Origin` + `X-CSRF-Token` matching `featuregate_csrf` cookie (`/api/v1/auth/login` and `/api/v1/auth/register` enforce allowlisted `Origin`) |
| **Environment API Key** | External evaluation routes (`POST /api/v1/evaluate`, `POST /api/v1/evaluate/bulk`) | `Authorization: Bearer fg_live_<64-hex>` | Exempt from browser CSRF; rejects developer session cookies (`401`) |

All request bodies are validated with strict Zod schemas (unknown keys return `400`) and capped at `10kb`. All `:projectId`, `:flagId`, `:environmentId`, and `:keyId` parameters must be valid 24-character hex MongoDB ObjectIds (`400` otherwise).

---

## 1. Health Check

| Method | Endpoint | Purpose | Auth | Expected Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/health` | Check Express readiness and Mongoose connection state | None | `200` `{ status: "ok", database: "connected", timestamp }` or `503` when DB disconnected |

---

## 2. Authentication (`/api/v1/auth`)

Rate-limited on `POST /api/v1/auth/register` and `POST /api/v1/auth/login` (`30` requests / 15 min per IP).

| Method | Endpoint | Purpose | Auth & CSRF | Request Body / Params | Expected Response |
| --- | --- | --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register` | Register developer account and issue session cookies | Trusted `Origin` | `{ name (2–80), email, password (8–72 UTF-8 bytes) }` | `201` `{ success: true, data: { user: { id, name, email, createdAt } } }` + `Set-Cookie` (`409` duplicate email) |
| `POST` | `/api/v1/auth/login` | Authenticate developer and issue session cookies | Trusted `Origin` | `{ email, password }` | `200` `{ success: true, data: { user } }` + `Set-Cookie` (`401` invalid credentials) |
| `GET` | `/api/v1/auth/me` | Restore active session from cookie | Developer JWT cookie | None | `200` `{ success: true, data: { user } }` (`401` missing/expired/invalid token) |
| `POST` | `/api/v1/auth/logout` | Clear session and CSRF cookies | Developer JWT cookie + Trusted `Origin` + `X-CSRF-Token` | None | `200` `{ success: true, data: { message: "Logged out successfully" } }` |

---

## 3. Workspace Dashboard (`/api/v1/dashboard`)

| Method | Endpoint | Purpose | Auth | Request Body / Params | Expected Response |
| --- | --- | --- | --- | --- | --- |
| `GET` | `/api/v1/dashboard/summary` | Fetch owner workspace totals, recent projects, and latest 8 audit logs | Developer JWT cookie | None | `200` `{ success: true, data: { stats: { totalProjects, totalFlags, enabledConfigurations, activeApiKeys }, projects, recentLogs } }` |

---

## 4. Projects & Environments (`/api/v1/projects`)

| Method | Endpoint | Purpose | Auth & CSRF | Request Body / Params | Expected Response |
| --- | --- | --- | --- | --- | --- |
| `GET` | `/api/v1/projects` | List all projects owned by authenticated developer with environments | Developer JWT cookie | None | `200` `{ success: true, data: { projects } }` |
| `POST` | `/api/v1/projects` | Create project, 3 default environments, and `PROJECT_CREATED` audit event (transactional) | Developer JWT + `Origin` + `X-CSRF-Token` | `{ name (2–80), description? (0–500) }` | `201` `{ success: true, data: { project } }` (`409` duplicate owner+key; `503` if MongoDB lacks transactions) |
| `GET` | `/api/v1/projects/:projectId` | Get owned project details and sorted environments | Developer JWT cookie | `:projectId` | `200` `{ success: true, data: { project } }` (`404` if missing or not owned) |
| `PATCH` | `/api/v1/projects/:projectId` | Update `name` and/or `description`; logs `PROJECT_UPDATED` if state changed | Developer JWT + `Origin` + `X-CSRF-Token` | At least one of `{ name, description }` (`key` is immutable) | `200` `{ success: true, data: { project } }` |
| `DELETE` | `/api/v1/projects/:projectId` | Permanently delete owned project, environments, flags, API keys, and audit logs in one transaction | Developer JWT + `Origin` + `X-CSRF-Token` | `:projectId` | `200` `{ success: true, data: { deleted: true } }` |
| `GET` | `/api/v1/projects/:projectId/environments` | List Development, Staging, Production environments for an owned project | Developer JWT cookie | `:projectId` | `200` `{ success: true, data: { environments } }` |

---

## 5. Feature Flags (`/api/v1/projects/:projectId/flags`)

| Method | Endpoint | Purpose | Auth & CSRF | Request Body / Params | Expected Response |
| --- | --- | --- | --- | --- | --- |
| `GET` | `/api/v1/projects/:projectId/flags` | List all feature flags and per-environment configs for an owned project | Developer JWT cookie | `:projectId` | `200` `{ success: true, data: { flags } }` |
| `POST` | `/api/v1/projects/:projectId/flags` | Create flag (starts disabled at `0%` in all 3 environments) + `FLAG_CREATED` audit event | Developer JWT + `Origin` + `X-CSRF-Token` | `{ name (2–80), key? (lowercase snake_case 2–64), description? (0–500) }` | `201` `{ success: true, data: { flag } }` (`409` duplicate key in project) |
| `GET` | `/api/v1/projects/:projectId/flags/:flagId` | Fetch single feature flag metadata and environment configurations | Developer JWT cookie | `:projectId`, `:flagId` | `200` `{ success: true, data: { flag } }` |
| `PATCH` | `/api/v1/projects/:projectId/flags/:flagId` | Update flag `name` and/or `description`; logs `FLAG_UPDATED` when changed | Developer JWT + `Origin` + `X-CSRF-Token` | `{ name?, description? }` (`key` is immutable) | `200` `{ success: true, data: { flag } }` |
| `DELETE` | `/api/v1/projects/:projectId/flags/:flagId` | Record `FLAG_DELETED` snapshot and remove flag in one transaction (audit history preserved) | Developer JWT + `Origin` + `X-CSRF-Token` | `:projectId`, `:flagId` | `200` `{ success: true, data: { deleted: true } }` |
| `PATCH` | `/api/v1/projects/:projectId/flags/:flagId/environments/:environmentId` | Atomically update `enabled` and/or `rolloutPercentage` via MongoDB `arrayFilters`; logs `FLAG_CONFIGURATION_UPDATED` | Developer JWT + `Origin` + `X-CSRF-Token` | `{ enabled? (boolean), rolloutPercentage? (int 0–100) }` | `200` `{ success: true, data: { flag } }` |

---

## 6. API Keys (`/api/v1/projects/:projectId/environments/:environmentId/api-keys`)

| Method | Endpoint | Purpose | Auth & CSRF | Request Body / Params | Expected Response |
| --- | --- | --- | --- | --- | --- |
| `GET` | `/api/v1/projects/:projectId/environments/:environmentId/api-keys` | List non-secret key metadata (`name`, `prefix`, `createdAt`, `revokedAt`, `status`) | Developer JWT cookie | `:projectId`, `:environmentId` | `200` `{ success: true, data: { apiKeys } }` (hashes never returned) |
| `POST` | `/api/v1/projects/:projectId/environments/:environmentId/api-keys` | Generate 256-bit environment API key (`fg_live_...`) + `API_KEY_CREATED` audit event | Developer JWT + `Origin` + `X-CSRF-Token` | `{ name (2–80) }` | `201` `{ success: true, data: { apiKey: { id, name, prefix, ..., apiKey } } }` (`Cache-Control: no-store`; plaintext shown once) |
| `DELETE` | `/api/v1/projects/:projectId/environments/:environmentId/api-keys/:keyId` | Idempotently revoke active API key + `API_KEY_REVOKED` audit event | Developer JWT + `Origin` + `X-CSRF-Token` | `:projectId`, `:environmentId`, `:keyId` | `200` `{ success: true, data: { revoked: true } }` |

---

## 7. Evaluation & Developer Playground

All evaluation responses set `Cache-Control: no-store`.

| Method | Endpoint | Purpose | Auth & CSRF | Request Body | Expected Response |
| --- | --- | --- | --- | --- | --- |
| `POST` | `/api/v1/evaluate` | Evaluate a single flag for an external user in the key's bound project + environment | `Authorization: Bearer fg_live_<64-hex>` | `{ flagKey: "job_recommendations", userId (1–128 chars) }` | `200` `{ success: true, data: { flagKey, enabled, reason } }` (`401` invalid/revoked key; `429` rate limit) |
| `POST` | `/api/v1/evaluate/bulk` | Evaluate 1–50 unique `flagKeys` in a single project-scoped DB query (every requested key gets a decision) | `Authorization: Bearer fg_live_<64-hex>` | `{ flagKeys: ["job_recommendations", "missing_flag"], userId }` | `200` `{ success: true, data: { flags: { job_recommendations: true, missing_flag: false }, reasons: { job_recommendations: "FULL_ROLLOUT", missing_flag: "FLAG_NOT_FOUND" } } }` |
| `POST` | `/api/v1/projects/:projectId/environments/:environmentId/evaluate` | Developer evaluation playground preview without exposing secret API keys | Developer JWT + `Origin` + `X-CSRF-Token` | `{ flagKey: "job_recommendations", userId }` | `200` `{ success: true, data: { flagKey, enabled, reason, bucket, configuration } }` |

---

## 8. Audit Logs (`/api/v1/projects/:projectId/audit-logs`)

Audit history is **append-only** through the HTTP API (`POST`, `PUT`, `PATCH`, and `DELETE` endpoints are intentionally absent and return `404`).

| Method | Endpoint | Purpose | Auth | Query Parameters | Expected Response |
| --- | --- | --- | --- | --- | --- |
| `GET` | `/api/v1/projects/:projectId/audit-logs` | Paginated, filtered change history sorted newest-first (`createdAt: -1, _id: -1`) | Developer JWT cookie | `environmentId?`, `action?`, `resourceType?`, `resourceId?`, `startDate?` (ISO offset), `endDate?` (ISO offset), `page` (`1`, int >= 1), `limit` (`20`, max `100`) | `200` `{ success: true, data: { logs, pagination: { page, limit, total, totalPages } } }` |
