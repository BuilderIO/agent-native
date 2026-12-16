---
"@agent-native/core": patch
---

Foreground agent runs on Cloud Run, Fly, and Render no longer stop every 40 seconds. Those hosts stream long requests, so a run now continues for up to 25 minutes by default; Netlify, AWS Lambda, Vercel, and Cloudflare keep the 40-second limit their request walls need.
