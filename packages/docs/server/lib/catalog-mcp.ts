import {
  getMethod,
  readRawBody,
  setResponseHeader,
  setResponseStatus,
  type H3Event,
} from "h3";
import { z } from "zod";

import {
  getCatalogItem,
  loadCatalogItems,
  parseCatalogResourceUri,
  resourceUriForCatalogItem,
  searchCatalog,
} from "./catalog-search";

const SUPPORTED_PROTOCOL_VERSIONS = [
  "2025-11-25",
  "2025-06-18",
  "2025-03-26",
  "2024-11-05",
] as const;

const SERVER_INFO = {
  name: "io.builder/agent-native",
  version: "0.1.0",
};

const searchCatalogInputSchema = z.object({
  query: z.string(),
  kind: z.array(z.enum(["app", "mod", "benchmark"])).optional(),
  tags: z.array(z.string()).optional(),
  sort: z.enum(["relevance", "updated", "name"]).optional(),
  limit: z.number().int().min(1).max(50).optional(),
  cursor: z.string().optional(),
});

const getCatalogItemInputSchema = z.object({
  kind: z.enum(["app", "mod", "benchmark"]),
  id: z.string().min(1),
});

const CATALOG_TOOLS = [
  {
    name: "search_catalog",
    description:
      "Search Agent-Native apps, mods, and open-source benchmarks with optional kind, tag, sort, and pagination filters.",
    annotations: {
      title: "Search Agent-Native Catalog",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description:
            "Free-text search query across names, descriptions, and tags.",
        },
        kind: {
          type: "array",
          items: {
            type: "string",
            enum: ["app", "mod", "benchmark"],
          },
          description:
            "Optional filter to restrict results to specific entry types.",
        },
        tags: {
          type: "array",
          items: { type: "string" },
          description: "Optional tag filters (matches all provided tags).",
        },
        sort: {
          type: "string",
          enum: ["relevance", "updated", "name"],
          default: "relevance",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 50,
          default: 10,
        },
        cursor: {
          type: "string",
          description: "Opaque pagination cursor returned by a previous call.",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "get_catalog_item",
    description:
      "Fetch the full record for a single Agent-Native app, mod, or benchmark by kind and id (slug).",
    annotations: {
      title: "Get Agent-Native Catalog Item",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        kind: {
          type: "string",
          enum: ["app", "mod", "benchmark"],
          description: "Catalog entry type.",
        },
        id: {
          type: "string",
          description: "Catalog entry slug or identifier.",
        },
      },
      required: ["kind", "id"],
    },
  },
] as const;

const RESOURCE_TEMPLATES = [
  {
    uriTemplate: "agent-native://apps/{id}",
    name: "Agent-Native App",
    description: "Read-only metadata record for an Agent-Native catalog app.",
    mimeType: "application/json",
  },
  {
    uriTemplate: "agent-native://mods/{id}",
    name: "Agent-Native Mod",
    description: "Read-only metadata record for an Agent-Native Store mod.",
    mimeType: "application/json",
  },
  {
    uriTemplate: "agent-native://benchmarks/{id}",
    name: "Agent-Native Benchmark",
    description:
      "Read-only metadata record for an Agent-Native open-source benchmark.",
    mimeType: "application/json",
  },
] as const;

