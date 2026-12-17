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

- `GET /api/health` — Returns `{ status: "ok", database: "connected", timestamp }` with HTTP `200` when MongoDB is connected, or `{ status: "not_ready", database: "disconnected", timestamp }` with HTTP `503` when MongoDB is unavailable.
- `POST /api/auth/register` — Registers a developer account and returns a JWT token.
- `POST /api/auth/login` — Authenticates a developer and returns a JWT token.
- `GET /api/auth/me` — Returns the authenticated developer profile (`Authorization: Bearer <token>`).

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
- `CLIENT_URL` (or comma-separated `CLIENT_ORIGINS`) restricts allowed browser origins via CORS.
- `JWT_SECRET` must be at least 32 characters; `JWT_EXPIRES_IN` defaults to `1d`.
- The frontend stores the developer JWT in `sessionStorage` (`client/src/lib/authStorage.js`) to keep sessions isolated to the browser tab while preserving refreshes.
