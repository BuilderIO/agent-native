---
"@agent-native/core": patch
---

Self-dispatch and A2A continuation wake-ups now send the Vercel Deployment Protection bypass header when `VERCEL_AUTOMATION_BYPASS_SECRET` is set and the target is this deployment's own URL, so background work on a protected Vercel preview is no longer refused.