interface JsonRpcRequest {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

function jsonRpcResult(id: string | number | null, result: unknown) {
  return { jsonrpc: "2.0" as const, id, result };
}

function jsonRpcError(
  id: string | number | null,
  code: number,
  message: string,
  data?: unknown,
) {
  return {
    jsonrpc: "2.0" as const,
    id,
    error: { code, message, ...(data !== undefined ? { data } : {}) },
  };
}

function negotiateProtocolVersion(requested: unknown): string {
  if (
    typeof requested === "string" &&
    (SUPPORTED_PROTOCOL_VERSIONS as readonly string[]).includes(requested)
  ) {
    return requested;
  }
  return SUPPORTED_PROTOCOL_VERSIONS[0];
}

export function handleCatalogMcpRpc(
  message: unknown,
): Record<string, unknown> | null {
  if (!message || typeof message !== "object" || Array.isArray(message)) {
    return jsonRpcError(null, -32600, "Invalid Request");
  }
  const req = message as Partial<JsonRpcRequest>;
  const id = req.id === undefined ? undefined : req.id;

  if (req.jsonrpc !== "2.0" || typeof req.method !== "string") {
    return jsonRpcError(id ?? null, -32600, "Invalid Request");
  }

  // Notifications have no id and require no JSON-RPC response body.
  if (req.method.startsWith("notifications/") || id === undefined) {
    return null;
  }

  const params =
    req.params && typeof req.params === "object" && !Array.isArray(req.params)
      ? req.params
      : {};

  switch (req.method) {
    case "initialize": {
      return jsonRpcResult(id, {
        protocolVersion: negotiateProtocolVersion(params.protocolVersion),
        capabilities: {
          tools: { listChanged: false },
          resources: { subscribe: false, listChanged: false },
        },
        serverInfo: SERVER_INFO,
        instructions:
          "Read-only Agent-Native catalog server. Use search_catalog to find apps, mods, or benchmarks and get_catalog_item to fetch full details.",
      });
    }

    case "ping": {
      return jsonRpcResult(id, {});
    }

    case "tools/list": {
      return jsonRpcResult(id, { tools: CATALOG_TOOLS });
    }

    case "tools/call": {
      const name = params.name;
      const args = params.arguments ?? {};

      if (name === "search_catalog") {
        const parsed = searchCatalogInputSchema.safeParse(args);
        if (!parsed.success) {
          return jsonRpcError(
            id,
            -32602,
            "Invalid search_catalog arguments",
            parsed.error.flatten(),
          );
        }
        try {
          const result = searchCatalog(parsed.data);
          return jsonRpcResult(id, {
            content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
            structuredContent: result,
          });
        } catch (error) {
          return jsonRpcResult(id, {
            isError: true,
            content: [
              {
                type: "text",
                text:
                  error instanceof Error
                    ? error.message
                    : "Invalid search_catalog request.",
              },
            ],
          });
        }
      }

      if (name === "get_catalog_item") {
        const parsed = getCatalogItemInputSchema.safeParse(args);
        if (!parsed.success) {
          return jsonRpcError(
            id,
            -32602,
            "Invalid get_catalog_item arguments",
            parsed.error.flatten(),
          );
        }
        const item = getCatalogItem(parsed.data.kind, parsed.data.id);
        if (!item) {
          return jsonRpcResult(id, {
            isError: true,
            content: [
              {
                type: "text",
                text: `Catalog ${parsed.data.kind} "${parsed.data.id}" was not found.`,
              },
            ],
          });
        }
        return jsonRpcResult(id, {
          content: [{ type: "text", text: JSON.stringify(item, null, 2) }],
          structuredContent: item,
        });
      }

      return jsonRpcError(id, -32602, `Unknown tool: ${String(name)}`);
    }

    case "resources/templates/list": {
      return jsonRpcResult(id, { resourceTemplates: RESOURCE_TEMPLATES });
    }

    case "resources/list": {
      const resources = loadCatalogItems().map((item) => ({
        uri: resourceUriForCatalogItem(item.kind, item.id),
        name: item.name,
        description: item.summary,
        mimeType: "application/json",
      }));
      return jsonRpcResult(id, { resources });
    }

    case "resources/read": {
      const uri = typeof params.uri === "string" ? params.uri : "";
      const parsed = parseCatalogResourceUri(uri);
      if (!parsed) {
        return jsonRpcError(id, -32602, `Unsupported resource URI: ${uri}`);
      }
      const item = getCatalogItem(parsed.kind, parsed.id);
      if (!item) {
        return jsonRpcError(id, -32002, `Resource not found: ${uri}`);
      }
      return jsonRpcResult(id, {
        contents: [
          {
            uri: resourceUriForCatalogItem(item.kind, item.id),
            mimeType: "application/json",
            text: JSON.stringify(item, null, 2),
          },
        ],
      });
    }

    default:
      return jsonRpcError(id, -32601, `Method not found: ${req.method}`);
  }
}

export async function handleCatalogMcpEvent(event: H3Event): Promise<string> {
  const method = getMethod(event).toUpperCase();
  setResponseHeader(event, "Access-Control-Allow-Origin", "*");
  setResponseHeader(event, "Access-Control-Allow-Methods", "POST, OPTIONS");
  setResponseHeader(
    event,
    "Access-Control-Allow-Headers",
    "Content-Type, Accept, MCP-Protocol-Version",
  );

  if (method === "OPTIONS") {
    setResponseStatus(event, 204);
    return "";
  }

  if (method !== "POST") {
    setResponseStatus(event, 405);
    setResponseHeader(event, "Allow", "POST, OPTIONS");
    setResponseHeader(event, "Content-Type", "application/json; charset=utf-8");
    return JSON.stringify(
      jsonRpcError(
        null,
        -32000,
        "Method not allowed. Use POST with JSON-RPC 2.0.",
      ),
    );
  }

  const rawBody = await readRawBody(event, "utf8");
  let payload: unknown;
  try {
    payload = rawBody ? JSON.parse(rawBody) : null;
  } catch {
    setResponseStatus(event, 400);
    setResponseHeader(event, "Content-Type", "application/json; charset=utf-8");
    return JSON.stringify(jsonRpcError(null, -32700, "Parse error"));
  }

  setResponseHeader(event, "Content-Type", "application/json; charset=utf-8");
  setResponseHeader(event, "Cache-Control", "no-store");

  if (Array.isArray(payload)) {
    if (payload.length === 0) {
      setResponseStatus(event, 400);
      return JSON.stringify(jsonRpcError(null, -32600, "Invalid Request"));
    }
    const responses = payload
      .map((entry) => handleCatalogMcpRpc(entry))
      .filter((entry): entry is Record<string, unknown> => entry !== null);
    if (responses.length === 0) {
      setResponseStatus(event, 202);
      return "";
    }
    setResponseStatus(event, 200);
    return JSON.stringify(responses);
  }

  const response = handleCatalogMcpRpc(payload);
  if (response === null) {
    setResponseStatus(event, 202);
    return "";
  }
  setResponseStatus(event, 200);
  return JSON.stringify(response);
}
