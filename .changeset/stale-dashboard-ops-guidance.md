---
"@agent-native/core": patch
---

Stop telling an interrupted `update-dashboard` run to add panels with JSON-pointer `ops`; the continuation note now points at id-based `mutate-dashboard` edits. A continued turn also no longer counts tool calls cut off by a run time limit toward its repeated-failure stop, so an interrupted read can run again instead of ending the turn. A write that was cut off stays held back until its outcome is confirmed.
