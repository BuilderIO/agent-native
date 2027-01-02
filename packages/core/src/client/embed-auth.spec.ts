// @vitest-environment happy-dom

import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  EMBED_SESSION_INVALID_HEADER,
  EMBED_SESSION_RENEWAL_WINDOW_KEY,
  EMBED_TARGET_HEADER,
  EMBED_TARGET_QUERY_PARAM,
  EMBED_TOKEN_QUERY_PARAM,
  FETCH_TRANSPORT_CHANGED_EVENT,
  MCP_APP_CHAT_BRIDGE_QUERY_PARAM,
  MCP_DIRECTORY_WIDGET_SESSION_EXPIRED_HEADER,
} from "../shared/embed-auth.js";
import { embedTokenStorageKey } from "../shared/mcp-app-widget-embed.js";

const STORAGE_KEY = "agent-native:embed-auth-token";
const BRIDGE_STORAGE_KEY = "agent-native:mcp-chat-bridge";
type EmbedAuthModule = typeof import("./embed-auth.js");
let lastEmbedAuthModule: EmbedAuthModule | undefined;

function embedTokenForTarget(
  targetPath: string,
  audienceBasePath?: string,
): string {
  const payload = btoa(
    JSON.stringify({
      targetPath,
      ...(audienceBasePath !== undefined ? { audienceBasePath } : {}),
    }),
  )
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `${payload}.signature`;
}

async function loadEmbedAuth() {
  lastEmbedAuthModule?._resetEmbedAuthForTests();
  vi.resetModules();
  lastEmbedAuthModule = await import("./embed-auth.js");
  return lastEmbedAuthModule;
}

