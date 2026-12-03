---
"@agent-native/core": patch
---

Builder no longer swaps a model id it doesn't list for an older model or the default; it still upgrades a retired id to its newer version, and the gateway rejects an unknown one itself. Model labels show such an id as it will run. Saving a Builder model (the app model default, saved model selections, `set-agent-engine` and `manage-agent-engine set-app-default`) now fails with "doesn't offer" when the gateway's list lacks it, and with "can't be read right now" (503) when that list can't be read, instead of judging it against the bundled list. Saved selections keep their Builder ids while the list can't be read. The desktop app's code-agent picker reads the gateway's list. The `BUILDER_SUPPORTED_MODELS` export is removed: use `engine.supportedModels` for the live list, or `BUILDER_MODEL_CONFIG.supportedModels` for the bundled one.
