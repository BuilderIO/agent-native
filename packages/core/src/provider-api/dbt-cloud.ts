// The same hosts the provider API allows for dbt.
const DBT_HOST_SUFFIXES = ["dbt.com", "getdbt.com"] as const;

export interface DbtCloudHosts {
  /** dbt's remote MCP endpoint for the account. */
  mcpUrl: string;
  /** The Discovery (Metadata) API GraphQL endpoint for the account. */
  discoveryUrl: string;
}

/**
 * dbt Cloud's per-account hosts, derived from the account's Semantic Layer
 * GraphQL URL. dbt names every API host from one account prefix:
 * `ab123.semantic-layer.us1.dbt.com` → `ab123.us1.dbt.com` (MCP) and
 * `ab123.metadata.us1.dbt.com` (Discovery). Null when the URL is not a dbt
 * Semantic Layer host, so a caller can report the gap instead of guessing.
 */
export function dbtCloudHosts(
  semanticLayerBaseUrl: unknown,
): DbtCloudHosts | null {
  if (
    typeof semanticLayerBaseUrl !== "string" ||
    !URL.canParse(semanticLayerBaseUrl.trim())
  ) {
    return null;
  }
  const url = new URL(semanticLayerBaseUrl.trim());
  const hostname = url.hostname.toLowerCase();
  // The provider API only sends dbt requests to /api/graphql, so a URL without
  // it cannot serve the connection and must not report its MCP as available.
  if (
    url.protocol !== "https:" ||
    url.pathname !== "/api/graphql" ||
    !DBT_HOST_SUFFIXES.some((suffix) => hostname.endsWith(`.${suffix}`))
  ) {
    return null;
  }
  const labels = hostname.split(".");
  const index = labels.indexOf("semantic-layer");
  if (index === -1) return null;
  const accountHost = labels.filter((_, i) => i !== index).join(".");
  const metadataHost = labels
    .map((label, i) => (i === index ? "metadata" : label))
    .join(".");
  return {
    mcpUrl: `https://${accountHost}/api/ai/v1/mcp/`,
    discoveryUrl: `https://${metadataHost}/graphql`,
  };
}
