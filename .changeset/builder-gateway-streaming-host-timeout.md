---
"@agent-native/core": patch
---

Builder gateway model requests on Cloud Run, Fly, and Render are no longer cut off at 45 seconds. Those hosts stream long requests, so a slow first response now waits for the 120-second first-event deadline. Netlify, AWS Lambda, Vercel, and Cloudflare Pages keep the 45-second cap their request walls need.
