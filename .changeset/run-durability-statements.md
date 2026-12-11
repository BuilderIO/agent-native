---
"@agent-native/core": patch
---

Cut the SQL statements a chat run spends on durability before the model call: a run claim locks continuation order once and binds its initiator in one statement, each persisted event batch is one statement under the fence, the setup diagnostic is written with the run's model, and a streamed event batch advances the run's `last_progress_at` in its own statement instead of a separate fenced write. A running run's periodic abort check reads its status in the same query as its abort state, and `getRunAbortState` now returns that `status`.
