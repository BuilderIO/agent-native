---
"@agent-native/core": minor
---

Apps can now derive a remote MCP server from their own workspace connection providers with `registerWorkspaceConnectionMcpProvider`. A `WorkspaceConnectionMcpProvider` says which connections qualify, the MCP URL and headers for each, how the token is sent, and an optional `credentialProblem` check that turns a missing credential into a visible error instead of a silent drop. Bearer tokens are only sent while the connection still points at the endpoint the server was built for. `resolveProviderApiBearerToken` resolves a provider's bearer credential for a workspace connection.
