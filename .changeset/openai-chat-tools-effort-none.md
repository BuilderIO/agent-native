---
"@agent-native/core": patch
---

On an OpenAI-compatible base URL (the Chat Completions lane), GPT reasoning models with tools attached now always send `reasoning_effort: "none"`. Before, a request with no chosen effort (or `"none"`) sent no `reasoning_effort` at all, so OpenAI applied the model's default effort and rejected the call with "Function tools with reasoning_effort are not supported".
