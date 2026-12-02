---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

The Builder.io model picker now offers the models the Builder gateway serves: GPT-6.2 Sol and Gemini 4 Hydrogen, Neon, Argon and Carbon. It no longer lists ids the gateway had retired and silently rerouted (Gemini 3.1 Pro ran Gemini 4 Argon, Gemini 3.8 Flash ran Gemini 4 Hydrogen, GPT-6.1 Sol, GPT-6 Sol, GPT-5.6 Terra and GPT-5.1 Codex Mini); saved selections of those ids move to the model the gateway was already running. Bring-your-own-key pickers add GPT-6.2 Sol and GPT-6.2 Astra (OpenAI and OpenRouter), Claude Fable 5.2 (Anthropic and OpenRouter) and Gemini 4 (OpenRouter).

Usage cost estimates now use the providers' rates for Gemini 4, GPT-6.2 Sol and Astra, GPT-6.1 Terra, GPT-6 Luna and Claude Fable 5.2, instead of the catch-all rate.
