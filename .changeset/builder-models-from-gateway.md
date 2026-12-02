---
"@agent-native/core": patch
---

The Builder.io model picker now reads its models from the Builder gateway's discover list, cached for ten minutes, so a model the gateway adds is offered without an agent-native release. Chat runs, saved model selections and app model defaults check against the same list. If the gateway can't be reached, the last list it returned is kept, or the bundled list before any read succeeds, and `list-agent-engines` reports which one is in use (`modelCatalogSource`).
