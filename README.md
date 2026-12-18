# FeatureGate

**FeatureGate** is a MERN-based dynamic feature flag and release management platform that decouples **code deployment** from **feature release**. Teams integrate a feature key once and remotely manage availability across isolated environments using kill switches, deterministic percentage rollouts, environment-scoped API keys, and transactional audit logs.

> Built for the **Frigga Cloud Labs Software Developer Intern** technical assessment. Both FeatureGate and its local reference integration (**JobNest**) run locally on separate databases and REST APIs.

- **API Reference**: [API.md](API.md)
- **Testing & Verification**: [TESTING.md](TESTING.md)
- **AI-Assisted Development Log**: [CODE0_USAGE.md](CODE0_USAGE.md)

---

## Problem Statement & Proposed Solution

### The Problem
In traditional release workflows, developers implement a feature, deploy the application, and expose it to all users immediately. If a feature introduces bugs, latency, or unexpected load, disabling it often requires another code change and full redeployment.

### The Solution
FeatureGate separates shipping code from enabling it for users:
- **Emergency Kill Switches**: Disable a feature remotely in an environment without rebuilding, restarting, or redeploying the external application.
- **Deterministic Gradual Rollouts**: Release features incrementally (`0–100%`) while keeping user assignments stable across requests without per-user database tables.
- **Environment Isolation**: Configure `Development`, `Staging`, and `Production` independently, each authenticated by its own server-side API key.
- **Change Accountability**: Capture before/after snapshots and actor metadata atomically alongside every management change.

*(FeatureGate returns remote evaluation decisions over REST; it does not automatically deploy applications or wire unintegrated features into external codebases.)*

---

## Key Features

- **Developer Accounts & Cookie Sessions**: Registration, login, and logout backed by `bcryptjs` (`12` rounds), `HS256` JWT `HttpOnly`/`SameSite=Lax` cookies, allowlisted CORS/Origin enforcement, and double-submit `X-CSRF-Token` validation.
- **Owner-Scoped Projects & Environments**: Immutable per-owner project keys and automatic transactional creation of `Development`, `Staging`, and `Production`.
- **Environment-Specific Feature Flags**: Immutable snake_case keys initialized safely (`enabled: false`, `0%`), with atomic subdocument updates via MongoDB `arrayFilters` and Production change confirmations.
- **Deterministic Evaluation & Playground**: SHA-256 `(projectId, flagKey, userId)` `0–99` bucketing, single (`POST /api/v1/evaluate`) and single-query bulk (`POST /api/v1/evaluate/bulk`) endpoints, plus an interactive developer Playground.
- **Scoped API Keys**: `256`-bit `fg_live_...` tokens hashed with SHA-256 before persistence, shown once on creation, and idempotently revocable.
- **Transactional Audit History**: Append-only change log capturing 8 management actions inside the same MongoDB transaction as the underlying mutation, with filterable pagination and diffs.
- **Reference Integration (`JobNest`)**: Remote control of JobNest's `job_recommendations` system using one **Production** API key, authenticated student MongoDB IDs, bounded timeouts, and fail-open fallback.

---

## Screenshots

### Developer Authentication and Dashboard

![FeatureGate Developer Login](screenshots/01-login.png.png)
*Developer sign-in screen using cookie-backed session authentication and dark-mode dashboard layout.*

![FeatureGate Workspace Overview](screenshots/02-dashboard.png.png)
*Authenticated workspace overview displaying total projects, feature flags, enabled environment configurations, active API keys, and the `JobNest` project card.*

### Project and Environment Management

![FeatureGate Project Overview](screenshots/03-project-overview.png.png)
*`JobNest` project overview scoped to an active environment (`Development`, `Staging`, or `Production`) with copyable immutable project key (`jobnest`) and recent activity.*

### Feature Flag Configuration and Percentage Rollouts

![FeatureGate Feature Flags Disabled](screenshots/04-feature-flags.png.png)
*Environment-specific feature flag list showing `Job Recommendations (job_recommendations)` disabled at `0%` in Development with search and status filtering.*

