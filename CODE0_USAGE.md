# Code0 Usage & AI-Assisted Development Log

This document records how the **Code0 VS Code extension** assisted in building **FeatureGate**, organized into five consolidated development activities backed by repository task artifacts (`.code0/tasks/`), Git commits, source files, and automated test suites.

## Scope & Evidence Transparency

- **Attributed Code0 Scope**: Commits `fe7855c` through `b981bc7` (corresponding to `.code0/tasks/*.md` artifacts recorded in this repository).
- **Non-Code0 Scope**: Subsequent dashboard consolidation (`6882e3a`), sibling JobNest integration (`69ab2d7`), and final security/reliability QA & documentation (`cfc618f` onward) were performed outside Code0 and are intentionally **not** attributed to Code0.
- **Evidence Boundary**: Raw prompt transcripts and external plan files under `~/.code0/plans/` live outside this Git repository and are inaccessible from the workspace. Where exact prompt wording, rejected alternatives, or unrecorded manual session logs cannot be read from repository history, this document states that unavailability explicitly rather than inventing details.
- **Test Boundary**: Automated backend Vitest + Supertest suites (`server/src/tests/`) mock Mongoose models and `mongoose.startSession()` to run deterministically without requiring a local replica set; live MongoDB replica-set transactions and two-app behavior require manual verification against MongoDB Atlas.

---

## Five Code0-Assisted Development Activities

### 1. MERN Application Foundation & Architecture

- **Task Objective**: Inspect the initial workspace, verify architectural/schema feasibility, scaffold the Express 5 ES-module API and React/Vite frontend foundations, and implement a database-aware `GET /api/health` readiness endpoint.
- **How Code0 Assisted**: Analyzed project requirements, generated the initial backend (`app.js`, `server.js`, `env.js`, `database.js`, `errorHandler.js`, `healthRoutes.js`) and frontend scaffold (`client/`), and wired Vitest + Supertest (`health.test.js`).
- **Suggested Implementation**: Proposed a modular Express entry point paired with `helmet`, `cors`, Mongoose connection bootstrapping, and a Vite + Tailwind frontend landing shell displaying backend/database health.
- **Independent Verification**:
  - Re-ran dependency installation on Windows using `npm.cmd` (`npm.ps1` was blocked by PowerShell execution policy) from the exact `server/` and `client/` directories.
  - Verified automated tests in [server/src/tests/health.test.js](server/src/tests/health.test.js) (`6` mocked-connection/Supertest tests covering `200` connected, `503` disconnected, `404`, `400` invalid JSON, `403` CORS rejection, and `500` error masking) and Vite production build.
  - *Unavailable record*: Original interactive terminal logs from Code0's failed directory commands are outside Git.
- **Developer Decisions & Modifications**:
  - Corrected several scaffold issues in commit `c023ca7` after inspecting Code0's generated files: removed an accidental self-referential `"featuregate-server": "file:"` entry from [server/package.json](server/package.json), added missing [client/.env.example](client/.env.example), and aligned [server/.env.example](server/.env.example) to safe placeholders (`PORT`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CLIENT_URL`) while cleaning real Atlas credentials out of the working environment setup.
  - Refactored `GET /api/health` into layered [healthController.js](server/src/controllers/healthController.js) and [healthService.js](server/src/services/healthService.js), added ISO UTC `timestamp`, and allowed degraded startup returning HTTP `503` when MongoDB is unavailable instead of crashing the server process.
- **Final Outcome**: Stable, testable Express + React foundation with database-aware health checks and clean `.env.example` templates.
- **Supporting Evidence**:
  - Task artifact: [.code0/tasks/6b23826a86ad9a17e291ae18.md](.code0/tasks/6b23826a86ad9a17e291ae18.md)
  - Commits: `fe7855c`, `c023ca7`
  - Source & tests: [server/src/app.js](server/src/app.js), [server/src/server.js](server/src/server.js), [server/src/controllers/healthController.js](server/src/controllers/healthController.js), [server/src/services/healthService.js](server/src/services/healthService.js), [server/src/tests/health.test.js](server/src/tests/health.test.js), [client/src/pages/LandingPage.jsx](client/src/pages/LandingPage.jsx)

