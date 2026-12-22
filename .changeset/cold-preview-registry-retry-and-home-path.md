---
"@agent-native/core": patch
"@agent-native/dispatch": patch
"@agent-native/toolkit": patch
---

Retry the Dispatch workspace-app registry and the workspace apps gateway when a cold upstream answers 502/503/504 or drops the connection, so app previews stop failing with 503 while Dispatch boots. Server-rendered app entry routes now redirect to the app's configured `homePath` instead of `/home`, and a composer notice's dismiss button stays on the message's line.
