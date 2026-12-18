# FeatureGate Testing & Verification Guide

This document covers automated testing, security verification, production build checks, and manual two-application end-to-end verification for FeatureGate and its JobNest integration.

## 1. Automated Test & Build Commands

Run commands on Windows PowerShell using `npm.cmd` from the respective directory:

```powershell
# FeatureGate Backend (Vitest + Supertest)
cd C:\Users\smush\OneDrive\Documents\FeatureGate\server
npm.cmd test

# FeatureGate Frontend (Vitest + Testing Library + Vite production build)
cd C:\Users\smush\OneDrive\Documents\FeatureGate\client
npm.cmd test
npm.cmd run build

# Standalone evaluation example syntax check
cd C:\Users\smush\OneDrive\Documents\FeatureGate
node --check examples/evaluate-flag.mjs

# JobNest Backend (Node built-in test runner)
cd C:\Users\smush\OneDrive\Documents\JobSeek\backend
npm.cmd test

# JobNest Frontend Production Build
cd C:\Users\smush\OneDrive\Documents\JobSeek\frontend
npm.cmd run build
```

*(Note: `FeatureGate/client/package.json` and `FeatureGate/server/package.json` do not configure an ESLint script.)*

## 2. Test Architecture & Mock vs. Integration Boundary

- **FeatureGate Server (`server/src/tests/`)**:
  - Uses **Vitest** and **Supertest** against the full Express pipeline (`app.js` middleware, Zod validators, CSRF/Origin checks, JWT auth, rate limiters, controllers, services, and error handlers).
  - Mongoose models and `mongoose.startSession()` are **mocked/spied** so the suite runs deterministically without requiring a local `mongod` replica set.
  - Because Mongoose persistence is mocked in automated tests, real MongoDB unique-index enforcement, `arrayFilters` updates, `immutable: true` field enforcement, and wired replica-set write-conflict retries require testing against a real MongoDB replica set (such as MongoDB Atlas).
- **FeatureGate Client (`client/src/tests/`)**:
  - Uses **Vitest**, **jsdom**, and **React Testing Library** with mocked service modules to test route guards, `ErrorBoundary`, modal accessibility/focus restoration, Axios interceptors (CSRF & 401), rollout controls, one-time API key state cleanup, playground rendering, and audit date-range validation.
- **JobNest Backend (`JobSeek/backend/tests/featureGate.test.js`)**:
  - Uses **`node:test`** and real ephemeral **`node:http`** servers (simulating FeatureGate enabled, disabled, slow timeout, refused connection, `401`/`429`/`500`, malformed JSON, and outage recovery) alongside Express `requireFeature` and `GET /api/v1/features` routes.

## 3. Coverage Matrix

| Area | Automated Coverage |
| --- | --- |
| Health & Infra | Connected `200`, disconnected `503`, `404`, malformed JSON `400`, disallowed CORS `403`, masked `500` errors |
| Authentication & Rate Limiting | Bcryptjs hashing (`12` rounds), 72-byte password check, JWT `HS256`/`exp`/`sub` validation, cookie attributes, `GET /me` decoupled from `authLimiter`, `POST /logout` CSRF check |
| Authorization / IDOR | Cross-owner isolation across projects, environments, flags, configs, API keys, playground, and audit logs; `requireAuth` DB-lookup deduplication |
| CSRF & CORS | `Origin` + `X-CSRF-Token` validation across all `POST`/`PATCH`/`DELETE` management endpoints; cookies rejected on `/api/v1/evaluate*` |
| Deterministic Bucketing | `0–99` range, project + flag key scoping, zero `Math.random`, monotonic progression `25% -> 50% -> 75% -> 100%`, `10,000`-user empirical tolerance (`+/- 2%`) |
| API Keys & Evaluation | `256`-bit keys (`fg_live_` + 64 hex), SHA-256 hash only in storage, single vs. bulk parity, single-query bulk lookup, `Cache-Control: no-store`, `invalidKeyLimiter` counting only `401` failures |
| Audit Logs & Rollback | All 8 management actions, no-op suppression, rollback on audit failure, append-only (`404` on write methods), zero plaintext key/hash leakage |
| Frontend Reliability | Session restoration wait, `ErrorBoundary`, duplicate logout lock, modal focus restoration, `AbortController` cancellation, client audit date-range guard |
| JobNest Integration | `FEATUREGATE_ENABLED=false`, valid `false` preservation (`FLAG_DISABLED`/`ZERO_ROLLOUT`/`EXCLUDED_FROM_ROLLOUT`/`FLAG_NOT_FOUND`), `2000ms` timeout & fail-open fallback, outage recovery, `403 FEATURE_DISABLED` without ML invocation |

