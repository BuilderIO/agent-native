---
"@agent-native/core": patch
---

The Builder.io model picker now reads its models from the Builder gateway's discover list, so a model the gateway adds is offered without an agent-native release. The first read is awaited. After that, the cached list is served at once and reread in the background every ten minutes. Before the gateway has answered, Builder keeps a model id it can't check rather than swapping in another model, and the gateway itself rejects an unknown one. When the gateway's list can't be read, saved selections keep their models, and saving an unchecked model or default fails with a "can't be read right now" error rather than "unknown model". The failure is reported to Sentry. `list-agent-engines` (`modelCatalogSource`) and `describe-models` (`builderModelList`) report which list is in use.
