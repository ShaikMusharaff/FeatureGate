# FeatureGate

FeatureGate is a dynamic feature-flag and release-management platform built incrementally as a MERN application. The repository includes the Phase 1 foundation, Phase 2 developer authentication, Phase 3 project/environment management, Phase 4 feature flag configuration management, Phase 5 deterministic evaluation and API key management, Phase 6 management audit history, Phase 7 developer dashboard UI, Phase 8 JobNest recommendation integration, and Phase 9 security/reliability hardening and comprehensive testing (see [TESTING.md](TESTING.md)). Advanced per-user targeting rules and an official published SDK remain out of scope for this assessment.

## Stack

- **Backend**: Node.js (ES modules), Express 5, MongoDB & Mongoose, Zod, Helmet, CORS, `express-rate-limit`, `bcryptjs`, `jsonwebtoken`, `dotenv`
- **Frontend**: React 19, Vite 6, Tailwind CSS 4, React Router 7, Axios, Lucide React, Sonner
- **Testing**: Vitest & Supertest

## Prerequisites

- Node.js 20 or later
- A MongoDB connection string (local MongoDB or MongoDB Atlas)

## Setup

1. Create environment files from the examples (never commit actual `.env` files):
   - Copy `server/.env.example` to `server/.env`, set `MONGODB_URI`, and replace `JWT_SECRET` with a unique random secret of at least 32 characters.
   - Copy `client/.env.example` to `client/.env` (default `VITE_API_URL=http://localhost:5000/api`).

2. Install dependencies (on Windows PowerShell, use `npm.cmd` if `npm.ps1` is blocked by execution policy):

   ```powershell
   cd C:\Users\smush\OneDrive\Documents\FeatureGate\server
   npm.cmd install

   cd C:\Users\smush\OneDrive\Documents\FeatureGate\client
   npm.cmd install
   ```

3. Start the backend API (`http://localhost:5000`):

   ```powershell
   cd C:\Users\smush\OneDrive\Documents\FeatureGate\server
   npm.cmd run dev
   ```

4. Start the frontend client (`http://localhost:5173`) in a separate terminal:

   ```powershell
   cd C:\Users\smush\OneDrive\Documents\FeatureGate\client
   npm.cmd run dev
   ```

## Health & Authentication Endpoints