![FeatureGate Percentage Rollout Configuration](screenshots/05-rollout-config.png.png)
*Rollout configuration enabled at `50%` using the percentage slider and explicit `Save rollout` control.*

### Environment-Specific API Key Management

![FeatureGate API Keys and Integration Guide](screenshots/06-api-keys.png.png)
*Environment-scoped API keys view alongside the server-side integration checklist and safe `.env` placeholder template (`YOUR_API_KEY`).*

### Evaluation Playground

![FeatureGate Evaluation Playground](screenshots/07-playground.png.png)
*Developer Evaluation Playground configured for `job_recommendations` alongside deterministic SHA-256 `0–99` bucketing behavior notes.*

### Transactional Audit History

![FeatureGate Audit Logs](screenshots/08-audit-logs.png.png)
*Read-only, append-only Audit Logs displaying filter controls and chronological before/after diffs (`63% -> 50%`, `0% -> 63%`, `Disabled -> Enabled`).*

### JobNest Recommendations Enabled and Disabled

![JobNest Partial 50% Rollout Comparison](screenshots/09-jobnest-enabled.png.png)
*Live `Production` `50%` rollout split across two logged-in JobNest students: one student is excluded (ordinary job browsing shown), while `user1` is deterministically included and sees personalized recommendations.*

![JobNest Flag Disabled](screenshots/10-jobnest-disabled.png.png)
*Toggling `job_recommendations` off in FeatureGate (preserving the saved `50%` threshold while disabled) while JobNest hides personalized recommendations and keeps normal job browsing operational.*

---

## System Architecture

### Overall System Architecture

```mermaid
flowchart LR
    Dev["Developer Browser"] -->|"Cookie Auth + X-CSRF-Token"| FG_UI["FeatureGate React UI (:5173)"]
    FG_UI -->|"/api/v1/*"| FG_API["FeatureGate Express API (:5000)"]
    FG_API -->|"Mongoose + Transactions"| FG_DB[("MongoDB Replica Set / Atlas")]

    Student["JobNest Student Browser"] -->|"JWT Cookie + GET /api/v1/features"| JN_UI["JobNest React UI (:5174)"]
    JN_UI -->|"GET /api/recommendation/recommend-jobs/:userId"| JN_API["JobNest Express API (:8000)"]
    JN_API -->|"POST /api/v1/evaluate (Bearer Production Key)"| FG_API
    JN_API --> JN_DB[("JobNest MongoDB")]
    JN_API -->|"Port 5001 (only when enabled)"| ML["Flask ML Service / Node Fallback"]
```

### Backend Layered Architecture

```mermaid
flowchart LR
    Req["HTTP Request"] --> Routes["Express Routes (Rate Limiters, Origin, CSRF)"]
    Routes --> Mw["Middleware (requireAuth / requireApiKey, validateBody)"]
    Mw --> Ctrl["Controllers (HTTP Parsing & Serialization)"]
    Ctrl --> Svc["Services (Transactions, Rules, Bucketing)"]
    Svc --> Models["Mongoose Models (Schemas, Indexes, Immutability)"]
    Models --> DB[("MongoDB")]
```

### Feature Evaluation Request Lifecycle

```mermaid
sequenceDiagram
    actor Student as JobNest Student
    participant FE as JobNest Frontend (:5174)
    participant JN as JobNest Backend (:8000)
    participant FG as FeatureGate API (:5000)
    participant ML as Recommendation Engine

    FE->>JN: GET /api/v1/features (HttpOnly JWT cookie)
    JN->>JN: Extract req.id from verified JWT
    JN->>FG: POST /api/v1/evaluate (Bearer Production Key, { flagKey: "job_recommendations", userId })
    FG->>FG: Lookup keyHash -> Project & Env -> Evaluate SHA-256 bucket
    FG-->>JN: 200 { success: true, data: { flagKey, enabled, reason } }
    JN-->>FE: 200 { success: true, data: { flags: { job_recommendations } } } (no-store)
    alt Flag enabled
        FE->>JN: GET /api/recommendation/recommend-jobs/:userId
        JN->>FG: Verify via requireFeature("job_recommendations")
        FG-->>JN: enabled: true
        JN->>ML: Run personalized job matching
        ML-->>JN: Ranked job recommendations
        JN-->>FE: 200 Personalized recommendations
    else Flag disabled
        FE->>FE: Hide recommendations (/jobs and /browse remain available)
        Note over JN: Direct API requests receive 403 FEATURE_DISABLED before ML runs
    end
```

