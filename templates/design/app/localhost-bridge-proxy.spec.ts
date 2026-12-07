// @vitest-environment happy-dom
// oracle-change: Motion timeline removed from Design; its specs and assertions are deleted with the feature

import { describe, expect, it, vi } from "vitest";

import {
  LOCALHOST_BRIDGE_RELAY_HEADER,
  LOCALHOST_BRIDGE_RELAY_MARKER,
  type LocalhostBridgeRelay,
} from "../shared/visual-edit-bridge-relay.js";
import {
  createLocalhostBridgeFetchProxy as createLocalhostBridgeFetchProxyImpl,
  installLocalhostBridgeFetchProxy,
  type LocalhostBridgeTransport,
} from "./localhost-bridge-proxy.js";

const pageOrigin = "https://beta.design.agent-native.com";
const transport: LocalhostBridgeTransport = {
  designId: "design_1",
  connectionId: "conn_1",
  bridgeUrl: "http://127.0.0.1:7666",
};
function createLocalhostBridgeFetchProxy(
  context: LocalhostBridgeTransport,
  fetchImpl: Parameters<typeof createLocalhostBridgeFetchProxyImpl>[1],
  options?: Parameters<typeof createLocalhostBridgeFetchProxyImpl>[2],
) {
  return createLocalhostBridgeFetchProxyImpl(context, fetchImpl, options);
}

function relay(
  operation: LocalhostBridgeRelay["operation"],
  extra: Partial<LocalhostBridgeRelay> = {},
  context: LocalhostBridgeTransport = transport,
  requestOverride?: Record<string, unknown>,
): LocalhostBridgeRelay {
  const payload = extra.payload ?? {};
  let bridgeRequest: Record<string, unknown>;
  if (requestOverride ?? extra.bridgeRequest) {
    bridgeRequest = requestOverride ?? extra.bridgeRequest!;
  } else if (operation === "read-file") {
    bridgeRequest = { relPath: extra.path };
  } else if (operation === "list-files") {
    bridgeRequest = {};
  } else if (operation === "apply-edit" && payload.patch) {
    const patch = payload.patch as Record<string, unknown>;
    bridgeRequest = {
      relPath: extra.relPath,
      search: patch.search,
      replace: patch.replace,
      expectedVersionHash: payload.expectedVersionHash,
      requireExpectedVersionHash: payload.requireExpectedVersionHash,
    };
  } else {
    bridgeRequest = {
      ...payload,
      relPath: extra.relPath ?? payload.relPath,
    };
  }
  return {
    __agentNativeLocalhostBridge: LOCALHOST_BRIDGE_RELAY_MARKER,
    operation,
    designId: context.designId,
    connectionId: context.connectionId,
    ...extra,
    bridgeRequest,
    bridgeOperationCapability: "one-use-capability-placeholder",
  };
}

const operationReceipt = "a".repeat(64);

