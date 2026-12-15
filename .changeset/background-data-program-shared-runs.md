---
"@agent-native/core": patch
---

Background data programs now share one run with the org, as foreground programs do: when someone opens one, a single queued run reads with the org's own credentials only, and once its record of what it read passes the same check, every viewer whose own run would read the same credentials gets its rows. A run that isn't shareable or fails leaves viewers to queue their own runs, as before.
