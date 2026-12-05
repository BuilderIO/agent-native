---
"@agent-native/core": patch
---

MCP OAuth access tokens now last 365 days by default instead of 30, so clients stop hitting a refresh cliff at the first expiry. A revoked OAuth grant is now refused on every request, so the longer lifetime cannot outlive revocation. The token endpoint and refused MCP bearer tokens emit `$mcp_token_grant` and `$mcp_auth_refused` events with reason and client kind.