---

### 2. Developer Authentication & Cookie-Based CSRF Protection

- **Task Objective**: Build developer registration, login, session restoration, and logout backed by hashed passwords, JWT authentication, strict validation, and browser CSRF defenses.
- **How Code0 Assisted**: Generated the [User](server/src/models/User.js) Mongoose schema, `bcryptjs` hashing + `jsonwebtoken` helpers, Zod auth validators, Express middleware/controllers, frontend auth forms/guards, and unit/Supertest cases. Followed up with a second Code0 task to migrate versioned routes (`/api/v1/auth/*`) from token storage to `HttpOnly` cookie sessions with CSRF double-submit verification.
- **Suggested Implementation**: Initially implemented token persistence via `client/src/lib/authStorage.js`, then replaced it with `HS256` JWTs in `HttpOnly`, `SameSite=Lax` cookies (`featuregate_session`), readable `featuregate_csrf` cookies checked against `X-CSRF-Token`, allowlisted `Origin`/CORS validation, and session restoration via `GET /api/v1/auth/me`.
- **Independent Verification**:
  - Verified automated auth tests in [server/src/tests/auth.test.js](server/src/tests/auth.test.js) (`9` mocked-User Supertest tests covering bcrypt hashing, duplicate email normalization, invalid passwords, expired/HS384/deleted-user JWTs, strict payload rejection, untrusted `Origin`, and CSRF token mismatches on logout) and client routing tests in [client/src/tests/routingAndAuth.test.jsx](client/src/tests/routingAndAuth.test.jsx).
  - *Unavailable record*: Exact prompt transcript and manual browser test timestamps from the Code0 session are not stored in Git (`[Developer to confirm manual auth walkthrough notes if needed]`).
- **Developer Decisions & Modifications**:
  - Rejected keeping JWTs in browser `localStorage`/`authStorage.js` (removed in `c9432a0`) in favor of `HttpOnly` cookies + `Origin` + `X-CSRF-Token` validation to reduce XSS token-theft exposure.
  - Enforced strict 72-byte UTF-8 password length validation in [authSchemas.js](server/src/validators/authSchemas.js) to avoid silent `bcryptjs` truncation.
- **Final Outcome**: Cookie-authenticated developer sessions with zero frontend JWT storage and verified CSRF/Origin checks.
- **Supporting Evidence**:
  - Task artifacts: [.code0/tasks/6b23a5bdad5632a2415f7c6b.md](.code0/tasks/6b23a5bdad5632a2415f7c6b.md), [.code0/tasks/6b23e91286ad9a17e291f4a1.md](.code0/tasks/6b23e91286ad9a17e291f4a1.md)
  - Commits: `c023ca7`, `c9432a0`
  - Source & tests: [server/src/models/User.js](server/src/models/User.js), [server/src/services/authService.js](server/src/services/authService.js), [server/src/middleware/requireAuth.js](server/src/middleware/requireAuth.js), [server/src/middleware/csrfProtection.js](server/src/middleware/csrfProtection.js), [server/src/utils/authCookies.js](server/src/utils/authCookies.js), [client/src/context/AuthContext.jsx](client/src/context/AuthContext.jsx), [server/src/tests/auth.test.js](server/src/tests/auth.test.js)

---

### 3. Project, Environment & Feature Flag Management

