# FeatureGate Testing & Verification Guide

**Last Executed:** `2026-12-18` (Windows 11 / Node.js `v22.15.0` / `npm.cmd`)

This document details all automated test suites, production build checks, statistical and timeout parameters, dependency vulnerability findings, the JobNest discrepancy investigation, and manual verification statuses across **FeatureGate** and its sibling reference integration (**JobNest**).

---

## 1. Test Commands

Run from the `FeatureGate` repository root (or sibling `JobSeek` directory on Windows PowerShell using `npm.cmd`):

```powershell
# FeatureGate Backend (Vitest + Supertest)
cd server
npm.cmd test

# FeatureGate Frontend (Vitest + jsdom + React Testing Library + Vite production build)
cd ..\client
npm.cmd test
npm.cmd run build

# Standalone External Integration Example Syntax Check
cd ..
node --check examples/evaluate-flag.mjs

# JobNest Backend (Node built-in test runner, sibling JobSeek repository)
cd ..\JobSeek\backend
npm.cmd test

# JobNest Frontend Production Build
cd ..\frontend
npm.cmd run build
```

*(Automated ESLint scripts are not configured in `server/package.json` or `client/package.json`.)*

---

## 2. Consolidated Test & Build Summary (`2026-12-18`)

| Target & Command | Verification Layer | Status | Actual Observed Result |
| --- | --- | --- | --- |
| `server` (`npm.cmd test`) | **Unit + Mocked API Integration** (Vitest + Supertest; **Mongoose models & `startSession()` mocked**) | **PASSED** | `8` test files, `73` tests passed, `0` failed, `0` skipped (`8.64s`) |
| `client` (`npm.cmd test`) | **Frontend Component & Hook Tests** (Vitest + jsdom + RTL; **API services mocked**) | **PASSED** | `5` test files, `16` tests passed, `0` failed, `0` skipped (`7.96s`) |
| `client` (`npm.cmd run build`) | **Production Bundle** (`vite build`) | **PASSED** | `2370` modules transformed, `dist/` built cleanly (`8.22s`) |
| `../JobSeek/backend` (`npm.cmd test`) | **Unit + Local HTTP Integration** (`node:test` + ephemeral `node:http` servers & Express middleware) | **PASSED** | `3` suites, `17` tests passed, `0` failed, `0` skipped (`4.36s`) |
| `../JobSeek/frontend` (`npm.cmd run build`) | **Production Bundle** (`vite build`) | **PASSED** | `2273` modules transformed, `dist/` built cleanly (`11.59s`) |
| `examples/evaluate-flag.mjs` (`node --check`) | **Syntax Check** | **PASSED** | Exit code `0` (live execution depends on running FeatureGate key) |
| Live MongoDB replica-set suite | **Real DB Transactions & Indexes** | **NOT IMPLEMENTED** | Mongoose is mocked in Vitest; real transaction commits verified manually against Atlas |
| Live two-app browser E2E (`Scenarios A–I`) | **Real Cross-Process & Browser E2E** | **PENDING** | See Section 7 manual verification table |

---

## 3. Test Suites by Category (Verified File Inventory)

### A. Unit Tests
- **`server/src/tests/bucketing.test.js` (`8` tests)**: Deterministic `0–99` range, `(projectId, flagKey, userId)` JSON-tuple scoping, zero `Math.random()` usage, rule precedence (`FLAG_NOT_FOUND`, `CONFIGURATION_NOT_FOUND`, `FLAG_DISABLED`, `ZERO_ROLLOUT`, `FULL_ROLLOUT`, `<` threshold), monotonic `25% -> 50% -> 75% -> 100%` eligibility, per-bucket uniformity, and rollout distribution tolerances.
- **`../JobSeek/backend/tests/featureGate.test.js` (Suite 2: `7` tests)**: `FEATUREGATE_ENABLED=false` skip, valid `Bearer` + `userId` forwarding, explicit `false` preservation (`FLAG_DISABLED`, `ZERO_ROLLOUT`, `EXCLUDED_FROM_ROLLOUT`, `FLAG_NOT_FOUND`), timeout fallback, refused-connection fallback, HTTP `401`/`403`/`429`/`500`/`503` fallback, malformed JSON/payload fallback, and zero secret leakage in logs.

