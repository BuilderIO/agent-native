---
"@agent-native/core": patch
---

Allow `Access-Control-Request-Headers: authorization` preflights from verified MCP embed origins (`claudemcpcontent.com` and `web-sandbox.oaiusercontent.com`), and refine the Connect-to-your-agent copied prompt and `llms.txt` copy so Claude Web and ChatGPT Web open the app directly without triggering prompt-injection confirmation pauses.
