---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

The first page load keeps at most 4 of the app's own server requests in flight at once, with the page's own reads first, so a fresh serverless deploy wakes a few instances instead of one per request. Background reads (status checks, the runs tray, the model list, credit status and similar) are sent with `priority: "low"`, which `callAction` and `useActionQuery` now accept. The MCP connect identity is shared only while its request is in flight.