- `GET /api/health` — Returns service and MongoDB readiness.
- `POST /api/v1/auth/register` — Validates and creates a developer, hashes their password with bcrypt, and establishes the cookie session. Responds `201` with `{ "data": { "user": { "id", "name", "email", "createdAt" } } }`.
- `POST /api/v1/auth/login` — Authenticates credentials and establishes the same cookie session. Invalid credentials return a generic `401`.
- `GET /api/v1/auth/me` — Reads the HttpOnly cookie and returns the safe authenticated developer profile.
- `POST /api/v1/auth/logout` — Requires the CSRF cookie/header pair, clears the session and CSRF cookies, and responds with `{ "data": { "message": "Logged out successfully" } }`.
- `GET /api/v1/dashboard/summary` — Returns developer-authenticated workspace summary stats (`totalProjects`, `totalFlags`, `enabledConfigurations`, `activeApiKeys`), owned projects with `flagCount` and environments, and the latest 8 audit log events.
- `POST /api/v1/projects` — Creates an owned project and its default environments. Example request: `{ "name": "JobNest", "description": "Recruitment platform" }`; responds `201` with `{ "data": { "project": { "_id", "name", "key", "description", "ownerId", "environments" } } }`.
- `GET /api/v1/projects` — Lists only the signed-in developer’s projects, newest first, with their environments.
- `GET /api/v1/projects/:projectId` — Returns one owned project and its environments; missing and foreign-owned resources return `404`.
- `PATCH /api/v1/projects/:projectId` — Updates only `name` and/or `description`; rejects unknown fields and empty updates. The initial project key is immutable.
- `DELETE /api/v1/projects/:projectId` — Transactionally deletes an owned project and its environments; returns `204`.
- `GET /api/v1/projects/:projectId/audit-logs` — Returns authenticated, project-scoped management history. Supports `environmentId`, `action`, `resourceType`, `resourceId`, `startDate`, `endDate`, `page` (default 1), and `limit` (default 20, maximum 100). Results are newest-first with `{ logs, pagination }`; date filters are ISO timestamps.
- `GET /api/v1/projects/:projectId/environments` — Lists the owned project’s environments in Development, Staging, Production order.
- `POST /api/v1/projects/:projectId/flags` — Creates a project flag and initializes disabled, 0% configurations for each project environment. Example: `{ "name": "AI Career Chatbot", "key": "ai_career_chatbot", "description": "Career assistant" }`.
- `GET /api/v1/projects/:projectId/flags` — Lists the project’s flags, newest first, including each environment configuration.
- `GET /api/v1/projects/:projectId/flags/:flagId` — Returns one flag belonging to the owned project.
- `PATCH /api/v1/projects/:projectId/flags/:flagId` — Updates only `name` and/or `description`; flag key and configurations are immutable through this endpoint.
- `DELETE /api/v1/projects/:projectId/flags/:flagId` — Deletes the flag and all its environment configurations; returns `204`.
- `PATCH /api/v1/projects/:projectId/flags/:flagId/environments/:environmentId` — Updates only the selected environment’s `enabled` and/or `rolloutPercentage` fields. Example: `{ "enabled": true, "rolloutPercentage": 25 }`; partial updates are supported.
- `POST /api/v1/projects/:projectId/environments/:environmentId/api-keys` — Generates an environment-specific key. Example request: `{ "name": "JobNest backend" }`. The `data.apiKey.apiKey` secret is returned once and the response is `Cache-Control: no-store`.
- `GET /api/v1/projects/:projectId/environments/:environmentId/api-keys` — Lists key metadata only (ID, name, display prefix, environment, dates, status); never returns plaintext or hashes.
- `DELETE /api/v1/projects/:projectId/environments/:environmentId/api-keys/:keyId` — Revokes an environment key idempotently; preserves its metadata.
- `POST /api/v1/evaluate` — External server-to-server single evaluation. Requires `Authorization: Bearer <environment-api-key>` and `{ "flagKey": "ai_chatbot", "userId": "external-user-123" }`. Returns `success` and `data` with the flag key, boolean decision, and reason.
- `POST /api/v1/evaluate/bulk` — Evaluates 1–50 unique keys in one project-scoped database query. Request: `{ "userId": "external-user-123", "flagKeys": ["ai_chatbot", "resume_analyzer"] }`. Response: `{ "success": true, "data": { "flags": { "ai_chatbot": true }, "reasons": { "ai_chatbot": "FULL_ROLLOUT" } } }`; each requested key, including missing keys, has a decision.
- `POST /api/v1/projects/:projectId/environments/:environmentId/evaluate` — Developer evaluation playground endpoint. Requires developer JWT cookie, trusted Origin, CSRF token, and `{ "flagKey": "ai_chatbot", "userId": "external-user-123" }`; returns the decision, reason, bucket when partial rollout applies, and selected configuration values.

The JWT is never returned in JSON or stored by the frontend. It is an HttpOnly,
`SameSite=Lax`, path `/` cookie; it is marked `Secure` in production and expires
with the JWT. Browser requests use credentialed CORS from the configured
`CLIENT_URL` (or comma-separated `CLIENT_ORIGINS` allowlist). All
state-changing management endpoints (`POST`/`PATCH`/`DELETE` for auth, projects,
flags, environment configs, API keys, and playground evaluation) enforce an
allowlisted `Origin`, and all authenticated state-changing endpoints require the
`featuregate_csrf` cookie value in `X-CSRF-Token` (`POST /api/v1/register` and
`POST /api/v1/login` enforce `Origin`). External SDK calls to
`/api/v1/evaluate` authenticate exclusively via Bearer API keys and reject
session cookies.

This same-site setup is intended for a frontend and API on the same site. If
they must be deployed on different sites, cookies require `SameSite=None;
Secure`, HTTPS, explicit credentialed CORS origins, and a CSRF strategy suitable
for that deployment. Do not use wildcard origins with credentials. Clearing
the cookie on logout does not revoke a JWT that has already been stolen; it
remains usable until its configured expiration.

## Project and Environment Data

