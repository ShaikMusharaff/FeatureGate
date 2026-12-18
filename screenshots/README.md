# Screenshots Guide

Capture actual screenshots from the running applications and save them in this directory using the filenames below before submission. Do **not** capture plaintext `fg_live_...` API keys, JWT cookies, database credentials, or private user emails/passwords.

## Required Screenshots Checklist

| Filename | Application & Route | What to Show |
| --- | --- | --- |
| `01-login.png` | FeatureGate `http://localhost:5173/login` | Clean login view (no credentials visible) |
| `02-dashboard.png` | FeatureGate `http://localhost:5173/dashboard` | Workspace summary cards, recent projects, recent activity |
| `03-project-overview.png` | FeatureGate `/projects/:projectId` | JobNest project overview with Development/Staging/Production selector |
| `04-feature-flags.png` | FeatureGate `/projects/:projectId/flags` | Flag list (`job_recommendations`) with enable switch and copy key |
| `05-rollout-config.png` | FeatureGate `/projects/:projectId/flags?environment=production` | Production rollout slider/input configuration (and confirmation dialog if captured) |
| `06-api-keys.png` | FeatureGate `/projects/:projectId/api-keys` | Key table showing safe prefixes (`fg_live_...`) and integration guide (never plaintext secrets) |
| `07-playground.png` | FeatureGate `/projects/:projectId/playground` | Deterministic evaluation result with user bucket and reason |
| `08-audit-logs.png` | FeatureGate `/projects/:projectId/audit-logs` | Filtered audit history showing before/after diffs (`100% -> 50%`, `Enabled -> Disabled`) |
| `09-jobnest-enabled.png` | JobNest `http://localhost:5174/` | Logged-in student Home page showing Personalized Job Recommendations |
| `10-jobnest-disabled.png` | JobNest `http://localhost:5174/` | Logged-in student Home page with recommendations hidden when disabled while `/jobs` works |

## Capture Tips (Windows)

- Press `Win + Shift + S` (Snipping Tool) or use browser DevTools device toolbar for crisp `1440x900` captures.
- Once saved here, link them in `README.md` under `## Screenshots` (do not reference missing filenames before capturing).
