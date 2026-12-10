---
"@agent-native/toolkit": patch
---

A chat that talks to another server now checks that server before sending. Its message box used to check the page's own address, so the Clips desktop meeting panel always said "Couldn't confirm AI is ready." and never sent a question. When that check fails, the chat shows one warning instead of two.
