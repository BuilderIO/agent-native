---
"@agent-native/toolkit": patch
---

Sign-in, sign-up, magic-link and password-reset forms, and the sign-in tabs, now stay disabled until the page has loaded, so early clicks and typing are no longer dropped. Adds the exported `PreHydrationFieldset` for pages that render a form on the server.
