# FeatureGate

FeatureGate is a dynamic feature-flag and release-management platform built incrementally as a MERN application. The repository currently includes the verified Phase 1 foundation and complete Phase 2 developer authentication (API + React UI); project and feature-flag management will follow in subsequent phases.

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
