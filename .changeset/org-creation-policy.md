---
"@agent-native/core": minor
"@agent-native/toolkit": minor
---

Let an app decide who can create an organization. Set `ORG_CREATION=restricted` and register a policy with `registerOrgCreationPolicy` from `@agent-native/core/org`: an account with a confirmed email creates organizations, as many as it needs, only when the policy allows it. With no policy registered, only the addresses in `AUTH_BOOTSTRAP_ADMINS` can. `/org/me` now says whether the signed-in account may create one, and the toolkit's organization screens offer creation only to accounts that may. Nothing changes under `open` or `closed`.
