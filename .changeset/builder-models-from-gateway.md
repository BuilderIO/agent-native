---
"@agent-native/core": patch
---

The Builder.io model picker, and the desktop app's code-agent picker, now read their models from the Builder gateway's discover list, so a model the gateway adds is offered without an agent-native release. The first read is awaited. After that, the cached list is served at once and reread in the background every ten minutes. Builder never swaps a model id it doesn't list for another model: the gateway itself rejects an unknown one. Saving a Builder model or default checks the requested id against the gateway's list and fails with "doesn't offer" for an unknown one, or with "can't be read right now" when the list can't be read. The failure is reported to Sentry. `list-agent-engines` (`modelCatalogSource`) and `describe-models` (`builderModelList`) report which list is in use. The `BUILDER_SUPPORTED_MODELS` export is removed: use `engine.supportedModels` for the live list, or `BUILDER_MODEL_CONFIG.supportedModels` for the bundled one.
