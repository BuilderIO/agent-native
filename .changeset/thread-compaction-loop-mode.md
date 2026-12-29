---
"@agent-native/mod": patch
"an-mod": patch
---

Extend the T3 `thread-compaction` mod (v4) with opt-in `Loop` mode alongside unchanged `Standard`, `Eager`, and `Stateless`: starts each new turn in a fresh provider session while preserving the single T3 transcript and normal provider caching, automatically loads a bounded replace-only per-thread Markdown note as passive data (no auto-summary), exposes `loopNote` and `expectedLoopNoteRevision` via `t3_thread_configure` and `t3_thread_launch`, and adds a native Loop note indicator and edit/clear dialog in the thread header, context menus, and Usage drilldown.
