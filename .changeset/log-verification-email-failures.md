---
"@agent-native/core": patch
---

Sign-up now logs why a verification email failed to send (provider, sender, status and response body) and logs the resolved email/password sign-up policy when auth starts, so a sign-up that rolls back over a bad email setup shows its cause in the server logs.
