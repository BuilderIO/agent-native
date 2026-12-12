---
"@agent-native/core": minor
---

An organization's dbt Cloud workspace connection now provides dbt's remote MCP server automatically, with the Discovery and LSP toolsets on and the Semantic Layer, Admin API and SQL toolsets off. Workspace-connection MCP providers are now descriptors: HubSpot and dbt are built in, each in its own file, and an app can add its own with `registerWorkspaceConnectionMcpProvider`. A provider can report a missing credential as a visible error, and a bearer token is only sent while the connection still points at the endpoint, with the same request headers, that the server was built for. `dbtCloudHosts` derives an account's MCP and Discovery API URLs from its Semantic Layer URL, and `resolveProviderApiBearerToken` resolves a provider's bearer credential for a workspace connection. `readAppSecretVersion` is now exported from `@agent-native/core/secrets`, so data read with a secret can be keyed to the version that read it.
