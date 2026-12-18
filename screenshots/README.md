# Screenshots Inventory

All 10 assessment UI screenshots have been captured in this directory and embedded in [README.md](../README.md#screenshots):

| Filename | Application & View Shown | Secret Hygiene Notes |
| --- | --- | --- |
| `01-login.png.png` | FeatureGate login page (`http://localhost:5173/login`) | Safe placeholder email; no credentials shown |
| `02-dashboard.png.png` | FeatureGate workspace overview & `JobNest` project card | Safe summary counts only |
| `03-project-overview.png.png` | `JobNest` project overview & environment switcher | Copyable immutable `jobnest` key only |
| `04-feature-flags.png.png` | `Job Recommendations (job_recommendations)` disabled at `0%` | Safe config state |
| `05-rollout-config.png.png` | `job_recommendations` enabled with `50%` rollout slider | Safe config state |
| `06-api-keys.png.png` | API keys panel + Integration Guide | Placeholder `YOUR_API_KEY` only; no plaintext secrets |
| `07-playground.png.png` | Developer Evaluation Playground (`job_recommendations`) | Dummy placeholder user ID only |
| `08-audit-logs.png.png` | Read-only Audit Logs with before/after diffs | Safe snapshots only |
| `09-jobnest-enabled.png.png` | Side-by-side `Production` `50%` rollout split on JobNest (`user1` included vs. excluded account) | **Note:** Developer/test emails appear inside browser account popovers; consider blurring/cropping before public submission if desired |
| `10-jobnest-disabled.png.png` | FeatureGate flag disabled alongside JobNest with recommendations hidden | Ordinary job browsing shown safely |
