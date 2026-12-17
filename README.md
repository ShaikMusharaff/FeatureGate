"# FeatureGate

FeatureGate is a feature-flag and release-management platform. It is being
built incrementally as a MERN application; the current implementation is the
Phase 1 foundation, not a completed feature-management product.

## Current foundation

- React, Vite, and Tailwind CSS client on `http://localhost:5173`
- Express API on port `5000`
- MongoDB connection managed by Mongoose
- `GET /api/health` reports API and database readiness
- Helmet security headers, configured CORS, JSON request size limit, and API
  rate limiting
- Express app exported separately from the server listener for API tests

## Prerequisites

- Node.js 20 or later and npm
- MongoDB running locally, or a MongoDB URI for a dedicated development database

## Setup

1. Copy `server/.env.example` to `server/.env` and update `MONGODB_URI` and
   `CLIENT_ORIGINS` if needed. Never commit `.env` files.
2. Install and start the API:

   ```sh
   npm --prefix server install
   npm --prefix server run dev
   ```

3. In another terminal, install and start the client:

   ```sh
   npm --prefix client install
   npm --prefix client run dev
   ```

4. Check `http://localhost:5000/api/health`. A ready API returns HTTP 200 and
   `{"status":"ok","database":"connected"}`. If MongoDB is disconnected, it
   returns HTTP 503 with `status: "not_ready"`.

## Checks

- Backend tests: `npm --prefix server test`
- Frontend production build: `npm --prefix client run build`

Tests must use a separate test database as database-backed tests are added.

## Security notes

This is an early development foundation and is not production-ready. CORS
origins are configured via `CLIENT_ORIGINS`; the API applies a general
rate-limit baseline that should be replaced or supplemented with endpoint-
specific limits as authentication and evaluation routes are added. Keep
secrets in environment variables and use HTTPS when deployed." 
