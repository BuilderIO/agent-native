---
"@agent-native/core": patch
---

New apps use `diagnostics.failOnBuild: "hosted"`. Production builds on Netlify, Vercel, Render and Koyeb fail if required settings are missing, the database address is local or unusable, or `AUTH_DISABLED` is on. Local builds and other hosts show one warning. Set the option to `false` if your host supplies settings only at startup.
