---
"@agent-native/core": minor
---

Let an app decide who can sign up. Set `AUTH_SIGNUP=app` and register a policy with `registerSignupAdmission` from `@agent-native/core/org`: an account is created only when the policy admits it. Under `open` and `invited`, a registered policy can refuse people those settings admit. Nothing changes without a policy or the new setting.
