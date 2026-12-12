---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

Realtime voice now transcribes the user's speech with `gpt-transcribe` instead of `gpt-4o-mini-transcribe`, which OpenAI shuts down on February 26, 2027. Dictation already uses `gpt-transcribe`.
