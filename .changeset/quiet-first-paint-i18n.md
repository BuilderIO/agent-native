---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

Stop the react-i18next "pass in an i18next instance" warning when first-paint chrome calls `useT()` before the i18n provider mounts, and render the runtime configuration notice and environment badge inside the app's locale.
