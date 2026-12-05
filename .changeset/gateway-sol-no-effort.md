---
"@agent-native/core": patch
---

Stop sending `reasoning_effort: "none"` with tools to GPT-6 Sol and Astra models on a custom OpenAI base URL. Those models reject `none`, so the request failed before any tool ran. The parameter is now omitted for them; other GPT models keep `none`.