Each project references its owner through `ownerId`; an owner can have many
projects. A project has a lowercase URL-friendly key derived once from its
initial name and a compound unique index on `{ ownerId, key }`, so different
developers may reuse a key while one developer cannot. Renaming a project
does not change its key. Each environment references a project by `projectId`;
the compound `{ projectId, key }` index ensures default environment keys are
unique within that project. Environment documents are separate so they can be
referenced later by flags and environment-specific API keys.

Creating, updating, and deleting a project and its environments runs in a
MongoDB transaction. Feature-flag creation, metadata/configuration updates,
deletion, and project deletion also use transactions:
creating a flag first updates a coordination version on its parent project,
which serializes flag creation against deletion of that same project. Project
deletion then removes its flags, environments, audit history, and project in
one transaction. API-key creation/revocation and their audit records are also
transactional.
The MongoDB deployment must be a replica set or sharded cluster with
transaction support (MongoDB Atlas supports this); a standalone MongoDB server
receives an explicit HTTP 503 rather than risking a partial write.

Each FeatureFlag references its parent project and has an immutable key unique
within that project (`{ projectId, key }`). Its configuration subdocuments
reference each environment and store an independent boolean `enabled` and
integer `rolloutPercentage` from 0 to 100. New flags always begin disabled at
0% in Development, Staging, and Production; client-supplied environment
configurations are not accepted. The key is generated from the name using
lowercase underscore-separated words by default and may be customized during
creation. The unique database index handles duplicate-key races.

Environment updates use MongoDB array filters to modify only the matching
configuration fields. Unspecified fields and all other environments remain
unchanged. Concurrent updates to different environments target separate
array elements; concurrent writes to the same field use last-write-wins
semantics. Disabling a flag preserves its rollout percentage. Rollout values
describe eligibility configuration, not an exact measured percentage of
active users. Runtime eligibility is calculated by the SHA-256 deterministic
evaluation engine described below.

Project reads and flag/environment writes constrain resources by their parent
project and authenticated owner. Inaccessible projects or flags return `404`.
Flag listing is currently unpaginated and intended for the assessment MVP;
pagination may be needed as projects grow.

## Audit History

FeatureGate records append-only management events for project creation and
metadata changes; feature-flag creation, metadata changes, environment
configuration changes, and deletion; and API-key creation and revocation.
Each event records the authenticated developer and safe resource snapshots.
Configuration updates produce one event per request with only the changed
fields. Meaningful no-op updates and repeated API-key revocation preserve their
successful response behavior but do not add another change event. Feature
evaluation, bulk evaluation, and the developer playground are read-only and
are not audited.

`GET /api/v1/projects/:projectId/audit-logs` requires the developer's JWT
session; application API keys cannot retrieve history. All results are scoped
to a project owned by the authenticated developer. Environment filters must
refer to an environment in that project. Supported action filters are
`PROJECT_CREATED`, `PROJECT_UPDATED`, `FLAG_CREATED`, `FLAG_UPDATED`,
`FLAG_CONFIGURATION_UPDATED`, `FLAG_DELETED`, `API_KEY_CREATED`, and
`API_KEY_REVOKED`; resource types are `PROJECT`, `FEATURE_FLAG`, and
`API_KEY`. `startDate` and `endDate` accept ISO-8601 timestamps. Invalid IDs,
filters, ranges, or pagination values are rejected. The response includes
explicitly serialized safe snapshots and bounded offset pagination.

The audit collection uses compound indexes on `{ projectId, createdAt: -1,
_id: -1 }`, `{ projectId, environmentId, createdAt: -1 }`, and
`{ projectId, resourceType, resourceId, createdAt: -1 }`. They support
project-scoped chronological listing, environment filtering, and resource
history lookups while preserving a stable timestamp tie-breaker. Each index
improves the matching read pattern at the cost of additional index storage and
write maintenance; no benchmarked performance claim is made. Offset pagination
is bounded but can become less efficient at large offsets; cursor-based
pagination is a possible future improvement.

