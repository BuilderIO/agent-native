---
"@agent-native/dispatch": patch
---

Dispatch now lists a deployment's apps for people outside the organization that first set them up. Each app's access record belongs to that first organization, so the sharing lookup alone hid every app from everyone else, while the apps themselves let them in. When the sharing lookup denies an app whose record belongs to another organization, Dispatch now asks the app's own access check, so its app list, and the apps its MCP server reaches, match what each person can open.