### B. Mocked API Integration Tests (Express + Supertest, Mocked Mongoose)
- **`server/src/tests/health.test.js` (`6` tests)**: `GET /api/health` connected (`200`) vs. disconnected (`503`), unknown route (`404`), malformed JSON (`400`), disallowed CORS (`403`), masked error (`500`).
- **`server/src/tests/auth.test.js` (`9` tests)**: `bcryptjs` hashing (`12` rounds), 72-byte password cap, normalized duplicate email (`409`), bad credentials (`401`), expired/HS384/deleted-user JWT rejection, strict schema rejection, `Origin` + `X-CSRF-Token` validation on logout.
- **`server/src/tests/dashboard.test.js` (`3` tests)**: Workspace summary stats, empty workspace handling, and project/flag/config/active-key counts scoped to owner.
- **`server/src/tests/projects.test.js` (`13` tests)**: Transactional 3-environment creation, cross-owner IDOR isolation, duplicate key (`409`), immutable keys, no-op `PROJECT_UPDATED` suppression, standalone DB `503` rejection, transactional deletion cleanup.
- **`server/src/tests/featureFlags.test.js` (`16` tests)**: Safe initial `false`/`0%` configs, per-project duplicate keys (`409`), cross-project key reuse, atomic `arrayFilters` env isolation, `FLAG_CREATED`/`FLAG_UPDATED`/`FLAG_CONFIGURATION_UPDATED`/`FLAG_DELETED` audit logs, deleted flag history retention, rollback on `AuditLog` failure.
- **`server/src/tests/apiKeysEvaluation.test.js` (`12` tests)**: `fg_live_` 256-bit generation, SHA-256 hash storage only, one-time plaintext return (`Cache-Control: no-store`), single vs. bulk evaluation parity (`FLAG_NOT_FOUND` included in bulk `flags`/`reasons`), idempotent revocation, invalid-key rejection, `503` evaluation DB failure vs. `false` flag.
- **`server/src/tests/phase9SecurityAndHardening.test.js` (`6` tests)**: `authLimiter` isolated from `GET /api/v1/auth/me`, `requireAuth` DB lookup deduplication across nested routers, `invalidKeyLimiter` counting strictly `401` responses, 10-endpoint `Origin` + `X-CSRF-Token` matrix, cookies rejected on `/api/v1/evaluate`, invalid rollouts (`-1`, `101`, `25.5`, `"50"`, `null`), mass-assignment rejection, `413` oversized payload, append-only `404` on audit write methods, and rollback on `AuditLog.create` error.

### C. Frontend Component & Hook Tests (`client/src/tests/`, jsdom + RTL)
- **`routingAndAuth.test.jsx` (`3` tests)**: Session-restoration loading wait, unauthenticated redirect to `/login`, authenticated route access.
- **`featureFlags.test.jsx` (`4` tests)**: Rollout draft editing without API spam on slider drag, Cancel reset, Production toggle `ConfirmDialog` before/after preview, disabled controls for missing env configs, `AbortController` race cancellation in `useFeatureFlags`.
- **`apiKeysAndPlayground.test.jsx` (`2` tests)**: One-time API key reveal + clear on close + stable `keydown` listener, Playground bucket explanation rendering + input lock.
- **`auditAndConfirmDialog.test.jsx` (`2` tests)**: `ConfirmDialog` focus trap/Escape/restore, `AuditHistory` ISO filter conversion + `AbortSignal`.
- **`phase9Reliability.test.jsx` (`5` tests)**: `ECONNABORTED`/`ERR_NETWORK` messages + `X-CSRF-Token` injection on mutations + `401` interceptor, `ErrorBoundary` fallback/recovery, `ProjectDialog` focus restoration, `AuditHistory` client `From > To` guard, `LoginPage` query-string preservation + `Header` duplicate-logout lock.

### D. JobNest Local HTTP & Route Integration Tests (`../JobSeek/backend/tests/`)
- **`auth.test.js` (`4` tests)**: Registration phone formatting/email normalization, duplicate check pre-upload, case-insensitive login HttpOnly cookie, and error JSON handling.
- **`featureGate.test.js` (Suite 3: `6` tests)**: `requireFeature` (`200` vs. `403 FEATURE_DISABLED` without downstream ML invocation), `isAuthenticated` invalid-JWT `401`, `GET /api/v1/features` auth + `req.id` forwarding + `Cache-Control: no-store` + zero key leakage, `/api/recommendation/recommend-jobs/:userId` auth (`401`)/ownership (`403`)/`FEATURE_DISABLED` (`403`) with ordinary `/api/v1/job/get` unaffected, outage-to-recovery state resumption without restart, and `0%`/`50%`/`100%` rollout tests through `GET /api/v1/features` with sanitized `[FeatureGate Debug]` logs.

---

## 4. Timeout & Statistical Tolerance Parameters

- **Request Timeouts**:
  - **FeatureGate Frontend Axios Client (`client/src/lib/api.js`)**: `8000ms` HTTP timeout (`ECONNABORTED` mapped to a user-facing timeout message).
  - **JobNest Runtime Default (`FEATUREGATE_TIMEOUT_MS`)**: `2000ms` (`AbortSignal.timeout(2000)` in `services/featureGate.service.js`), preventing slow or stopped FeatureGate instances from stalling JobNest requests.
  - **JobNest Timeout Unit Test (`featureGate.test.js`)**: Configures `FEATUREGATE_TIMEOUT_MS: "50"` against a `400ms` delayed local HTTP response to verify `TimeoutError` fallback deterministically in milliseconds.