- **Task Objective**: Implement owner-scoped project management with immutable keys and three fixed environments (`Development`, `Staging`, `Production`), followed by per-environment feature flag CRUD, safe defaults, rollout configuration controls, and atomic cleanup.
- **How Code0 Assisted**: Scaffolded the [Project](server/src/models/Project.js), [Environment](server/src/models/Environment.js), and [FeatureFlag](server/src/models/FeatureFlag.js) schemas, strict Zod validators, transactional service operations (`withTransaction`), nested routes, React flag/project dialogs, and automated mocked-DB test suites across two incremental plans.
- **Suggested Implementation**: Modeled environments as a distinct collection indexed by `{ projectId, key }`, stored per-flag environment configurations as embedded subdocuments updated atomically with MongoDB `arrayFilters`, coordinated concurrent project deletion using `flagMutationVersion`, and added React rollout controls with Production confirmation prompts.
- **Independent Verification**:
  - Executed [server/src/tests/projects.test.js](server/src/tests/projects.test.js) (`13` mocked-Mongoose tests covering ownership IDOR checks, 3-environment creation, immutable keys, and delete cascade) and [server/src/tests/featureFlags.test.js](server/src/tests/featureFlags.test.js) (`16` mocked-Mongoose tests covering safe `false`/`0%` defaults, `arrayFilters` isolation, invalid rollout rejections, and standalone DB `503` handling).
  - *Unavailable record*: Detailed chat-level manual verification notes and real MongoDB Atlas write-conflict test logs for these two Code0 plans are not saved in Git (`[Developer to confirm any manual Atlas checks performed during Phases 3–4]`).
- **Developer Decisions & Modifications**:
  - Preserved strict owner isolation (`404` on non-owned project lookups), immutable keys derived once at creation, safe initial state (`enabled: false`, `rolloutPercentage: 0`), and rollback on standalone `mongod` via HTTP `503` rather than silently downgrading transactions to non-atomic writes.
- **Final Outcome**: Owner-isolated multi-environment projects and flag management controls ready for runtime evaluation.
- **Supporting Evidence**:
  - Task artifacts: [.code0/tasks/6b23ec867db42e8b273a72de.md](.code0/tasks/6b23ec867db42e8b273a72de.md), [.code0/tasks/6b23f49386ad9a17e291fd52.md](.code0/tasks/6b23f49386ad9a17e291fd52.md)
  - Commits: `bd8aaaf`, `1c3632a`
  - Source & tests: [server/src/models/Project.js](server/src/models/Project.js), [server/src/models/Environment.js](server/src/models/Environment.js), [server/src/models/FeatureFlag.js](server/src/models/FeatureFlag.js), [server/src/services/projectService.js](server/src/services/projectService.js), [server/src/services/featureFlagService.js](server/src/services/featureFlagService.js), [server/src/tests/projects.test.js](server/src/tests/projects.test.js), [server/src/tests/featureFlags.test.js](server/src/tests/featureFlags.test.js)

---

### 4. Deterministic Feature Evaluation & Secure API Keys

- **Task Objective**: Build a deterministic SHA-256 percentage rollout engine, environment-scoped API key lifecycle (`create`, `list`, `revoke`), external evaluation endpoints (`/api/v1/evaluate` and `/bulk`), and a developer evaluation playground.
- **How Code0 Assisted**: Designed and generated [bucketing.js](server/src/utils/bucketing.js), [apiKey.js](server/src/utils/apiKey.js), [ApiKey](server/src/models/ApiKey.js), [apiKeyAuth.js](server/src/middleware/apiKeyAuth.js), [evaluationService.js](server/src/services/evaluationService.js), rate limiters in [evaluationRoutes.js](server/src/routes/evaluationRoutes.js), frontend key/playground/integration UI components, and Vitest test suites.
- **Suggested Implementation**: Generated `fg_live_` `256`-bit random keys stored strictly as SHA-256 `keyHash` (`select: false`), enforced single `$in` queries for bulk evaluation (`1–50` keys), computed `bucket = sha256(JSON.stringify([projectId, flagKey, userId])).readUInt32BE(0) % 100`, and displayed plaintext secrets only once at creation.
- **Independent Verification**:
  - **Automated Tests (mocked DB)**: Verified [server/src/tests/bucketing.test.js](server/src/tests/bucketing.test.js) (`8` tests covering `0–99` range, `10,000`-user uniformity & rollout tolerances, zero `Math.random()`, and monotonic `25% -> 50% -> 75% -> 100%`) and [server/src/tests/apiKeysEvaluation.test.js](server/src/tests/apiKeysEvaluation.test.js) (`12` mocked-Mongoose Supertest tests verifying key hashing, one-time reveal, single/bulk parity, and revocation).
  - **Manual Developer Verification**: Independently tested live against the running FeatureGate API (`enabled: true` at `100%` -> `true`; `0%` -> `false`; partial `50%` rollout split `user1`–`user10` stably across repeated calls: `user1`, `user4`, `user5`, `user8`, `user9`, `user10` returned `true`, and `user2`, `user3`, `user6`, `user7` returned `false`, remaining identical on repeat evaluation).
