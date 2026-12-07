---
"@agent-native/core": patch
---

`@agent-native/core/db` now exports `isTransientDatabaseError`, so an app can tell a database timeout or dropped connection, worth trying again, from a failure that will repeat.
