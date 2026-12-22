---
"@agent-native/core": patch
---

Stop offering the retired unprefixed Builder `deepseek-v4-pro` model, which failed every request with a gateway internal error, and move saved selections of it to the default model. The OpenRouter `deepseek/deepseek-v4-pro` model is unchanged.