### Database Entity Relationships

```mermaid
erDiagram
    User ||--o{ Project : "owns (ownerId)"
    User ||--o{ ApiKey : "createdBy"
    User ||--o{ AuditLog : "actorId"
    Project ||--|{ Environment : "3 fixed envs (projectId)"
    Project ||--o{ FeatureFlag : "contains (projectId)"
    Project ||--o{ ApiKey : "scopes (projectId)"
    Project ||--o{ AuditLog : "scopes (projectId)"
    Environment ||--o{ ApiKey : "binds (environmentId)"
    Environment ||--o{ AuditLog : "optional (environmentId)"

    User {
        ObjectId _id PK
        string name
        string email UK
        string passwordHash "select: false"
    }
    Project {
        ObjectId _id PK
        string name
        string key "immutable, unique per ownerId"
        string description
        ObjectId ownerId FK
    }
    Environment {
        ObjectId _id PK
        ObjectId projectId FK
        string name "Development|Staging|Production"
        string key "immutable, unique per projectId"
    }
    FeatureFlag {
        ObjectId _id PK
        ObjectId projectId FK
        string name
        string key "immutable, unique per projectId"
        array configurations "embedded [{environmentId, enabled, rolloutPercentage}]"
    }
    ApiKey {
        ObjectId _id PK
        ObjectId projectId FK
        ObjectId environmentId FK
        string name
        string keyHash UK "SHA-256, select: false"
        string prefix "fg_live_ + 8 hex"
        Date revokedAt "nullable"
    }
    AuditLog {
        ObjectId _id PK
        ObjectId projectId FK
        ObjectId environmentId FK "nullable"
        ObjectId actorId FK
        string action "8 enum values, immutable"
        string resourceType "PROJECT|FEATURE_FLAG|API_KEY"
        ObjectId resourceId
        mixed previousValue
        mixed newValue
        array changedFields
        Date createdAt "UTC"
    }
```

*Model & deletion details*: Plaintext API keys are never persisted—only SHA-256 `keyHash` is stored ([ApiKey.js](server/src/models/ApiKey.js)). All [AuditLog](server/src/models/AuditLog.js) fields are marked `immutable: true` and indexed on `{ projectId, createdAt: -1, _id: -1 }`, `{ projectId, environmentId, createdAt: -1 }`, and `{ projectId, resourceType, resourceId, createdAt: -1 }`. Deleting a feature flag keeps its audit logs and writes `FLAG_DELETED`; deleting a project removes the project, environments, flags, API keys, and audit logs in one transaction to prevent orphans.

### Transactional Audit Logging Flow

```mermaid
flowchart TD
    Req["Authenticated Developer Mutation"] --> Guard["Origin + X-CSRF-Token + Strict Zod Validation"]
    Guard --> Tx["mongoose.startSession() -> withTransaction()"]
    Tx --> State["Verify Ownership & Read Previous State in Session"]
    State --> Changed{"State Changed?"}
    Changed -->|"No (No-op)"| Skip["Commit Without Duplicate Audit Record"]
    Changed -->|"Yes"| Write["Apply DB Write"]
    Write --> Audit["createAuditLog(allowlisted snapshots, session)"]
    Audit -->|"Error"| Rollback["Abort Transaction & Roll Back Mutation"]
    Audit -->|"OK"| Commit["Commit & Return 200 / 201"]
```

---

## Technology Stack

- **Backend**: Node.js `>= 20` (ES Modules), Express `5`, MongoDB & Mongoose `8`, Zod `3`, Helmet `8`, CORS, `express-rate-limit`, `bcryptjs`, `jsonwebtoken`
- **Frontend**: React `19`, Vite `6`, Tailwind CSS `4`, React Router `7`, Axios, Lucide React, Sonner
- **Testing**: Vitest, Supertest, jsdom, React Testing Library

---

