---
"@agent-native/mod": patch
"an-mod": patch
---

Prevent rollback and other mod commands from changing the current checkout when `--dir` selects a different install directory. Use `--repo <app> --dir <parent>` to select an install. Scoped list and status commands now show that directory's installs from inside a checkout.