describe("embed auth client", () => {
  beforeEach(() => {
    lastEmbedAuthModule?._resetEmbedAuthForTests();
    vi.resetModules();
    vi.useRealTimers();
    sessionStorage.clear();
    window.history.replaceState(null, "", "/");
    delete (window as Window & { __AGENT_NATIVE_CONFIG__?: unknown })
      .__AGENT_NATIVE_CONFIG__;
    delete (window as Window & { __AGENT_NATIVE_EXTERNAL_EMBED?: unknown })
      .__AGENT_NATIVE_EXTERNAL_EMBED;
    Object.defineProperty(window, "fetch", {
      configurable: true,
      writable: true,
      value: vi.fn(async () => new Response("ok")),
    });
    delete (window as Window & { openai?: unknown }).openai;
  });

  it("persists the URL token before stripping it from browser-visible history", async () => {
    window.history.replaceState(
      null,
      "",
      `/inbox?embedded=1&${EMBED_TOKEN_QUERY_PARAM}=signed-token#message`,
    );

    const first = await loadEmbedAuth();
    first.ensureEmbedAuthFetchInterceptor();

    expect(window.location.search).toBe("?embedded=1");
    expect(window.location.hash).toBe("#message");
    expect(sessionStorage.getItem(STORAGE_KEY)).toBe("signed-token");

    const reloadedModule = await loadEmbedAuth();
    expect(reloadedModule.getEmbedAuthToken()).toBe("signed-token");
  });

  it("forgets the tab's embed token once the tab signs in to an account", async () => {
    window.history.replaceState(
      null,
      "",
      `/inbox?${EMBED_TOKEN_QUERY_PARAM}=capability-token`,
    );
    const auth = await loadEmbedAuth();
    auth.ensureEmbedAuthFetchInterceptor();
    expect(auth.getEmbedAuthToken()).toBe("capability-token");

    auth.clearEmbedAuthToken();

    expect(auth.getEmbedAuthToken()).toBeNull();
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
    const reloaded = await loadEmbedAuth();
    expect(reloaded.getEmbedAuthToken()).toBeNull();
  });

  it("tells the session each time the page's requests start carrying another embed token", async () => {
    const heard = vi.fn();
    window.addEventListener(FETCH_TRANSPORT_CHANGED_EVENT, heard);
    try {
      const auth = await loadEmbedAuth();
      // No token yet: requests go out as the page's own.
      auth.ensureEmbedAuthFetchInterceptor();
      expect(heard).not.toHaveBeenCalled();

      window.history.replaceState(
        null,
        "",
        `/inbox?${EMBED_TOKEN_QUERY_PARAM}=token-b`,
      );
      expect(auth.getEmbedAuthToken()).toBe("token-b");
      expect(auth.getEmbedAuthToken()).toBe("token-b");
      expect(heard).toHaveBeenCalledTimes(1);

      // Installed over a token already present: announced at install.
      const reloaded = await loadEmbedAuth();
      reloaded.ensureEmbedAuthFetchInterceptor();
      expect(heard).toHaveBeenCalledTimes(2);
    } finally {
      window.removeEventListener(FETCH_TRANSPORT_CHANGED_EVENT, heard);
    }
  });

  it("isolates embed tokens by workspace app mount and preserves same-app reloads", async () => {
    const childToken = embedTokenForTarget("/inbox", "/event-finder");
    const appConfig = window as Window & {
      __AGENT_NATIVE_CONFIG__?: unknown;
    };
    appConfig.__AGENT_NATIVE_CONFIG__ = {
      workspaceRuntime: true,
      workspaceAppPath: "/event-finder",
      workspaceAppMountPaths: ["/dispatch", "/event-finder"],
    };
    window.history.replaceState(
      null,
      "",
      `/event-finder/inbox?${EMBED_TOKEN_QUERY_PARAM}=${childToken}`,
    );

    const child = await loadEmbedAuth();
    child.ensureEmbedAuthFetchInterceptor();
    const childStorageKey = embedTokenStorageKey("/event-finder", true);
    expect(sessionStorage.getItem(childStorageKey)).toBe(childToken);
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();

    window.history.replaceState(null, "", "/event-finder/inbox");
    expect(child.getEmbedAuthToken()).toBe(childToken);

    appConfig.__AGENT_NATIVE_CONFIG__ = {
      workspaceRuntime: true,
      workspaceAppPath: "/dispatch",
      workspaceAppMountPaths: ["/dispatch", "/event-finder"],
    };
    // Older signed tokens stored only the route after stripping the app mount,
    // so this unscoped value cannot be assigned safely to the current app.
    const legacyPayload = btoa(JSON.stringify({ targetPath: "/inbox" }));
    sessionStorage.setItem(STORAGE_KEY, `${legacyPayload}.signature`);
    window.history.replaceState(null, "", "/dispatch/home");
    expect(child.getEmbedAuthToken()).toBeNull();
    expect(
      sessionStorage.getItem(embedTokenStorageKey("/dispatch", true)),
    ).toBeNull();

    appConfig.__AGENT_NATIVE_CONFIG__ = {
      workspaceRuntime: true,
      workspaceAppPath: "/event-finder",
      workspaceAppMountPaths: ["/dispatch", "/event-finder"],
    };
    window.history.replaceState(null, "", "/event-finder/inbox");
    const reloadedChild = await loadEmbedAuth();
    expect(reloadedChild.getEmbedAuthToken()).toBe(childToken);
  });

  it("keeps in-memory fallback tokens isolated and available per workspace mount", async () => {
    const dispatchToken = embedTokenForTarget("/inbox", "/dispatch");
    const eventFinderToken = embedTokenForTarget("/inbox", "/event-finder");
    const appConfig = window as Window & {
      __AGENT_NATIVE_CONFIG__?: unknown;
    };
    appConfig.__AGENT_NATIVE_CONFIG__ = {
      workspaceRuntime: true,
      workspaceAppMountPaths: ["/dispatch", "/event-finder"],
    };
    const setItem = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("blocked");
      });
    const getItem = vi
      .spyOn(Storage.prototype, "getItem")
      .mockImplementation(() => {
        throw new Error("blocked");
      });
    const removeItem = vi
      .spyOn(Storage.prototype, "removeItem")
      .mockImplementation(() => {
        throw new Error("blocked");
      });

    try {
      window.history.replaceState(
        null,
        "",
        `/dispatch/inbox?${EMBED_TOKEN_QUERY_PARAM}=${dispatchToken}`,
      );
      const auth = await loadEmbedAuth();
      expect(auth.getEmbedAuthToken()).toBe(dispatchToken);

      window.history.replaceState(null, "", "/event-finder/inbox");
      expect(auth.getEmbedAuthToken()).toBeNull();
      window.history.replaceState(
        null,
        "",
        `/event-finder/inbox?${EMBED_TOKEN_QUERY_PARAM}=${eventFinderToken}`,
      );
      expect(auth.getEmbedAuthToken()).toBe(eventFinderToken);

      window.history.replaceState(null, "", "/dispatch/inbox");
      expect(auth.getEmbedAuthToken()).toBe(dispatchToken);
      window.history.replaceState(null, "", "/event-finder/inbox");
      expect(auth.getEmbedAuthToken()).toBe(eventFinderToken);
    } finally {
      setItem.mockRestore();
      getItem.mockRestore();
      removeItem.mockRestore();
    }
  });

  it("persists a transplanted embed token under the target app mount", async () => {
    (
      window as Window & { __AGENT_NATIVE_CONFIG__?: unknown }
    ).__AGENT_NATIVE_CONFIG__ = {
      workspaceRuntime: true,
      workspaceAppPath: "/dispatch",
      workspaceAppMountPaths: ["/dispatch", "/event-finder", "/calendar"],
    };
    (
      window as Window & {
        __AGENT_NATIVE_EXTERNAL_EMBED?: unknown;
      }
    ).__AGENT_NATIVE_EXTERNAL_EMBED = {
      target: "/event-finder/inbox",
      token: "transplanted-token",
    };
    window.history.replaceState(null, "", "/dispatch/home");

    const auth = await loadEmbedAuth();
    expect(auth.getEmbedAuthToken()).toBe("transplanted-token");
    expect(
      sessionStorage.getItem(embedTokenStorageKey("/event-finder", true)),
    ).toBe("transplanted-token");
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();

    window.history.replaceState(null, "", "/calendar/overview");
    expect(auth.getEmbedAuthToken()).toBeNull();
    expect(
      sessionStorage.getItem(embedTokenStorageKey("/calendar", true)),
    ).toBeNull();
    expect(
      sessionStorage.getItem(embedTokenStorageKey("/event-finder", true)),
    ).toBe("transplanted-token");
  });

  it("does not reuse an external token when its workspace target has no mount", async () => {
    (
      window as Window & { __AGENT_NATIVE_CONFIG__?: unknown }
    ).__AGENT_NATIVE_CONFIG__ = {
      workspaceRuntime: true,
      workspaceAppPath: "/mail",
      workspaceAppMountPaths: ["/mail"],
    };
    (
      window as Window & { __AGENT_NATIVE_EXTERNAL_EMBED?: unknown }
    ).__AGENT_NATIVE_EXTERNAL_EMBED = {
      target: "/reports/detail",
      token: "unresolved-target-token",
    };
    window.history.replaceState(null, "", "/mail/inbox");

    const auth = await loadEmbedAuth();

    expect(auth.getEmbedAuthToken()).toBeNull();
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(sessionStorage.getItem(embedTokenStorageKey("", true))).toBeNull();
  });

  it("uses projected explicit-root metadata for a transplanted workspace token", async () => {
    (
      window as Window & { __AGENT_NATIVE_CONFIG__?: unknown }
    ).__AGENT_NATIVE_CONFIG__ = {
      workspaceRuntime: true,
      explicitRootPath: true,
      workspaceAppMountPaths: ["/mail"],
    };
    (
      window as Window & {
        __AGENT_NATIVE_EXTERNAL_EMBED?: unknown;
      }
    ).__AGENT_NATIVE_EXTERNAL_EMBED = {
      target: "/reports/detail",
      token: "root-mount-token",
    };
    window.history.replaceState(null, "", "/reports/detail");

    const auth = await loadEmbedAuth();

    expect(auth.getEmbedAuthToken()).toBe("root-mount-token");
    expect(sessionStorage.getItem(embedTokenStorageKey("", true))).toBe(
      "root-mount-token",
    );
    expect(
      sessionStorage.getItem(embedTokenStorageKey("/reports", true)),
    ).toBeNull();
  });

  it("forwards requests when the current workspace route has no mount", async () => {
    (
      window as Window & { __AGENT_NATIVE_CONFIG__?: unknown }
    ).__AGENT_NATIVE_CONFIG__ = {
      workspaceRuntime: true,
      workspaceAppMountPaths: ["/mail"],
    };
    window.history.replaceState(null, "", "/reports/overview");
    const fetch = vi.mocked(window.fetch);

    const auth = await loadEmbedAuth();
    auth.ensureEmbedAuthFetchInterceptor();

    const response = await window.fetch("/api/health");

    expect(response.status).toBe(200);
    expect(fetch).toHaveBeenCalledOnce();
  });

  it("keeps a URL token until the workspace mount can be resolved", async () => {
    const token = embedTokenForTarget("/inbox", "/mail");
    (
      window as Window & { __AGENT_NATIVE_CONFIG__?: unknown }
    ).__AGENT_NATIVE_CONFIG__ = {
      workspaceRuntime: true,
      workspaceAppMountPaths: ["/mail"],
    };
    window.history.replaceState(
      null,
      "",
      `/reports/overview?${EMBED_TOKEN_QUERY_PARAM}=${token}`,
    );

    const auth = await loadEmbedAuth();
    auth.ensureEmbedAuthFetchInterceptor();

    expect(auth.getEmbedAuthToken()).toBeNull();
    expect(window.location.search).toBe(`?${EMBED_TOKEN_QUERY_PARAM}=${token}`);

    window.history.replaceState(
      null,
      "",
      `/mail/inbox?${EMBED_TOKEN_QUERY_PARAM}=${token}`,
    );

    expect(auth.getEmbedAuthToken()).toBe(token);
    expect(sessionStorage.getItem(embedTokenStorageKey("/mail", true))).toBe(
      token,
    );
  });

  it("keeps the URL token in opaque-origin frames so document reloads stay authenticated", async () => {
    // MCP App embeds always load in a sandboxed iframe without
    // allow-same-origin, so window.location.origin is "null". The embed session
    // cookie cannot be delivered to an opaque context, so stripping the token
    // would make any full document reload land on the sign-in page.
    window.history.replaceState(
      null,
      "",
      `/library?embedded=1&${EMBED_TOKEN_QUERY_PARAM}=signed-token`,
    );
    const originalOrigin = Object.getOwnPropertyDescriptor(
      window.location,
      "origin",
    );
    Object.defineProperty(window.location, "origin", {
      configurable: true,
      get: () => "null",
    });

    try {
      const first = await loadEmbedAuth();
      first.ensureEmbedAuthFetchInterceptor();

      expect(window.location.search).toBe(
        `?embedded=1&${EMBED_TOKEN_QUERY_PARAM}=signed-token`,
      );
      expect(sessionStorage.getItem(STORAGE_KEY)).toBe("signed-token");
    } finally {
      if (originalOrigin) {
        Object.defineProperty(window.location, "origin", originalOrigin);
      } else {
        delete (window.location as unknown as { origin?: string }).origin;
      }
    }
  });

  it("keeps an opaque URL token bound to its original workspace mount", async () => {
    (
      window as Window & { __AGENT_NATIVE_CONFIG__?: unknown }
    ).__AGENT_NATIVE_CONFIG__ = {
      workspaceRuntime: true,
      workspaceAppPath: "/mail",
      workspaceAppMountPaths: ["/mail", "/calendar"],
    };
    const token = embedTokenForTarget("/inbox", "/mail");
    const originalUrl = `/mail/inbox?embedded=1&${EMBED_TOKEN_QUERY_PARAM}=${token}`;
    window.history.replaceState(null, "", originalUrl);
    const originalOrigin = Object.getOwnPropertyDescriptor(
      window.location,
      "origin",
    );
    const setOpaqueOrigin = () =>
      Object.defineProperty(window.location, "origin", {
        configurable: true,
        get: () => "null",
      });
    const restoreOrigin = () => {
      if (originalOrigin) {
        Object.defineProperty(window.location, "origin", originalOrigin);
      } else {
        delete (window.location as unknown as { origin?: string }).origin;
      }
    };

    try {
      setOpaqueOrigin();
      const auth = await loadEmbedAuth();
      auth.ensureEmbedAuthFetchInterceptor();

      expect(auth.getEmbedAuthToken()).toBe(token);
      expect(window.location.search).toContain(
        `${EMBED_TOKEN_QUERY_PARAM}=${token}`,
      );
      expect(sessionStorage.getItem(embedTokenStorageKey("/mail", true))).toBe(
        token,
      );

      restoreOrigin();
      window.history.replaceState(
        null,
        "",
        `/calendar/month?embedded=1&${EMBED_TOKEN_QUERY_PARAM}=${token}`,
      );

      expect(auth.getEmbedAuthToken()).toBeNull();
      expect(
        sessionStorage.getItem(embedTokenStorageKey("/calendar", true)),
      ).toBeNull();
      expect(sessionStorage.getItem(embedTokenStorageKey("/mail", true))).toBe(
        token,
      );

      const unscopedToken = embedTokenForTarget("/inbox");
      window.history.replaceState(
        null,
        "",
        `/calendar/month?embedded=1&${EMBED_TOKEN_QUERY_PARAM}=${unscopedToken}`,
      );
      expect(auth.getEmbedAuthToken()).toBeNull();
      expect(
        sessionStorage.getItem(embedTokenStorageKey("/calendar", true)),
      ).toBeNull();

      window.history.replaceState(null, "", originalUrl);
      setOpaqueOrigin();
      const reloaded = await loadEmbedAuth();
      reloaded.ensureEmbedAuthFetchInterceptor();
      expect(reloaded.getEmbedAuthToken()).toBe(token);
    } finally {
      restoreOrigin();
    }
  });

  it("persists the MCP chat bridge flag when stripping the URL token", async () => {
    window.history.replaceState(
      null,
      "",
      `/inbox?embedded=1&${MCP_APP_CHAT_BRIDGE_QUERY_PARAM}=1&${EMBED_TOKEN_QUERY_PARAM}=signed-token`,
    );

    const first = await loadEmbedAuth();
    first.ensureEmbedAuthFetchInterceptor();

    expect(window.location.search).toBe(
      `?embedded=1&${MCP_APP_CHAT_BRIDGE_QUERY_PARAM}=1`,
    );
    expect(sessionStorage.getItem(BRIDGE_STORAGE_KEY)).toBe("signed-token");

    window.history.replaceState(null, "", "/inbox?embedded=1");
    const reloadedModule = await loadEmbedAuth();
    expect(reloadedModule.isEmbedMcpChatBridgeActive()).toBe(true);
  });

  it("keeps MCP chat bridge mode in memory when sessionStorage is unavailable", async () => {
    const setItem = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("blocked");
      });
    const getItem = vi
      .spyOn(Storage.prototype, "getItem")
      .mockImplementation(() => {
        throw new Error("blocked");
      });
    const removeItem = vi
      .spyOn(Storage.prototype, "removeItem")
      .mockImplementation(() => {
        throw new Error("blocked");
      });

    try {
      window.history.replaceState(
        null,
        "",
        `/inbox?embedded=1&${MCP_APP_CHAT_BRIDGE_QUERY_PARAM}=1&${EMBED_TOKEN_QUERY_PARAM}=signed-token`,
      );

      const first = await loadEmbedAuth();
      first.ensureEmbedAuthFetchInterceptor();

      expect(window.location.search).toBe(
        `?embedded=1&${MCP_APP_CHAT_BRIDGE_QUERY_PARAM}=1`,
      );
      expect(first.isEmbedMcpChatBridgeActive()).toBe(true);

      window.history.replaceState(null, "", "/inbox?embedded=1");
      expect(first.isEmbedMcpChatBridgeActive()).toBe(true);
    } finally {
      setItem.mockRestore();
      getItem.mockRestore();
      removeItem.mockRestore();
    }
  });

  it("keeps MCP chat bridge mode active when sessionStorage starts throwing mid-session", async () => {
    window.history.replaceState(
      null,
      "",
      `/inbox?embedded=1&${MCP_APP_CHAT_BRIDGE_QUERY_PARAM}=1&${EMBED_TOKEN_QUERY_PARAM}=signed-token`,
    );

    const first = await loadEmbedAuth();
    first.ensureEmbedAuthFetchInterceptor();
    expect(first.isEmbedMcpChatBridgeActive()).toBe(true);

    const getItem = vi
      .spyOn(Storage.prototype, "getItem")
      .mockImplementation(() => {
        throw new Error("blocked");
      });

    try {
      expect(first.isEmbedMcpChatBridgeActive()).toBe(true);

      window.history.replaceState(null, "", "/inbox?embedded=1");
      expect(first.isEmbedMcpChatBridgeActive()).toBe(true);
    } finally {
      getItem.mockRestore();
    }
  });

  it("keeps MCP chat bridge mode active after the URL token is stripped", async () => {
    window.history.replaceState(
      null,
      "",
      `/inbox?embedded=1&${MCP_APP_CHAT_BRIDGE_QUERY_PARAM}=1&${EMBED_TOKEN_QUERY_PARAM}=signed-token`,
    );

    const first = await loadEmbedAuth();
    first.ensureEmbedAuthFetchInterceptor();
    expect(first.isEmbedMcpChatBridgeActive()).toBe(true);

    window.history.replaceState(null, "", "/inbox?embedded=1");

    expect(first.isEmbedMcpChatBridgeActive()).toBe(true);
  });

  it("preserves an enrolled chat bridge while the route has no workspace mount", async () => {
    const token = embedTokenForTarget("/inbox", "/mail");
    (
      window as Window & { __AGENT_NATIVE_CONFIG__?: unknown }
    ).__AGENT_NATIVE_CONFIG__ = {
      workspaceRuntime: true,
      workspaceAppMountPaths: ["/mail", "/calendar"],
    };
    window.history.replaceState(
      null,
      "",
      `/mail/inbox?embedded=1&${MCP_APP_CHAT_BRIDGE_QUERY_PARAM}=1&${EMBED_TOKEN_QUERY_PARAM}=${token}`,
    );

    const auth = await loadEmbedAuth();
    auth.ensureEmbedAuthFetchInterceptor();
    expect(auth.isEmbedMcpChatBridgeActive()).toBe(true);

    window.history.replaceState(null, "", "/reports/overview?embedded=1");
    expect(auth.isEmbedMcpChatBridgeActive()).toBe(true);

    window.history.replaceState(null, "", "/calendar/month?embedded=1");
    expect(auth.isEmbedMcpChatBridgeActive()).toBe(false);
  });

  it("adopts a chat bridge URL flag when an unmatched route resolves to a mount", async () => {
    const token = embedTokenForTarget("/inbox", "/mail");
    (
      window as Window & { __AGENT_NATIVE_CONFIG__?: unknown }
    ).__AGENT_NATIVE_CONFIG__ = {
      workspaceRuntime: true,
      workspaceAppMountPaths: ["/mail"],
    };
    window.history.replaceState(
      null,
      "",
      `/opening?embedded=1&${MCP_APP_CHAT_BRIDGE_QUERY_PARAM}=1&${EMBED_TOKEN_QUERY_PARAM}=${token}`,
    );

    const auth = await loadEmbedAuth();
    auth.ensureEmbedAuthFetchInterceptor();

    expect(auth.isEmbedMcpChatBridgeActive()).toBe(true);
    expect(window.location.search).toContain(
      `${EMBED_TOKEN_QUERY_PARAM}=${token}`,
    );
    expect(sessionStorage.getItem(BRIDGE_STORAGE_KEY)).toBeNull();

    window.history.replaceState(
      null,
      "",
      `/mail/inbox?embedded=1&${MCP_APP_CHAT_BRIDGE_QUERY_PARAM}=1&${EMBED_TOKEN_QUERY_PARAM}=${token}`,
    );
    auth.ensureEmbedAuthFetchInterceptor();

    expect(auth.isEmbedMcpChatBridgeActive()).toBe(true);
    expect(sessionStorage.getItem(`${BRIDGE_STORAGE_KEY}:/mail`)).toBe(token);
    expect(sessionStorage.getItem(`${STORAGE_KEY}:/mail`)).toBe(token);
    expect(window.location.search).toBe(
      `?embedded=1&${MCP_APP_CHAT_BRIDGE_QUERY_PARAM}=1`,
    );
    expect(sessionStorage.getItem(BRIDGE_STORAGE_KEY)).toBeNull();
  });

  it("clears the MCP chat bridge when the embed token actually changes", async () => {
    window.history.replaceState(
      null,
      "",
      `/inbox?embedded=1&${MCP_APP_CHAT_BRIDGE_QUERY_PARAM}=1&${EMBED_TOKEN_QUERY_PARAM}=token-a`,
    );

    const first = await loadEmbedAuth();
    first.ensureEmbedAuthFetchInterceptor();
    expect(first.isEmbedMcpChatBridgeActive()).toBe(true);

    // A different embed token (e.g. a different user session reusing the same
    // page context) MUST drop the bridge — this is the real de-enrollment
    // signal we still need to honor.
    window.history.replaceState(
      null,
      "",
      `/inbox?embedded=1&${EMBED_TOKEN_QUERY_PARAM}=token-b`,
    );

    expect(first.isEmbedMcpChatBridgeActive()).toBe(false);
  });

  it("clamps MCP chat bridge embeds to a stable viewport height", async () => {
    const notifyIntrinsicHeight = vi.fn();
    Object.defineProperty(window, "openai", {
      configurable: true,
      writable: true,
      value: { notifyIntrinsicHeight },
    });
    window.history.replaceState(
      null,
      "",
      `/inbox?embedded=1&${MCP_APP_CHAT_BRIDGE_QUERY_PARAM}=1&${EMBED_TOKEN_QUERY_PARAM}=signed-token`,
    );

    const first = await loadEmbedAuth();
    first.ensureEmbedAuthFetchInterceptor();

    const style = document.getElementById(
      "agent-native-mcp-chat-bridge-viewport",
    );
    expect(style?.textContent).toContain("height: 560px !important");
    expect(style?.textContent).toContain("overflow: hidden !important");
    expect(notifyIntrinsicHeight).toHaveBeenCalledWith({ height: 560 });
  });

  it("lifts the viewport clamp while the host owns the frame's height", async () => {
    window.history.replaceState(
      null,
      "",
      `/inbox?embedded=1&${MCP_APP_CHAT_BRIDGE_QUERY_PARAM}=1&${EMBED_TOKEN_QUERY_PARAM}=signed-token`,
    );

    const first = await loadEmbedAuth();
    first.ensureEmbedAuthFetchInterceptor();

    const css = document.getElementById(
      "agent-native-mcp-chat-bridge-viewport",
    )?.textContent;
    // Every clamp rule is scoped to the inline case, so the host's fill
    // attribute on <html> releases all of them at once.
    const selectors = [...(css ?? "").matchAll(/^([^{}]+)\{/gm)].flatMap(
      ([, group]) => group!.split(",").map((selector) => selector.trim()),
    );
    expect(selectors.length).toBeGreaterThan(0);
    for (const selector of selectors) {
      expect(selector).toMatch(/^html:not\(\[data-agent-native-host-fill\]\)/);
    }
  });

  it("dedupes delayed viewport notifications across repeated bridge setup", async () => {
    vi.useFakeTimers();
    const notifyIntrinsicHeight = vi.fn();
    const requestAnimationFrame = vi.fn((callback: FrameRequestCallback) =>
      window.setTimeout(() => callback(performance.now()), 0),
    );
    Object.defineProperty(window, "openai", {
      configurable: true,
      writable: true,
      value: { notifyIntrinsicHeight },
    });
    Object.defineProperty(window, "requestAnimationFrame", {
      configurable: true,
      writable: true,
      value: requestAnimationFrame,
    });
    Object.defineProperty(window, "cancelAnimationFrame", {
      configurable: true,
      writable: true,
      value: (id: number) => window.clearTimeout(id),
    });
    window.history.replaceState(
      null,
      "",
      `/inbox?embedded=1&${MCP_APP_CHAT_BRIDGE_QUERY_PARAM}=1&${EMBED_TOKEN_QUERY_PARAM}=signed-token`,
    );

    try {
      const first = await loadEmbedAuth();
      first.ensureEmbedAuthFetchInterceptor();
      first.ensureEmbedAuthFetchInterceptor();

      expect(notifyIntrinsicHeight).toHaveBeenCalledTimes(2);
      await vi.advanceTimersByTimeAsync(1000);
      expect(notifyIntrinsicHeight).toHaveBeenCalledTimes(5);
    } finally {
      vi.runOnlyPendingTimers();
      vi.useRealTimers();
    }
  });

  it("does not leak a stored MCP chat bridge flag to a different embed token", async () => {
    sessionStorage.setItem(STORAGE_KEY, "old-token");
    sessionStorage.setItem(BRIDGE_STORAGE_KEY, "old-token");

    window.history.replaceState(
      null,
      "",
      `/inbox?embedded=1&${EMBED_TOKEN_QUERY_PARAM}=new-token`,
    );

    const reloadedModule = await loadEmbedAuth();

    expect(reloadedModule.isEmbedMcpChatBridgeActive()).toBe(false);
    expect(sessionStorage.getItem(STORAGE_KEY)).toBe("new-token");
    expect(sessionStorage.getItem(BRIDGE_STORAGE_KEY)).toBeNull();
  });

  it("adds the stored embed bearer token and target header to same-origin fetches", async () => {
    window.history.replaceState(null, "", "/inbox?embedded=1");
    sessionStorage.setItem(STORAGE_KEY, "stored-token");
    const originalFetch = vi.fn(async () => new Response("ok"));
    Object.defineProperty(window, "fetch", {
      configurable: true,
      writable: true,
      value: originalFetch,
    });

    const { ensureEmbedAuthFetchInterceptor } = await loadEmbedAuth();
    ensureEmbedAuthFetchInterceptor();

    await window.fetch("/api/emails?view=inbox", {
      headers: { "Content-Type": "application/json" },
    });

    expect(originalFetch).toHaveBeenCalledTimes(1);
    const [, init] = originalFetch.mock.calls[0]!;
    const headers = new Headers(init?.headers);
    expect(headers.get("Authorization")).toBe("Bearer stored-token");
    expect(headers.get(EMBED_TARGET_HEADER)).toBe("/inbox?embedded=1");
  });

  describe("read-only directory widget sessions", () => {
    const readCapability =
      "capability:mcp-directory-widget-read:" +
      encodeURIComponent(JSON.stringify({ version: 1 }));
    const tokenWithScope = (scope?: string) =>
      `${Buffer.from(JSON.stringify({ scope })).toString("base64url")}.signature`;
    const serverRefusal = () =>
      new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        statusText: "Unauthorized",
        headers: { "Content-Type": "application/json" },
      });
    const expiredWidgetSessionRefusal = () =>
      new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        statusText: "Unauthorized",
        headers: {
          "Content-Type": "application/json",
          [MCP_DIRECTORY_WIDGET_SESSION_EXPIRED_HEADER]: "1",
        },
      });

    async function interceptedFetch(
      scope: string | undefined,
      { bridge = true, upstream = async () => new Response("ok") } = {},
    ) {
      window.history.replaceState(
        null,
        "",
        `/design/d1?embedded=1${bridge ? `&${MCP_APP_CHAT_BRIDGE_QUERY_PARAM}=1` : ""}`,
      );
      sessionStorage.setItem(STORAGE_KEY, tokenWithScope(scope));
      const originalFetch = vi.fn(upstream);
      Object.defineProperty(window, "fetch", {
        configurable: true,
        writable: true,
        value: originalFetch,
      });
      const module = await loadEmbedAuth();
      module.ensureEmbedAuthFetchInterceptor();
      return { originalFetch, module };
    }

    const refusedRequests = [
      ["/_agent-native/application-state/navigation", "PUT"],
      ["/_agent-native/application-state/navigation", "DELETE"],
      ["/_agent-native/application-state?keys=navigate", "GET"],
      ["/design/_agent-native/application-state/__url__", "PUT"],
    ] as const;

    it("answers refused framework requests locally with the server's 401", async () => {
      const { originalFetch, module } = await interceptedFetch(readCapability);

      expect(module.isMcpDirectoryWidgetReadOnlyEmbed()).toBe(true);
      for (const [path, method] of refusedRequests) {
        const response = await window.fetch(path, { method });
        expect(response.status, `${method} ${path}`).toBe(401);
        expect(response.statusText).toBe("Unauthorized");
        expect(response.headers.get("content-type")).toBe("application/json");
        await expect(response.json()).resolves.toEqual({
          error: "Unauthorized",
        });
      }
      expect(originalFetch).not.toHaveBeenCalled();

      await window.fetch("/_agent-native/actions/get-design?id=d1");
      expect(originalFetch).toHaveBeenCalledTimes(1);
    });

    it("lets the server expose public WebMCP tools to read-only widgets", async () => {
      const manifest = [{ name: "get-design", readOnly: true }];
      const { originalFetch } = await interceptedFetch(readCapability, {
        upstream: async () =>
          new Response(JSON.stringify(manifest), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
      });

      const response = await window.fetch("/_agent-native/webmcp/manifest");

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual(manifest);
      expect(originalFetch).toHaveBeenCalledOnce();
    });

    it("renews a write capability in place so pending editor state survives", async () => {
      const writeCapability =
        "capability:mcp-directory-widget-write:" +
        encodeURIComponent(JSON.stringify({ version: 1 }));
      const oldToken = `${tokenWithScope(writeCapability).split(".")[0]}.old`;
      let writeAttempts = 0;
      const originalFetch = vi.fn(async (input: RequestInfo | URL) => {
        const request =
          input instanceof Request ? input : new Request(input.toString());
        writeAttempts += 1;
        if (writeAttempts === 1) {
          expect(request.headers.get("Authorization")).toBe(
            `Bearer ${oldToken}`,
          );
          return expiredWidgetSessionRefusal();
        }
        expect(request.headers.get("Authorization")).toBe(`Bearer ${oldToken}`);
        return new Response("saved");
      });
      Object.defineProperty(window, "fetch", {
        configurable: true,
        writable: true,
        value: originalFetch,
      });
      window.history.replaceState(
        null,
        "",
        `/design/d1?embedded=1&${MCP_APP_CHAT_BRIDGE_QUERY_PARAM}=1&${EMBED_TOKEN_QUERY_PARAM}=${encodeURIComponent(oldToken)}`,
      );
      const originalParent = Object.getOwnPropertyDescriptor(window, "parent");
      const parentWindow = { postMessage: vi.fn() } as unknown as Window;
      Object.defineProperty(window, "parent", {
        configurable: true,
        value: parentWindow,
      });
      const module = await loadEmbedAuth();
      module.ensureEmbedAuthFetchInterceptor();
      const postMessage = vi
        .spyOn(parentWindow, "postMessage")
        .mockImplementation((message) => {
          const renewal = message as {
            type?: string;
            data?: { requestId?: string };
          };
          if (renewal.type !== "agentNative.embedSessionExpired") return;
          window.dispatchEvent(
            new MessageEvent("message", {
              source: parentWindow,
              data: {
                type: "agentNative.embedSessionRenewed",
                data: {
                  requestId: renewal.data?.requestId,
                  ok: true,
                },
              },
            }),
          );
        });

      try {
        const response = await window.fetch(
          "/_agent-native/actions/update-document",
          { method: "POST", body: "{}" },
        );
        expect(response.status).toBe(200);
        expect(writeAttempts).toBe(2);
        expect(module.getEmbedAuthToken()).toBe(oldToken);
        expect(postMessage).toHaveBeenCalledWith(
          expect.objectContaining({
            type: "agentNative.embedSessionExpired",
            data: { requestId: expect.any(String) },
          }),
          "*",
        );
      } finally {
        if (originalParent) {
          Object.defineProperty(window, "parent", originalParent);
        } else {
          delete (window as unknown as { parent?: Window }).parent;
        }
      }
    });

    it("renews through the shell when the app runs in the shell's own window", async () => {
      const writeCapability =
        "capability:mcp-directory-widget-write:" +
        encodeURIComponent(JSON.stringify({ version: 1 }));
      const oldToken = `${tokenWithScope(writeCapability).split(".")[0]}.old`;
      let writeAttempts = 0;
      Object.defineProperty(window, "fetch", {
        configurable: true,
        writable: true,
        value: vi.fn(async () => {
          writeAttempts += 1;
          return writeAttempts === 1
            ? new Response("Expired", {
                status: 401,
                headers: { [MCP_DIRECTORY_WIDGET_SESSION_EXPIRED_HEADER]: "1" },
              })
            : new Response("ok");
        }),
      });
      window.history.replaceState(
        {},
        "",
        `/?embedded=1&__an_embed_token=${encodeURIComponent(oldToken)}&__an_mcp_chat_bridge=1`,
      );
      const parentWindow = { postMessage: vi.fn() } as unknown as Window;
      const originalParent = Object.getOwnPropertyDescriptor(window, "parent");
      Object.defineProperty(window, "parent", {
        configurable: true,
        value: parentWindow,
      });
      const renew = vi.fn(async () => true);
      const windowHooks = window as unknown as Record<string, unknown>;
      windowHooks[EMBED_SESSION_RENEWAL_WINDOW_KEY] = renew;
      const module = await loadEmbedAuth();
      module.ensureEmbedAuthFetchInterceptor();

      try {
        const response = await window.fetch(
          "/_agent-native/actions/update-document",
          { method: "POST", body: "{}" },
        );
        expect(response.status).toBe(200);
        expect(writeAttempts).toBe(2);
        expect(renew).toHaveBeenCalledTimes(1);
        expect(parentWindow.postMessage).not.toHaveBeenCalledWith(
          expect.objectContaining({ type: "agentNative.embedSessionExpired" }),
          "*",
        );
      } finally {
        delete windowHooks[EMBED_SESSION_RENEWAL_WINDOW_KEY];
        if (originalParent) {
          Object.defineProperty(window, "parent", originalParent);
        } else {
          delete (window as unknown as { parent?: Window }).parent;
        }
      }
    });

    it("does not renew or replay an untyped 401", async () => {
      const writeCapability =
        "capability:mcp-directory-widget-write:" +
        encodeURIComponent(JSON.stringify({ version: 1 }));
      const oldToken = `${tokenWithScope(writeCapability).split(".")[0]}.old`;
      const originalFetch = vi.fn(
        async () => new Response("Unauthorized", { status: 401 }),
      );
      Object.defineProperty(window, "fetch", {
        configurable: true,
        writable: true,
        value: originalFetch,
      });
      window.history.replaceState(
        null,
        "",
        `/design/d1?embedded=1&${MCP_APP_CHAT_BRIDGE_QUERY_PARAM}=1&${EMBED_TOKEN_QUERY_PARAM}=${encodeURIComponent(oldToken)}`,
      );
      const originalParent = Object.getOwnPropertyDescriptor(window, "parent");
      const parentWindow = { postMessage: vi.fn() } as unknown as Window;
      Object.defineProperty(window, "parent", {
        configurable: true,
        value: parentWindow,
      });
      const module = await loadEmbedAuth();
      module.ensureEmbedAuthFetchInterceptor();
      vi.spyOn(parentWindow, "postMessage").mockImplementation((message) => {
        void message;
      });
      try {
        const response = await window.fetch(
          "/_agent-native/actions/update-document",
          { method: "POST", body: "{}" },
        );
        expect(response.status).toBe(401);
        expect(originalFetch).toHaveBeenCalledOnce();
        expect(module.getEmbedAuthToken()).toBe(oldToken);
        expect(
          parentWindow.postMessage.mock.calls.map(([message]) => message),
        ).not.toContainEqual(
          expect.objectContaining({ type: "agentNative.embedSessionExpired" }),
        );
      } finally {
        if (originalParent) {
          Object.defineProperty(window, "parent", originalParent);
        } else {
          delete (window as unknown as { parent?: Window }).parent;
        }
      }
    });

    it("hands consumers the same failure the server's 401 produces", async () => {
      const refused = await interceptedFetch(readCapability);
      const { writeClientAppState, readClientAppStateMany } =
        await import("./application-state.js");
      const failures = async () => {
        const errors: Array<{ message: string; status?: number }> = [];
        for (const call of [
          () => writeClientAppState("navigation", { view: "editor" }),
          () => readClientAppStateMany(["navigation"]),
        ]) {
          try {
            await call();
          } catch (error) {
            const failure = error as Error & { status?: number };
            errors.push({ message: failure.message, status: failure.status });
          }
        }
        return errors;
      };

      const local = await failures();
      expect(refused.originalFetch).not.toHaveBeenCalled();

      const served = await (async () => {
        const upstream = await interceptedFetch(undefined, {
          upstream: async () => serverRefusal(),
        });
        const result = await failures();
        expect(upstream.originalFetch).toHaveBeenCalledTimes(2);
        return result;
      })();

      expect(local).toHaveLength(2);
      expect(local.every(({ status }) => status === 401)).toBe(true);
      expect(local).toEqual(served);
    });

    it("leaves a scoped token without the widget-shell marker untouched", async () => {
      const { originalFetch, module } = await interceptedFetch(readCapability, {
        bridge: false,
      });

      expect(module.isMcpDirectoryWidgetReadOnlyEmbed()).toBe(false);
      for (const [path, method] of refusedRequests) {
        await window.fetch(path, { method });
      }
      expect(originalFetch).toHaveBeenCalledTimes(refusedRequests.length);
    });

    it("leaves application state reachable for full embed sessions", async () => {
      const { originalFetch, module } = await interceptedFetch(undefined);

      expect(module.isMcpDirectoryWidgetReadOnlyEmbed()).toBe(false);
      await window.fetch("/_agent-native/application-state/navigation", {
        method: "PUT",
      });
      expect(originalFetch).toHaveBeenCalledTimes(1);
    });
  });

  it("uses query-token auth for safe framework GETs to avoid CORS preflights", async () => {
    window.history.replaceState(null, "", "/inbox?embedded=1");
    sessionStorage.setItem(STORAGE_KEY, "stored-token");
    const originalFetch = vi.fn(async () => new Response("ok"));
    Object.defineProperty(window, "fetch", {
      configurable: true,
      writable: true,
      value: originalFetch,
    });

    const { ensureEmbedAuthFetchInterceptor } = await loadEmbedAuth();
    ensureEmbedAuthFetchInterceptor();

    await window.fetch("/_agent-native/poll?since=100");

    expect(originalFetch).toHaveBeenCalledTimes(1);
    const [input, init] = originalFetch.mock.calls[0]!;
    expect(String(input)).toBe(
      `http://localhost:3000/_agent-native/poll?since=100&__an_embed_token=stored-token&${EMBED_TARGET_QUERY_PARAM}=%2Finbox%3Fembedded%3D1`,
    );
    const headers = new Headers(init?.headers);
    expect(headers.has("Authorization")).toBe(false);
    expect(headers.has(EMBED_TARGET_HEADER)).toBe(false);
  });

  it("uses query-token auth for app-base-prefixed framework GETs", async () => {
    window.history.replaceState(null, "", "/slides/deck/1?embedded=1");
    sessionStorage.setItem(STORAGE_KEY, "stored-token");
    const originalFetch = vi.fn(async () => new Response("ok"));
    Object.defineProperty(window, "fetch", {
      configurable: true,
      writable: true,
      value: originalFetch,
    });

    const { ensureEmbedAuthFetchInterceptor } = await loadEmbedAuth();
    ensureEmbedAuthFetchInterceptor();

    await window.fetch(
      "/slides/_agent-native/agent-chat/runs/active?threadId=t1",
    );

    expect(originalFetch).toHaveBeenCalledTimes(1);
    const [input, init] = originalFetch.mock.calls[0]!;
    expect(String(input)).toBe(
      `http://localhost:3000/slides/_agent-native/agent-chat/runs/active?threadId=t1&__an_embed_token=stored-token&${EMBED_TARGET_QUERY_PARAM}=%2Fslides%2Fdeck%2F1%3Fembedded%3D1`,
    );
    const headers = new Headers(init?.headers);
    expect(headers.has("Authorization")).toBe(false);
    expect(headers.has(EMBED_TARGET_HEADER)).toBe(false);
  });

  it("does not let an account-only 401 block later capability-scoped reads", async () => {
    window.history.replaceState(
      null,
      "",
      `/visual-edit/design-1?embedded=1&${EMBED_TOKEN_QUERY_PARAM}=capability-token`,
    );
    const originalFetch = vi.fn(async (input: RequestInfo | URL) =>
      String(input).includes("/_agent-native/org/me")
        ? new Response(JSON.stringify({ error: "Unauthorized" }), {
            status: 401,
          })
        : new Response("design", { status: 200 }),
    );
    Object.defineProperty(window, "fetch", {
      configurable: true,
      writable: true,
      value: originalFetch,
    });

    const { ensureEmbedAuthFetchInterceptor } = await loadEmbedAuth();
    ensureEmbedAuthFetchInterceptor();

    const accountOnly = await window.fetch("/_agent-native/org/me");
    const capabilityRead = await window.fetch(
      "/_agent-native/actions/get-design?id=design-1",
    );

    expect(accountOnly.status).toBe(401);
    expect(capabilityRead.status).toBe(200);
    expect(await capabilityRead.text()).toBe("design");
    expect(originalFetch).toHaveBeenCalledTimes(2);
  });

  it("replays an embed's refusal instead of sending the read again", async () => {
    window.history.replaceState(
      null,
      "",
      `/inbox?embedded=1&${EMBED_TOKEN_QUERY_PARAM}=expired-token`,
    );
    const originalFetch = vi.fn(
      async () => new Response("Unauthorized", { status: 401 }),
    );
    Object.defineProperty(window, "fetch", {
      configurable: true,
      writable: true,
      value: originalFetch,
    });

    const { ensureEmbedAuthFetchInterceptor } = await loadEmbedAuth();
    ensureEmbedAuthFetchInterceptor();

    await window.fetch("/_agent-native/actions/list-emails");
    const replayed = await window.fetch("/_agent-native/actions/list-emails");

    expect(replayed.status).toBe(401);
    expect(replayed.headers.get("x-agent-native-auth-circuit-breaker")).toBe(
      "1",
    );
    expect(originalFetch).toHaveBeenCalledTimes(1);
  });

  it("sends a refused read again outside an embed, where access can arrive mid-session", async () => {
    let shared = false;
    const originalFetch = vi.fn(async () =>
      shared
        ? new Response("draft", { status: 200 })
        : new Response("No access", { status: 403 }),
    );
    Object.defineProperty(window, "fetch", {
      configurable: true,
      writable: true,
      value: originalFetch,
    });

    const { ensureEmbedAuthFetchInterceptor } = await loadEmbedAuth();
    ensureEmbedAuthFetchInterceptor();

    const read = "/_agent-native/actions/get-draft?documentId=doc-1";
    expect((await window.fetch(read)).status).toBe(403);
    shared = true;
    const afterShare = await window.fetch(read);

    expect(afterShare.status).toBe(200);
    expect(originalFetch).toHaveBeenCalledTimes(2);
  });

  it("sends a refused read again once access is known to have changed", async () => {
    // An embed token stays in this tab's storage after it leaves the embed.
    sessionStorage.setItem(STORAGE_KEY, "stored-token");
    window.history.replaceState(null, "", "/page/doc-1");
    let shared = false;
    const originalFetch = vi.fn(async () =>
      shared
        ? new Response("page", { status: 200 })
        : new Response("No access", { status: 403 }),
    );
    Object.defineProperty(window, "fetch", {
      configurable: true,
      writable: true,
      value: originalFetch,
    });

    const { ensureEmbedAuthFetchInterceptor, forgetAuthFailures } =
      await loadEmbedAuth();
    ensureEmbedAuthFetchInterceptor();

    const read = "/_agent-native/actions/get-document?id=doc-1";
    expect((await window.fetch(read)).status).toBe(403);
    shared = true;
    expect((await window.fetch(read)).status).toBe(403);
    expect(originalFetch).toHaveBeenCalledTimes(1);

    forgetAuthFailures();
    const afterShare = await window.fetch(read);

    expect(afterShare.status).toBe(200);
    expect(originalFetch).toHaveBeenCalledTimes(2);
  });

  it("uses location.href as the app origin when the sandbox origin is opaque", async () => {
    window.history.replaceState(null, "", "/inbox?embedded=1");
    sessionStorage.setItem(STORAGE_KEY, "stored-token");
    const originalOrigin = Object.getOwnPropertyDescriptor(
      window.location,
      "origin",
    );
    Object.defineProperty(window.location, "origin", {
      configurable: true,
      get: () => "null",
    });
    const originalFetch = vi.fn(async () => new Response("ok"));
    Object.defineProperty(window, "fetch", {
      configurable: true,
      writable: true,
      value: originalFetch,
    });

    try {
      const { ensureEmbedAuthFetchInterceptor } = await loadEmbedAuth();
      ensureEmbedAuthFetchInterceptor();

      await window.fetch("/api/emails?view=inbox");

      const [, init] = originalFetch.mock.calls[0]!;
      const headers = new Headers(init?.headers);
      expect(headers.get("Authorization")).toBe("Bearer stored-token");
      expect(headers.get(EMBED_TARGET_HEADER)).toBe("/inbox?embedded=1");
    } finally {
      if (originalOrigin) {
        Object.defineProperty(window.location, "origin", originalOrigin);
      } else {
        delete (window.location as unknown as { origin?: string }).origin;
      }
    }
  });

  it("does not wrap cross-origin fetch failures or add embed credentials", async () => {
    window.history.replaceState(null, "", "/inbox?embedded=1");
    sessionStorage.setItem(STORAGE_KEY, "stored-token");
    let rejectFetch!: (reason: TypeError) => void;
    const fetchResponse = new Promise<Response>((_resolve, reject) => {
      rejectFetch = reject;
    });
    const originalFetch = vi.fn(() => fetchResponse);
    Object.defineProperty(window, "fetch", {
      configurable: true,
      writable: true,
      value: originalFetch,
    });

    const { ensureEmbedAuthFetchInterceptor } = await loadEmbedAuth();
    ensureEmbedAuthFetchInterceptor();

    const url = "https://example.com/api/emails";
    const init = { method: "GET" };
    const response = window.fetch(url, init);

    expect(response).toBe(fetchResponse);
    const failure = new TypeError("Failed to fetch");
    rejectFetch(failure);
    await expect(response).rejects.toBe(failure);
    expect(originalFetch).toHaveBeenCalledWith(url, init);
    const forwardedInit = originalFetch.mock.calls.at(0)?.[1];
    const headers = new Headers(forwardedInit?.headers);
    expect(headers.has("Authorization")).toBe(false);
    expect(headers.has(EMBED_TARGET_HEADER)).toBe(false);
  });

  it("keeps invalid runtime API configuration as a rejected fetch", async () => {
    (
      window as Window & { __AGENT_NATIVE_CONFIG__?: unknown }
    ).__AGENT_NATIVE_CONFIG__ = { apiBaseUrl: "not-a-url" };

    const { ensureEmbedAuthFetchInterceptor } = await loadEmbedAuth();
    ensureEmbedAuthFetchInterceptor();

    await expect(window.fetch("https://example.com/api")).rejects.toThrow(
      "window.__AGENT_NATIVE_CONFIG__.apiBaseUrl",
    );
  });

  it("drops an invalid embed token and retries once without it in a top-level tab", async () => {
    window.history.replaceState(
      null,
      "",
      `/tasks?${EMBED_TOKEN_QUERY_PARAM}=stale-token&${EMBED_TARGET_QUERY_PARAM}=%2Ftasks`,
    );
    const seenUrls: string[] = [];
    const originalFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = input instanceof Request ? input.url : String(input);
      seenUrls.push(url);
      if (seenUrls.length === 1) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { [EMBED_SESSION_INVALID_HEADER]: "1" },
        });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    });
    Object.defineProperty(window, "fetch", {
      configurable: true,
      writable: true,
      value: originalFetch,
    });

    const auth = await loadEmbedAuth();
    auth.ensureEmbedAuthFetchInterceptor();

    const response = await window.fetch("/_agent-native/actions/list-tasks");
    expect(response.status).toBe(200);
    expect(seenUrls).toHaveLength(2);
    expect(seenUrls[0]).toContain(`${EMBED_TOKEN_QUERY_PARAM}=stale-token`);
    expect(seenUrls[1]).not.toContain(EMBED_TOKEN_QUERY_PARAM);
    expect(auth.getEmbedAuthToken()).toBeNull();
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(window.location.search).not.toContain(EMBED_TOKEN_QUERY_PARAM);
    expect(window.location.search).not.toContain(EMBED_TARGET_QUERY_PARAM);
  });

  it("scrubs embed params from the replay URL on an invalid-session 401", async () => {
    window.history.replaceState(null, "", "/tasks");
    sessionStorage.setItem(STORAGE_KEY, "stale-token");
    const seenUrls: string[] = [];
    const originalFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = input instanceof Request ? input.url : String(input);
      seenUrls.push(url);
      if (seenUrls.length === 1) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { [EMBED_SESSION_INVALID_HEADER]: "1" },
        });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    });
    Object.defineProperty(window, "fetch", {
      configurable: true,
      writable: true,
      value: originalFetch,
    });

    const auth = await loadEmbedAuth();
    auth.ensureEmbedAuthFetchInterceptor();

    const response = await window.fetch(
      `/_agent-native/actions/list-tasks?${EMBED_TOKEN_QUERY_PARAM}=stale-token&${EMBED_TARGET_QUERY_PARAM}=%2Ftasks&limit=5`,
    );
    expect(response.status).toBe(200);
    expect(seenUrls).toHaveLength(2);
    expect(seenUrls[1]).not.toContain(EMBED_TOKEN_QUERY_PARAM);
    expect(seenUrls[1]).not.toContain(EMBED_TARGET_QUERY_PARAM);
    expect(seenUrls[1]).toContain("limit=5");
  });

  it("retries with a replacement token instead of dropping auth when a stale 401 arrives late", async () => {
    window.history.replaceState(null, "", "/tasks");
    sessionStorage.setItem(STORAGE_KEY, "stale-token");
    const seenUrls: string[] = [];
    const originalFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = input instanceof Request ? input.url : String(input);
      seenUrls.push(url);
      if (seenUrls.length === 1) {
        sessionStorage.setItem(STORAGE_KEY, "fresh-token");
        // Drop memory copy so getEmbedAuthToken reads the freshly stored token
        window.history.replaceState(
          null,
          "",
          `/tasks?${EMBED_TOKEN_QUERY_PARAM}=fresh-token`,
        );
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { [EMBED_SESSION_INVALID_HEADER]: "1" },
        });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    });
    Object.defineProperty(window, "fetch", {
      configurable: true,
      writable: true,
      value: originalFetch,
    });

    const auth = await loadEmbedAuth();
    auth.ensureEmbedAuthFetchInterceptor();

    const response = await window.fetch("/_agent-native/actions/list-tasks");
    expect(response.status).toBe(200);
    expect(seenUrls).toHaveLength(2);
    expect(seenUrls[0]).toContain(`${EMBED_TOKEN_QUERY_PARAM}=stale-token`);
    expect(seenUrls[1]).toContain(`${EMBED_TOKEN_QUERY_PARAM}=fresh-token`);
    expect(auth.getEmbedAuthToken()).toBe("fresh-token");
  });

  it("skips replay for ReadableStream init bodies while still clearing the stale token", async () => {
    window.history.replaceState(null, "", "/tasks");
    sessionStorage.setItem(STORAGE_KEY, "stale-token");
    const originalFetch = vi.fn(
      async () =>
        new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { [EMBED_SESSION_INVALID_HEADER]: "1" },
        }),
    );
    Object.defineProperty(window, "fetch", {
      configurable: true,
      writable: true,
      value: originalFetch,
    });

    const auth = await loadEmbedAuth();
    auth.ensureEmbedAuthFetchInterceptor();

    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("{}"));
        controller.close();
      },
    });
    const response = await window.fetch("/_agent-native/actions/create-task", {
      method: "POST",
      body,
    });
    expect(response.status).toBe(401);
    expect(originalFetch).toHaveBeenCalledTimes(1);
    expect(auth.getEmbedAuthToken()).toBeNull();
  });

  it("keeps the embed token when a 401 does not carry the invalid-session header", async () => {
    window.history.replaceState(null, "", "/tasks");
    sessionStorage.setItem(STORAGE_KEY, "valid-capability-token");
    const originalFetch = vi.fn(
      async () =>
        new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
        }),
    );
    Object.defineProperty(window, "fetch", {
      configurable: true,
      writable: true,
      value: originalFetch,
    });

    const auth = await loadEmbedAuth();
    auth.ensureEmbedAuthFetchInterceptor();

    const response = await window.fetch("/_agent-native/actions/list-tasks");
    expect(response.status).toBe(401);
    expect(originalFetch).toHaveBeenCalledTimes(1);
    expect(auth.getEmbedAuthToken()).toBe("valid-capability-token");
  });

  it("does not drop an invalid embed token inside an embedded document", async () => {
    window.history.replaceState(null, "", "/tasks?embedded=1");
    sessionStorage.setItem(STORAGE_KEY, "stale-embed-token");
    const originalFetch = vi.fn(
      async () =>
        new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { [EMBED_SESSION_INVALID_HEADER]: "1" },
        }),
    );
    Object.defineProperty(window, "fetch", {
      configurable: true,
      writable: true,
      value: originalFetch,
    });

    const auth = await loadEmbedAuth();
    auth.ensureEmbedAuthFetchInterceptor();

    const response = await window.fetch("/_agent-native/actions/list-tasks");
    expect(response.status).toBe(401);
    expect(originalFetch).toHaveBeenCalledTimes(1);
    expect(auth.getEmbedAuthToken()).toBe("stale-embed-token");
  });
});
