---
"@agent-native/core": patch
---

Stop telling an interrupted `update-dashboard` run to add panels with JSON-pointer `ops`; the continuation note now points at id-based `mutate-dashboard` edits. A continued turn also no longer counts tool calls cut off by a run time limit toward its repeated-failure stop, so it retries them instead of stopping on earlier interruptions.
