import { createHash } from "node:crypto";

export const SEARCH_REGISTRY_SKILL_PATH =
  "/.well-known/agent-skills/search-registry/SKILL.md";

export const SEARCH_REGISTRY_SKILL_MD = `---
name: search-agent-native
description: Discover and compare Agent-Native apps, mods, and open-source benchmarks via the read-only catalog MCP server and Markdown endpoints.
---

# Search Agent-Native Registry

Use this skill when an agent needs to find, compare, or inspect Agent-Native apps, mods, or open-source software benchmarks published at \`https://www.agent-native.com\`.

## Preferred Discovery Interfaces

1. **Read-Only MCP Server (Streamable HTTP):** \`https://www.agent-native.com/mcp/catalog\`
   - Server Card (SEP-2127): \`https://www.agent-native.com/mcp/server-card\`
   - Tools:
     - \`search_catalog\`: Search across \`app\`, \`mod\`, and \`benchmark\` entries with optional \`kind\`, \`tags\`, \`sort\`, \`limit\`, and \`cursor\` parameters.
     - \`get_catalog_item\`: Retrieve full metadata, installation commands, links, and benchmark metrics for one item by \`kind\` and \`id\`.
   - Read-Only Resources:
     - \`agent-native://apps/{id}\`
     - \`agent-native://mods/{id}\`
     - \`agent-native://benchmarks/{id}\`

2. **Machine-Readable Site Indexes:**
   - API Catalog (RFC 9727): \`https://www.agent-native.com/.well-known/api-catalog\`
   - AI Catalog / ARD Manifest: \`https://www.agent-native.com/.well-known/ai-catalog.json\`
   - OpenAPI Specification: \`https://www.agent-native.com/openapi.json\`
   - LLM Directory: \`https://www.agent-native.com/llms.txt\`

3. **Markdown Page Twins:**
   - Send \`Accept: text/markdown\` on any public page URL or append \`.md\` (for example, \`https://www.agent-native.com/apps.md\` or \`https://www.agent-native.com/oss-benchmarks.md\`).
`;

export function searchRegistrySkillSha256(): string {
  return createHash("sha256")
    .update(SEARCH_REGISTRY_SKILL_MD, "utf8")
    .digest("hex");
}