## Project Folder Structure

```text
FeatureGate/
├── .code0/tasks/          # Recorded Code0 IDE task artifacts
├── examples/
│   └── evaluate-flag.mjs  # Standalone Node.js client demo
├── screenshots/
│   ├── 01-login.png.png ... 10-jobnest-disabled.png.png
│   └── README.md          # Screenshot inventory & redaction rules
├── server/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── app.js         # Middleware, limiters, routers, error handling
│       ├── server.js      # Process & MongoDB startup
│       ├── config/        # Zod-validated env config & DB bootstrap
│       ├── constants/     # Audit actions & resource types
│       ├── controllers/   # HTTP handlers
│       ├── middleware/    # Auth, API keys, CSRF/Origin, Zod validation, errors
│       ├── models/        # Mongoose schemas & indexes
│       ├── routes/        # Express route definitions
│       ├── services/      # Business rules, transactions, evaluation engine
│       ├── utils/         # SHA-256 bucketing, API key crypto, cookies, transactions
│       ├── validators/    # Strict Zod schemas
│       └── tests/         # Vitest + Supertest backend suite
├── client/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── App.jsx        # ErrorBoundary, Suspense, React Router routes
│       ├── context/       # AuthContext, ProjectContext, ThemeContext
│       ├── hooks/         # useProjects, useFeatureFlags, useDialogAccessibility
│       ├── lib/           # Axios apiClient (CSRF & 401 handling), audit labels
│       ├── pages/         # Landing, Login, Register, Dashboard, Projects, Project tabs, 404
│       ├── components/    # Layout, common UI, flags, evaluation, audit
│       ├── services/      # Domain API wrappers
│       └── tests/         # Vitest + RTL client suite
├── API.md
├── CODE0_USAGE.md
├── TESTING.md
└── README.md
```

---

## Local Setup & Running the Application

### Prerequisites
- **Node.js `>= 20`** and **npm** *(on Windows PowerShell, use `npm.cmd` if `npm.ps1` is blocked)*
- **Git**
- **MongoDB Replica Set or MongoDB Atlas**: Audited project, flag, and API key mutations run inside MongoDB multi-document transactions. A standalone `mongod` server returns HTTP `503` by design rather than risking partial non-atomic writes.

### 1. Clone & Install

```powershell
git clone https://github.com/ShaikMusharaff/FeatureGate.git
cd FeatureGate

cd server
npm.cmd install

cd ..\client
npm.cmd install

cd ..
```

### 2. Configure Environment Variables

Copy the templates from the repository root (never commit real `.env` files):

```powershell
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```

**Backend (`server/.env`, template: `server/.env.example`)**:

| Variable | Purpose | Required | Example |
| --- | --- | --- | --- |
| `NODE_ENV` | `development`, `test`, or `production` | Optional (`development`) | `development` |
| `PORT` | Express API port | Optional (`5000`) | `5000` |
| `MONGODB_URI` | MongoDB replica set / Atlas URI | Required (fallback local) | `mongodb://127.0.0.1:27017/featuregate?replicaSet=rs0` |
| `JWT_SECRET` | HS256 signing secret (min `32` chars) | **Required** | `replace_with_secure_random_secret_32_chars` |
| `JWT_EXPIRES_IN` | Token and cookie lifetime | Optional (`1d`) | `1d` |
| `CLIENT_URL` | Allowlisted frontend origin (or comma-separated `CLIENT_ORIGINS`) | Optional (`http://localhost:5173`) | `http://localhost:5173` |
| `EVALUATION_RATE_LIMIT` | Requests / 15 min per valid API key | Optional (`600`) | `600` |
| `EVALUATION_AUTH_FAILURE_LIMIT` | Invalid-key `401` attempts / 15 min per IP | Optional (`30`) | `30` |

**Frontend (`client/.env`, template: `client/.env.example`)**:

| Variable | Purpose | Required | Example |
| --- | --- | --- | --- |
| `VITE_API_URL` | Backend API base URL | Optional (`http://localhost:5000/api`) | `http://localhost:5000/api` |

### 3. Start Servers & Verify Health

Run each command from the repository root (`FeatureGate`) in a separate terminal:

