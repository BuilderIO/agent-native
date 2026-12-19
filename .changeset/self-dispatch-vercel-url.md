---
"@agent-native/core": patch
---

Self-dispatch on Vercel now falls back to the Vercel deployment URL when no `APP_URL` is set, so background work (sub-agent runs, integration continuations) no longer throws "Self-dispatch requires DEPLOY_PRIME_URL, DEPLOY_URL, URL, APP_URL, or BETTER_AUTH_URL".