describe("localhost bridge browser relay", () => {
  it("keeps the hosted action policy call and relays an authorized read locally", async () => {
    const fetchImpl = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.startsWith(pageOrigin)) {
          expect(
            new Headers(init?.headers).get("X-Agent-Native-Localhost-Bridge"),
          ).toBe("1");
          return Response.json(relay("read-file", { path: "src/App.tsx" }));
        }
        expect(url).toBe("http://127.0.0.1:7666/read-file");
        expect(new Headers(init?.headers).has("X-Bridge-Token")).toBe(false);
        expect(JSON.parse(String(init?.body))).toEqual({
          relPath: "src/App.tsx",
          bridgeOperationCapability: "one-use-capability-placeholder",
        });
        return Response.json({
          content: "export default function App() {}\n",
          versionHash: "hash-1",
          operationReceipt,
        });
      },
    );

    const proxy = createLocalhostBridgeFetchProxy(transport, fetchImpl, {
      origin: pageOrigin,
    });
    const response = await proxy(
      `${pageOrigin}/_agent-native/actions/read-local-file?designId=design_1&connectionId=conn_1&path=src%2FApp.tsx`,
      { method: "GET" },
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      designId: "design_1",
      connectionId: "conn_1",
      path: "src/App.tsx",
      content: "export default function App() {}\n",
      versionHash: "hash-1",
      readonly: false,
    });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("relays a consented source write with the action payload intact", async () => {
    const fetchImpl = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.startsWith(pageOrigin)) {
          return Response.json(
            relay("write-file", { relPath: "src/App.tsx" }, transport, {
              relPath: "src/App.tsx",
              content: "export default function App() {}\n",
              expectedVersionHash: "hash-1",
              requireExpectedVersionHash: true,
            }),
          );
        }
        expect(url).toBe("http://127.0.0.1:7666/write-file");
        expect(new Headers(init?.headers).has("X-Bridge-Token")).toBe(false);
        expect(JSON.parse(String(init?.body))).toEqual({
          relPath: "src/App.tsx",
          content: "export default function App() {}\n",
          expectedVersionHash: "hash-1",
          requireExpectedVersionHash: true,
          bridgeOperationCapability: "one-use-capability-placeholder",
        });
        return Response.json({ versionHash: "hash-2" });
      },
    );

    const proxy = createLocalhostBridgeFetchProxy(transport, fetchImpl, {
      origin: pageOrigin,
    });
    const response = await proxy(
      `${pageOrigin}/_agent-native/actions/write-local-file`,
      {
        method: "POST",
        body: JSON.stringify({
          designId: "design_1",
          connectionId: "conn_1",
          relPath: "src/App.tsx",
          content: "export default function App() {}\n",
          expectedVersionHash: "hash-1",
          requireExpectedVersionHash: true,
        }),
      },
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      designId: "design_1",
      relPath: "src/App.tsx",
      operation: "write",
      written: true,
      versionHash: "hash-2",
    });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it.each(["write-file", "apply-edit"] as const)(
    "preserves the conflict code when the bridge rejects a stale %s",
    async (operation) => {
      const relPath = "index.html";
      const input =
        operation === "apply-edit"
          ? { patch: { search: "old", replace: "new" } }
          : { content: "new" };
      const payload = {
        ...input,
        expectedVersionHash: "previous",
        requireExpectedVersionHash: true,
      };
      const fetchImpl = vi
        .fn()
        .mockResolvedValueOnce(
          Response.json(relay(operation, { relPath, payload })),
        )
        .mockResolvedValueOnce(
          Response.json({ error: "version conflict" }, { status: 409 }),
        );
      const proxy = createLocalhostBridgeFetchProxy(transport, fetchImpl, {
        origin: pageOrigin,
      });
      const response = await proxy(
        `${pageOrigin}/_agent-native/actions/write-local-file`,
        {
          method: "POST",
          body: JSON.stringify({
            designId: transport.designId,
            connectionId: transport.connectionId,
            relPath,
            ...payload,
          }),
        },
      );
      expect(response.status).toBe(409);
      await expect(response.json()).resolves.toEqual({
        error: "version conflict",
        errorCode: "local_file_version_conflict",
      });
    },
  );

  it("flattens an apply-edit patch before sending it to the bridge", async () => {
    const fetchImpl = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.startsWith(pageOrigin)) {
          return Response.json(
            relay("apply-edit", { relPath: "src/App.tsx" }, transport, {
              relPath: "src/App.tsx",
              search: "old",
              replace: "new",
              expectedVersionHash: "hash-1",
              requireExpectedVersionHash: true,
            }),
          );
        }
        expect(url).toBe("http://127.0.0.1:7666/apply-edit");
        expect(JSON.parse(String(init?.body))).toEqual({
          relPath: "src/App.tsx",
          search: "old",
          replace: "new",
          expectedVersionHash: "hash-1",
          requireExpectedVersionHash: true,
          bridgeOperationCapability: "one-use-capability-placeholder",
        });
        return Response.json({ versionHash: "hash-2" });
      },
    );

    const proxy = createLocalhostBridgeFetchProxy(transport, fetchImpl, {
      origin: pageOrigin,
    });
    const response = await proxy(
      `${pageOrigin}/_agent-native/actions/write-local-file`,
      {
        method: "POST",
        body: JSON.stringify({
          designId: "design_1",
          connectionId: "conn_1",
          relPath: "src/App.tsx",
          patch: {
            search: "old",
            replace: "new",
            relPath: "other.ts",
            expectedVersionHash: "attacker-hash",
            requireExpectedVersionHash: false,
          },
          expectedVersionHash: "hash-1",
          requireExpectedVersionHash: true,
        }),
      },
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      designId: "design_1",
      relPath: "src/App.tsx",
      operation: "patch",
      written: true,
      versionHash: "hash-2",
    });
  });

  it.each(["read-file", "list-files", "write-file", "apply-edit"] as const)(
    "rejects a successful %s response without its required payload",
    async (operation) => {
      const fetchImpl = vi.fn(
        async (input: RequestInfo | URL): Promise<Response> => {
          const url = String(input);
          if (url.startsWith(pageOrigin)) {
            return Response.json(
              relay(operation, {
                ...(operation === "read-file" ? { path: "src/App.tsx" } : {}),
                ...(operation === "write-file" || operation === "apply-edit"
                  ? { relPath: "src/App.tsx" }
                  : {}),
              }),
            );
          }
          return Response.json({});
        },
      );
      const proxy = createLocalhostBridgeFetchProxy(transport, fetchImpl, {
        origin: pageOrigin,
      });
      const request =
        operation === "read-file"
          ? `${pageOrigin}/_agent-native/actions/read-local-file?designId=design_1&connectionId=conn_1&path=src%2FApp.tsx`
          : operation === "list-files"
            ? `${pageOrigin}/_agent-native/actions/list-local-files?designId=design_1&connectionId=conn_1`
            : `${pageOrigin}/_agent-native/actions/write-local-file`;
      const response = await proxy(request, {
        method:
          operation === "write-file" || operation === "apply-edit"
            ? "POST"
            : "GET",
        ...(operation === "write-file" || operation === "apply-edit"
          ? {
              body: JSON.stringify({
                designId: "design_1",
                connectionId: "conn_1",
                relPath: "src/App.tsx",
                content: "new",
                ...(operation === "apply-edit"
                  ? { patch: { search: "old", replace: "new" } }
                  : {}),
              }),
            }
          : {}),
      });

      expect(response.status).toBe(502);
    },
  );

  it("passes a cross-design denial through without touching the local bridge", async () => {
    const denied = Response.json(
      { error: "The visual-edit capability does not cover this design." },
      { status: 403 },
    );
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      expect(String(input)).toContain("/_agent-native/actions/read-local-file");
      return denied;
    });

    const proxy = createLocalhostBridgeFetchProxy(transport, fetchImpl, {
      origin: pageOrigin,
    });
    const response = await proxy(
      `${pageOrigin}/_agent-native/actions/read-local-file?designId=other-design&connectionId=conn_1&path=src%2FApp.tsx`,
      { method: "GET" },
    );

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "The visual-edit capability does not cover this design.",
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("does not follow a bridge redirect with the bridge token", async () => {
    const fetchImpl = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.startsWith(pageOrigin)) {
          return Response.json(relay("read-file", { path: "src/App.tsx" }));
        }
        expect(new Headers(init?.headers).has("X-Bridge-Token")).toBe(false);
        expect(init?.redirect).toBe("manual");
        return new Response(null, {
          status: 302,
          headers: { Location: "https://attacker.example/collect" },
        });
      },
    );

    const proxy = createLocalhostBridgeFetchProxy(transport, fetchImpl, {
      origin: pageOrigin,
    });
    const response = await proxy(
      `${pageOrigin}/_agent-native/actions/read-local-file?designId=design_1&connectionId=conn_1&path=src%2FApp.tsx`,
      { method: "GET" },
    );

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toEqual({
      error: "The local visual-edit bridge returned an unexpected redirect.",
    });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("rejects an opaque browser redirect without constructing status zero", async () => {
    const fetchImpl = vi.fn(
      async (input: RequestInfo | URL): Promise<Response> => {
        const url = String(input);
        if (url.startsWith(pageOrigin)) {
          return Response.json(relay("read-file", { path: "src/App.tsx" }));
        }
        return {
          ok: false,
          status: 0,
          type: "opaqueredirect",
        } as Response;
      },
    );
    const proxy = createLocalhostBridgeFetchProxy(transport, fetchImpl, {
      origin: pageOrigin,
    });

    const response = await proxy(
      `${pageOrigin}/_agent-native/actions/read-local-file?designId=design_1&connectionId=conn_1&path=src%2FApp.tsx`,
      { method: "GET" },
    );

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toEqual({
      error: "The local visual-edit bridge returned an unexpected redirect.",
    });
  });

  it("notifies the caller when the bridge rejects the cached token", async () => {
    const onBridgeTokenRejected = vi.fn();
    const fetchImpl = vi.fn(
      async (input: RequestInfo | URL): Promise<Response> => {
        const url = String(input);
        if (url.startsWith(pageOrigin)) {
          return Response.json(relay("read-file", { path: "src/App.tsx" }));
        }
        return Response.json(
          { error: "Invalid bridge token." },
          { status: 401 },
        );
      },
    );
    const proxy = createLocalhostBridgeFetchProxy(transport, fetchImpl, {
      origin: pageOrigin,
      onBridgeTokenRejected,
    });

    const response = await proxy(
      `${pageOrigin}/_agent-native/actions/read-local-file?designId=design_1&connectionId=conn_1&path=src%2FApp.tsx`,
      { method: "GET" },
    );

    expect(response.status).toBe(401);
    expect(onBridgeTokenRejected).toHaveBeenCalledTimes(1);
  });

  it("drops a rejected persisted token and restores the original fetch", async () => {
    window.sessionStorage.setItem(
      "agent-native:visual-edit-bridge-v1",
      JSON.stringify(transport),
    );
    const originalFetch = vi.fn(
      async (input: RequestInfo | URL): Promise<Response> => {
        const url = String(input);
        if (url.startsWith(window.location.origin)) {
          return Response.json(relay("read-file", { path: "src/App.tsx" }));
        }
        return Response.json(
          { error: "Invalid bridge token." },
          { status: 401 },
        );
      },
    );
    window.fetch = originalFetch as typeof window.fetch;

    installLocalhostBridgeFetchProxy(transport);
    const proxiedFetch = window.fetch;
    const response = await window.fetch(
      `${window.location.origin}/_agent-native/actions/read-local-file?designId=design_1&connectionId=conn_1&path=src%2FApp.tsx`,
      { method: "GET" },
    );

    expect(response.status).toBe(401);
    expect(
      window.sessionStorage.getItem("agent-native:visual-edit-bridge-v1"),
    ).toBeNull();
    expect(window.fetch).not.toBe(proxiedFetch);
  });

  it("does not let an old relay rejection tear down the newer proxy", async () => {
    const transportA = {
      ...transport,
      designId: "design-a",
      bridgeUrl: "http://127.0.0.1:7666",
    };
    const transportB = {
      ...transport,
      designId: "design-b",
      bridgeUrl: "http://127.0.0.1:7667",
    };
    const onRejectedA = vi.fn();
    let resolveA!: (response: Response) => void;
    const pendingA = new Promise<Response>((resolve) => {
      resolveA = resolve;
    });
    const originalFetch = vi.fn(
      async (input: RequestInfo | URL): Promise<Response> => {
        const url = String(input);
        if (url.startsWith(window.location.origin)) {
          return url.includes("design-a")
            ? Response.json(
                relay("read-file", { path: "src/App.tsx" }, transportA),
              )
            : Response.json(
                relay("read-file", { path: "src/App.tsx" }, transportB),
              );
        }
        if (url === `${transportA.bridgeUrl}/read-file`) return pendingA;
        return Response.json({ content: "new", versionHash: "hash-b" });
      },
    );
    window.fetch = originalFetch as typeof window.fetch;

    installLocalhostBridgeFetchProxy(transportA, {
      onBridgeTokenRejected: onRejectedA,
    });
    const requestA = window.fetch(
      `${window.location.origin}/_agent-native/actions/read-local-file?designId=design-a&connectionId=conn_1&path=src%2FApp.tsx`,
      { method: "GET" },
    );
    await Promise.resolve();

    const disposeB = installLocalhostBridgeFetchProxy(transportB);
    resolveA(
      Response.json({ error: "Invalid bridge token." }, { status: 401 }),
    );
    await requestA;

    expect(onRejectedA).not.toHaveBeenCalled();
    expect(window.fetch).not.toBe(originalFetch);
    const responseB = await window.fetch(
      `${window.location.origin}/_agent-native/actions/read-local-file?designId=design-b&connectionId=conn_1&path=src%2FApp.tsx`,
      { method: "GET" },
    );
    expect(responseB.status).toBe(200);
    await expect(responseB.json()).resolves.toMatchObject({
      designId: "design-b",
      content: "new",
    });
    disposeB();
  });
});