```powershell
# Terminal 1 — Backend (http://localhost:5000)
cd server
npm.cmd run dev
```

```powershell
# Terminal 2 — Frontend (http://localhost:5173)
cd client
npm.cmd run dev
```

Verify readiness at `http://localhost:5000/api/health` -> expects HTTP `200` `{"status":"ok","database":"connected","timestamp":"..."}` (or `503` when MongoDB is unavailable).

---

## API Overview

Full request schemas, status codes, and constraints live in **[API.md](API.md)**.

### Two Distinct Authentication Models

| Model | Endpoints | Credential & Validation |
| --- | --- | --- |
| **Developer Authentication** | `/api/v1/auth/me`, `/api/v1/auth/logout`, `/api/v1/dashboard/summary`, `/api/v1/projects*` | `HttpOnly`, `SameSite=Lax`, `HS256` JWT cookie (`featuregate_session`). State-changing mutations also validate `Origin` + `X-CSRF-Token` (`featuregate_csrf`). `/api/v1/auth/register` & `/api/v1/auth/login` require trusted `Origin` and issue cookies. |
| **Application Evaluation Authentication** | `POST /api/v1/evaluate`, `POST /api/v1/evaluate/bulk` | `Authorization: Bearer fg_live_<64-hex>` validated by SHA-256 `keyHash` lookup. Exempt from browser CSRF and strictly rejects session cookies (`401`). Keys can read flags only in their bound `{ projectId, environmentId }` and cannot mutate flags. |

### Core Endpoints Summary

| Group | Endpoints |
| --- | --- |
| **Health** | `GET /api/health` |
| **Auth** | `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me`, `POST /api/v1/auth/logout` |
| **Dashboard & Projects** | `GET /api/v1/dashboard/summary`, `GET/POST /api/v1/projects`, `GET/PATCH/DELETE /api/v1/projects/:projectId`, `GET /api/v1/projects/:projectId/environments` |
| **Flags** | `GET/POST /api/v1/projects/:projectId/flags`, `GET/PATCH/DELETE .../flags/:flagId`, `PATCH .../flags/:flagId/environments/:environmentId` |
| **API Keys & Playground** | `GET/POST .../api-keys`, `DELETE .../api-keys/:keyId`, `POST .../environments/:environmentId/evaluate` |
| **Evaluation & Audit** | `POST /api/v1/evaluate`, `POST /api/v1/evaluate/bulk`, `GET /api/v1/projects/:projectId/audit-logs` |

### Bulk Evaluation Contract Example

Every requested key—including disabled or missing flags—receives an explicit decision and reason (`Cache-Control: no-store`):

Request (`POST /api/v1/evaluate/bulk`):

```json
{
  "userId": "student_user_a",
  "flagKeys": ["job_recommendations", "nonexistent_flag"]
}
```

Response (`200 OK`):

```json
{
  "success": true,
  "data": {
    "flags": {
      "job_recommendations": true,
      "nonexistent_flag": false
    },
    "reasons": {
      "job_recommendations": "INCLUDED_IN_ROLLOUT",
      "nonexistent_flag": "FLAG_NOT_FOUND"
    }
  }
}
```

---

## Feature Evaluation Algorithm

Implemented in [bucketing.js](server/src/utils/bucketing.js) and [evaluationService.js](server/src/services/evaluationService.js):

1. **Precedence Rules**:
   - Missing flag -> `enabled: false` (`FLAG_NOT_FOUND`)
   - Missing environment config -> `enabled: false` (`CONFIGURATION_NOT_FOUND`)
   - Invalid stored config (`!boolean` or non-integer percentage) -> throws HTTP `500`
   - `enabled === false` -> `enabled: false` (`FLAG_DISABLED`)
   - `rolloutPercentage === 0` -> `enabled: false` (`ZERO_ROLLOUT`)
   - `rolloutPercentage === 100` -> `enabled: true` (`FULL_ROLLOUT`)
