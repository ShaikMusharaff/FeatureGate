# Code0 Usage Log

This file records the actual AI/agent tool artifacts present in the repository for FeatureGate.

## Recorded Code0 Task Artifacts

1. **`.code0/tasks/6b23826a86ad9a17e291ae18.md`**
   - Scope: Initial workspace inspection and Phase 1 foundation scaffold (`feat: initialize FeatureGate MERN application foundation`, commit `fe7855c`).
   - Status in file: `[ ] Building the FeatureGate Phase 1 foundation`.

2. **`.code0/tasks/6b23826a86ad9a17e291ae18` follow-up & `.code0/tasks/6b23a5bdad5632a2415f7c6b.md`**
   - Scope: Phase 2 backend developer authentication (`POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `User` model, `authService`, `authController`, `requireAuth`, `validateBody`, `authSchemas`, `auth.test.js`).
   - Status in file: `[x] Implementing developer authentication`.

## Issues Identified & Corrected During Verification

- Removed real MongoDB Atlas credentials from `server/.env.example` and replaced them with safe placeholder values (`CLIENT_URL`, `JWT_EXPIRES_IN`, `JWT_SECRET`).
- Added `client/.env.example` with `VITE_API_URL=http://localhost:5000/api`.
- Removed the accidental self-referential `"featuregate-server": "file:"` dependency from `server/package.json`.
- Separated health check logic into `server/src/services/healthService.js` and `server/src/controllers/healthController.js`, added ISO `timestamp` to `GET /api/health`, and allowed `server.js` to start in degraded mode (HTTP `503` on `/api/health`) if MongoDB is unavailable on startup.
- Updated `server/src/tests/health.test.js` (connected 200, disconnected 503, 404, 400 malformed JSON, 403 CORS, 500 error handler) and updated `server/src/tests/auth.test.js` to use an isolated in-memory Mongoose `User` mock so tests run deterministically without a local `mongod` service.
- Added live `GET /api/health` status fetching with Axios, Lucide icons, and Sonner toast feedback on the minimal `client/src/App.jsx` landing page.
- Completed Phase 2 frontend developer authentication (`client/src/lib/authStorage.js`, `client/src/lib/api.js`, `client/src/context/AuthContext.jsx`, `Navbar.jsx`, `AuthLayout.jsx`, `ProtectedRoute.jsx`, `PublicOnlyRoute.jsx`, `LandingPage.jsx`, `LoginPage.jsx`, `RegisterPage.jsx`, `WorkspacePage.jsx`, `NotFoundPage.jsx`) and added edge-case auth tests in `server/src/tests/auth.test.js`.
