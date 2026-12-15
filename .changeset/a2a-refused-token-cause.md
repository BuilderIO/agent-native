---
"@agent-native/core": patch
---

Say in the server log why the A2A endpoint refused a bearer token. The 401 "Invalid or expired A2A token" is unchanged; each cause is logged once per instance with the token's issuer, audience, type and org domain and the audience the receiver expected, never the token, a secret, or the caller's email. `diagnoseA2ATokenFailure` takes an optional `routePrefix`, so a token for a custom mounted route is checked against that route's audience.