- **Statistical Tolerance (`server/src/tests/bucketing.test.js`, `n = 10,000` users)**:
  - **Per-Bucket Uniformity (`100` buckets, `0..99`)**: Expected count is `100` per bucket (`sigma = sqrt(10000 * 0.01 * 0.99) = 9.95`). Asserts `60 < count < 140` (`+/- 40`, `~4.02` standard deviations).
  - **Rollout Thresholds (`25%`, `50%`, `75%`)**: Expected pass counts are `2500`, `5000`, and `7500` (`sigma <= sqrt(10000 * 0.25) = 50`, i.e., `<= 0.5%`). Asserts `+/- 2%` (`2300–2700`, `4800–5200`, `7300–7700`, `>= 4` standard deviations), reliably detecting hashing/modulo bias without flaky failures.

---

## 5. JobNest Discrepancy Investigation & Resolution

During manual testing, direct evaluation of an authenticated student account (`<student_user_a>`) in FeatureGate returned `enabled: false`, while JobNest's `GET /api/v1/features` returned `{"success":true,"data":{"flags":{"job_recommendations":true}}}`.

- **Root Cause**: JobNest's local backend environment file (`backend/.env` in the sibling `JobSeek` repository) still had `FEATUREGATE_ENABLED=false` and an empty `FEATUREGATE_API_KEY`. As designed for disabled mode, `isFeatureEnabled()` skipped the HTTP call to FeatureGate and returned the fail-open fallback (`true`).
- **Fixes Applied in JobNest**:
  - Updated `backend/index.js` to load `backend/.env` via `path.resolve(__dirname, ".env")` so starting the server from the parent directory never bypasses `.env`.
  - Updated `services/featureGate.service.js` to trim `FEATUREGATE_ENABLED`, strip accidental trailing `/api` on `FEATUREGATE_URL`, and strip accidental `Bearer ` prefixes on `FEATUREGATE_API_KEY`.
  - Strengthened response headers in `controllers/feature.controller.js` (`Cache-Control: no-store, no-cache, must-revalidate`, `Pragma: no-cache`, `Expires: 0`).
  - Added temporary development-only `[FeatureGate Debug]` logging (`integrationEnabled`, `userId`, `flagKey`, `httpStatus`, `decision`, `fallbackUsed`, `fallbackReason`), suppressed in `production`/`test` unless `FEATUREGATE_DEBUG_LOGS=true`, never logging API keys or JWTs.
  - Added regression test in `tests/featureGate.test.js` confirming `0%`, `50%`, and `100%` rollouts through `GET /api/v1/features` preserve valid `false` decisions end-to-end.
- **Fail-Open Trade-Off**: `FEATURE_FALLBACKS.job_recommendations` remains `true` (fail-open) so a FeatureGate server outage degrades gracefully instead of breaking job recommendations. **Trade-off:** during an outage or misconfiguration (`FEATUREGATE_ENABLED=false`), recommendations become available even if `job_recommendations` was remotely disabled. Switch `FEATURE_FALLBACKS[FEATURE_KEYS.JOB_RECOMMENDATIONS]` to `false` in `backend/constants/featureFlags.js` for strict fail-closed enforcement.

---

## 6. Dependency Vulnerability Audit (`npm.cmd audit --json` & `npm.cmd outdated --json`)

| Package Scope | Audit Counts (`npm.cmd audit --json`) | Compatible Patch Status & Mitigations |
| --- | --- | --- |
| **FeatureGate Client (`client/`)** | **`0` vulnerabilities** | Clean (`npm.cmd audit` exited `0`). |
| **FeatureGate Server (`server/`)** | **`8` total** (`4` critical, `1` high, `3` moderate) | All affected dependencies are already on latest compatible `wanted` semver releases (`mongoose@8.24.15`, `zod@3.25.76`, `vitest@3.2.7`). Advisories require **major upgrades**: `mongoose` `v9` (`mongodb` driver SRV/OIDC/timeout), `zod` `v4` (oversized constrained collections memory DoS), dev-only `vitest` `v5` (`@vitest/mocker`/`tinypool`), and `minimatch` via dev-only `nodemon`. **Mitigations:** `10kb` JSON body limit + `.strict()` Zod schemas constrain input size; server never exposes client-supplied DB/OIDC URIs; `vitest`/`nodemon` are dev-only. |
| **JobNest Backend (`../JobSeek/backend`)** | **`16` total** (`3` critical, `11` high, `2` moderate) | Unpatched upstream advisories in `body-parser`, `proxy-addr`, `qs`, `brace-expansion`, `semver`, etc.; left unmodified per phase scope to avoid breaking existing JobNest code. |
| **JobNest Frontend (`../JobSeek/frontend`)** | **`36` total** (`2` critical, `18` high, `15` moderate, `1` low) | Existing JobNest packages (`axios`, `@remix-run/router`, `vite`, `ws`, `@babel/*`, `yaml`, `ajv`); not force-upgraded to avoid breaking React 18 / Vite 5 compatibility. |

