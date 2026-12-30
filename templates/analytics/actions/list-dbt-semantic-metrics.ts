import { defineAction, fail } from "@agent-native/core/action";
import {
  getRequestOrgId,
  getRequestUserEmail,
} from "@agent-native/core/server";
import { z } from "zod";

import { loadDbtMetricCatalog } from "../server/lib/dbt-metric-catalog.js";

const metricSchema = z.object({
  name: z.string(),
  description: z.string().optional(),
  type: z.string().optional(),
});

// In-app only: the agent and MCP clients already read live dbt metrics
// through find-data and query-dbt-semantic-metric.
export default defineAction({
  description:
    "List the metrics deployed in the organization's dbt Cloud Semantic Layer, read live, for the Semantic Layer page. `status` is `not-connected` when no dbt connection is ready, `failed` when no connection could be read, and `partial` when only some connections were read or a catalog was cut off. Read-only.",
  schema: z.object({}),
  outputSchema: z.object({
    status: z.enum(["not-connected", "available", "partial", "failed"]),
    metrics: z.array(metricSchema),
  }),
  http: { method: "GET" },
  mcpTool: false,
  run: async () => {
    if (!getRequestUserEmail()) {
      fail("An authenticated user is required to list dbt metrics.", {
        errorCode: "authentication_required",
        statusCode: 401,
      });
    }
    const lookup = await loadDbtMetricCatalog({
      orgId: getRequestOrgId() || null,
    });
    if (lookup.status === "no-connection" || lookup.status === "not-configured")
      return { status: "not-connected" as const, metrics: [] };
    if (lookup.status !== "loaded")
      return { status: "failed" as const, metrics: [] };

    const byName = new Map<string, z.infer<typeof metricSchema>>();
    for (const catalog of lookup.catalogs) {
      if (catalog.status === "failed") continue;
      for (const metric of catalog.metrics) {
        if (byName.has(metric.name)) continue;
        byName.set(metric.name, {
          name: metric.name,
          ...(metric.description ? { description: metric.description } : {}),
          ...(metric.type ? { type: metric.type } : {}),
        });
      }
    }
    const read = lookup.catalogs.filter(
      (catalog) => catalog.status !== "failed",
    ).length;
    const status =
      read === 0
        ? ("failed" as const)
        : lookup.catalogs.every((catalog) => catalog.status === "ready")
          ? ("available" as const)
          : ("partial" as const);
    return {
      status,
      metrics: [...byName.values()].sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
    };
  },
});
