---
"@agent-native/core": patch
---

Failed build step reports now carry a label from a fixed list describing what the last 8,192 characters of each output stream show, and a TypeScript diagnostic code when present, without sending any of the output. They also carry `outputDrainTimedOut: true` when no `close` was observed within the one-second drain window after the step exited; this does not show that more output was still arriving.