2. **Deterministic SHA-256 Bucketing (`1–99%`)**:
   ```javascript
   const digest = crypto
     .createHash("sha256")
     .update(JSON.stringify([String(projectId), flagKey, userId]), "utf8")
     .digest();
   const bucket = digest.readUInt32BE(0) % 100; // Integer 0..99
   const enabled = bucket < configuration.rolloutPercentage;
   ```
3. **Engineering Properties & Complexity**:
   - **Stable & Monotonic**: Because `bucket` depends strictly on `(projectId, flagKey, userId)` and never on `rolloutPercentage`, evaluation results remain stable across repeated requests whenever those identifiers and the environment's `{ enabled, rolloutPercentage }` configuration remain unchanged. Raising rollout from `25% -> 50% -> 75% -> 100%` never drops previously included users, unlike `Math.random()`.
   - **Environment & Project Isolation**: Evaluating the same `userId` in `Development` vs `Production` uses separate `environmentId` subdocuments, and `projectId` scopes the hash per project.
   - **Complexity**:
     - **Single evaluation**: `O(1)` CPU time and `O(1)` memory for deterministic SHA-256 hashing and comparison, paired with `1` indexed `{ projectId, key }` MongoDB lookup (`O(log F)` B-tree lookup for `F` flags in a project).
     - **Bulk evaluation (`k` flags, `1 <= k <= 50`)**: `1` batched `$in` indexed query (`O(k log F)` DB lookup + `O(k)` time/space in memory), avoiding `k` separate database round-trips (no N+1 queries).
     - **Storage**: `O(E)` subdocuments per flag (`E = 3` fixed environments) — constant `O(1)` storage overhead with respect to user count `N` (zero per-user assignment tables).
   - **Population Note**: Small samples (e.g., 10 users at `50%`) vary around `50%` stochastically rather than yielding an exact `5/10` split. For example, at `50%`, `user_1` hashing to bucket `18` gets `true` (`INCLUDED_IN_ROLLOUT`), while `user_2` hashing to bucket `73` gets `false` (`EXCLUDED_FROM_ROLLOUT`).

---

## External Application Integration & JobNest

### Standalone Test Without JobNest

Run [examples/evaluate-flag.mjs](examples/evaluate-flag.mjs) directly using Node `>= 20`:

```powershell
$env:FEATUREGATE_URL="http://localhost:5000"
$env:FEATUREGATE_API_KEY="YOUR_ENVIRONMENT_API_KEY"
node examples/evaluate-flag.mjs job_recommendations user_123
```

API keys must remain strictly on external **backends** (never in browser bundles, `localStorage`, URLs, or client logs).

### Reference Integration: JobNest (`job_recommendations`)

FeatureGate remotely controls **only** JobNest's personalized job recommendation system (`job_recommendations`) across separate local applications and databases (`FeatureGate` on `:5000`/`:5173`, `JobNest` in a sibling `JobSeek/` directory on `:8000`/`:5174`):

- **One Production API Key**: Configured exclusively in `JobSeek/backend/.env` (`FEATUREGATE_ENABLED=true`, `FEATUREGATE_URL=http://localhost:5000`, `FEATUREGATE_API_KEY`, `FEATUREGATE_TIMEOUT_MS=2000`). Switching environments only requires swapping that backend key.
- **Stable Student Identity**: JobNest reads `req.id` from its verified JWT cookie—never from query params or request bodies—so newly registered JobNest students are evaluated automatically on first login.
- **Frontend Sync & Enforcement**: `GET /api/v1/features` returns `{ success: true, data: { flags: { job_recommendations } } }` with `Cache-Control: no-store, no-cache, must-revalidate`. Redux (`featureFlagSlice`, blacklisted from `redux-persist`) clears flags on logout and refreshes on login, reload, and window focus. `GET /api/recommendation/recommend-jobs/:userId` verifies authentication, user ownership (`req.params.userId === req.id`), and `requireFeature("job_recommendations")`, returning `403 FEATURE_DISABLED` before touching DB queries or Python ML inference when disabled. Ordinary job search and browsing stay unaffected.
- **Fail-Open Trade-Off (`fallback = true`)**: `isFeatureEnabled()` enforces `AbortSignal.timeout(2000)` and preserves valid `false` responses (`FLAG_DISABLED`, `ZERO_ROLLOUT`, `EXCLUDED_FROM_ROLLOUT`, `FLAG_NOT_FOUND`). Only infrastructure/auth failures (timeout, `ECONNREFUSED`, `401`/`429`/`5xx`, invalid JSON) trigger `fallback = true`. **Honest caveat**: during a FeatureGate outage, this fail-open policy keeps recommendations available even if `job_recommendations` was remotely disabled. Change `FEATURE_FALLBACKS[FEATURE_KEYS.JOB_RECOMMENDATIONS]` to `false` for strict fail-closed behavior.

