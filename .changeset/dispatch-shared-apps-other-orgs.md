---
"@agent-native/core": minor
"@agent-native/dispatch": patch
---

Dispatch now lists a deployment's apps for people outside the organization that first set them up. Each app's access record belongs to that first organization, so the sharing lookup alone hid every app from everyone else, while the apps themselves let them in. When the sharing lookup denies an app whose record belongs to another organization, Dispatch now decides from the same access rows the app's own check reads, so its app list, and the apps its MCP server reaches, match what each person can open. The first organization's owner and creator aren't shown on those entries, and its switch that turns an app off for itself no longer hides the app from other organizations.

`checkWorkspaceAppAccessFromRows` (from `@agent-native/core/org`) decides access to a workspace app from the deployment's own app, member and share rows, as `checkWorkspaceAppAccess` does, without asking a hosted directory and without registering or claiming an app.
