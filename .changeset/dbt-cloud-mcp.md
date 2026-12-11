---
"@agent-native/core": minor
---

An organization's dbt Cloud workspace connection now provides dbt's remote MCP server automatically, with the Discovery and LSP toolsets on and the Semantic Layer, Admin API and SQL toolsets off. `dbtCloudHosts` derives the account's MCP and Discovery API URLs from its Semantic Layer URL, and `resolveProviderApiBearerToken` resolves a provider's bearer credential for a workspace connection.