---

## Security & Dependency Audit

### Implemented Controls
- **Passwords & JWT**: `bcryptjs` (`12` rounds), 72-byte UTF-8 password cap, `HS256` JWT in `HttpOnly`, `SameSite=Lax` cookies (`Secure` in `production`), re-validated against `User.findById`.
- **CSRF & CORS**: Explicit `CLIENT_URL`/`CLIENT_ORIGINS` allowlist (wildcards/paths rejected at startup); all authenticated mutations validate `Origin` + constant-time `X-CSRF-Token`.
- **Validation & IDOR**: `.strict()` Zod schemas block mass assignment; `10kb` JSON payload limit; 24-hex ObjectId checks; owner-scoped DB queries; `auditLogs` append-only (`404` on write methods).
- **Rate Limiters & Safe Errors**: `authLimiter` (`30` / 15 min) protects `/login` and `/register`; `invalidKeyLimiter` counts only `401` API key failures; `authenticatedKeyLimiter` (`600` / 15 min) throttles valid keys; `500` errors mask stack traces and DB/transaction outages return `503`.

### Dependency Vulnerability Audit (`npm.cmd audit --json` & `npm.cmd outdated --json`)
- **FeatureGate Client**: **`0` known vulnerabilities**.
- **FeatureGate Server**: **`8` advisories** (`4` critical, `1` high, `3` moderate). All affected packages are already at their latest compatible `wanted` semver patches (`mongoose@8.24.15`, `zod@3.25.76`, `vitest@3.2.7`); fixing them requires breaking major-version upgrades (`mongoose` v9, `zod` v4, dev-only `vitest` v5) plus `minimatch` under dev-only `nodemon`. `10kb` JSON body limits + `.strict()` Zod schemas and absence of client-supplied DB/OIDC URIs mitigate runtime exposure, while full counts and JobNest audit details are preserved in **[TESTING.md](TESTING.md)**.

---

## Testing & Verification Summary

Executed **`2026-12-18`** — full commands, category breakdown (unit, mocked API, component, local HTTP), statistical tolerances, and manual Scenarios A–I live in **[TESTING.md](TESTING.md)**.

| Suite / Check | Verification Type & Mock Boundary | Latest Result |
| --- | --- | --- |
| `cd server && npm.cmd test` | Vitest + Supertest (**Mongoose models & sessions mocked**) | **PASSED**: `8` files, `73` tests (`8.64s`) |
| `cd client && npm.cmd test` | Vitest + jsdom + RTL (**API services mocked**) | **PASSED**: `5` files, `16` tests (`7.96s`) |
| `cd client && npm.cmd run build` | Vite production bundle (`dist/`) | **PASSED**: `2370` modules (`8.22s`) |
| `../JobSeek/backend` (`npm.cmd test`) | `node:test` + local `node:http` & Express integration | **PASSED**: `3` suites, `17` tests (`4.36s`) |
| `../JobSeek/frontend` (`npm.cmd run build`) | Vite production bundle (`dist/`) | **PASSED**: `2273` modules (`11.59s`) |
| Live two-app JobNest E2E (`Scenarios A–I`) | Real MongoDB + Production API key in `JobSeek/backend/.env` | **PENDING** *(standalone FeatureGate `0%`/`100%`/`50%` verified manually earlier)* |

---

## AI-Assisted Development (Code0)

FeatureGate's core backend, schemas, evaluation engine, and audit system (`fe7855c` through `b981bc7`) were developed incrementally using the **Code0 VS Code extension**, while subsequent UI refinement, JobNest integration, and final QA hardening were performed separately and are not attributed to Code0. Because automated backend tests mock Mongoose models/sessions, critical flows—including `0%`, `50%`, and `100%` deterministic rollouts—were verified independently.

