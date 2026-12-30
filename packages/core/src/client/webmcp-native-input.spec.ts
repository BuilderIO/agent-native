import { expect, it, vi } from "vitest";

import { createAgentNativeWebMcpClient } from "./webmcp.js";

it("passes object input to Chrome 155 WebMCP even with an older user agent", async () => {
  const tool = { name: "get-order", description: "Read an order" };
  const executeTool = vi.fn(async (_tool: unknown, input = {}) => input);
  const client = createAgentNativeWebMcpClient({
    document: {
      defaultView: {
        ModelContext: { prototype: { executeTool } },
        navigator: { userAgent: "HeadlessChrome/154.0.0.0" },
      },
      modelContext: {
        registerTool: vi.fn(),
        getTools: vi.fn(async () => [tool]),
        executeTool,
      },
    } as unknown as Document,
  });

  await client.executeTool({ name: "get-order" }, { id: "order-1" });
  expect(executeTool).toHaveBeenCalledWith(tool, { id: "order-1" }, {});
});