## 4. Statistical Tolerance Rationale

SHA-256 maps `(projectId, flagKey, userId)` uniformly onto integers `0..99`. Over `n = 10,000` independent inputs for binomial probability `p` (e.g. `p = 0.25`, `0.50`, `0.75`), standard deviation is at most `sqrt(0.25 / 10000) = 0.005` (`0.5%`), so a `+/- 2%` band (`>= 4` standard deviations) catches genuine bias or broken bucket modulo arithmetic without flaky false positives.

## 5. MongoDB Transaction & Deployment Considerations

- Audited project, flag, and API-key mutations require a **MongoDB replica set or sharded cluster** (e.g., MongoDB Atlas). A standalone `mongod` instance throws `code 20` / `IllegalOperation`, which FeatureGate translates into an explicit HTTP `503` instead of allowing partial, non-transactional writes.
- Stateless JWT logout clears `featuregate_session` and `featuregate_csrf` browser cookies, but cannot invalidate an already-stolen JWT before `JWT_EXPIRES_IN`.
- When deploying Express behind a reverse proxy or load balancer, configure Express `trust proxy` appropriately so `express-rate-limit` keys on client IPs rather than the proxy IP. Cross-site frontend/API deployments require `SameSite=None; Secure` over HTTPS and explicit `CLIENT_ORIGINS` without wildcards.

## 6. JobNest End-to-End Manual Checklist (Scenarios A–I)

JobNest is configured via `JobSeek/backend/.env` with `FEATUREGATE_ENABLED=true` and a **Production** FeatureGate API key for `job_recommendations`:

1. **Scenario A (Production enabled, `100%`)**: Student login on `http://localhost:5174` displays personalized job recommendations.
2. **Scenario B (Production disabled, `100%`)**: Refresh/refocus JobNest -> recommendations disappear while `/jobs` and `/browse` work normally.
3. **Scenario C (Production enabled, `0%`)**: Recommendations remain hidden/unavailable.
4. **Scenario D (Production enabled, `25%` or `50%`)**: Availability matches FeatureGate Playground evaluation of the student's actual MongoDB `_id`.
5. **Scenario E (Re-enable Production at `100%`)**: Recommendations return on focus/refresh without restarting JobNest.
6. **Scenario F (Change Development / Staging flags)**: JobNest behavior stays governed strictly by the **Production** API key environment.
7. **Scenario G (Stop FeatureGate backend on port `5000`)**: JobNest stays responsive within ~`2000ms`; fail-open fallback (`FEATURE_FALLBACKS.job_recommendations = true`) serves recommendations. *(Because this policy is fail-open, a FeatureGate outage can temporarily make recommendations available even if the flag was remotely disabled.)*
8. **Scenario H (Restart FeatureGate backend)**: Remote flag evaluation (including `false` kill-switch enforcement) resumes automatically without restarting JobNest.
9. **Scenario I (Direct protected API request while disabled)**: Authenticated `GET http://localhost:8000/api/recommendation/recommend-jobs/<studentUserId>` returns HTTP `403` with `code: "FEATURE_DISABLED"`.