| Development Task | Code0 Assistance | Verification and Outcome |
| --- | --- | --- |
| **1. MERN Foundation & Architecture** | Scaffolded Express 5 ESM backend, `GET /api/health`, Vite/React shell, and Vitest + Supertest setup | Fixed Windows `npm.cmd` usage, `package.json` dependency quirk, `.env.example` templates, and HTTP `503` degraded health checks (`health.test.js`: `6` mocked tests pass) |
| **2. Developer Auth & Cookie CSRF** | Generated `User` model, `bcryptjs`/JWT auth, Zod schemas, then migrated to `/api/v1/auth/*` cookie + CSRF flow | Replaced `authStorage.js` token storage with `HttpOnly` cookies + `Origin`/`X-CSRF-Token` checks (`auth.test.js`: `9` mocked tests pass) |
| **3. Projects, Environments & Flags** | Built owner-scoped project/3-env CRUD, `FeatureFlag` subdocuments, `arrayFilters` updates, and UI dialogs | Verified owner IDOR guards, safe `false`/`0%` defaults, immutable keys, and `503` transaction checks (`projects.test.js`: `13`, `featureFlags.test.js`: `16` mocked tests pass) |
| **4. Deterministic Evaluation & API Keys** | Implemented SHA-256 `0–99` bucketing, `fg_live_` hashed keys, `/evaluate` + `/bulk` APIs, and Playground | Verified mocked suites (`bucketing.test.js`: `8`, `apiKeysEvaluation.test.js`: `12`) plus manual live checks (`0%`, `100%`, deterministic `50%` on `user1`–`user10`, repeatability) |
| **5. Transactional Audit Logging** | Created immutable `AuditLog` model, `withTransaction` `createAuditLog`, no-op skip, and `AuditHistory` UI | Verified all 8 audit actions, rollback on audit failure, secret redaction, and read-only enforcement across mocked-session backend suites |

Full details, prompt/transcript boundaries, and clickable evidence links live in **[CODE0_USAGE.md](CODE0_USAGE.md)**.

---

## Engineering Decisions & Trade-Offs

- **Separate Developer JWT vs. Application API Key Auth**: Keeps browser session cookies + CSRF strictly separate from stateless server-to-server Bearer tokens, reducing accidental session misuse on `/api/v1/evaluate`.
- **Services Separated from Controllers**: Centralizes transaction orchestration, ownership enforcement, and audit snapshotting in `server/src/services/`, keeping controllers thin and testable.
- **MongoDB Multi-Document Transactions**: Guarantees atomic business writes + `AuditLog` persistence, at the cost of requiring a replica set/Atlas (`503` on standalone `mongod`).
- **Bounded `2000ms` Timeout + Fail-Open Policy in JobNest**: Protects JobNest latency during outages at the expense of temporarily keeping recommendations available if FeatureGate goes down.

---

## Known Limitations

- Boolean flags and integer percentage rollouts (`0–100%`) only; no attribute/segment targeting rules.
- Stateless JWT logout clears cookies without a server-side token revocation blocklist before token expiry.
- In-memory `express-rate-limit` store and unset Express `trust proxy` (requires configuration behind reverse proxies).
- Project deletion permanently deletes that project's `AuditLog` entries; audit history uses offset pagination (`max limit 100`).
- JobNest checks feature updates on login, reload, and window focus (no WebSocket push) and uses fail-open fallback for `job_recommendations`.
- Automated backend tests mock Mongoose models/sessions; no ESLint scripts are configured; local-only development setup.

## Future Improvements

- Attribute/user-segment targeting rules and multi-variant (JSON/string) flags.
- Cursor-based audit log pagination and separate immutable organization-level audit retention.
- Redis-backed rate limiting, short-TTL read-through SDK evaluation caching, or SSE/WebSocket push updates.
- Scheduled major dependency upgrades (`mongoose` v9, `zod` v4, `vitest` v5) and reverse-proxy `trust proxy` hardening before cloud deployment.