Each audit insert participates in the same MongoDB transaction as its
management mutation. Project, feature-flag, and key mutations therefore fail
if their audit insert fails; there is no non-atomic fallback. Transaction
support requires a MongoDB replica set or sharded cluster. The transaction
callback constructs event data from the state read inside the transaction;
MongoDB driver transaction retry behavior lets conflicting updates re-read
the latest state, so consecutive committed configuration changes have accurate
before/after values.

Deleting a feature flag retains its earlier events and appends `FLAG_DELETED`.
Revoking an API key retains its events and appends `API_KEY_REVOKED`. For this
assessment, permanently deleting a project deletes its audit history along
with its flags, keys, environments, and project document in one transaction;
there is intentionally no `PROJECT_DELETED` event that would immediately be
removed. A production system might retain project-deletion activity in a
separate organization-level or compliance audit store.

Automated audit tests use mocked MongoDB sessions. They verify session use and
failure handling but do not claim real replica-set concurrency testing or
benchmarks.

The application exposes no audit event creation, edit, or deletion API; history
is append-only through the application. This is not cryptographically
tamper-proof storage or a compliance certification: database administrators
with sufficient privileges can still change stored records. Audit snapshots
are allowlisted; API-key records include only safe metadata such as name,
display prefix, environment, and status—never plaintext keys or hashes.

## Application API Keys and Evaluation

Developer management and external application evaluation use separate
credentials:

- The FeatureGate dashboard uses the Phase 2 HttpOnly JWT cookie. Project,
  flag, key-management, and playground routes remain developer-authenticated;
  state-changing browser requests retain trusted-Origin and CSRF checks.
- An external application's **backend only** uses a Bearer API key. It can
  evaluate flags only for the key's associated project and environment. API
  keys cannot access management endpoints. Evaluation routes have no cookie
  authentication or CSRF middleware; they require the explicit Bearer key.
  CORS is a browser policy, not authentication, and server-to-server requests
  normally do not send an Origin header.

Key generation uses Node's `crypto.randomBytes(32)`, giving 256 bits of
cryptographically secure random entropy. The displayed format is
`fg_live_<64 lowercase hex characters>`. FeatureGate hashes the **complete**
secret with SHA-256 and stores only that hash, a short display prefix,
project/environment references, creator and lifecycle metadata. The complete
plaintext is returned once at creation with `Cache-Control: no-store`; it is
not available in list responses or stored in browser storage. SHA-256 is
suitable for lookup because random 256-bit secrets cannot feasibly be guessed;
human-chosen passwords have low entropy and therefore use a deliberately slow
password hash (bcrypt) instead. Revocation sets `revokedAt`; revoked keys stay
visible as metadata but fail subsequent authentication. An evaluation request
already authenticated while revocation commits may complete.

Project deletion and API key creation both write a mutation version on the
parent project in their MongoDB transactions. This serializes those competing
operations; project deletion then removes API keys, flags, environments, audit
history, and the project atomically. Transactions require a replica set or
sharded cluster.

### Deterministic bucketing

For a partial rollout, the evaluator serializes the tuple
`[projectId, immutableFlagKey, externalUserId]` as JSON, hashes its UTF-8 bytes
with SHA-256, reads the first unsigned 32-bit big-endian value, then takes
modulo 100. The stable bucket is an integer from 0 to 99; rollout percentage is
not included in the hash. Eligibility is `bucket < rolloutPercentage`.
Therefore the same project/flag/user gets the same bucket regardless of
rollout changes, and increasing a threshold can only add buckets to the
eligible set—never remove previously eligible users. Project and flag identity
are part of the tuple, which scopes assignments. The same bucket is used in
every environment; each environment's enabled and percentage configuration
decides independently whether it applies.

With 25% rollout, buckets 0–24 are eligible: this is approximately 25% of a
large user population, not exactly 25% of every small group. The 32-bit modulo
has a negligible mathematical distribution skew, and SHA-256 does not promise
perfectly uniform assignment for any finite sample. Bucket calculation takes
O(L) time and O(L) temporary space in the serialized input length L (bounded
by validated identifiers), independent of the number of users. This is
algorithmic complexity, not a claim of cryptographic constant-time execution.
Database lookup is separate: single evaluation uses indexed project/key
lookup, while bulk evaluation fetches requested flags with one
project-scoped `$in` query and then evaluates them in memory. FeatureGate does
not persist per-user decisions.

