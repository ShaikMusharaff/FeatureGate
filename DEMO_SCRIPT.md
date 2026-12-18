# FeatureGate Demo Video Script (3–5 Minutes)

Use this script and sequence to record the assessment walkthrough of FeatureGate controlling JobNest's `job_recommendations` feature locally.

## Pre-Recording Hygiene Checklist

- Ensure no browser DevTools Application/Network tabs expose `featuregate_session`, `featuregate_csrf`, MongoDB URIs, or `.env` files.
- Never show a generated plaintext `fg_live_...` API key or `JobSeek/backend/.env` secret in the recording—mask or blur the one-time API key dialog if shown, or describe it from the existing redacted key table.
- Have 4 windows/tabs ready:
  1. FeatureGate Dashboard (`http://localhost:5173`)
  2. JobNest Browser Window 1 (Student Account A — excluded at 50% rollout, e.g. `<student_user_a>` from FeatureGate Playground)
  3. JobNest Browser Window 2 / Incognito (Student Account B — included at 50% rollout)
  4. Terminal running JobNest backend (`port 8000`) showing `[FeatureGate Debug]` output (optional, ensure no secrets are logged)

---

## Recording Sequence & Narration (Target: ~4 Minutes)

### 1. Intro & Problem Statement (0:00 – 0:30)
- **Screen**: FeatureGate Landing / Login page (`http://localhost:5173`), logging into the dashboard.
- **Narration**:
  > "Hi, I'm Musharaff. This is FeatureGate, a MERN-based feature flag and release management platform built for the Frigga Cloud Labs assessment. Traditionally, disabling a buggy feature or gradually rolling one out requires redeploying code. FeatureGate separates deployment from release: once an application integrates a flag, teams can toggle features, run deterministic percentage rollouts, isolate environments, and audit every change remotely."

### 2. Developer Dashboard & JobNest Project (0:30 – 1:00)
- **Screen**: Open `/dashboard`, then click into **JobNest** (`/projects/:projectId`). Point to the top Environment Selector (`Development`, `Staging`, `Production`) and workspace metrics.
- **Narration**:
  > "From the overview dashboard we can see workspace totals and recent management history. Inside the JobNest project, every flag has isolated configurations across Development, Staging, and Production. Today JobNest connects to the Production environment."

### 3. Feature Flag & Deterministic Playground (1:00 – 1:45)
- **Screen**: Switch to **Flags** (`/projects/:projectId/flags?environment=production`), point out `job_recommendations` currently enabled at `100%`. Then open **Playground** (`/projects/:projectId/playground?environment=production`), test two user IDs at a partial rollout or explain `0–99` SHA-256 bucketing.
- **Narration**:
  > "The `job_recommendations` flag controls JobNest's personalized job recommendations. Using SHA-256 deterministic bucketing over the project ID, immutable flag key, and authenticated user ID, FeatureGate maps each user consistently to bucket `0–99`—no per-user assignment table is required, and increasing rollout percentages stays monotonic."

### 4. Environment API Keys & Backend Integration (1:45 – 2:10)
- **Screen**: Switch to **API Keys** (`/projects/:projectId/api-keys?environment=production`) showing prefix metadata (`fg_live_...`) and Integration Guide code snippets.
- **Narration**:
  > "JobNest authenticates server-to-server using a hashed, environment-scoped Production API key stored only in its backend `.env`. Plaintext keys are shown only once at creation, never listed again, and never shipped to the browser. JobNest reads `GET /api/v1/features` and enforces `requireFeature('job_recommendations')` on `/api/recommendation/recommend-jobs/:userId`."

### 5. JobNest Live: Enabled -> Kill Switch -> Partial Rollout (2:10 – 3:25)
- **Screen**:
  1. Show **JobNest Window 1** (`http://localhost:5174`) logged in as Student A -> Personalized Job Recommendations are visible at `100%`.
  2. Switch to **FeatureGate** (`Production`), toggle `job_recommendations` **OFF** (confirm Production dialog).
  3. Focus/refresh **JobNest Window 1** -> Recommendations disappear immediately, while ordinary job browsing (`/jobs`) works normally. Briefly show direct API call or Network response `403 FEATURE_DISABLED`.
  4. Re-enable `job_recommendations` in FeatureGate Production at **50%** rollout.
  5. Refresh **Window 1** (Student A excluded -> stays hidden) and **Window 2** (Student B included -> recommendations appear). Set back to **100%**.
- **Narration**:
  > "With Production at 100%, recommendations load normally. When I toggle the flag off in FeatureGate—protected by a Production confirmation dialog—refreshing JobNest immediately hides recommendations and the backend returns `403 FEATURE_DISABLED` without touching ML inference, while normal job search keeps running. Switching to a 50% rollout shows Student B receiving recommendations while Student A stays excluded, without restarting JobNest."

### 6. Audit History, Resilience & Wrap-up (3:25 – 4:15)
- **Screen**: Switch to FeatureGate **Audit Logs** (`/projects/:projectId/audit-logs`), filter by `Production`, and expand one `FLAG_CONFIGURATION_UPDATED` before/after diff (`Enabled -> Disabled`, `100% -> 50%`). Briefly mention fallback/tests on [TESTING.md](TESTING.md).
- **Narration**:
  > "Every toggle and rollout change is recorded transactionally alongside the business mutation in an append-only audit log showing actor, environment, and exact before/after diffs. On the reliability side, JobNest enforces a 2-second timeout with an explicit fail-open fallback so an outage never breaks the portal, and both applications are backed by Vitest, Supertest, and Node test suites. Thanks for watching."
