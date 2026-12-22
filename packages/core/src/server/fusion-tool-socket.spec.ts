import type { AddressInfo } from "node:net";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WebSocketServer } from "ws";

const mintMock = vi.hoisted(() => vi.fn());

vi.mock("./fusion-app.js", () => ({ mintFusionToolSession: mintMock }));

import { openFusionToolSocket } from "./fusion-tool-socket.js";

describe("openFusionToolSocket", () => {
  let server: WebSocketServer;
  let protocols: string[];
  let methods: string[];

  function mintReady(expiresInMs = 15 * 60_000) {
    const session = {
      status: "ready",
      socketUrl: `ws://127.0.0.1:${(server.address() as AddressInfo).port}`,
      token: "tool-token",
      expiresAt: new Date(Date.now() + expiresInMs).toISOString(),
    };
    mintMock.mockResolvedValue(session);
    return session;
  }

  beforeEach(async () => {
    protocols = [];
    methods = [];
    mintMock.mockReset();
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
        methods.push(method);
        if (method === "drop") return socket.close(4001);
        const reply =
          method === "read"
            ? { result: { echoed: params[0] } }
            : method === "fusion.refreshAuth"
              ? {
                  result: {
                    expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
                  },
                }
              : { error: { code: -32601, message: "Method not found" } };
        socket.send(JSON.stringify({ jsonrpc: "2.0", id, ...reply }));
      });
    });
    await new Promise((resolve) => server.once("listening", resolve));
    mintReady();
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

  it("fails with the reason when the container is unavailable", async () => {
    mintMock.mockResolvedValue({ status: "unavailable", reason: "archived" });
    const socket = openFusionToolSocket({ projectId: "p", branchName: "b" });
    await expect(socket.call("read", [{}])).rejects.toThrow(
      "unavailable: archived",
    );
  });

  it("waits for a waking container, then connects", async () => {
    mintMock.mockResolvedValueOnce({ status: "waking", retryAfterMs: 0 });
    const socket = openFusionToolSocket({ projectId: "p", branchName: "b" });
    try {
      await expect(socket.call("read", ["x"])).resolves.toEqual({
        echoed: "x",
      });
      expect(mintMock).toHaveBeenCalledTimes(2);
    } finally {
      socket.close();
    }
  });

  it("fails calls in flight when the socket drops, then reconnects", async () => {
    const socket = openFusionToolSocket({ projectId: "p", branchName: "b" });
    try {
      await expect(socket.call("drop", [])).rejects.toThrow("closed (4001)");
      await expect(socket.call("read", ["x"])).resolves.toEqual({
        echoed: "x",
      });
      expect(protocols).toEqual(["tool-token", "tool-token"]);
    } finally {
      socket.close();
    }
  });

  it("refuses calls after close", async () => {
    const socket = openFusionToolSocket({ projectId: "p", branchName: "b" });
    socket.close();
    await expect(socket.call("read", [])).rejects.toThrow(
      "tool connection was closed",
    );
    expect(mintMock).not.toHaveBeenCalled();
  });

  it("reports the HTTP status when the container refuses the token", async () => {
    const refusing = new WebSocketServer({
      port: 0,
      verifyClient: (_info, done) => done(false, 401),
    });
    await new Promise((resolve) => refusing.once("listening", resolve));
    mintMock.mockResolvedValue({
      status: "ready",
      socketUrl: `ws://127.0.0.1:${(refusing.address() as AddressInfo).port}`,
      token: "bad",
      expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
    });
    const socket = openFusionToolSocket({ projectId: "p", branchName: "b" });
    try {
      await expect(socket.call("read", [])).rejects.toThrow("HTTP 401");
    } finally {
      socket.close();
      await new Promise((resolve) => refusing.close(resolve));
    }
  });

  it("refreshes the token on the open socket before it expires", async () => {
    mintReady(60_000);
    const socket = openFusionToolSocket({ projectId: "p", branchName: "b" });
    try {
      await socket.call("read", []);
      await vi.waitFor(() => expect(methods).toContain("fusion.refreshAuth"));
      expect(protocols).toEqual(["tool-token"]);
    } finally {
      socket.close();
    }
  });

  it("drops an idle socket when the token refresh fails", async () => {
    let failRefresh: (error: Error) => void = () => {};
    mintMock.mockResolvedValueOnce(mintReady(60_000)).mockReturnValueOnce(
      new Promise((_, reject) => {
        failRefresh = reject;
      }),
    );
    const socket = openFusionToolSocket({ projectId: "p", branchName: "b" });
    try {
      await socket.call("read", []);
      // The refresh fires right after connecting; fail it only once the call is done.
      await vi.waitFor(() => expect(mintMock).toHaveBeenCalledTimes(2));
      failRefresh(new Error("auth down"));
      await vi.waitFor(() => expect(server.clients.size).toBe(0));
      await socket.call("read", []);
      expect(protocols).toEqual(["tool-token", "tool-token"]);
    } finally {
      socket.close();
    }
  });
});
