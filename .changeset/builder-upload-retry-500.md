---
"@agent-native/core": patch
---

Retry the Builder upload gateway's signed-URL and finish calls on a 500 as well as a 502, 503 or 504, so a brief Builder server error no longer fails a recording on the first attempt.
