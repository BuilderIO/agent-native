---
"@agent-native/core": patch
---

Expose the run, turn, and request headers the chat client reads on cross-origin responses, so a UI served from another origin than its server (for example Netlify in front of Cloud Run) keys live replies by the real run id and stops showing each answer twice.