Evaluation precedence is: missing flag, missing environment configuration,
disabled flag, zero rollout, full rollout, then deterministic partial rollout.
Evaluation results use reasons such as `FLAG_NOT_FOUND`, `FLAG_DISABLED`,
`ZERO_ROLLOUT`, `FULL_ROLLOUT`, `INCLUDED_IN_ROLLOUT`, and
`EXCLUDED_FROM_ROLLOUT`. Missing flags are valid `200` decisions with
`enabled: false`; database errors are reported as failures (503/500), not
silently treated as disabled. Evaluation responses set `Cache-Control:
no-store`.

The evaluation routes use a configurable in-memory IP failure limiter
(`EVALUATION_AUTH_FAILURE_LIMIT`, default 30 per 15 minutes) and a per-key
limit (`EVALUATION_RATE_LIMIT`, default 600 per 15 minutes). The shared API
limiter is skipped for evaluation routes. These counters are process-local;
multiple server instances do not share limits. Evaluation depends on MongoDB
availability for each request and there is no distributed cache, streaming
update channel, advanced targeting, or official SDK.

### External application example

Generate a key for each environment and store it only in the external
application backend's secret environment, for example
`FEATUREGATE_API_KEY`. Never embed it in browser JavaScript or commit it.

```javascript
async function isFeatureEnabled(flagKey, userId, fallback = false) {
  try {
    const response = await fetch(
      `${process.env.FEATUREGATE_URL}/api/v1/evaluate`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.FEATUREGATE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ flagKey, userId: String(userId) }),
        signal: AbortSignal.timeout(2000),
      },
    );
    if (!response.ok) return fallback;
    const result = await response.json();
    return typeof result.data?.enabled === "boolean"
      ? result.data.enabled
      : fallback;
  } catch {
    return fallback;
  }
}
```

Choose fallback behavior for each feature: newly introduced or sensitive
functionality should generally default off, while existing availability-critical
behavior may need a different explicit fallback. A valid disabled result is
different from timeout, 429, or service failure. Dedicated project views
(`/projects/:projectId/api-keys` and `/projects/:projectId/playground`) provide
the environment API-key manager, developer evaluation playground, and copyable
single/bulk integration examples.

## Frontend Dashboard Architecture (Phase 7)

The React + Vite frontend (`client/src/`) uses a responsive authenticated shell (`AppLayout` with `Sidebar`, `Header`, `Breadcrumbs`, and a persistent Light/Dark `ThemeContext` storing only `featuregate_theme` in `localStorage`) and dedicated URL routes:

- `/`, `/login`, `/register` — Public status landing page and cookie-authenticated developer sign-in/registration.
- `/dashboard` — Workspace overview showing `totalProjects`, `totalFlags`, `enabledConfigurations` (environment states enabled, distinct from total flags), `activeApiKeys`, recent projects, and recent audit activity via `GET /api/v1/dashboard/summary`.
- `/projects` — Searchable project grid with `flagCount`, environments, create/edit/delete dialogs, and settings shortcut.
- `/projects/:projectId` — Project overview with environment-scoped stats (`?environment=development|staging|production`), quick navigation, and recent project activity.
- `/projects/:projectId/flags` — Environment-specific feature flag toggles, rollout slider/number inputs with unsaved-change indicator and cancel/save actions, and `ConfirmDialog` safeguards for Production updates.
- `/projects/:projectId/api-keys` — Environment-scoped API key listing, one-time secret generation dialog, `ConfirmDialog` revocation, and copyable Node.js/cURL/PowerShell integration snippets.
- `/projects/:projectId/playground` — Authenticated developer evaluation playground showing decision, reason, deterministic bucket (`0–99`), and eligibility explanation.
- `/projects/:projectId/audit-logs` — Read-only project audit history with environment, action, resource, date filters, resource-specific `View history` links, and bounded pagination.
- `/projects/:projectId/settings` — Project metadata editor, immutable key reference, default environment overview, and Danger Zone deletion requiring exact project key confirmation.

### Recommended Screenshots for Submission

