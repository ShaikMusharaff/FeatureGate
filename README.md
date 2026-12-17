# FeatureGate

FeatureGate is a dynamic feature-flag and release-management platform built incrementally as a MERN application. The repository currently includes the Phase 1 foundation, Phase 2 developer authentication, Phase 3 project/environment management, and Phase 4 feature flag configuration management. Deterministic user evaluation and external SDK/API integration remain future work.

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
- `POST /api/v1/projects` — Creates an owned project and its default environments. Example request: `{ "name": "JobNest", "description": "Recruitment platform" }`; responds `201` with `{ "data": { "project": { "_id", "name", "key", "description", "ownerId", "environments" } } }`.
- `GET /api/v1/projects` — Lists only the signed-in developer’s projects, newest first, with their environments.
- `GET /api/v1/projects/:projectId` — Returns one owned project and its environments; missing and foreign-owned resources return `404`.
- `PATCH /api/v1/projects/:projectId` — Updates only `name` and/or `description`; rejects unknown fields and empty updates. The initial project key is immutable.
- `DELETE /api/v1/projects/:projectId` — Transactionally deletes an owned project and its environments; returns `204`.
- `GET /api/v1/projects/:projectId/environments` — Lists the owned project’s environments in Development, Staging, Production order.
- `POST /api/v1/projects/:projectId/flags` — Creates a project flag and initializes disabled, 0% configurations for each project environment. Example: `{ "name": "AI Career Chatbot", "key": "ai_career_chatbot", "description": "Career assistant" }`.
- `GET /api/v1/projects/:projectId/flags` — Lists the project’s flags, newest first, including each environment configuration.
- `GET /api/v1/projects/:projectId/flags/:flagId` — Returns one flag belonging to the owned project.
- `PATCH /api/v1/projects/:projectId/flags/:flagId` — Updates only `name` and/or `description`; flag key and configurations are immutable through this endpoint.
- `DELETE /api/v1/projects/:projectId/flags/:flagId` — Deletes the flag and all its environment configurations; returns `204`.
- `PATCH /api/v1/projects/:projectId/flags/:flagId/environments/:environmentId` — Updates only the selected environment’s `enabled` and/or `rolloutPercentage` fields. Example: `{ "enabled": true, "rolloutPercentage": 25 }`; partial updates are supported.

The JWT is never returned in JSON or stored by the frontend. It is an HttpOnly,
`SameSite=Lax`, path `/` cookie; it is marked `Secure` in production and expires
with the JWT. Browser requests use credentialed CORS from the configured
`CLIENT_URL` (or comma-separated `CLIENT_ORIGINS` allowlist). State-changing
auth requests require an allowlisted `Origin`; logout also requires the random
CSRF cookie value in `X-CSRF-Token`.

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

Creating or deleting a project and its environments runs in a MongoDB
transaction. Feature flag creation and project deletion also use transactions:
creating a flag first updates a coordination version on its parent project,
which serializes flag creation against deletion of that same project. Project
deletion then removes its flags, environments, and project in one transaction.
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
active users. These values are not evaluated against users in Phase 4; the
deterministic evaluation engine is deferred to Phase 5.

Project reads and flag/environment writes constrain resources by their parent
project and authenticated owner. Inaccessible projects or flags return `404`.
Flag listing is currently unpaginated and intended for the assessment MVP;
pagination may be needed as projects grow.

The protected dashboard at `/projects` displays projects fetched from the API.
Open a project at `/projects/:projectId`; its selected environment is retained
in the `?environment=development` query parameter. The project details page
shows flag counts, search/status filters, flag CRUD, and environment-specific
toggle and rollout controls based on API data. Production changes prompt for
confirmation.

## Verification Commands

- Backend tests (mocked/isolated, no external database required):

  ```powershell
  cd C:\Users\smush\OneDrive\Documents\FeatureGate\server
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
- Login and registration set an HttpOnly, SameSite=Lax session cookie with Path `/`, Secure in production, and a lifetime matching the JWT. Browser clients send credentials; the CSRF cookie is readable by JavaScript and is sent as `X-CSRF-Token` for logout.
- Cross-site frontend/API deployment requires `SameSite=None; Secure`, HTTPS, explicit credentialed CORS origins, and a CSRF strategy suited to that deployment. Never use wildcard CORS origins with credentials.
- Logout clears the browser cookies but cannot revoke a JWT that has already been stolen; it remains valid until expiry. Server-side token revocation is not implemented.
