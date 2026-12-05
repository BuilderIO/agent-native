---
"@agent-native/core": patch
---

Send GPT-6 Sol and Astra models to the Responses API on a custom OpenAI base URL. Chat Completions rejects function tools for them whether `reasoning_effort` is `none` or unset, so every tool turn failed with HTTP 400 before a tool ran. Other GPT models keep Chat Completions with `reasoning_effort: "none"`.