1. Workspace Overview (`/dashboard`) showing live summary cards and recent activity.
2. Feature Flags (`/projects/:projectId/flags?environment=production`) showing rollout controls and Production confirmation dialog.
3. API Keys & Integration Guide (`/projects/:projectId/api-keys`) showing prefix-only table and one-time generation modal.
4. Evaluation Playground (`/projects/:projectId/playground`) showing deterministic bucket calculation.
5. Audit History (`/projects/:projectId/audit-logs`) showing before/after diffs and filters.

## Verification Commands

- Backend tests (mocked/isolated, no external database required):

  ```powershell
  cd C:\Users\smush\OneDrive\Documents\FeatureGate\server
  npm.cmd test
  ```

- Frontend tests (Vitest + React Testing Library):

  ```powershell
  cd C:\Users\smush\OneDrive\Documents\FeatureGate\client
  npm.cmd test
  ```

- Frontend production build:

  ```powershell
  cd C:\Users\smush\OneDrive\Documents\FeatureGate\client
  npm.cmd run build
  ```

## Security Notes

- Never place real database credentials or production `JWT_SECRET` values in `.env.example`.
- `CLIENT_URL` (or comma-separated `CLIENT_ORIGINS`) restricts allowed browser origins via credentialed CORS.
- `JWT_SECRET` must be at least 32 characters; `JWT_EXPIRES_IN` defaults to `1d`. Tokens use HS256.
- The frontend does not persist or read the JWT; session restoration calls the protected `/api/v1/auth/me` endpoint.
- Login and registration set an HttpOnly, SameSite=Lax session cookie with Path `/`, Secure in production, and a lifetime matching the JWT. Browser clients send credentials; the `featuregate_csrf` cookie is readable by JavaScript and is sent as `X-CSRF-Token` across all authenticated state-changing requests (projects, flags, environment updates, API keys, playground evaluation, and logout).
- Cross-site frontend/API deployment requires `SameSite=None; Secure`, HTTPS, explicit credentialed CORS origins, and a CSRF strategy suited to that deployment. Never use wildcard CORS origins with credentials.
- If deploying behind a reverse proxy or load balancer, configure Express `trust proxy` so rate limiters (`authLimiter`, global `/api` limiter, and `invalidKeyLimiter`) attribute traffic by real client IP rather than the proxy IP.
- Logout clears the browser cookies but cannot revoke a JWT that has already been stolen; it remains valid until expiry. Server-side token revocation is not implemented.
- Dependency audit note (`npm.cmd audit --json`): client has `0` known vulnerabilities; server reports `8` advisories (`mongoose`/driver `critical`, `zod` `high`, dev-only `vitest`/`nodemon`), whose automatic upgrades require major version bumps (`mongoose` v9, `zod` v4, `vitest` v5) avoided during assessment hardening. Plan major-version upgrades before production deployment. See [TESTING.md](TESTING.md) for full verification details.

## Real-World Integration Example: JobNest

FeatureGate integrates with **JobNest** (a separate local MERN job portal running on backend port `8000` and frontend port `5174`) to remotely control its personalized job recommendation system (`job_recommendations`):

- **Flag key**: `job_recommendations`
- **Backend enforcement**: JobNest calls `POST /api/v1/evaluate` server-side with its environment-scoped Bearer API key and the authenticated user's ID (`req.id`), enforcing decisions before executing ML recommendations.
- **Deterministic rollout & environments**: Development, Staging, and Production API keys isolate environments, while FeatureGate handles SHA-256 deterministic percentage rollouts and records configuration changes in its audit log.
- **Fail-open resilience**: Bounded `2000ms` timeout (`AbortSignal.timeout`) falls back safely if FeatureGate is unreachable without altering explicit `false` decisions (`FLAG_DISABLED`, `ZERO_ROLLOUT`, `EXCLUDED_FROM_ROLLOUT`, `FLAG_NOT_FOUND`).

### Standalone Node.js Evaluation Example

You can test FeatureGate's single evaluation API independently using [examples/evaluate-flag.mjs](examples/evaluate-flag.mjs):

```powershell
$env:FEATUREGATE_URL="http://localhost:5000"
$env:FEATUREGATE_API_KEY="YOUR_ENVIRONMENT_API_KEY"
node examples/evaluate-flag.mjs job_recommendations user_123
```