- **Developer Decisions & Modifications**:
  - Kept developer JWT cookie auth strictly separate from Bearer API key auth so browser cookies cannot authenticate `/api/v1/evaluate` and API keys cannot mutate flags or read developer endpoints.
- **Final Outcome**: Repeatable, monotonic evaluation engine with hashed one-time API keys verified both automatically (mocked DB) and manually on `0%`, `50%`, and `100%`.
- **Supporting Evidence**:
  - Task artifact: [.code0/tasks/6b24f4c29fdaa47ee65173a4.md](.code0/tasks/6b24f4c29fdaa47ee65173a4.md)
  - Commit: `9caebeb`
  - Source & tests: [server/src/utils/bucketing.js](server/src/utils/bucketing.js), [server/src/utils/apiKey.js](server/src/utils/apiKey.js), [server/src/models/ApiKey.js](server/src/models/ApiKey.js), [server/src/services/evaluationService.js](server/src/services/evaluationService.js), [server/src/services/apiKeyService.js](server/src/services/apiKeyService.js), [server/src/tests/bucketing.test.js](server/src/tests/bucketing.test.js), [server/src/tests/apiKeysEvaluation.test.js](server/src/tests/apiKeysEvaluation.test.js)

---

### 5. Transactional Audit Logging & History

- **Task Objective**: Add an append-only audit log capturing who changed what, where, and when across project, flag, configuration, and API key operations, with filterable pagination and transactional consistency.
- **How Code0 Assisted**: Created [auditActions.js](server/src/constants/auditActions.js), the immutable [AuditLog](server/src/models/AuditLog.js) schema with compound indexes, centralized [auditService.js](server/src/services/auditService.js) + [auditQueryService.js](server/src/services/auditQueryService.js), `GET /api/v1/projects/:projectId/audit-logs`, and the [AuditHistory](client/src/components/audit/AuditHistory.jsx) UI showing readable before/after diffs.
- **Suggested Implementation**: Integrated `createAuditLog(event, session)` inside existing MongoDB transactions so failed audit writes abort business mutations, suppressed no-op events and duplicate API-key revocation logs, retained `FLAG_DELETED` logs after flag deletion, and cleaned up project audit logs inside transactional project deletion.
- **Independent Verification**:
  - Verified automated tests (mocked Mongoose models & `withTransaction` sessions) inside [server/src/tests/projects.test.js](server/src/tests/projects.test.js), [server/src/tests/featureFlags.test.js](server/src/tests/featureFlags.test.js), and [server/src/tests/apiKeysEvaluation.test.js](server/src/tests/apiKeysEvaluation.test.js) covering all 8 actions, no-op skipping, rollback when `AuditLog.create` throws, zero secret/hash snapshots, and cross-project isolation.
  - *Unavailable record*: Notice `.code0/tasks/6b24fea61e966c2ba1d41fdb.md` still shows unchecked task boxes (`- [ ]`) in the saved note even though commit `b981bc7` landed the full implementation and tests; any separate manual UI walkthrough transcript from that session is not in Git (`[Developer to confirm manual audit UI check before submission]`).
