---
"@agent-native/actions": patch
---

The agent skill that `actions init` installs now tells coding agents what the runs on 0.1.4 tripped over: set both `http: { method: "GET" }` and `readOnly: true` on reads, use relative imports in actions so the CLI can load them, import hooks from a typed `createActionHooks<AppActions>()` module, install and provide TanStack Query for the React hooks, add `init`'s config line to the existing config instead of replacing it, and lock the app down before deploying (`authorize` on every action, `mcp.authenticate` on the route, no unguarded `hello` action).
