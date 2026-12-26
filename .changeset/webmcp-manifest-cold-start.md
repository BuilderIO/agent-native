---
"@agent-native/core": patch
---

Hold requests for the WebMCP manifest and its tools until agent chat has started. Right after a server started, the manifest could answer 401 to signed-out visitors even when the app has public tools.