- **Developer Decisions & Modifications**:
  - Intentionally omitted `POST`/`PATCH`/`PUT`/`DELETE` routes on `/audit-logs` (`404`) and excluded `/api/v1/evaluate*` requests from audit logging so evaluation traffic cannot bloat audit storage.
- **Final Outcome**: Append-only management audit history with before/after diffs and transactional atomicity guarantees.
- **Supporting Evidence**:
  - Task artifact: [.code0/tasks/6b24fea61e966c2ba1d41fdb.md](.code0/tasks/6b24fea61e966c2ba1d41fdb.md)
  - Commit: `b981bc7`
  - Source & tests: [server/src/constants/auditActions.js](server/src/constants/auditActions.js), [server/src/models/AuditLog.js](server/src/models/AuditLog.js), [server/src/services/auditService.js](server/src/services/auditService.js), [server/src/services/auditQueryService.js](server/src/services/auditQueryService.js), [client/src/components/audit/AuditHistory.jsx](client/src/components/audit/AuditHistory.jsx), [server/src/tests/projects.test.js](server/src/tests/projects.test.js)

---

## AI-Assisted Development Experience

- **Workflow**: FeatureGate followed a plan-first incremental workflow with Code0—scoping one architectural layer at a time (`foundation -> auth -> projects/flags -> keys/evaluation -> audit logs`), reviewing generated code locally, executing unit/API tests, and fixing environment or security gaps before moving on.
- **Limitations of AI-Generated Code Observed**:
  - Generated Windows terminal assumptions needed manual correction (`npm.ps1` execution policy blocks vs. `npm.cmd`, working-directory mismatches).
  - Package manifests and env templates required manual auditing (catching a self-referential dependency in `server/package.json` and missing `client/.env.example`, and enforcing strict non-secret templates).
  - Early client auth storage (`authStorage.js`) required deliberate architectural refinement into `HttpOnly` cookie + CSRF protection (`c9432a0`).
  - Automated backend suites generated alongside each milestone mocked Mongoose rather than spinning up a live MongoDB replica set, making manual Atlas checks and separate negative/security testing essential.
- **Independent Verification & Learning Outcomes** *(personal reflection below flagged for developer confirmation)*:
  - `[Developer to confirm/personalize reflection:]` Working through Code0's scaffolds reinforced checking security boundaries firsthand (separating JWT cookie auth from Bearer API keys, checking bcrypt's 72-byte limit, validating MongoDB transaction behavior on replica sets vs. standalone servers, and verifying deterministic hashing outputs across `0%`, `50%`, and `100%` rollouts manually).

---

## Repository Security & Credential Audit Findings

An automated inspection across `.code0/tasks/`, documentation files, and Git commit history (`git log --all -p` on env templates and `.code0/`) checked for exposed MongoDB URIs, API keys (`fg_live_...`), JWT secrets, and personal Windows paths:

- **Git History & `.code0/tasks/`**: Zero plaintext `.env` files, `fg_live_...` keys, `JWT_SECRET` values, MongoDB Atlas SRV connection strings with credentials, or machine-specific user home paths were found in committed `.code0/tasks/` artifacts or Git history (`server/.env.example` in `fe7855c` and `c023ca7` already contained only placeholder strings).
- **Pre-Commit Working Tree Incident (Foundation Phase)**: Early documentation notes recorded that real MongoDB Atlas credentials had briefly appeared in the working `server/.env.example` before being cleaned up prior to commit `c023ca7`. Even though no Atlas URI with credentials appears in the committed Git history inspected (`git log --all`), if that credential string was ever shared or pasted elsewhere, **rotate the MongoDB Atlas database user password** before public submission as a precaution.
- **Documentation Hygiene**: Actual student MongoDB IDs and absolute local paths were removed and anonymized (`<student_user_a>`) across `README.md`, `TESTING.md`, and `DEMO_SCRIPT.md`.
