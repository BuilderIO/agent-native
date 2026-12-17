import type { AddressInfo } from "node:net";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WebSocketServer } from "ws";

const mintMock = vi.hoisted(() => vi.fn());

vi.mock("./fusion-app.js", () => ({ mintFusionToolSession: mintMock }));

import { openFusionToolSocket } from "./fusion-tool-socket.js";

describe("openFusionToolSocket", () => {
  let server: WebSocketServer;
  let protocols: string[];

  beforeEach(async () => {
    protocols = [];
    server = new WebSocketServer({
      port: 0,
      handleProtocols: (offered) => {
        protocols.push(...offered);
        return offered.values().next().value ?? false;
      },
    });
    server.on("connection", (socket) => {
      socket.on("message", (data) => {
        const { id, method, params } = JSON.parse(data.toString());
        socket.send(
          JSON.stringify(
            method === "read"
              ? { jsonrpc: "2.0", id, result: { echoed: params[0] } }
              : {
                  jsonrpc: "2.0",
                  id,
                  error: { code: -32601, message: "Method not found" },
                },
          ),
        );
      });
    });
    await new Promise((resolve) => server.once("listening", resolve));
    mintMock.mockResolvedValue({
      status: "ready",
      socketUrl: `ws://127.0.0.1:${(server.address() as AddressInfo).port}`,
      token: "tool-token",
      expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
    });
  });

  afterEach(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it("sends the minted token and returns the tool's result", async () => {
    const socket = openFusionToolSocket({ projectId: "p", branchName: "b" });
    try {
      await expect(socket.call("read", [{ path: "a.ts" }])).resolves.toEqual({
        echoed: { path: "a.ts" },
      });
      expect(protocols).toEqual(["tool-token"]);
    } finally {
      socket.close();
    }
  });

  it("names the missing tool when the container is too old", async () => {
    const socket = openFusionToolSocket({ projectId: "p", branchName: "b" });
    try {
      await expect(socket.call("screenshot", [{}])).rejects.toThrow(
        "older version without the screenshot tool",
      );
    } finally {
      socket.close();
    }
  });
});
