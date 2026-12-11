import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

import { tools, run, version } from "./catalog.js";

const server = new Server(
  { name: "agent-native-design-system", version },
  { capabilities: { tools: {} } },
);
server.setRequestHandler(ListToolsRequestSchema, () => ({
  tools: Object.entries(tools).map(([name, description]) => ({
    name,
    description,
    inputSchema: {
      type: "object" as const,
      properties: { query: { type: "string", description } },
      required: ["query"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  })),
}));
server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
  try {
    const query = params.arguments?.query;
    if (typeof query !== "string" || query.length > 150000)
      throw new Error("Expected query text up to 150000 characters");
    return {
      content: [
        { type: "text", text: JSON.stringify(await run(params.name, query)) },
      ],
    };
  } catch (error) {
    return {
      isError: true,
      content: [
        {
          type: "text",
          text: error instanceof Error ? error.message : String(error),
        },
      ],
    };
  }
});
await server.connect(new StdioServerTransport());
