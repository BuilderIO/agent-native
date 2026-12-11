---
"@agent-native/core": patch
---

Cut the SQL statements a chat run spends on durability before the model call: a run claim locks continuation order once and binds its initiator in one statement, each persisted event batch is one statement under the fence, and the setup diagnostic is written with the run's model.
