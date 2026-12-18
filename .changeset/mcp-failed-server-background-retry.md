---
"@agent-native/core": patch
---

Agent chat no longer waits on reconnecting an MCP server that failed earlier. The refresh before a turn retries it in the background, after 30 seconds for a transient failure or 5 minutes for a refused credential, so a server that answers 401 every time no longer adds its round trip to every message.
