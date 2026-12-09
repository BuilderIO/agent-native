---
"@agent-native/core": patch
---

Sign-up now logs why a verification email failed to send (provider, status and response body, with email addresses redacted) and logs the resolved email/password sign-up policy when auth starts, so a sign-up that rolls back over a bad email setup shows its cause in the server logs.
