---
"@agent-native/core": patch
---

Failed build step reports can now say what kind of failure it was. The CLI keeps the last 8,192 characters of each output stream on your machine to pick a label from a fixed list and a TypeScript diagnostic code (`TS` plus four or five digits); no output text is sent, and a failed step waits at most one second for its output to finish.
