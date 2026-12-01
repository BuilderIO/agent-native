---
"@agent-native/actions": patch
---

`toAiSdkTools()` now types every tool's input schema as a Standard Schema, so its result type-checks as AI SDK 6 and 7 tools. An action with a `toolSchema` or no schema now gets a schema that AI SDK 5, 6 and 7 all read, carrying the same JSON Schema the Anthropic and OpenAI exporters send, so the AI SDK no longer crashes on those actions and no longer ignores `toolSchema`.
