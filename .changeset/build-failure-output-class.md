---
"@agent-native/core": patch
---

Failed build step reports never send output text. The CLI keeps the last 8,192 characters of each output stream for classification while streaming the full output locally; only a fixed label describing what that output shows and a constrained TypeScript diagnostic code (`TS` plus four or five digits) may be derived from the retained tail. Reports also carry `outputDrainTimedOut: true` when no `close` was observed within the one-second drain window after the step exited; this does not show that more output was still arriving, and the label and code may then be based on a partial captured tail.