---

## 7. Manual Verification Results (Live Two-App E2E)

### Prior Standalone FeatureGate Manual Observations (Pre-Integration)
- Direct API key authentication, `100%` -> `true`, `0%` -> `false`, partial `50%` rollout split across `user1`–`user10`, and deterministic repeatability across requests were manually verified against FeatureGate. *(Live two-app JobNest verification with Production API key configured remains pending below.)*

### JobNest Integration Scenarios (Scenarios A–I)

| Scenario | Expected Behavior | Actual Observed Behavior | Status | Evidence |
| --- | --- | --- | --- | --- |
| **A: Production enabled, `100%`** | Student login shows personalized job recommendations on Home | Not yet re-run live after `.env` key update *(simulated `100%` -> `true` passes in `featureGate.test.js`)* | **PENDING** | Automated local-HTTP mock in `featureGate.test.js`; live E2E pending |
| **B: Production disabled, `100%`** | Focus/refresh hides recommendations; `/jobs` & `/browse` stay functional | Discrepancy investigated (`FEATUREGATE_ENABLED=false` in `.env` returned `true`); live `.env` re-test pending | **PENDING** | Root cause documented in Section 5; automated `false` preservation verified in `featureGate.test.js` |
| **C: Production enabled, `0%`** | Personalized recommendations unavailable | Simulated `0%` -> `false` passes in `featureGate.test.js`; live browser check pending | **PENDING** | Automated local-HTTP test passes (`17/17`); live browser E2E pending |
| **D: Production enabled, `25%` or `50%`** | Availability matches FeatureGate Playground bucket for actual student `_id` | Direct FeatureGate `50%` verified earlier; automated `50%` per-student parity passes in `featureGate.test.js`; live JobNest check pending | **PENDING** | `bucketing.test.js` (`73/73` server) & `featureGate.test.js` (`17/17` JobNest) pass; live check pending |
| **E: Re-enable Production `100%`** | Recommendations return on reload/focus without restarting JobNest | Not yet executed live across both running servers | **PENDING** | Covered in `featureGate.test.js`; live browser E2E pending |
| **F: Change Dev / Staging configs** | JobNest remains controlled exclusively by the **Production** API key | Not yet executed live across both running servers | **PENDING** | Environment scoping tested in `apiKeysEvaluation.test.js` |
| **G: FeatureGate backend stopped** | JobNest completes request within `~2000ms` using fail-open fallback (`true`) | Simulated outage fallback + recovery passes in `featureGate.test.js`; live process-stop check pending | **PENDING** | `featureGate.test.js` ("recovers from FeatureGate outage...") passes |
| **H: FeatureGate backend restarted** | Remote flag evaluation (`false` kill switch) resumes without restarting JobNest | Simulated outage -> restart -> `false` recovery passes in `featureGate.test.js`; live check pending | **PENDING** | `featureGate.test.js` passes |
| **I: Direct protected API request when disabled** | Authenticated `GET /api/recommendation/recommend-jobs/<student_id>` returns `403` `FEATURE_DISABLED` | Enforced in `recommendation.routes.js` & verified in `featureGate.test.js` (`403` + `0` ML calls); live `curl` re-check pending | **PENDING** | `featureGate.test.js` (`17/17` passing) |

---

## 8. Testing Screenshots

UI verification screenshots have been captured and embedded in `README.md` under `screenshots/`:
- [screenshots/07-playground.png.png](screenshots/07-playground.png.png) — Developer Evaluation Playground (`job_recommendations`).
- [screenshots/08-audit-logs.png.png](screenshots/08-audit-logs.png.png) — Transactional Audit Logs before/after diffs.
- [screenshots/09-jobnest-enabled.png.png](screenshots/09-jobnest-enabled.png.png) — Live JobNest `50%` Production rollout comparison (included vs. excluded student).
- [screenshots/10-jobnest-disabled.png.png](screenshots/10-jobnest-disabled.png.png) — JobNest with `job_recommendations` toggled off (`Browse Jobs` intact).

*(Automated Vitest/Node test runs in Section 2 were verified directly in terminal output; no separate terminal screenshot PNGs are stored in `screenshots/`.)*
