---
"@agent-native/core": patch
---

A recurring sweep handler can declare allowed static stage labels and attach the failed labels to its error; `runRecurringSweepHandlers` reports only those allowlisted labels in an additive `failureDetails` result, never error messages or nested errors.
