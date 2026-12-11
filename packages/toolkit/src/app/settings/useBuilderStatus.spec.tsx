// @vitest-environment happy-dom
import { trackEvent } from "@agent-native/core/client/analytics";
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { openMcpAppHostLink } from "@agent-native/core/client/mcp-app-host";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createToolkitI18nCatalog } from "../i18n.js";
import { BuilderConnectPopover } from "./BuilderConnectPopover.js";
import {
  isBuilderConnectComplete,
  useBuilderStatus,
  useBuilderConnectFlow,
  requestBuilderAccountActivation,
  withBuilderConnectTrackingParams,
  type BuilderConnectTransport,
  type BuilderConnectionScope,
  type BuilderStatus,
} from "./useBuilderStatus.js";

const toolkitI18nCatalog = createToolkitI18nCatalog({ messages: {} });
const disconnectActionMock = vi.hoisted(() => vi.fn());
vi.mock("@agent-native/core/client/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/hooks")>()),
  callAction: (...args: unknown[]) => disconnectActionMock(...args),
}));

vi.mock("@agent-native/core/client/mcp-app-host", () => ({
  openMcpAppHostLink: vi.fn(() => false),
}));

vi.mock("@agent-native/core/client/analytics", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/analytics")
  >()),
  trackEvent: vi.fn(),
}));

function jsonResponse(data: unknown): Response {
  return new Response(JSON.stringify(data), {
    headers: { "Content-Type": "application/json" },
  });
}

async function flushAfterPaint() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 300));
  });
}

function setUserAgent(userAgent: string) {
  Object.defineProperty(window.navigator, "userAgent", {
    value: userAgent,
    configurable: true,
  });
}

function setEmbeddedWindow(embedded: boolean) {
  Object.defineProperty(window, "top", {
    value: embedded ? {} : window,
    configurable: true,
  });
}

function BuilderConnectProbeContent({
  enabled = true,
  popupUrl,
  provisionAccount = false,
  transport,
  startProvisionAccount,
  startScope,
  onConnected,
}: {
  enabled?: boolean;
  popupUrl?: string;
  provisionAccount?: boolean;
  transport?: BuilderConnectTransport;
  startProvisionAccount?: boolean;
  startScope?: BuilderConnectionScope;
  onConnected?: (state: { orgName: string | null }) => void | Promise<void>;
}) {
  const flow = useBuilderConnectFlow({
    enabled,
    popupUrl,
    provisionAccount,
    transport,
    onConnected,
  });
  return (
    <div>
      <button
        type="button"
        onClick={() =>
          flow.start(
            startScope
              ? { scope: startScope }
              : startProvisionAccount === undefined
                ? undefined
                : { provisionAccount: startProvisionAccount },
          )
        }
      >
        Connect
      </button>
      <button
        data-testid="disconnect"
        onClick={() => void flow.disconnect?.("org").catch(() => {})}
      >
        Disconnect grant
      </button>
      {flow.grants?.org ? <span>stored-grant</span> : null}
      {flow.connecting ? (
        <button
          type="button"
          data-testid="cancel-connect"
          onClick={flow.cancel}
        >
          Cancel
        </button>
      ) : null}
      <output data-testid="status">
        {flow.configured ? "configured" : "not-configured"}{" "}
        {flow.connecting ? "connecting" : "idle"}{" "}
        {flow.statusResolved ? "resolved" : "unresolved"}{" "}
        {flow.accountExists ? "account-exists" : "no-account-exists"}
      </output>
      <output data-testid="status-check-enabled">
        {flow.statusCheckEnabled ? "enabled" : "disabled"}
      </output>
      <output data-testid="credential-source">
        {flow.credentialSource ?? "none"}
      </output>
      <output data-testid="auth-error" data-message={flow.authError?.message} />
      <output data-testid="error-kind">{flow.errorKind ?? ""}</output>
      <output data-testid="status-unavailable">
        {flow.statusUnavailable ? "unavailable" : "available"}
      </output>
      <output data-testid="terminal-error">
        {flow.terminalError ?? "none"}
      </output>
      <output>{flow.error ?? ""}</output>
    </div>
  );
}

function BuilderConnectProbe(
  props: React.ComponentProps<typeof BuilderConnectProbeContent>,
) {
  return (
    <AgentNativeI18nProvider
      catalog={toolkitI18nCatalog}
      persistPreference={false}
    >
      <BuilderConnectProbeContent {...props} />
    </AgentNativeI18nProvider>
  );
}

function BuilderConnectPopoverProbeContent() {
  const flow = useBuilderConnectFlow();
  return (
    <BuilderConnectPopover flow={flow}>
      <button type="button">Connect</button>
    </BuilderConnectPopover>
  );
}

function BuilderConnectStatusRetryProbeContent() {
  const flow = useBuilderConnectFlow();
  return (
    <div>
      <BuilderConnectPopover flow={flow} openOnMount>
        <button type="button">Connect</button>
      </BuilderConnectPopover>
      <button
        type="button"
        data-testid="start-failed-setup"
        onClick={() => flow.start({ provisionAccount: true })}
      >
        Start setup
      </button>
      <output data-testid="error-kind">{flow.errorKind ?? ""}</output>
      <output data-testid="status-unavailable">
        {flow.statusUnavailable ? "unavailable" : "available"}
      </output>
      <output data-testid="terminal-error">
        {flow.terminalError ?? "none"}
      </output>
    </div>
  );
}

function BuilderConnectStatusRetryProbe() {
  return (
    <AgentNativeI18nProvider
      catalog={toolkitI18nCatalog}
      persistPreference={false}
    >
      <BuilderConnectStatusRetryProbeContent />
    </AgentNativeI18nProvider>
  );
}

function BuilderConnectPopoverProbe() {
  return (
    <AgentNativeI18nProvider
      catalog={toolkitI18nCatalog}
      persistPreference={false}
    >
      <BuilderConnectPopoverProbeContent />
    </AgentNativeI18nProvider>
  );
}

function BuilderStatusProbe() {
  const { status, loading, stale, error } = useBuilderStatus();
  return (
    <div>
      <output data-testid="builder-status">
        {loading ? "loading" : "loaded"}{" "}
        {status?.configured ? "configured" : "not-configured"}{" "}
        {stale ? "stale" : "fresh"}
      </output>
      <output>{error ?? ""}</output>
    </div>
  );
}

function createPopupStub() {
  const doc = document.implementation.createHTMLDocument("popup");
  const listeners = new Map<string, EventListener>();
  const addEventListener = vi.fn(
    (type: string, listener: EventListenerOrEventListenerObject) => {
      if (typeof listener === "function") listeners.set(type, listener);
    },
  );
  const removeEventListener = vi.fn(
    (type: string, listener: EventListenerOrEventListenerObject) => {
      if (listeners.get(type) === listener) listeners.delete(type);
    },
  );
  return {
    closed: false,
    close: vi.fn(),
    document: doc,
    location: { href: "" },
    opener: window,
    addEventListener,
    removeEventListener,
    fireLoad: () => listeners.get("load")?.(new Event("load")),
  } as unknown as Window & { fireLoad: () => void };
}

const signedConnectUrl =
  "http://localhost:3000/_agent-native/builder/connect?_an_connect=signed";
const staleConnectUrl = signedConnectUrl.replace(
  "_an_connect=signed",
  "_an_connect=stale",
);
const refreshedConnectUrl = signedConnectUrl.replace(
  "_an_connect=signed",
  "_an_connect=refreshed",
);
const provisioningToken = "nonce.email.session.1700000000000.mac";

function popupAttemptId(popup: Window): string {
  const attemptId = new URL(popup.location.href).searchParams.get(
    "_an_connect_attempt",
  );
  if (!attemptId) throw new Error("Builder connect attempt ID was not set");
  return attemptId;
}

const connectedBuilderStatus = {
  configured: true,
  envManaged: false,
  builderEnabled: true,
  orgName: "Builder space",
  connectUrl:
    "http://localhost:3000/_agent-native/builder/connect?_an_connect=signed",
  appHost: "https://builder.io",
  apiHost: "https://api.builder.io",
  publicKeyConfigured: true,
  privateKeyConfigured: true,
};

function expectedConnectUrl(url: string): string {
  return withBuilderConnectTrackingParams(url, {
    source: "builder_connect_flow",
    flow: "connect_llm",
  });
}

function expectedProvisionedConnectUrl(url: string): string {
  const parsed = new URL(url);
  parsed.searchParams.set("_an_mode", "agent-native");
  parsed.searchParams.set("_an_provision", provisioningToken);
  return expectedConnectUrl(parsed.toString());
}

function withoutConnectAttempt(url: string): string {
  const parsed = new URL(url);
  parsed.searchParams.delete("_an_connect_attempt");
  return parsed.toString();
}

describe("useBuilderStatus", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    setEmbeddedWindow(false);
    window.history.replaceState({}, "", "http://localhost:3000/settings");
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    Reflect.deleteProperty(window.location, "hostname");
    vi.unstubAllGlobals();
  });

  it("uses the neutral Builder connection-status route", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(connectedBuilderStatus));
    vi.stubGlobal("fetch", fetchMock);

    await act(async () => {
      root.render(<BuilderStatusProbe />);
      await Promise.resolve();
      await Promise.resolve();
    });

    await flushAfterPaint();

    expect(fetchMock).toHaveBeenCalledWith(
      "/_agent-native/connection-status/builder",
      expect.objectContaining({
        headers: {
          "x-agent-native-preview-origin": "http://localhost:3000",
        },
      }),
    );
  });

  it("distinguishes a disabled status check from one still loading", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await act(async () => {
      root.render(<BuilderConnectProbe enabled={false} />);
    });

    expect(
      container.querySelector('[data-testid="status-check-enabled"]')
        ?.textContent,
    ).toBe("disabled");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps the last good Builder status when a refresh fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(jsonResponse(connectedBuilderStatus))
        .mockResolvedValueOnce(new Response("Not found", { status: 404 })),
    );

    await act(async () => {
      root.render(<BuilderStatusProbe />);
      await Promise.resolve();
      await Promise.resolve();
    });

    await flushAfterPaint();

    expect(container.textContent).toContain("loaded configured fresh");

    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).toContain("loaded configured stale");
    expect(container.textContent).toContain("Builder status unavailable (404)");
  });

  it("focus inside the deferral window consumes the scheduled initial read", async () => {
    const fetchMock = vi.fn(async () => jsonResponse(connectedBuilderStatus));
    vi.stubGlobal("fetch", fetchMock);

    await act(async () => {
      root.render(<BuilderStatusProbe />);
    });
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      await Promise.resolve();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await flushAfterPaint();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain("loaded configured fresh");
  });

  it("shares one status read between hooks mounted together", async () => {
    const pendingResponses: Array<(response: Response) => void> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            pendingResponses.push(resolve);
          }),
      ),
    );

    await act(async () => {
      root.render(
        <>
          <BuilderStatusProbe />
          <BuilderStatusProbe />
        </>,
      );
      await Promise.resolve();
    });
    await flushAfterPaint();
    expect(pendingResponses).toHaveLength(1);

    await act(async () => {
      pendingResponses[0]?.(jsonResponse(connectedBuilderStatus));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(
      container.textContent.match(/loaded configured fresh/g),
    ).toHaveLength(2);
  });

  it("ignores an older refresh after a newer status request starts", async () => {
    const pendingResponses: Array<(response: Response) => void> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            pendingResponses.push(resolve);
          }),
      ),
    );

    await act(async () => {
      root.render(<BuilderStatusProbe />);
      await Promise.resolve();
      await Promise.resolve();
    });

    await flushAfterPaint();
    expect(pendingResponses).toHaveLength(1);

    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(pendingResponses).toHaveLength(2);

    await act(async () => {
      pendingResponses[1]?.(
        jsonResponse({ ...connectedBuilderStatus, configured: false }),
      );
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(container.textContent).toContain("loaded not-configured fresh");

    await act(async () => {
      pendingResponses[0]?.(jsonResponse(connectedBuilderStatus));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(container.textContent).toContain("loaded not-configured fresh");
  });
});

describe("useBuilderConnectFlow", () => {
  let container: HTMLDivElement;
  let root: Root;
  let openSpy: ReturnType<typeof vi.fn>;

  it("focus inside the deferral window consumes the scheduled read and supersedes overlapping refreshes", async () => {
    const pendingResponses: Array<(response: Response) => void> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            pendingResponses.push(resolve);
          }),
      ),
    );

    await act(async () => {
      root.render(<BuilderConnectProbe />);
    });
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      await Promise.resolve();
    });
    expect(pendingResponses).toHaveLength(1);

    await flushAfterPaint();
    expect(pendingResponses).toHaveLength(1);

    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      await Promise.resolve();
    });
    expect(pendingResponses).toHaveLength(2);
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      await Promise.resolve();
    });
    expect(pendingResponses).toHaveLength(3);

    await act(async () => {
      pendingResponses[2]?.(jsonResponse(connectedBuilderStatus));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(container.textContent).toContain("configured idle resolved");

    await act(async () => {
      pendingResponses[0]?.(jsonResponse({ configured: false }));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(container.textContent).toContain("configured idle resolved");
  });

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    setEmbeddedWindow(false);
    window.history.replaceState({}, "", "http://localhost:3000/settings");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({
          configured: false,
          envManaged: false,
          builderEnabled: true,
          orgName: null,
          connectUrl:
            "http://localhost:3000/_agent-native/builder/connect?_an_connect=signed",
          appHost: "https://builder.io",
          apiHost: "https://api.builder.io",
          publicKeyConfigured: false,
          privateKeyConfigured: false,
        }),
      ),
    );
    openSpy = vi.fn(() => null);
    vi.stubGlobal("open", openSpy);
    vi.mocked(openMcpAppHostLink).mockReset();
    vi.mocked(openMcpAppHostLink).mockReturnValue(false);
    vi.mocked(trackEvent).mockClear();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    Reflect.deleteProperty(window.location, "hostname");
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("keeps reauthorization alive while the previous grant is expired, then observes its replacement", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-14T12:00:00.000Z"));
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);
    let replaced = false;
    vi.mocked(fetch).mockImplementation(async () =>
      jsonResponse(
        replaced
          ? connectedBuilderStatus
          : {
              ...connectedBuilderStatus,
              configured: false,
              builderReauthorizationRequired: true,
              connectError: {
                message: "Builder access expired",
                at: Date.now(),
              },
              grants: { org: { connectedAt: 1, needsReconnect: true } },
            },
      ),
    );
    await act(async () => root.render(<BuilderConnectProbe />));
    await act(async () => vi.advanceTimersByTimeAsync(300));
    await act(async () => container.querySelector("button")?.click());
    await act(async () => vi.advanceTimersByTimeAsync(2500));
    expect(container.textContent).toContain("Cancel");
    expect(container.textContent).not.toContain(
      "Couldn't save Builder credentials",
    );
    replaced = true;
    await act(async () => vi.advanceTimersByTimeAsync(2500));
    expect(container.textContent).toContain("configured");
    expect(container.textContent).not.toContain("not-configured");
    expect(container.textContent).not.toContain("Cancel");
  });

  it.each([true, false])(
    "optimistically disconnects an expired grant and rolls back only on error (success=%s)",
    async (success) => {
      let disconnected = false;
      let resolveAction!: (value: unknown) => void;
      let rejectAction!: (reason: Error) => void;
      disconnectActionMock.mockReset();
      disconnectActionMock.mockReturnValue(
        new Promise((resolve, reject) => {
          resolveAction = resolve;
          rejectAction = reject;
        }),
      );
      const statusFetchMock = vi.mocked(fetch);
      statusFetchMock.mockImplementation(async () =>
        jsonResponse({
          ...connectedBuilderStatus,
          configured: false,
          effective: null,
          canConnect: { org: true, personal: false },
          grants: disconnected
            ? {}
            : { org: { connectedAt: 1, needsReconnect: true } },
        }),
      );
      await act(async () => root.render(<BuilderConnectProbe />));
      await flushAfterPaint();
      expect(container.textContent).toContain("stored-grant");
      let resolveStaleStatus!: (response: Response) => void;
      statusFetchMock.mockReturnValueOnce(
        new Promise((resolve) => {
          resolveStaleStatus = resolve;
        }),
      );
      await act(async () => window.dispatchEvent(new Event("focus")));
      await act(async () =>
        (
          container.querySelector(
            '[data-testid="disconnect"]',
          ) as HTMLButtonElement
        ).click(),
      );
      expect(disconnectActionMock).toHaveBeenCalledWith(
        "manage-builder-connection",
        { disconnect: "org" },
      );
      expect(container.textContent).not.toContain("stored-grant");
      await act(async () => {
        resolveStaleStatus(
          jsonResponse({
            ...connectedBuilderStatus,
            grants: { org: { connectedAt: 1, needsReconnect: true } },
          }),
        );
        (
          container.querySelector(
            '[data-testid="disconnect"]',
          ) as HTMLButtonElement
        ).click();
      });
      expect(disconnectActionMock).toHaveBeenCalledTimes(1);
      expect(container.textContent).not.toContain("stored-grant");
      await act(async () => {
        if (success) {
          disconnected = true;
          resolveAction({ disconnected: "org" });
        } else rejectAction(new Error("Disconnect refused"));
      });
      if (success) expect(container.textContent).not.toContain("stored-grant");
      else {
        expect(container.textContent).toContain("stored-grant");
        expect(container.textContent).toContain("Disconnect refused");
      }
    },
  );

  it("explains why a connect cannot start during a pending disconnect", async () => {
    let resolveAction!: (value: unknown) => void;
    disconnectActionMock.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveAction = resolve;
      }),
    );
    vi.mocked(fetch).mockResolvedValue(
      jsonResponse({
        ...connectedBuilderStatus,
        configured: false,
        effective: null,
        grants: { org: { connectedAt: 1, needsReconnect: true } },
      }),
    );
    await act(async () => root.render(<BuilderConnectProbe />));
    await flushAfterPaint();
    await act(async () =>
      (
        container.querySelector(
          '[data-testid="disconnect"]',
        ) as HTMLButtonElement
      ).click(),
    );
    await act(async () => container.querySelector("button")?.click());
    expect(container.textContent).toContain(
      "Disconnect is still in progress. Try connecting again when it finishes.",
    );
    expect(openSpy).not.toHaveBeenCalled();
    await act(async () => resolveAction({ disconnected: "org" }));
  });

  it("polls the neutral Builder connection-status route", async () => {
    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
      await Promise.resolve();
    });

    await flushAfterPaint();

    expect(vi.mocked(fetch).mock.calls[0]?.[0]).toBe(
      "http://localhost:3000/_agent-native/connection-status/builder",
    );
  });

  it("opens a top-level blank popup and navigates to a freshly fetched connect URL", async () => {
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
      await Promise.resolve();
    });

    await flushAfterPaint();

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(openSpy).toHaveBeenCalledWith(
      "about:blank",
      "_blank",
      "width=600,height=700",
    );
    expect(withoutConnectAttempt(popup.location.href)).toBe(
      expectedConnectUrl(signedConnectUrl),
    );
    expect(container.textContent).not.toContain("Popup blocked");
  });

  it("opens the waiting page when the host refuses a top-level blank popup", async () => {
    const popup = createPopupStub();
    openSpy.mockImplementation((url: string) =>
      url === "about:blank" ? null : popup,
    );

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
      await Promise.resolve();
    });

    await flushAfterPaint();

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(openSpy.mock.calls).toEqual([
      ["about:blank", "_blank", "width=600,height=700"],
      [
        expect.stringContaining("/_agent-native/oauth/popup?"),
        "_blank",
        "width=600,height=700",
      ],
    ]);
    expect(popup.location.href).toBe("");

    await act(async () => {
      popup.fireLoad();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(withoutConnectAttempt(popup.location.href)).toBe(
      expectedConnectUrl(signedConnectUrl),
    );
    expect(container.textContent).not.toContain("Allow popups");
    const events = vi.mocked(trackEvent).mock.calls.map(([name]) => name);
    expect(
      events.filter((name) => name === "builder connect clicked"),
    ).toHaveLength(1);
    expect(events).not.toContain("builder connect popup blocked");
  });

  it("reports a blocked popup once when the browser refuses both windows", async () => {
    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
      await Promise.resolve();
    });

    await flushAfterPaint();

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(openSpy).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain("Allow popups and try again.");
    const events = vi.mocked(trackEvent).mock.calls.map(([name]) => name);
    expect(
      events.filter((name) => name === "builder connect popup blocked"),
    ).toHaveLength(1);
  });

  it("tracks the sign-in popup click with its connect URL kind", async () => {
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    openSpy.mockReturnValue(createPopupStub());

    await act(async () => {
      root.render(<BuilderConnectProbe />);
    });
    await flushAfterPaint();
    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
    });

    expect(trackEvent).toHaveBeenCalledWith(
      "builder connect clicked",
      expect.objectContaining({ connect_url_kind: "provided" }),
    );
  });

  it("waits for an embedded waiting popup before navigating to Builder", async () => {
    setEmbeddedWindow(true);
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
      await Promise.resolve();
    });

    await flushAfterPaint();

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(openSpy).toHaveBeenCalledWith(
      expect.stringContaining("/_agent-native/oauth/popup?"),
      "_blank",
      "width=600,height=700",
    );
    expect(popup.location.href).toBe("");

    await act(async () => {
      popup.fireLoad();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(withoutConnectAttempt(popup.location.href)).toBe(
      expectedConnectUrl(signedConnectUrl),
    );
  });

  it("cancels an embedded popup wait when the popup closes before loading", async () => {
    vi.useFakeTimers();
    setEmbeddedWindow(true);
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    (popup as unknown as { closed: boolean }).closed = true;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });

    expect(popup.location.href).toBe("");
    expect(container.textContent).toContain(
      "Couldn't navigate the Builder popup",
    );
    expect(popup.removeEventListener).toHaveBeenCalledWith(
      "load",
      expect.any(Function),
    );
  });

  it("cancels an embedded popup wait when the flow unmounts", async () => {
    vi.useFakeTimers();
    setEmbeddedWindow(true);
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    act(() => root.unmount());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });

    expect(popup.removeEventListener).toHaveBeenCalledWith(
      "load",
      expect.any(Function),
    );
  });

  it("does not navigate an embedded popup after the connect attempt ends", async () => {
    vi.useFakeTimers();
    setEmbeddedWindow(true);
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);
    const disconnectedStatus = {
      configured: false,
      envManaged: false,
      builderEnabled: true,
      orgName: null,
      connectUrl: signedConnectUrl,
      appHost: "https://builder.io",
      apiHost: "https://api.builder.io",
      publicKeyConfigured: false,
      privateKeyConfigured: false,
    };
    vi.mocked(fetch).mockReset();
    vi.mocked(fetch)
      .mockResolvedValueOnce(jsonResponse(disconnectedStatus))
      .mockResolvedValueOnce(jsonResponse(disconnectedStatus))
      .mockResolvedValueOnce(jsonResponse(connectedBuilderStatus));

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(container.textContent).toContain("configured idle resolved");

    await act(async () => {
      popup.fireLoad();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(popup.location.href).toBe("");
    expect(popup.close).toHaveBeenCalled();
  });

  describe("account activation", () => {
    const activationStatus = {
      configured: false,
      agentNativeProvisioningEnabled: true,
      agentNativeProvisioningToken: provisioningToken,
      envManaged: false,
      builderEnabled: true,
      orgName: null,
      connectUrl: signedConnectUrl,
    };
    const freshProvisioningToken = "nonce.email.session.1700000600000.mac";

    function activationResponse(
      status: number,
      body: Record<string, unknown>,
    ): Response {
      return new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
      });
    }

    /** Serves status reads, and answers activation POSTs with `respond`. */
    function mockActivation(respond: (attempt: number) => Response) {
      const posts: Array<{ url: URL; init: RequestInit; body: any }> = [];
      vi.mocked(fetch).mockImplementation(async (input, init) => {
        const url = new URL(String(input));
        if (url.pathname === "/_agent-native/builder/provision") {
          posts.push({
            url,
            init: init!,
            body: JSON.parse(String(init?.body)),
          });
          return respond(posts.length);
        }
        const activated = posts.length > 0 && respond(posts.length).ok;
        const activatedScope =
          posts[0]?.body.scope === "org" ? "org" : "personal";
        return jsonResponse(
          activated
            ? {
                ...connectedBuilderStatus,
                grants: {
                  [activatedScope]: {
                    connectedAt: Date.now(),
                    needsReconnect: false,
                  },
                },
              }
            : {
                ...activationStatus,
                agentNativeProvisioningToken: posts.length
                  ? freshProvisioningToken
                  : provisioningToken,
                connectUrl: posts.length
                  ? refreshedConnectUrl
                  : signedConnectUrl,
              },
        );
      });
      return posts;
    }

    async function clickConnect() {
      await act(async () => {
        container.querySelector("button")?.click();
        await Promise.resolve();
      });
      await flushAfterPaint();
    }

    for (const host of ["desktop", "embedded", "browser"] as const) {
      it(`creates the account with one request and no popup (${host})`, async () => {
        Object.defineProperty(window.location, "hostname", {
          configurable: true,
          value: "design.custom-domain.com",
        });
        vi.stubGlobal("__AGENT_NATIVE_APP_ID__", "agent-native-clips");
        vi.stubGlobal("__AGENT_NATIVE_TEMPLATE__", "clips");
        setUserAgent(
          host === "desktop"
            ? "Mozilla/5.0 AgentNativeDesktop/1.0"
            : "Mozilla/5.0 Chrome/140.0",
        );
        setEmbeddedWindow(host === "embedded");
        const posts = mockActivation(() =>
          activationResponse(200, { ok: true, scope: "user" }),
        );
        const onConnected = vi.fn();

        await act(async () => {
          root.render(
            <BuilderConnectProbe provisionAccount onConnected={onConnected} />,
          );
        });
        await flushAfterPaint();
        await clickConnect();

        expect(openSpy).not.toHaveBeenCalled();
        expect(openMcpAppHostLink).not.toHaveBeenCalled();
        expect(posts).toHaveLength(1);
        expect(posts[0]!.init.method).toBe("POST");
        expect(new Headers(posts[0]!.init.headers).get("content-type")).toBe(
          "application/json",
        );
        expect(posts[0]!.body).toEqual({
          provisioningToken,
          connectToken: "signed",
        });
        expect(posts[0]!.url.searchParams.get("agentNativeFlow")).toBe(
          "connect_llm",
        );
        expect(posts[0]!.url.searchParams.get("agentNativeApp")).toBe(
          "agent-native-clips",
        );
        expect(posts[0]!.url.searchParams.get("agentNativeTemplate")).toBe(
          "clips",
        );
        expect(container.textContent).toContain("configured idle resolved");
        expect(onConnected).toHaveBeenCalledOnce();
      });
    }

    it.each([
      "localhost",
      "127.0.0.1",
      "www.agent-native.com",
      "design.custom-domain.com",
    ])("does not infer signup attribution from %s", async (hostname) => {
      Object.defineProperty(window.location, "hostname", {
        configurable: true,
        value: hostname,
      });
      const posts = mockActivation(() => activationResponse(200, { ok: true }));

      await requestBuilderAccountActivation({ provisioningToken });

      expect(posts).toHaveLength(1);
      expect(posts[0]!.url.searchParams.get("agentNativeApp")).toBeNull();
      expect(posts[0]!.url.searchParams.get("agentNativeTemplate")).toBeNull();
    });

    it("does not infer a template from the injected app ID", async () => {
      vi.stubGlobal("__AGENT_NATIVE_APP_ID__", "private-workspace");
      const posts = mockActivation(() => activationResponse(200, { ok: true }));

      await requestBuilderAccountActivation({ provisioningToken });

      expect(posts[0]!.url.searchParams.get("agentNativeApp")).toBe(
        "private-workspace",
      );
      expect(posts[0]!.url.searchParams.get("agentNativeTemplate")).toBeNull();
    });

    it("activates an account for the organization's connection", async () => {
      const posts = mockActivation(() =>
        activationResponse(200, { ok: true, scope: "org" }),
      );
      const successToast = vi
        .spyOn(toast, "success")
        .mockImplementation(() => "builder-account-created");

      await act(async () => {
        root.render(<BuilderConnectProbe provisionAccount startScope="org" />);
      });
      await flushAfterPaint();
      await clickConnect();

      expect(openSpy).not.toHaveBeenCalled();
      expect(posts).toHaveLength(1);
      expect(posts[0]!.body).toMatchObject({ provisioningToken, scope: "org" });
      expect(successToast).toHaveBeenCalledWith(
        "Builder.io account created and connected.",
      );
      successToast.mockRestore();
    });

    it("offers Log in when the email already has a Builder account", async () => {
      mockActivation(() =>
        activationResponse(409, {
          ok: false,
          code: "account_exists",
          message:
            "A Builder account already exists for this email. Log in to connect it.",
        }),
      );

      await act(async () => {
        root.render(<BuilderConnectProbe provisionAccount />);
      });
      await flushAfterPaint();
      await clickConnect();

      expect(container.textContent).toContain(
        "not-configured idle resolved account-exists",
      );
      expect(container.textContent).not.toContain("already exists");
      expect(openSpy).not.toHaveBeenCalled();
    });

    it("shows the server's reason when activation fails", async () => {
      mockActivation(() =>
        activationResponse(503, {
          ok: false,
          code: "provision_failed",
          message:
            "Couldn't create your Builder account. Try again or connect an existing account.",
        }),
      );

      await act(async () => {
        root.render(<BuilderConnectProbe provisionAccount />);
      });
      await flushAfterPaint();
      await clickConnect();

      expect(container.textContent).toContain(
        "not-configured idle resolved no-account-exists",
      );
      expect(container.textContent).toContain(
        "Couldn't create your Builder account. Try again or connect an existing account.",
      );
      expect(openSpy).not.toHaveBeenCalled();
    });

    it("tracks one-click clicks and failures under canonical event names", async () => {
      mockActivation(() =>
        activationResponse(503, { ok: false, code: "provision_failed" }),
      );

      await act(async () => {
        root.render(<BuilderConnectProbe provisionAccount />);
      });
      await flushAfterPaint();
      await clickConnect();

      expect(vi.mocked(trackEvent).mock.calls).toEqual([
        [
          "builder_connect_clicked",
          expect.objectContaining({ connect_url_kind: "provision" }),
        ],
        [
          "builder_connect_failed",
          expect.objectContaining({
            reason: "provision_failed",
            connect_url_kind: "provision",
          }),
        ],
      ]);
    });

    it("shows status retry when a failed setup is followed by an unreadable status", async () => {
      let failStatusReads = false;
      vi.mocked(fetch).mockImplementation(async (input) => {
        const url = new URL(String(input));
        if (url.pathname === "/_agent-native/builder/provision") {
          return activationResponse(503, {
            ok: false,
            code: "provision_failed",
            message: "The previous connection failed.",
          });
        }
        if (failStatusReads) {
          return new Response("unavailable", { status: 503 });
        }
        return jsonResponse(activationStatus);
      });

      await act(async () => {
        root.render(<BuilderConnectStatusRetryProbe />);
      });
      await flushAfterPaint();

      await act(async () => {
        container
          .querySelector<HTMLButtonElement>(
            "[data-testid='start-failed-setup']",
          )
          ?.click();
      });
      await flushAfterPaint();
      expect(
        container.querySelector('[data-testid="error-kind"]')?.textContent,
      ).toBe("connection");
      expect(container.textContent).toContain(
        "The previous connection failed.",
      );

      failStatusReads = true;
      await act(async () => {
        window.dispatchEvent(new Event("focus"));
        await Promise.resolve();
      });
      await flushAfterPaint();

      expect(
        container.querySelector('[data-testid="error-kind"]')?.textContent,
      ).toBe("status-read");
      expect(
        container.querySelector('[data-testid="status-unavailable"]')
          ?.textContent,
      ).toBe("unavailable");
      expect(
        container.querySelector('[data-testid="terminal-error"]')?.textContent,
      ).toBe("The previous connection failed.");
      const statusNotice = document.body.querySelector('[role="status"]');
      expect(statusNotice?.textContent).toContain(
        "Connection status is unavailable. Retry to check again.",
      );
      expect(
        document.body.querySelector('[role="alert"]')?.textContent ?? "",
      ).not.toContain("The previous connection failed.");
      expect(
        [...(statusNotice?.querySelectorAll("button") ?? [])].some(
          (button) => button.textContent === "Retry",
        ),
      ).toBe(true);

      failStatusReads = false;
      const retry = [...(statusNotice?.querySelectorAll("button") ?? [])].find(
        (button) => button.textContent === "Retry",
      );
      await act(async () => {
        retry?.click();
      });
      await flushAfterPaint();

      expect(
        container.querySelector('[data-testid="status-unavailable"]')
          ?.textContent,
      ).toBe("available");
      expect(
        container.querySelector('[data-testid="error-kind"]')?.textContent,
      ).toBe("connection");
    });

    it("keeps a newer connection error when an older refresh fails", async () => {
      setUserAgent("Mozilla/5.0 Chrome/140.0");
      const popup = createPopupStub();
      openSpy.mockReturnValue(popup);
      let rejectOlderRefresh!: (error: Error) => void;
      const olderRefresh = new Promise<Response>((_resolve, reject) => {
        rejectOlderRefresh = reject;
      });
      let statusReads = 0;
      vi.mocked(fetch).mockImplementation(async () => {
        statusReads += 1;
        return statusReads === 2
          ? olderRefresh
          : jsonResponse(activationStatus);
      });

      await act(async () => {
        root.render(<BuilderConnectProbe />);
      });
      await flushAfterPaint();

      await act(async () => {
        window.dispatchEvent(new Event("focus"));
        await Promise.resolve();
      });
      expect(statusReads).toBe(2);

      await clickConnect();
      const message = "The connection could not be saved";
      await act(async () => {
        window.dispatchEvent(
          new MessageEvent("message", {
            origin: "https://agent-workspace.builder.io",
            data: {
              type: "builder-connect-error",
              attemptId: popupAttemptId(popup),
              message,
            },
          }),
        );
      });

      expect(
        container.querySelector('[data-testid="error-kind"]')?.textContent,
      ).toBe("connection");
      expect(container.textContent).toContain(
        `Couldn't save Builder credentials: ${message}.`,
      );

      await act(async () => {
        rejectOlderRefresh(new Error("status unavailable"));
        await Promise.resolve();
        await Promise.resolve();
      });
      await flushAfterPaint();

      expect(
        container.querySelector('[data-testid="error-kind"]')?.textContent,
      ).toBe("connection");
      expect(
        container.querySelector('[data-testid="status-unavailable"]')
          ?.textContent,
      ).toBe("available");
      expect(container.textContent).toContain(
        `Couldn't save Builder credentials: ${message}.`,
      );
      expect(container.textContent).not.toContain(
        "Connection status is unavailable. Retry to check again.",
      );
    });

    it("keeps a newer connection error when an older refresh succeeds", async () => {
      setUserAgent("Mozilla/5.0 Chrome/140.0");
      const popup = createPopupStub();
      openSpy.mockReturnValue(popup);
      let resolveOlderRefresh!: (response: Response) => void;
      const olderRefresh = new Promise<Response>((resolve) => {
        resolveOlderRefresh = resolve;
      });
      let statusReads = 0;
      vi.mocked(fetch).mockImplementation(async () => {
        statusReads += 1;
        return statusReads === 2
          ? olderRefresh
          : jsonResponse(activationStatus);
      });

      await act(async () => {
        root.render(<BuilderConnectProbe />);
      });
      await flushAfterPaint();

      await act(async () => {
        window.dispatchEvent(new Event("focus"));
        await Promise.resolve();
      });
      expect(statusReads).toBe(2);

      await clickConnect();
      const message = "The connection could not be saved";
      await act(async () => {
        window.dispatchEvent(
          new MessageEvent("message", {
            origin: "https://agent-workspace.builder.io",
            data: {
              type: "builder-connect-error",
              attemptId: popupAttemptId(popup),
              message,
            },
          }),
        );
      });

      expect(
        container.querySelector('[data-testid="error-kind"]')?.textContent,
      ).toBe("connection");
      expect(container.textContent).toContain(
        `Couldn't save Builder credentials: ${message}.`,
      );

      await act(async () => {
        resolveOlderRefresh(jsonResponse(connectedBuilderStatus));
        await Promise.resolve();
        await Promise.resolve();
      });
      await flushAfterPaint();

      expect(
        container.querySelector('[data-testid="error-kind"]')?.textContent,
      ).toBe("connection");
      expect(container.textContent).toContain(
        `Couldn't save Builder credentials: ${message}.`,
      );
      expect(container.textContent).not.toContain(
        "Connection status is unavailable. Retry to check again.",
      );
    });

    it("reconciles status when the activation response is lost", async () => {
      let activationAttempts = 0;
      vi.mocked(fetch).mockImplementation(async (input) => {
        const url = new URL(String(input));
        if (url.pathname === "/_agent-native/builder/provision") {
          activationAttempts += 1;
          throw new TypeError("Failed to fetch");
        }
        return jsonResponse(
          activationAttempts ? connectedBuilderStatus : activationStatus,
        );
      });
      const onConnected = vi.fn();

      await act(async () => {
        root.render(
          <BuilderConnectProbe provisionAccount onConnected={onConnected} />,
        );
      });
      await flushAfterPaint();
      await clickConnect();

      expect(activationAttempts).toBe(1);
      expect(container.textContent).toContain("configured idle resolved");
      expect(container.textContent).not.toContain(
        "Couldn't start Builder.io setup.",
      );
      expect(onConnected).toHaveBeenCalled();
      expect(openSpy).not.toHaveBeenCalled();
    });

    it("does not treat another scope's connection as activation success", async () => {
      const personalConnectionStatus = {
        ...activationStatus,
        configured: true,
        grants: { personal: { connectedAt: 1 } },
      };
      vi.mocked(fetch).mockImplementation(async (input) => {
        const url = new URL(String(input));
        if (url.pathname === "/_agent-native/builder/provision") {
          throw new TypeError("Failed to fetch");
        }
        return jsonResponse(personalConnectionStatus);
      });
      const onConnected = vi.fn();

      await act(async () => {
        root.render(
          <BuilderConnectProbe
            provisionAccount
            startScope="org"
            onConnected={onConnected}
          />,
        );
      });
      await flushAfterPaint();
      onConnected.mockClear();
      await clickConnect();

      expect(container.textContent).toContain("configured idle");
      expect(container.textContent).toContain(
        "Couldn't start Builder.io setup. Refresh this page and try again.",
      );
      expect(onConnected).not.toHaveBeenCalled();
    });

    it("reports an unreachable activation route instead of waiting", async () => {
      mockActivation(() => new Response("Not found", { status: 404 }));

      await act(async () => {
        root.render(<BuilderConnectProbe provisionAccount />);
      });
      await flushAfterPaint();
      await clickConnect();

      expect(container.textContent).toContain("not-configured idle");
      expect(container.textContent).toContain(
        "Couldn't start Builder.io setup. Refresh this page and try again.",
      );
    });

    it("retries once with a fresh token when the provisioning token expired", async () => {
      const posts = mockActivation((attempt) =>
        attempt === 1
          ? activationResponse(403, {
              ok: false,
              code: "provision_token_invalid",
              message: "This activation link is expired.",
            })
          : activationResponse(200, { ok: true, scope: "user" }),
      );

      await act(async () => {
        root.render(<BuilderConnectProbe provisionAccount />);
      });
      await flushAfterPaint();
      await clickConnect();

      expect(posts.map((post) => post.body.provisioningToken)).toEqual([
        provisioningToken,
        freshProvisioningToken,
      ]);
      expect(posts.map((post) => post.body.connectToken)).toEqual([
        "signed",
        "refreshed",
      ]);
      expect(container.textContent).toContain("configured idle resolved");
    });

    it("stops after one retry when the fresh token is refused too", async () => {
      const posts = mockActivation(() =>
        activationResponse(403, {
          ok: false,
          code: "provision_token_invalid",
          message: "This activation link is expired.",
        }),
      );

      await act(async () => {
        root.render(<BuilderConnectProbe provisionAccount />);
      });
      await flushAfterPaint();
      await clickConnect();

      expect(posts).toHaveLength(2);
      expect(container.textContent).toContain("not-configured idle");
      expect(container.textContent).toContain(
        "Couldn't start Builder.io setup. Refresh this page and try again.",
      );
    });

    it("retries once with fresh credentials when the request is refused as cross-origin", async () => {
      const posts = mockActivation((attempt) =>
        attempt === 1
          ? activationResponse(403, {
              ok: false,
              code: "cross_origin",
              message: "Cross-origin request rejected",
            })
          : activationResponse(200, { ok: true, scope: "user" }),
      );

      await act(async () => {
        root.render(<BuilderConnectProbe provisionAccount />);
      });
      await flushAfterPaint();
      await clickConnect();

      expect(posts.map((post) => post.body.connectToken)).toEqual([
        "signed",
        "refreshed",
      ]);
      expect(container.textContent).toContain("configured idle resolved");
    });

    it("ignores a failed credential refresh after a newer attempt starts", async () => {
      let statusReads = 0;
      let activationPosts = 0;
      let rejectRefresh: (() => void) | null = null;
      let resolveNewActivation: ((response: Response) => void) | null = null;
      let newActivationComplete = false;
      vi.mocked(fetch).mockImplementation(async (input) => {
        const url = new URL(String(input));
        if (url.pathname === "/_agent-native/builder/provision") {
          activationPosts += 1;
          if (activationPosts === 1) {
            return activationResponse(403, {
              ok: false,
              code: "provision_token_invalid",
              message: "This activation link is expired.",
            });
          }
          return new Promise<Response>((resolve) => {
            resolveNewActivation = resolve;
          });
        }

        statusReads += 1;
        if (statusReads === 1) return jsonResponse(activationStatus);
        if (statusReads === 2) {
          return new Promise<Response>((_, reject) => {
            rejectRefresh = () => reject(new TypeError("Failed to fetch"));
          });
        }
        return jsonResponse(
          newActivationComplete ? connectedBuilderStatus : activationStatus,
        );
      });

      await act(async () => {
        root.render(<BuilderConnectProbe provisionAccount />);
      });
      await flushAfterPaint();
      await clickConnect();

      expect(rejectRefresh).not.toBeNull();
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>("[data-testid='cancel-connect']")
          ?.click();
      });
      await clickConnect();
      expect(activationPosts).toBe(2);
      expect(container.textContent).toContain("not-configured connecting");

      await act(async () => {
        rejectRefresh?.();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      expect(container.textContent).toContain("not-configured connecting");
      expect(
        container.querySelector('[data-testid="status-unavailable"]')
          ?.textContent,
      ).toBe("available");
      expect(
        container.querySelector('[data-testid="error-kind"]')?.textContent,
      ).toBe("");

      await act(async () => {
        newActivationComplete = true;
        resolveNewActivation?.(activationResponse(200, { ok: true }));
        await new Promise((resolve) => setTimeout(resolve, 10));
      });
      expect(container.textContent).toContain("configured idle resolved");
    });

    it("refreshes both tokens before the first request when the signed connect URL is stale", async () => {
      let refreshed = false;
      const posts: Array<{ provisioningToken: string; connectToken: string }> =
        [];
      vi.mocked(fetch).mockImplementation(async (input, init) => {
        const url = new URL(String(input));
        if (url.pathname === "/_agent-native/builder/provision") {
          posts.push(JSON.parse(String(init?.body)));
          return activationResponse(200, { ok: true, scope: "user" });
        }
        if (posts.length) return jsonResponse(connectedBuilderStatus);
        return jsonResponse(
          refreshed
            ? {
                ...activationStatus,
                agentNativeProvisioningToken: freshProvisioningToken,
                connectUrl: refreshedConnectUrl,
              }
            : { ...activationStatus, connectUrl: null },
        );
      });

      await act(async () => {
        root.render(<BuilderConnectProbe provisionAccount />);
      });
      await flushAfterPaint();
      refreshed = true;
      await clickConnect();

      expect(posts).toHaveLength(1);
      expect(posts[0].provisioningToken).toBe(freshProvisioningToken);
      expect(posts[0].connectToken).toBe("refreshed");
      expect(container.textContent).toContain("configured idle resolved");
    });

    it("ends the attempt with a retryable error when a lost request created nothing", async () => {
      vi.mocked(fetch).mockImplementation(async (input) => {
        const url = new URL(String(input));
        if (url.pathname === "/_agent-native/builder/provision") {
          throw new TypeError("Failed to fetch");
        }
        return jsonResponse(activationStatus);
      });
      const onConnected = vi.fn();

      await act(async () => {
        root.render(
          <BuilderConnectProbe provisionAccount onConnected={onConnected} />,
        );
      });
      await flushAfterPaint();
      await clickConnect();

      expect(container.textContent).toContain("not-configured idle");
      expect(container.textContent).toContain(
        "Couldn't start Builder.io setup. Refresh this page and try again.",
      );
      expect(onConnected).not.toHaveBeenCalled();
      expect(openSpy).not.toHaveBeenCalled();
    });

    it("reconciles a successful activation that finishes after cancel", async () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-05-14T12:00:00.000Z"));
      let resolveActivation: ((response: Response) => void) | null = null;
      let activationFinished = false;
      let activationSignal: AbortSignal | null = null;
      vi.mocked(fetch).mockImplementation(async (input, init) => {
        if (String(input).includes("/_agent-native/builder/provision")) {
          activationSignal = init?.signal ?? null;
          return new Promise<Response>((resolve) => {
            resolveActivation = resolve;
          });
        }
        return jsonResponse(
          activationFinished ? connectedBuilderStatus : activationStatus,
        );
      });

      await act(async () => {
        root.render(<BuilderConnectProbe provisionAccount />);
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(300);
      });
      await act(async () => {
        container.querySelector("button")?.click();
        await Promise.resolve();
      });
      expect(container.textContent).toContain("connecting");

      await act(async () => {
        container
          .querySelector<HTMLButtonElement>("[data-testid='cancel-connect']")
          ?.click();
      });
      await act(async () => {
        vi.setSystemTime(Date.now() + 21_000);
      });

      expect(activationSignal).toBeNull();
      expect(resolveActivation).not.toBeNull();

      await act(async () => {
        activationFinished = true;
        resolveActivation?.(
          activationResponse(200, { ok: true, scope: "user" }),
        );
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(container.textContent).toContain("configured idle resolved");
      expect(openSpy).not.toHaveBeenCalled();
    });
  });

  it("refreshes stale provisioning capability and never opens OAuth to create", async () => {
    vi.mocked(fetch).mockReset();
    let statusReads = 0;
    let activationPosts = 0;
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = new URL(String(input));
      if (url.pathname === "/_agent-native/builder/provision") {
        activationPosts += 1;
        return jsonResponse({ ok: true, scope: "personal" });
      }
      statusReads += 1;
      if (statusReads === 1) {
        return jsonResponse({
          configured: false,
          agentNativeProvisioningEnabled: false,
          envManaged: false,
          builderEnabled: true,
          orgName: null,
          connectUrl: signedConnectUrl,
        });
      }
      return jsonResponse(
        activationPosts
          ? connectedBuilderStatus
          : {
              configured: false,
              agentNativeProvisioningEnabled: true,
              agentNativeProvisioningToken: provisioningToken,
              envManaged: false,
              builderEnabled: true,
              orgName: null,
              connectUrl: signedConnectUrl,
            },
      );
    });

    await act(async () => {
      root.render(<BuilderConnectProbe provisionAccount />);
      await Promise.resolve();
      await Promise.resolve();
    });

    await flushAfterPaint();

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(activationPosts).toBe(1);
    expect(openSpy).not.toHaveBeenCalled();
    expect(container.textContent).toContain("configured idle resolved");
  });

  it("does not open OAuth when one-click provisioning is unavailable", async () => {
    await act(async () => {
      root.render(<BuilderConnectProbe provisionAccount />);
      await Promise.resolve();
      await Promise.resolve();
    });

    await flushAfterPaint();

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(openSpy).not.toHaveBeenCalled();
    expect(container.textContent).toContain(
      "Couldn't start Builder.io setup. Refresh this page and try again.",
    );
  });

  it("allows an existing-account click to bypass provisioning mode", async () => {
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);
    vi.mocked(fetch).mockImplementation(async () =>
      jsonResponse({
        configured: false,
        agentNativeProvisioningEnabled: true,
        agentNativeProvisioningToken: provisioningToken,
        envManaged: false,
        builderEnabled: true,
        orgName: null,
        connectUrl: signedConnectUrl,
      }),
    );

    await act(async () => {
      root.render(
        <BuilderConnectProbe provisionAccount startProvisionAccount={false} />,
      );
      await Promise.resolve();
      await Promise.resolve();
    });

    await flushAfterPaint();

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(withoutConnectAttempt(popup.location.href)).toBe(
      expectedConnectUrl(signedConnectUrl),
    );
  });

  it("surfaces a provisioning account collision as an existing-account state", async () => {
    vi.mocked(fetch).mockImplementation(async () =>
      jsonResponse({
        configured: false,
        agentNativeProvisioningEnabled: true,
        agentNativeProvisioningToken: provisioningToken,
        envManaged: false,
        builderEnabled: true,
        orgName: null,
        connectUrl: signedConnectUrl,
        connectError: {
          message:
            "A Builder account already exists for this email. Log in to connect it.",
          code: "account_exists",
          at: Date.now(),
        },
      }),
    );

    await act(async () => {
      root.render(<BuilderConnectProbe provisionAccount />);
      await Promise.resolve();
      await Promise.resolve();
    });

    await flushAfterPaint();

    expect(
      container
        .querySelector('[data-testid="status"]')
        ?.textContent?.replace(/\s+/g, " ")
        .trim(),
    ).toBe("not-configured idle resolved account-exists");
  });

  it("clears existing-account state while starting a normal sign-in", async () => {
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);
    const pendingReads: Array<(response: Response) => void> = [];
    vi.mocked(fetch).mockReset();
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        jsonResponse({
          configured: false,
          agentNativeProvisioningEnabled: true,
          agentNativeProvisioningToken: provisioningToken,
          envManaged: false,
          builderEnabled: true,
          orgName: null,
          connectUrl: signedConnectUrl,
          connectError: {
            message:
              "A Builder account already exists for this email. Log in to connect it.",
            code: "account_exists",
            at: Date.now(),
          },
        }),
      )
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            pendingReads.push(resolve);
          }),
      );

    await act(async () => {
      root.render(<BuilderConnectProbe startProvisionAccount={false} />);
      await Promise.resolve();
      await Promise.resolve();
    });
    await flushAfterPaint();

    expect(
      container
        .querySelector('[data-testid="status"]')
        ?.textContent?.replace(/\s+/g, " ")
        .trim(),
    ).toBe("not-configured idle resolved account-exists");

    act(() => {
      container.querySelector<HTMLButtonElement>("button")?.click();
    });

    expect(
      container
        .querySelector('[data-testid="status"]')
        ?.textContent?.replace(/\s+/g, " ")
        .trim(),
    ).toBe("not-configured connecting resolved no-account-exists");
    expect(
      container.querySelector('[data-testid="cancel-connect"]'),
    ).toBeTruthy();
    expect(pendingReads).toHaveLength(1);

    await act(async () => {
      pendingReads[0]?.(
        jsonResponse({
          configured: false,
          agentNativeProvisioningEnabled: true,
          agentNativeProvisioningToken: provisioningToken,
          envManaged: false,
          builderEnabled: true,
          orgName: null,
          connectUrl: signedConnectUrl,
          connectError: {
            message:
              "A Builder account already exists for this email. Log in to connect it.",
            code: "account_exists",
            at: Date.now(),
          },
        }),
      );
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(
      container
        .querySelector('[data-testid="status"]')
        ?.textContent?.replace(/\s+/g, " ")
        .trim(),
    ).toBe("not-configured connecting resolved account-exists");
  });

  it("keeps the existing-account path available when a login popup is blocked", async () => {
    vi.mocked(fetch).mockImplementation(async () =>
      jsonResponse({
        configured: false,
        agentNativeProvisioningEnabled: true,
        agentNativeProvisioningToken: provisioningToken,
        envManaged: false,
        builderEnabled: true,
        orgName: null,
        connectUrl: signedConnectUrl,
        connectError: {
          message:
            "A Builder account already exists for this email. Log in to connect it.",
          code: "account_exists",
          at: Date.now(),
        },
      }),
    );

    await act(async () => {
      root.render(
        <BuilderConnectProbe provisionAccount startProvisionAccount={false} />,
      );
      await Promise.resolve();
    });
    await flushAfterPaint();

    expect(
      container
        .querySelector('[data-testid="status"]')
        ?.textContent?.replace(/\s+/g, " ")
        .trim(),
    ).toBe("not-configured idle resolved account-exists");

    await act(async () => {
      container.querySelector("button")?.click();
    });

    expect(
      container
        .querySelector('[data-testid="status"]')
        ?.textContent?.replace(/\s+/g, " ")
        .trim(),
    ).toBe("not-configured idle resolved account-exists");
    expect(container.textContent).toContain("Allow popups and try again.");
  });

  it("restores existing-account state when desktop status refresh fails", async () => {
    setUserAgent("Mozilla/5.0 Electron/41.2.2 AgentNativeDesktop/0.1.7");
    const accountExistsStatus: BuilderStatus = {
      configured: false,
      builderEnabled: true,
      agentNativeProvisioningEnabled: true,
      agentNativeProvisioningToken: provisioningToken,
      envManaged: false,
      connectUrl: signedConnectUrl,
      appHost: "https://builder.io",
      apiHost: "https://api.builder.io",
      publicKeyConfigured: false,
      privateKeyConfigured: false,
      connectError: {
        message:
          "A Builder account already exists for this email. Log in to connect it.",
        code: "account_exists",
        at: Date.now(),
      },
    };
    const readStatus: BuilderConnectTransport["readStatus"] = async ({
      connectAttemptId,
    }) => (connectAttemptId ? null : accountExistsStatus);
    const openConnectUrl = vi.fn(async () => ({ ok: true as const }));
    const transport: BuilderConnectTransport = {
      readStatus,
      activateAccount: async () => ({ ok: true }),
      openConnectUrl,
    };

    await act(async () => {
      root.render(
        <BuilderConnectProbe
          startProvisionAccount={false}
          transport={transport}
        />,
      );
      await Promise.resolve();
      await Promise.resolve();
    });
    await flushAfterPaint();

    expect(
      container
        .querySelector('[data-testid="status"]')
        ?.textContent?.replace(/\s+/g, " ")
        .trim(),
    ).toBe("not-configured idle resolved account-exists");

    await act(async () => {
      container.querySelector<HTMLButtonElement>("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(
      container
        .querySelector('[data-testid="status"]')
        ?.textContent?.replace(/\s+/g, " ")
        .trim(),
    ).toBe("not-configured idle resolved account-exists");
    expect(
      container.querySelector('[data-testid="status-unavailable"]')
        ?.textContent,
    ).toBe("unavailable");
    expect(openConnectUrl).not.toHaveBeenCalled();
  });

  it.each([
    {
      name: "keeps a fresh existing-account state",
      connectError: {
        message:
          "A Builder account already exists for this email. Log in to connect it.",
        code: "account_exists",
        at: Date.now(),
      },
      expectedAccountState: "account-exists",
    },
    {
      name: "clears a stale existing-account state",
      connectError: undefined,
      expectedAccountState: "no-account-exists",
    },
  ])(
    "uses fresh account state when the desktop connect URL is invalid: $name",
    async ({ connectError, expectedAccountState }) => {
      setUserAgent("Mozilla/5.0 Electron/41.2.2 AgentNativeDesktop/0.1.7");
      const accountExistsStatus: BuilderStatus = {
        configured: false,
        builderEnabled: true,
        agentNativeProvisioningEnabled: true,
        agentNativeProvisioningToken: provisioningToken,
        envManaged: false,
        connectUrl: signedConnectUrl,
        appHost: "https://builder.io",
        apiHost: "https://api.builder.io",
        publicKeyConfigured: false,
        privateKeyConfigured: false,
        connectError: {
          message:
            "A Builder account already exists for this email. Log in to connect it.",
          code: "account_exists",
          at: Date.now(),
        },
      };
      const invalidConnectUrlStatus: BuilderStatus = {
        ...accountExistsStatus,
        connectUrl: "https://builder.io/connect",
        connectError,
      };
      const readStatus: BuilderConnectTransport["readStatus"] = async ({
        connectAttemptId,
      }) => (connectAttemptId ? invalidConnectUrlStatus : accountExistsStatus);
      const openConnectUrl = vi.fn(async () => ({ ok: true as const }));
      const transport: BuilderConnectTransport = {
        readStatus,
        activateAccount: async () => ({ ok: true }),
        openConnectUrl,
      };

      await act(async () => {
        root.render(
          <BuilderConnectProbe
            startProvisionAccount={false}
            transport={transport}
          />,
        );
        await Promise.resolve();
        await Promise.resolve();
      });
      await flushAfterPaint();

      expect(
        container
          .querySelector('[data-testid="status"]')
          ?.textContent?.replace(/\s+/g, " ")
          .trim(),
      ).toBe("not-configured idle resolved account-exists");

      await act(async () => {
        container.querySelector<HTMLButtonElement>("button")?.click();
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(
        container
          .querySelector('[data-testid="status"]')
          ?.textContent?.replace(/\s+/g, " ")
          .trim(),
      ).toBe(`not-configured idle resolved ${expectedAccountState}`);
      expect(openConnectUrl).not.toHaveBeenCalled();
    },
  );

  it("keeps refreshed account state when desktop popup launch fails", async () => {
    setUserAgent("Mozilla/5.0 Electron/41.2.2 AgentNativeDesktop/0.1.7");
    const desktopConnectUrl = "https://builder.io/connect?_an_connect=signed";
    const accountExistsStatus: BuilderStatus = {
      configured: false,
      builderEnabled: true,
      agentNativeProvisioningEnabled: true,
      agentNativeProvisioningToken: provisioningToken,
      envManaged: false,
      connectUrl: desktopConnectUrl,
      appHost: "https://builder.io",
      apiHost: "https://api.builder.io",
      publicKeyConfigured: false,
      privateKeyConfigured: false,
      connectError: {
        message:
          "A Builder account already exists for this email. Log in to connect it.",
        code: "account_exists",
        at: Date.now(),
      },
    };
    const refreshedStatus: BuilderStatus = {
      ...accountExistsStatus,
      connectError: undefined,
    };
    const readStatus: BuilderConnectTransport["readStatus"] = async ({
      connectAttemptId,
    }) => (connectAttemptId ? refreshedStatus : accountExistsStatus);
    const transport: BuilderConnectTransport = {
      readStatus,
      activateAccount: async () => ({ ok: true }),
      openConnectUrl: async () => ({
        ok: false,
        error: "Desktop launch failed",
      }),
    };

    await act(async () => {
      root.render(
        <BuilderConnectProbe
          startProvisionAccount={false}
          transport={transport}
        />,
      );
      await Promise.resolve();
      await Promise.resolve();
    });
    await flushAfterPaint();

    expect(
      container
        .querySelector('[data-testid="status"]')
        ?.textContent?.replace(/\s+/g, " ")
        .trim(),
    ).toBe("not-configured idle resolved account-exists");

    await act(async () => {
      container.querySelector<HTMLButtonElement>("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(
      container
        .querySelector('[data-testid="status"]')
        ?.textContent?.replace(/\s+/g, " ")
        .trim(),
    ).toBe("not-configured idle resolved no-account-exists");
    expect(container.textContent).toContain("Desktop launch failed");
  });

  it("falls back to the cached signed URL when the click-time status refresh fails", async () => {
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);
    vi.mocked(fetch).mockReset();
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        jsonResponse({
          configured: false,
          envManaged: false,
          builderEnabled: true,
          orgName: null,
          connectUrl:
            "http://localhost:3000/_agent-native/builder/connect?_an_connect=signed",
          appHost: "https://builder.io",
          apiHost: "https://api.builder.io",
          publicKeyConfigured: false,
          privateKeyConfigured: false,
        }),
      )
      .mockResolvedValueOnce(new Response("Unauthorized", { status: 401 }));

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
      await Promise.resolve();
    });

    await flushAfterPaint();

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(openSpy).toHaveBeenCalledWith(
      "about:blank",
      "_blank",
      "width=600,height=700",
    );
    expect(withoutConnectAttempt(popup.location.href)).toBe(
      expectedConnectUrl(signedConnectUrl),
    );
    expect(container.textContent).not.toContain(
      "Couldn't start Builder.io setup",
    );
  });

  it("treats a successful click-time status refresh as authoritative", async () => {
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);
    vi.mocked(fetch).mockReset();
    vi.mocked(fetch)
      .mockRejectedValueOnce(new Error("status unavailable"))
      .mockResolvedValueOnce(jsonResponse(connectedBuilderStatus));

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
      await Promise.resolve();
    });

    await flushAfterPaint();

    expect(container.textContent).toContain("not-configured idle unresolved");

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).toContain("configured connecting resolved");
  });

  it("settles an active connect when a lifecycle refresh confirms OAuth", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-14T12:00:00.000Z"));
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);
    const disconnectedStatus = {
      ...connectedBuilderStatus,
      configured: false,
      orgName: null,
      credentialSource: null,
    };
    const onConnected = vi.fn();
    vi.mocked(fetch).mockReset();
    vi.mocked(fetch)
      .mockResolvedValueOnce(jsonResponse(disconnectedStatus))
      .mockResolvedValueOnce(jsonResponse(disconnectedStatus))
      .mockResolvedValueOnce(
        jsonResponse({ ...connectedBuilderStatus, credentialSource: "user" }),
      );

    await act(async () => {
      root.render(<BuilderConnectProbe onConnected={onConnected} />);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(container.textContent).toContain("not-configured connecting");

    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).toContain("configured idle resolved");
    expect(onConnected).toHaveBeenCalledOnce();
  });

  it("waits for an OAuth credential when only deployment-managed Builder credentials exist", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-14T12:00:00.000Z"));
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);
    const deploymentManagedStatus = {
      ...connectedBuilderStatus,
      envManaged: true,
      credentialSource: "env",
    };
    const fetchMock = vi.fn(async () => jsonResponse(deploymentManagedStatus));
    vi.stubGlobal("fetch", fetchMock);
    const onConnected = vi.fn();

    await act(async () => {
      root.render(<BuilderConnectProbe onConnected={onConnected} />);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    expect(container.textContent).toContain("configured idle resolved");
    expect(onConnected).not.toHaveBeenCalled();

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });

    expect(container.textContent).toContain("configured connecting resolved");
    expect(onConnected).not.toHaveBeenCalled();

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: "https://agent-workspace.builder.io",
          data: {
            type: "builder-connect-success",
            attemptId: popupAttemptId(popup),
          },
        }),
      );
      await vi.advanceTimersByTimeAsync(5000);
    });

    expect(container.textContent).toContain("configured connecting resolved");
    expect(onConnected).not.toHaveBeenCalled();

    fetchMock.mockResolvedValue(
      jsonResponse({
        ...deploymentManagedStatus,
        credentialSource: "user",
      }),
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });

    expect(container.textContent).toContain("configured idle resolved");
    expect(onConnected).toHaveBeenCalledOnce();
  });

  it("syncs deployment-managed status from connect polling after an initial status failure", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-14T12:00:00.000Z"));
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);
    const deploymentManagedStatus = {
      ...connectedBuilderStatus,
      envManaged: true,
      credentialSource: "env",
    };
    vi.mocked(fetch)
      .mockRejectedValueOnce(new Error("initial status unavailable"))
      .mockRejectedValueOnce(new Error("click status unavailable"))
      .mockResolvedValue(jsonResponse(deploymentManagedStatus));
    const onConnected = vi.fn();

    await act(async () => {
      root.render(
        <BuilderConnectProbe
          popupUrl={signedConnectUrl}
          onConnected={onConnected}
        />,
      );
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    expect(container.textContent).toContain("not-configured idle unresolved");

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).toContain("not-configured connecting");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });

    expect(container.textContent).toContain("configured connecting resolved");
    expect(onConnected).not.toHaveBeenCalled();
  });

  it("ignores a late deployment-status poll after OAuth confirmation", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-14T12:00:00.000Z"));
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);
    const deploymentManagedStatus = {
      ...connectedBuilderStatus,
      envManaged: true,
      credentialSource: "env",
    };
    const oauthStatus = {
      ...connectedBuilderStatus,
      envManaged: true,
      credentialSource: "user",
    };
    let requestCount = 0;
    let resolveLatePoll: (response: Response) => void = () => {};
    vi.mocked(fetch).mockImplementation(() => {
      requestCount += 1;
      if (requestCount === 3) {
        return new Promise<Response>((resolve) => {
          resolveLatePoll = resolve;
        });
      }
      return Promise.resolve(
        jsonResponse(requestCount >= 4 ? oauthStatus : deploymentManagedStatus),
      );
    });
    const onConnected = vi.fn();

    await act(async () => {
      root.render(<BuilderConnectProbe onConnected={onConnected} />);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });

    expect(requestCount).toBe(3);

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: "https://agent-workspace.builder.io",
          data: {
            type: "builder-connect-success",
            attemptId: popupAttemptId(popup),
          },
        }),
      );
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).toContain("configured idle resolved");
    expect(
      container.querySelector('[data-testid="credential-source"]')?.textContent,
    ).toBe("user");
    expect(onConnected).toHaveBeenCalledOnce();

    await act(async () => {
      resolveLatePoll(jsonResponse(deploymentManagedStatus));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(
      container.querySelector('[data-testid="credential-source"]')?.textContent,
    ).toBe("user");
    expect(onConnected).toHaveBeenCalledOnce();
  });

  it("does not probe Builder status when disabled", async () => {
    await act(async () => {
      root.render(<BuilderConnectProbe enabled={false} />);
      await Promise.resolve();
      await Promise.resolve();
    });

    await flushAfterPaint();

    expect(fetch).not.toHaveBeenCalled();

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
    });

    expect(openSpy).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("does not treat a failed status request as a resolved disconnection", async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new Error("status unavailable"));

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
      await Promise.resolve();
    });

    await flushAfterPaint();

    expect(container.textContent).toContain("not-configured idle unresolved");
    expect(
      container.querySelector('[data-testid="status-unavailable"]')
        ?.textContent,
    ).toBe("unavailable");
    expect(
      container.querySelector('[data-testid="terminal-error"]')?.textContent,
    ).toBe("none");
    expect(container.textContent).toContain(
      "Connection status is unavailable. Retry to check again.",
    );

    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).toContain("not-configured idle resolved");
    expect(
      container.querySelector('[data-testid="status-unavailable"]')
        ?.textContent,
    ).toBe("available");
    expect(
      container.querySelector('[data-testid="terminal-error"]')?.textContent,
    ).toBe("none");
    expect(container.textContent).not.toContain(
      "Connection status is unavailable. Retry to check again.",
    );
  });

  it("shows whichever status or launch failure happened most recently", async () => {
    const staleConnectionError = "The previous Builder connection failed.";
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        jsonResponse({
          configured: false,
          envManaged: false,
          builderEnabled: true,
          orgName: null,
          connectUrl: signedConnectUrl,
          authError: {
            message: staleConnectionError,
            at: Date.now() - 60_000,
          },
        }),
      )
      .mockRejectedValueOnce(new Error("status unavailable"))
      .mockRejectedValueOnce(new Error("status unavailable"));

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
      await Promise.resolve();
    });
    await flushAfterPaint();

    expect(
      container.querySelector('[data-testid="error-kind"]')?.textContent,
    ).toBe("connection");
    expect(container.textContent).toContain(staleConnectionError);
    expect(
      container
        .querySelector('[data-testid="auth-error"]')
        ?.getAttribute("data-message"),
    ).toBe(staleConnectionError);

    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(
      container.querySelector('[data-testid="error-kind"]')?.textContent,
    ).toBe("status-read");
    expect(container.textContent).toContain(
      "Connection status is unavailable. Retry to check again.",
    );
    expect(
      container.querySelector('[data-testid="terminal-error"]')?.textContent,
    ).toBe(staleConnectionError);

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(
      container.querySelector('[data-testid="status-unavailable"]')
        ?.textContent,
    ).toBe("unavailable");
    expect(
      container.querySelector('[data-testid="error-kind"]')?.textContent,
    ).toBe("launch");
    expect(container.textContent).toContain("Allow popups and try again.");

    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(
      container.querySelector('[data-testid="error-kind"]')?.textContent,
    ).toBe("status-read");
    expect(container.textContent).toContain(
      "Connection status is unavailable. Retry to check again.",
    );
  });

  it("shows the chooser without navigating when status cannot be resolved", async () => {
    vi.mocked(fetch)
      .mockRejectedValueOnce(new Error("status unavailable"))
      .mockResolvedValueOnce(
        jsonResponse({
          configured: false,
          agentNativeProvisioningEnabled: true,
          agentNativeProvisioningToken: provisioningToken,
          envManaged: false,
          builderEnabled: true,
          orgName: null,
          connectUrl: signedConnectUrl,
        }),
      );

    await act(async () => {
      root.render(<BuilderConnectPopoverProbe />);
      await Promise.resolve();
      await Promise.resolve();
    });

    await flushAfterPaint();

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(
      document.querySelector("[data-radix-popper-content-wrapper]"),
    ).not.toBeNull();
    expect(openSpy).not.toHaveBeenCalled();
  });

  it("opens the chooser while the first status read is still in flight", async () => {
    const pending: Array<() => void> = [];
    vi.mocked(fetch).mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          pending.push(() =>
            resolve(
              jsonResponse({
                configured: false,
                agentNativeProvisioningEnabled: true,
                agentNativeProvisioningToken: provisioningToken,
                envManaged: false,
                builderEnabled: true,
                orgName: null,
                connectUrl: signedConnectUrl,
              }),
            ),
          );
        }),
    );

    await act(async () => {
      root.render(<BuilderConnectPopoverProbe />);
      await Promise.resolve();
    });

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
    });

    expect(
      document.querySelector("[data-radix-popper-content-wrapper]"),
    ).not.toBeNull();

    await act(async () => {
      for (const release of pending) release();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(
      document.querySelector("[data-radix-popper-content-wrapper]"),
    ).not.toBeNull();
    expect(openSpy).not.toHaveBeenCalled();
  });

  it("routes the single connect action through the surface callback when provisioning is unavailable", async () => {
    const flow = {
      connecting: false,
      statusResolved: true,
      agentNativeProvisioningEnabled: false,
      retry: vi.fn(),
      start: vi.fn(),
    };
    const onConnect = vi.fn();

    await act(async () => {
      root.render(
        <BuilderConnectPopover flow={flow} onConnect={onConnect}>
          <button type="button">Connect</button>
        </BuilderConnectPopover>,
      );
    });

    await flushAfterPaint();

    await act(async () => {
      container.querySelector("button")?.click();
    });

    const connectAction = Array.from(
      document.querySelectorAll<HTMLButtonElement>(
        "[data-radix-popper-content-wrapper] button",
      ),
    ).find((button) => button.textContent?.includes("Connect Builder.io"));
    expect(connectAction).toBeDefined();
    expect(
      Array.from(
        document.querySelectorAll<HTMLButtonElement>(
          "[data-radix-popper-content-wrapper] button",
        ),
      ).some((button) =>
        button.textContent?.includes("I have a Builder.io account"),
      ),
    ).toBe(false);

    await act(async () => connectAction?.click());

    expect(onConnect).toHaveBeenCalledWith(false);
    expect(flow.start).not.toHaveBeenCalled();
  });

  it("refreshes an un-timestamped signed prop URL before navigating web popups", async () => {
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);

    let resolveInitialFetch!: (response: Response) => void;
    const initialFetch = new Promise<Response>((resolve) => {
      resolveInitialFetch = resolve;
    });
    vi.mocked(fetch)
      .mockReturnValueOnce(initialFetch)
      .mockResolvedValue(
        jsonResponse({
          configured: false,
          envManaged: false,
          builderEnabled: true,
          orgName: null,
          connectUrl:
            "http://localhost:3000/_agent-native/builder/connect?_an_connect=refreshed",
          appHost: "https://builder.io",
          apiHost: "https://api.builder.io",
          publicKeyConfigured: false,
          privateKeyConfigured: false,
        }),
      );

    await act(async () => {
      root.render(<BuilderConnectProbe popupUrl={staleConnectUrl} />);
    });

    await flushAfterPaint();

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(openSpy).toHaveBeenCalledWith(
      "about:blank",
      "_blank",
      "width=600,height=700",
    );
    expect(withoutConnectAttempt(popup.location.href)).toBe(
      expectedConnectUrl(refreshedConnectUrl),
    );

    resolveInitialFetch(jsonResponse({ configured: false }));
  });

  it("falls back to a signed prop URL when status has not loaded and click refresh fails", async () => {
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);
    const signedConnectUrl =
      "http://localhost:3000/_agent-native/builder/connect?_an_connect=signed-from-prop";

    let resolveInitialFetch!: (response: Response) => void;
    const initialFetch = new Promise<Response>((resolve) => {
      resolveInitialFetch = resolve;
    });
    vi.mocked(fetch)
      .mockReturnValueOnce(initialFetch)
      .mockResolvedValueOnce(new Response("Unauthorized", { status: 401 }));

    await act(async () => {
      root.render(<BuilderConnectProbe popupUrl={signedConnectUrl} />);
    });

    await flushAfterPaint();

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(openSpy).toHaveBeenCalledWith(
      "about:blank",
      "_blank",
      "width=600,height=700",
    );
    expect(withoutConnectAttempt(popup.location.href)).toBe(
      expectedConnectUrl(signedConnectUrl),
    );
    expect(container.textContent).not.toContain(
      "Couldn't start Builder.io setup",
    );

    resolveInitialFetch(jsonResponse({ configured: false }));
  });

  it("refreshes status when a Builder preview callback posts success", async () => {
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        jsonResponse({
          configured: false,
          envManaged: false,
          builderEnabled: true,
          orgName: null,
          connectUrl:
            "http://localhost:3000/_agent-native/builder/connect?_an_connect=signed",
          appHost: "https://builder.io",
          apiHost: "https://api.builder.io",
          publicKeyConfigured: false,
          privateKeyConfigured: false,
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          configured: false,
          envManaged: false,
          builderEnabled: true,
          orgName: null,
          connectUrl:
            "http://localhost:3000/_agent-native/builder/connect?_an_connect=signed",
          appHost: "https://builder.io",
          apiHost: "https://api.builder.io",
          publicKeyConfigured: false,
          privateKeyConfigured: false,
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          configured: true,
          envManaged: false,
          builderEnabled: true,
          orgName: "Builder space",
          connectUrl:
            "http://localhost:3000/_agent-native/builder/connect?_an_connect=signed",
          appHost: "https://builder.io",
          apiHost: "https://api.builder.io",
          publicKeyConfigured: true,
          privateKeyConfigured: true,
        }),
      );

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
    });

    await flushAfterPaint();

    expect(container.textContent).toContain("not-configured");

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    const attemptId = popupAttemptId(popup);
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent("message", {
          origin:
            "https://940ebc5a83164aa6a37dde445e494f3a-fluid-crack-ctnhvsyb.builderio.xyz",
          data: { type: "builder-connect-success", attemptId },
        }),
      );
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).toContain("configured");
  });

  it("ignores a success message from another connect attempt", async () => {
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);
    vi.mocked(fetch)
      .mockResolvedValueOnce(jsonResponse({ configured: false }))
      .mockResolvedValueOnce(jsonResponse({ configured: false }));

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
      await Promise.resolve();
    });

    await flushAfterPaint();

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: "https://agent-workspace.builder.io",
          data: {
            type: "builder-connect-success",
            attemptId: "stale-attempt",
          },
        }),
      );
      await Promise.resolve();
    });

    expect(container.textContent).toContain("not-configured connecting");
  });

  it("keeps polling when callback confirmation status is unknown", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-14T12:00:00.000Z"));
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);
    vi.mocked(fetch)
      .mockResolvedValueOnce(jsonResponse({ configured: false }))
      .mockResolvedValueOnce(jsonResponse({ configured: false }))
      .mockResolvedValue(new Response("unavailable", { status: 503 }));

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    await act(async () => {
      const attemptId = popupAttemptId(popup);
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: "https://agent-workspace.builder.io",
          data: { type: "builder-connect-success", attemptId },
        }),
      );
      await vi.advanceTimersByTimeAsync(5000);
    });

    expect(container.textContent).toContain("not-configured connecting");
    expect(container.textContent).not.toContain(
      "Couldn't start Builder.io setup",
    );
  });

  it("backs off Builder status polling after failed reads", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-14T12:00:00.000Z"));
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          ...connectedBuilderStatus,
          configured: false,
          connectUrl: signedConnectUrl,
        }),
      )
      .mockResolvedValue(new Response("unavailable", { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
    });
    await act(async () => vi.advanceTimersByTimeAsync(300));
    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });
    await act(async () => popup.fireLoad());

    await act(async () => vi.advanceTimersByTimeAsync(2000));
    expect(fetchMock).toHaveBeenCalledTimes(3);
    await act(async () => vi.advanceTimersByTimeAsync(3999));
    expect(fetchMock).toHaveBeenCalledTimes(3);
    await act(async () => vi.advanceTimersByTimeAsync(1));
    expect(fetchMock).toHaveBeenCalledTimes(4);
    await act(async () => vi.advanceTimersByTimeAsync(7999));
    expect(fetchMock).toHaveBeenCalledTimes(4);
    await act(async () => vi.advanceTimersByTimeAsync(1));
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  it("ignores duplicate callback success messages", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-14T12:00:00.000Z"));
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);
    vi.mocked(fetch)
      .mockResolvedValueOnce(jsonResponse({ configured: false }))
      .mockResolvedValueOnce(jsonResponse({ configured: false }))
      .mockResolvedValueOnce(jsonResponse(connectedBuilderStatus))
      .mockResolvedValueOnce(jsonResponse({ configured: false }));

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    await act(async () => {
      const attemptId = popupAttemptId(popup);
      const message = new MessageEvent("message", {
        origin: "https://agent-workspace.builder.io",
        data: { type: "builder-connect-success", attemptId },
      });
      window.dispatchEvent(message);
      window.dispatchEvent(message);
      await vi.advanceTimersByTimeAsync(5000);
    });

    expect(container.textContent).toContain("configured idle resolved");
    expect(container.textContent).not.toContain(
      "Couldn't start Builder.io setup",
    );
  });

  it("keeps polling when the callback status remains not configured", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-14T12:00:00.000Z"));
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);
    vi.mocked(fetch).mockImplementation(async () =>
      jsonResponse({
        configured: false,
        envManaged: false,
        builderEnabled: true,
        orgName: null,
        connectUrl:
          "http://localhost:3000/_agent-native/builder/connect?_an_connect=signed",
        appHost: "https://builder.io",
        apiHost: "https://api.builder.io",
        publicKeyConfigured: false,
        privateKeyConfigured: false,
      }),
    );

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).toContain("not-configured connecting");

    await act(async () => {
      const attemptId = popupAttemptId(popup);
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: "https://agent-workspace.builder.io",
          data: { type: "builder-connect-success", attemptId },
        }),
      );
      await vi.advanceTimersByTimeAsync(5000);
    });

    expect(container.textContent).toContain("not-configured connecting");
    expect(container.textContent).not.toContain(
      "Couldn't start Builder.io setup",
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5 * 60 * 1000);
    });

    expect(container.textContent).toContain("not-configured idle");
    expect(container.textContent).toContain("Didn't hear back from Builder");
    expect(
      container.querySelector('[data-testid="error-kind"]')?.textContent,
    ).toBe("connection");
  });

  it("clears a stale status-read error after a readable incomplete callback status", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-14T12:00:00.000Z"));
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);
    const incompleteStatus = {
      ...connectedBuilderStatus,
      configured: false,
      orgName: null,
    };
    vi.mocked(fetch)
      .mockResolvedValueOnce(jsonResponse(incompleteStatus))
      .mockResolvedValueOnce(jsonResponse(incompleteStatus))
      .mockRejectedValueOnce(new Error("poll status unavailable"))
      .mockImplementation(async () => jsonResponse(incompleteStatus));

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });

    expect(
      container.querySelector('[data-testid="error-kind"]')?.textContent,
    ).toBe("status-read");
    expect(container.textContent).toContain(
      "Connection status is unavailable. Retry to check again.",
    );

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: "https://agent-workspace.builder.io",
          data: {
            type: "builder-connect-success",
            attemptId: popupAttemptId(popup),
          },
        }),
      );
      await vi.advanceTimersByTimeAsync(5000);
    });

    expect(container.textContent).toContain(
      "not-configured connecting resolved",
    );
    expect(
      container.querySelector('[data-testid="status-unavailable"]')
        ?.textContent,
    ).toBe("available");
    expect(
      container.querySelector('[data-testid="terminal-error"]')?.textContent,
    ).toBe("none");
    expect(
      container.querySelector('[data-testid="error-kind"]')?.textContent,
    ).toBe("");
    expect(container.textContent).not.toContain(
      "Connection status is unavailable. Retry to check again.",
    );
  });

  it("waits for a member's own grant instead of the org connection they already ride", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-14T12:00:00.000Z"));
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);
    const memberRidingOrg = {
      ...connectedBuilderStatus,
      credentialSource: "org",
      grants: { org: { connectedAt: 1_000, needsReconnect: false } },
      effective: "org",
      canConnect: { org: false, personal: true },
    };
    vi.mocked(fetch).mockImplementation(async () =>
      jsonResponse(memberRidingOrg),
    );

    await act(async () => {
      root.render(<BuilderConnectProbe startScope="personal" />);
      await Promise.resolve();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(new URL(popup.location.href).searchParams.get("scope")).toBe(
      "personal",
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(4_500);
    });
    // Configured through the org grant, but the personal connect is still
    // running until the member's own grant lands.
    expect(container.textContent).toContain("configured connecting");

    vi.mocked(fetch).mockImplementation(async () =>
      jsonResponse({
        ...memberRidingOrg,
        credentialSource: "user",
        effective: "personal",
        grants: {
          ...memberRidingOrg.grants,
          personal: {
            connectedAt: 2_000,
            needsReconnect: false,
            restricted: false,
          },
        },
      }),
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_500);
    });
    expect(container.textContent).toContain("configured idle");
  });

  it("keeps polling briefly after the popup closes in case status confirmation is slow", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-14T12:00:00.000Z"));
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);
    vi.mocked(fetch).mockImplementation(async () =>
      jsonResponse({
        configured: false,
        envManaged: false,
        builderEnabled: true,
        orgName: null,
        connectUrl:
          "http://localhost:3000/_agent-native/builder/connect?_an_connect=signed",
        appHost: "https://builder.io",
        apiHost: "https://api.builder.io",
        publicKeyConfigured: false,
        privateKeyConfigured: false,
      }),
    );

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).toContain("not-configured connecting");

    (popup as unknown as { closed: boolean }).closed = true;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(8000);
    });

    expect(container.textContent).toContain("not-configured connecting");
    expect(container.textContent).not.toContain("couldn't confirm");
  });

  it("resets the button after the popup closes without ever confirming credentials", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-14T12:00:00.000Z"));
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);
    vi.mocked(fetch).mockImplementation(async () =>
      jsonResponse({
        configured: false,
        envManaged: false,
        builderEnabled: true,
        orgName: null,
        connectUrl:
          "http://localhost:3000/_agent-native/builder/connect?_an_connect=signed",
        appHost: "https://builder.io",
        apiHost: "https://api.builder.io",
        publicKeyConfigured: false,
        privateKeyConfigured: false,
      }),
    );

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
    });

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).toContain("not-configured connecting");

    (popup as unknown as { closed: boolean }).closed = true;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(26_000);
    });

    expect(container.textContent).toContain("not-configured idle");
    expect(container.textContent).toContain(
      "Builder.io setup didn't finish. Try again, or use your own keys.",
    );

    const button = container.querySelector("button");
    expect(button?.disabled).toBe(false);

    openSpy.mockClear();
    await act(async () => {
      button?.click();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(openSpy).toHaveBeenCalled();
  });

  it("resets after the browser OAuth popup closes", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-14T12:00:00.000Z"));
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).toContain("not-configured connecting");
    expect(openSpy).toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(8000);
    });
    expect(container.textContent).toContain("not-configured connecting");

    (popup as unknown as { closed: boolean }).closed = true;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(24_000);
    });

    expect(container.textContent).toContain("not-configured idle");
    expect(container.textContent).toContain(
      "Builder.io setup didn't finish. Try again, or use your own keys.",
    );
  });

  it("keeps a delayed browser OAuth success when its popup closes itself", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-14T12:00:00.000Z"));
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);

    let connectStartedAt = Date.now();
    vi.mocked(fetch).mockImplementation(async () => {
      const configured = Date.now() - connectStartedAt >= 45_000;
      return jsonResponse(
        configured
          ? connectedBuilderStatus
          : {
              configured: false,
              envManaged: false,
              builderEnabled: true,
              orgName: null,
              connectUrl: signedConnectUrl,
              appHost: "https://builder.io",
              apiHost: "https://api.builder.io",
              publicKeyConfigured: false,
              privateKeyConfigured: false,
            },
      );
    });

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    await act(async () => {
      connectStartedAt = Date.now();
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
      await vi.advanceTimersByTimeAsync(300);
    });

    const attemptId = new URL(popup.location.href).searchParams.get(
      "_an_connect_attempt",
    );
    expect(attemptId).toBeTruthy();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(20_000);
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: "https://agent-workspace.builder.io",
          data: { type: "builder-connect-success", attemptId },
        }),
      );
      (popup as unknown as { closed: boolean }).closed = true;
      await vi.advanceTimersByTimeAsync(26_000);
    });

    expect(container.textContent).toContain("configured idle resolved");
    expect(container.textContent).not.toContain(
      "Builder.io setup didn't finish. Try again, or use your own keys.",
    );
  });

  it("refreshes status but keeps waiting when browser focus returns", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-14T12:00:00.000Z"));
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);
    const fetchMock = vi.mocked(fetch);

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).toContain("not-configured connecting");
    const fetchCountBeforeReturn = fetchMock.mock.calls.length;

    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      await vi.advanceTimersByTimeAsync(26_000);
    });

    expect(fetchMock.mock.calls.length).toBeGreaterThan(fetchCountBeforeReturn);
    expect(container.textContent).toContain("not-configured connecting");
    expect(container.textContent).not.toContain("Didn't finish connecting");

    (popup as unknown as { closed: boolean }).closed = true;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_000);
      container
        .querySelector<HTMLButtonElement>("[data-testid='cancel-connect']")
        ?.click();
    });
    expect(container.textContent).toContain("not-configured idle");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(24_000);
    });

    expect(container.textContent).toContain("not-configured idle");
    expect(container.textContent).not.toContain(
      "Builder.io setup didn't finish. Try again, or use your own keys.",
    );
  });

  it("resolves a pending initial status after a blocked popup", async () => {
    vi.useFakeTimers();
    let resolveStatus: ((status: BuilderStatus) => void) | undefined;
    const transport: BuilderConnectTransport = {
      readStatus: () =>
        new Promise((resolve) => {
          resolveStatus = resolve;
        }),
      activateAccount: vi.fn(),
    };
    await act(async () => {
      root.render(<BuilderConnectProbe transport={transport} />);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(resolveStatus).toBeDefined();
    await act(async () => {
      container.querySelector("button")?.click();
    });
    expect(container.textContent).toContain("Allow popups");
    await act(async () => {
      resolveStatus?.({ ...connectedBuilderStatus, configured: false });
      await Promise.resolve();
    });
    expect(container.textContent).toContain("not-configured idle resolved");
    expect(container.textContent).toContain("Allow popups");
  });

  it("reports a timed-out normal poll as unavailable", async () => {
    vi.useFakeTimers();
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);
    let stall = false;
    const disconnected = { ...connectedBuilderStatus, configured: false };
    const transport: BuilderConnectTransport = {
      readStatus: ({ signal }) =>
        stall
          ? new Promise((_resolve, reject) =>
              signal?.addEventListener("abort", () =>
                reject(new Error("timeout")),
              ),
            )
          : Promise.resolve(disconnected),
      activateAccount: vi.fn(),
    };
    await act(async () => {
      root.render(<BuilderConnectProbe transport={transport} />);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
    });
    stall = true;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(12_000);
    });
    expect(
      container.querySelector("[data-testid='status-unavailable']")
        ?.textContent,
    ).toBe("unavailable");
  });

  it("restarts reconciliation when an earlier poll is stuck", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-14T12:00:00.000Z"));
    openSpy.mockReturnValue(createPopupStub());
    let stall = false;
    let connected = false;
    let stalledSignal: AbortSignal | undefined;
    let release: ((status: BuilderStatus) => void) | undefined;
    let disconnected: BuilderStatus = {
      ...connectedBuilderStatus,
      configured: false,
    };
    const readStatus: BuilderConnectTransport["readStatus"] = async ({
      signal,
    }) => {
      if (stall) {
        stall = false;
        stalledSignal = signal;
        return new Promise<BuilderStatus>((resolve) => {
          release = resolve;
        });
      }
      return connected ? connectedBuilderStatus : disconnected;
    };
    const transport: BuilderConnectTransport = {
      readStatus,
      activateAccount: vi.fn(),
    };
    await act(async () => {
      root.render(<BuilderConnectProbe transport={transport} />);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    const startedAt = Date.now();
    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });
    stall = true;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_000);
    });
    expect(release).toBeDefined();
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-testid='cancel-connect']")
        ?.click();
    });
    expect(stalledSignal?.aborted).toBe(true);
    await act(async () => {
      vi.setSystemTime(startedAt);
      container.querySelector("button")?.click();
      await Promise.resolve();
    });
    await act(async () => {
      release?.(connectedBuilderStatus);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(container.textContent).toContain("not-configured connecting");
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-testid='cancel-connect']")
        ?.click();
    });
    disconnected = {
      ...disconnected,
      connectError: {
        code: "account_exists",
        message: "Already exists",
        at: Date.now(),
      },
    };
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      await Promise.resolve();
      await vi.advanceTimersByTimeAsync(50_000);
    });
    expect(container.textContent).toContain(
      "not-configured idle resolved no-account-exists",
    );
    connected = true;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_000);
    });
    expect(container.textContent).toContain("configured idle resolved");
  });

  it("keeps a real success during the explicit cancel grace window", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-14T12:00:00.000Z"));
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);

    const startedAt = Date.now();
    const configuredAfterMs = 34_200;
    vi.mocked(fetch).mockImplementation(async () => {
      const isConfigured = Date.now() - startedAt >= configuredAfterMs;
      return jsonResponse(
        isConfigured
          ? connectedBuilderStatus
          : {
              configured: false,
              envManaged: false,
              builderEnabled: true,
              orgName: null,
              connectUrl: signedConnectUrl,
              appHost: "https://builder.io",
              apiHost: "https://api.builder.io",
              publicKeyConfigured: false,
              privateKeyConfigured: false,
            },
      );
    });

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
    });

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).toContain("not-configured connecting");

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-testid='cancel-connect']")
        ?.click();
    });
    expect(popup.close).toHaveBeenCalledOnce();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });

    await act(async () => {
      const attemptId = popupAttemptId(popup);
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: "https://agent-workspace.builder.io",
          data: { type: "builder-connect-success", attemptId },
        }),
      );
      await vi.advanceTimersByTimeAsync(6000);
    });

    expect(container.textContent).toContain("configured idle resolved");
    expect(container.textContent).not.toContain("Didn't finish connecting");
  });

  it("bounds cancellation after success confirmation retries exhaust", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-14T12:00:00.000Z"));
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);
    vi.mocked(fetch).mockImplementation(async () =>
      jsonResponse({
        configured: false,
        envManaged: false,
        builderEnabled: true,
        orgName: null,
        connectUrl: signedConnectUrl,
        appHost: "https://builder.io",
        apiHost: "https://api.builder.io",
        publicKeyConfigured: false,
        privateKeyConfigured: false,
      }),
    );

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
    });
    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    await act(async () => {
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: "https://agent-workspace.builder.io",
          data: {
            type: "builder-connect-success",
            attemptId: popupAttemptId(popup),
          },
        }),
      );
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(container.textContent).toContain("not-configured connecting");
    const fetchMock = vi.mocked(fetch);
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-testid='cancel-connect']")
        ?.click();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(130_000);
    });
    const readsAtDeadline = fetchMock.mock.calls.length;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });
    expect(fetchMock.mock.calls.length).toBe(readsAtDeadline);
    expect(container.textContent).toContain("not-configured idle");
    expect(container.textContent).not.toContain(
      "Builder.io setup didn't finish. Try again, or use your own keys.",
    );
  });

  it("releases the cancellation grace while callback status confirmation is stalled", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-14T12:00:00.000Z"));
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);
    let stallNextStatus = false;
    let releaseStalledStatus: (() => void) | null = null;
    let callbackStatusSignal: AbortSignal | null = null;
    vi.mocked(fetch).mockImplementation((_input, init) => {
      if (stallNextStatus) {
        stallNextStatus = false;
        callbackStatusSignal = init?.signal ?? null;
        return new Promise<Response>((resolve) => {
          releaseStalledStatus = () =>
            resolve(
              jsonResponse({
                configured: false,
                envManaged: false,
                builderEnabled: true,
                orgName: null,
                connectUrl: signedConnectUrl,
                appHost: "https://builder.io",
                apiHost: "https://api.builder.io",
                publicKeyConfigured: false,
                privateKeyConfigured: false,
              }),
            );
        });
      }
      return Promise.resolve(
        jsonResponse({
          configured: false,
          envManaged: false,
          builderEnabled: true,
          orgName: null,
          connectUrl: signedConnectUrl,
          appHost: "https://builder.io",
          apiHost: "https://api.builder.io",
          publicKeyConfigured: false,
          privateKeyConfigured: false,
        }),
      );
    });

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
    });
    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });
    stallNextStatus = true;
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: "https://agent-workspace.builder.io",
          data: {
            type: "builder-connect-success",
            attemptId: popupAttemptId(popup),
          },
        }),
      );
      await Promise.resolve();
    });
    expect(callbackStatusSignal).not.toBeNull();

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-testid='cancel-connect']")
        ?.click();
      await Promise.resolve();
    });
    expect(callbackStatusSignal?.aborted).toBe(true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(22_000);
    });
    expect(container.textContent).toContain("not-configured idle");
    expect(container.textContent).not.toContain(
      "Builder.io setup didn't finish. Try again, or use your own keys.",
    );
    releaseStalledStatus?.();
  });

  it("opens the signed Builder connect URL from an embedded desktop webview when Electron returns null", async () => {
    setUserAgent("Mozilla/5.0 Electron/41.2.2 AgentNativeDesktop/0.1.7");

    await act(async () => {
      root.render(<BuilderConnectProbe />);
    });

    await flushAfterPaint();

    await act(async () => {
      container.querySelector("button")?.click();
    });

    const openedUrl = String(openSpy.mock.calls[0]?.[0]);
    expect(withoutConnectAttempt(openedUrl)).toBe(
      expectedConnectUrl(signedConnectUrl),
    );
    expect(new URL(openedUrl).searchParams.get("_an_connect_attempt")).toMatch(
      /^[0-9a-f-]{36}$/,
    );
    expect(openSpy.mock.calls[0]?.slice(1)).toEqual([
      "_blank",
      "noopener,noreferrer",
    ]);
    expect(window.location.href).toBe("http://localhost:3000/settings");
    expect(container.textContent).toContain("not-configured connecting");
    expect(container.textContent).not.toContain("Popup blocked");
    expect(container.textContent).not.toContain(
      "Couldn't start Builder.io setup. Refresh this page and try again.",
    );
  });

  it("refreshes an expired Builder connect URL before opening from an embedded desktop webview", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-14T12:00:00.000Z"));
    setUserAgent("Mozilla/5.0 Electron/41.2.2 AgentNativeDesktop/0.1.7");
    vi.mocked(fetch).mockReset();
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        jsonResponse({
          configured: false,
          envManaged: false,
          builderEnabled: true,
          orgName: null,
          connectUrl: signedConnectUrl,
          appHost: "https://builder.io",
          apiHost: "https://api.builder.io",
          publicKeyConfigured: false,
          privateKeyConfigured: false,
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          configured: false,
          envManaged: false,
          builderEnabled: true,
          orgName: null,
          connectUrl: refreshedConnectUrl,
          appHost: "https://builder.io",
          apiHost: "https://api.builder.io",
          publicKeyConfigured: false,
          privateKeyConfigured: false,
        }),
      );

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
      await Promise.resolve();
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10 * 60_000);
    });

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    const openedUrl = String(openSpy.mock.calls[0]?.[0]);
    expect(withoutConnectAttempt(openedUrl)).toBe(
      expectedConnectUrl(refreshedConnectUrl),
    );
    expect(new URL(openedUrl).searchParams.get("_an_connect_attempt")).toMatch(
      /^[0-9a-f-]{36}$/,
    );
    expect(container.textContent).toContain("not-configured connecting");
  });

  it("cancels and polls an embedded desktop webview connect flow through window.agentNativeDesktop.oauth", async () => {
    setUserAgent("Mozilla/5.0 Electron/41.2.2 AgentNativeDesktop/0.1.7");
    let notifySystemBrowserReturned:
      | ((attemptId: string | null) => void)
      | null = null;
    const cancelPopup = vi.fn();
    Object.defineProperty(window, "agentNativeDesktop", {
      configurable: true,
      value: {
        oauth: {
          cancelPopup,
          onSystemBrowserReturned: (
            callback: (attemptId: string | null) => void,
          ) => {
            notifySystemBrowserReturned = callback;
            return () => {
              notifySystemBrowserReturned = null;
            };
          },
          onPopupClosed: () => () => {},
        },
      },
    });
    try {
      await act(async () => {
        root.render(<BuilderConnectProbe />);
      });
      await flushAfterPaint();

      await act(async () => {
        container.querySelector("button")?.click();
      });

      const openedUrl = String(openSpy.mock.calls[0]?.[0]);
      const attemptId = new URL(openedUrl).searchParams.get(
        "_an_connect_attempt",
      );
      expect(attemptId).toBeTruthy();
      expect(container.textContent).toContain("not-configured connecting");

      const fetchCountBeforeReturn = vi.mocked(fetch).mock.calls.length;
      await act(async () => {
        notifySystemBrowserReturned?.(attemptId);
        await Promise.resolve();
      });
      expect(vi.mocked(fetch).mock.calls.length).toBeGreaterThan(
        fetchCountBeforeReturn,
      );

      await act(async () => {
        container
          .querySelector<HTMLButtonElement>("[data-testid='cancel-connect']")
          ?.click();
      });
      expect(cancelPopup).toHaveBeenCalledWith(attemptId);
      expect(container.textContent).toContain("not-configured idle");
    } finally {
      delete (window as Window & { agentNativeDesktop?: unknown })
        .agentNativeDesktop;
    }
  });

  it("does not open a Builder popup from a desktop host flow when transport omits openConnectUrl", async () => {
    setUserAgent("Mozilla/5.0 Electron/41.2.2 AgentNativeDesktop/0.1.7");
    const transport: BuilderConnectTransport = {
      readStatus: vi.fn().mockResolvedValue({
        configured: false,
        envManaged: false,
        builderEnabled: true,
        orgName: null,
        connectUrl: signedConnectUrl,
        appHost: "https://builder.io",
        apiHost: "https://api.builder.io",
        publicKeyConfigured: false,
        privateKeyConfigured: false,
      }),
      activateAccount: vi
        .fn()
        .mockResolvedValue({ ok: false, code: "unused", message: null }),
    };

    await act(async () => {
      root.render(<BuilderConnectProbe transport={transport} />);
    });

    await flushAfterPaint();

    await act(async () => {
      container.querySelector("button")?.click();
    });

    expect(openSpy).not.toHaveBeenCalled();
    expect(window.location.href).toBe("http://localhost:3000/settings");
    expect(container.textContent).toContain(
      "Couldn't start Builder.io setup. Refresh this page and try again.",
    );
  });

  it("does not open a Builder popup from the desktop host renderer when electronAPI is present without a transport", async () => {
    setUserAgent("Mozilla/5.0 Electron/41.2.2 AgentNativeDesktop/0.1.7");
    Object.defineProperty(window, "electronAPI", {
      configurable: true,
      value: {},
    });
    try {
      await act(async () => {
        root.render(<BuilderConnectProbe />);
      });

      await flushAfterPaint();

      await act(async () => {
        container.querySelector("button")?.click();
      });

      expect(openSpy).not.toHaveBeenCalled();
      expect(container.textContent).toContain(
        "Couldn't start Builder.io setup. Refresh this page and try again.",
      );
    } finally {
      delete (window as Window & { electronAPI?: unknown }).electronAPI;
    }
  });

  it("asks the MCP host to open Builder when an embedded chat sandbox blocks popups", async () => {
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    setEmbeddedWindow(true);
    vi.mocked(openMcpAppHostLink).mockResolvedValueOnce(true);
    vi.mocked(fetch).mockReset();
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        jsonResponse({
          configured: false,
          envManaged: false,
          builderEnabled: true,
          orgName: null,
          connectUrl:
            "http://localhost:3000/_agent-native/builder/connect?_an_connect=signed",
          appHost: "https://builder.io",
          apiHost: "https://api.builder.io",
          publicKeyConfigured: false,
          privateKeyConfigured: false,
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          configured: false,
          envManaged: false,
          builderEnabled: true,
          orgName: null,
          connectUrl:
            "http://localhost:3000/_agent-native/builder/connect?_an_connect=refreshed",
          appHost: "https://builder.io",
          apiHost: "https://api.builder.io",
          publicKeyConfigured: false,
          privateKeyConfigured: false,
        }),
      );

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
      await Promise.resolve();
    });

    await flushAfterPaint();

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(openSpy).toHaveBeenCalledWith(
      expect.stringContaining("/_agent-native/oauth/popup?"),
      "_blank",
      "width=600,height=700",
    );
    const hostUrl = String(vi.mocked(openMcpAppHostLink).mock.calls[0]?.[0]);
    expect(withoutConnectAttempt(hostUrl)).toBe(
      expectedConnectUrl(refreshedConnectUrl),
    );
    expect(new URL(hostUrl).searchParams.get("_an_connect_attempt")).toMatch(
      /^[0-9a-f-]{36}$/,
    );
    expect(container.textContent).toContain("not-configured connecting");
    expect(container.textContent).not.toContain("Allow popups");
  });

  it("keeps refreshed account state when the embedded host launch fails", async () => {
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    setEmbeddedWindow(true);
    vi.mocked(openMcpAppHostLink).mockReturnValueOnce(false);
    const accountExistsStatus = {
      configured: false,
      envManaged: false,
      builderEnabled: true,
      orgName: null,
      connectUrl: signedConnectUrl,
      appHost: "https://builder.io",
      apiHost: "https://api.builder.io",
      publicKeyConfigured: false,
      privateKeyConfigured: false,
      connectError: {
        message:
          "A Builder account already exists for this email. Log in to connect it.",
        code: "account_exists",
        at: Date.now(),
      },
    };
    const refreshedStatus = {
      ...accountExistsStatus,
      connectError: undefined,
    };
    vi.mocked(fetch).mockReset();
    vi.mocked(fetch)
      .mockResolvedValueOnce(jsonResponse(accountExistsStatus))
      .mockResolvedValueOnce(jsonResponse(refreshedStatus));

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
    });
    await flushAfterPaint();

    expect(
      container
        .querySelector('[data-testid="status"]')
        ?.textContent?.replace(/\s+/g, " ")
        .trim(),
    ).toBe("not-configured idle resolved account-exists");

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(openMcpAppHostLink).toHaveBeenCalledOnce();
    expect(
      container
        .querySelector('[data-testid="status"]')
        ?.textContent?.replace(/\s+/g, " ")
        .trim(),
    ).toBe("not-configured idle resolved no-account-exists");
  });

  it("ignores a failed embedded host launch after cancel and retry", async () => {
    vi.useFakeTimers();
    setEmbeddedWindow(true);
    let finishFirst: ((opened: boolean) => void) | undefined;
    vi.mocked(openMcpAppHostLink)
      .mockImplementationOnce(
        () =>
          new Promise<boolean>((resolve) => {
            finishFirst = resolve;
          }),
      )
      .mockResolvedValueOnce(true);
    const transport: BuilderConnectTransport = {
      readStatus: async () => ({
        ...connectedBuilderStatus,
        configured: false,
      }),
      activateAccount: vi.fn(),
    };
    await act(async () => {
      root.render(<BuilderConnectProbe transport={transport} />);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
    });
    expect(finishFirst).toBeDefined();
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-testid='cancel-connect']")
        ?.click();
    });
    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
    });
    expect(container.textContent).toContain("not-configured connecting");
    await act(async () => {
      finishFirst?.(false);
      await Promise.resolve();
    });
    expect(container.textContent).toContain("not-configured connecting");
    expect(
      container.querySelector("[data-testid='terminal-error']")?.textContent,
    ).toBe("none");
  });

  it("does not open the MCP host after cancelling a pending embedded startup", async () => {
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    setEmbeddedWindow(true);
    let releaseStartupStatus: ((response: Response) => void) | undefined;
    vi.mocked(fetch)
      .mockResolvedValueOnce(jsonResponse({ configured: false }))
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            releaseStartupStatus = resolve;
          }),
      );

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
    });
    await flushAfterPaint();

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
    });
    expect(releaseStartupStatus).toBeTypeOf("function");

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-testid='cancel-connect']")
        ?.click();
      releaseStartupStatus?.(jsonResponse({ configured: false }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(openMcpAppHostLink).not.toHaveBeenCalled();
  });

  it("does not continue a browser popup startup after cancel", async () => {
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);
    let releaseStartupStatus: ((response: Response) => void) | undefined;
    vi.mocked(fetch)
      .mockResolvedValueOnce(jsonResponse({ configured: false }))
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            releaseStartupStatus = resolve;
          }),
      );

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
    });
    await flushAfterPaint();

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
    });
    expect(releaseStartupStatus).toBeTypeOf("function");

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("[data-testid='cancel-connect']")
        ?.click();
      releaseStartupStatus?.(
        jsonResponse({ configured: false, connectUrl: signedConnectUrl }),
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(popup.close).toHaveBeenCalled();
    expect(popup.location.href).toBe("");
    expect(container.textContent).not.toContain(
      "Couldn't navigate the Builder popup",
    );
  });

  it("does not abort a reconnect popup because the old credential was rejected", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-14T12:00:00.000Z"));
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);
    const signedConnectUrl =
      "http://localhost:3000/_agent-native/builder/connect?_an_connect=signed";
    vi.mocked(fetch).mockImplementation(async () =>
      jsonResponse({
        configured: false,
        envManaged: true,
        builderEnabled: true,
        orgName: null,
        connectUrl: signedConnectUrl,
        appHost: "https://builder.io",
        apiHost: "https://api.builder.io",
        publicKeyConfigured: false,
        privateKeyConfigured: false,
        authError: {
          message: "Private key does not match spaceId",
          at: Date.now() - 60_000,
        },
      }),
    );

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    expect(container.textContent).toContain(
      "Private key does not match spaceId",
    );

    await act(async () => {
      container.querySelector("button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(openSpy).toHaveBeenCalledWith(
      "about:blank",
      "_blank",
      "width=600,height=700",
    );
    expect(withoutConnectAttempt(popup.location.href)).toBe(
      expectedConnectUrl(signedConnectUrl),
    );
    expect(container.textContent).toContain("not-configured connecting");
    expect(container.textContent).not.toContain(
      "Private key does not match spaceId",
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });

    expect(container.textContent).toContain("not-configured connecting");
    expect(container.textContent).not.toContain(
      "Private key does not match spaceId",
    );
  });

  it("ignores stale connect callback errors after starting a fresh reconnect", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-14T12:00:00.000Z"));
    setUserAgent("Mozilla/5.0 Chrome/140.0");
    const popup = createPopupStub();
    openSpy.mockReturnValue(popup);
    const signedConnectUrl =
      "http://localhost:3000/_agent-native/builder/connect?_an_connect=signed";
    vi.mocked(fetch).mockImplementation(async () =>
      jsonResponse({
        configured: false,
        envManaged: false,
        builderEnabled: true,
        orgName: null,
        connectUrl: signedConnectUrl,
        appHost: "https://builder.io",
        apiHost: "https://api.builder.io",
        publicKeyConfigured: false,
        privateKeyConfigured: false,
        connectError: {
          message: "No active connect flow found",
          at: Date.now() - 60_000,
        },
      }),
    );

    await act(async () => {
      root.render(<BuilderConnectProbe />);
      await Promise.resolve();
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    expect(container.textContent).toContain("No active connect flow found");

    await act(async () => {
      container.querySelector("button")?.click();
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });

    expect(container.textContent).toContain("not-configured connecting");
    expect(container.textContent).not.toContain("No active connect flow found");
  });
});

describe("isBuilderConnectComplete", () => {
  const org = { connectedAt: 1_000, needsReconnect: false };

  it("finishes an unscoped connect once anything is configured", () => {
    expect(isBuilderConnectComplete({ configured: true }, null)).toBe(true);
    expect(isBuilderConnectComplete({ configured: false }, null)).toBe(false);
    expect(
      isBuilderConnectComplete(
        { configured: false, anStudioLinked: true },
        null,
      ),
    ).toBe(true);
  });

  it("keeps an old credential from finishing a pending AN Studio link", () => {
    expect(
      isBuilderConnectComplete(
        { configured: true, anStudioLinkPending: true },
        null,
      ),
    ).toBe(false);
  });

  it("finishes a scoped connect only when that grant is newly saved", () => {
    const target = {
      scope: "org" as const,
      hadGrant: true,
      connectedAtAtStart: 1_000,
    };
    expect(
      isBuilderConnectComplete({ configured: true, grants: { org } }, target),
    ).toBe(false);
    expect(
      isBuilderConnectComplete(
        { configured: true, grants: { org: { ...org, connectedAt: 3_000 } } },
        target,
      ),
    ).toBe(true);
  });

  it("finishes a first connect as soon as the grant exists and is usable", () => {
    const target = {
      scope: "personal" as const,
      hadGrant: false,
      connectedAtAtStart: null,
    };
    const personal = { ...org, restricted: false };
    expect(
      isBuilderConnectComplete({ configured: true, grants: { org } }, target),
    ).toBe(false);
    expect(
      isBuilderConnectComplete(
        {
          configured: true,
          grants: { personal: { ...personal, needsReconnect: true } },
        },
        target,
      ),
    ).toBe(false);
    expect(
      isBuilderConnectComplete(
        { configured: true, grants: { personal } },
        target,
      ),
    ).toBe(true);
  });

  it("finishes a scoped account activation once its personal key pair lands", () => {
    const target = {
      scope: "personal" as const,
      hadGrant: false,
      connectedAtAtStart: null,
    };
    expect(
      isBuilderConnectComplete(
        {
          configured: true,
          grants: {
            org,
            personal: {
              connectedAt: 5_000,
              needsReconnect: false,
              restricted: false,
              kind: "keys",
            },
          },
        },
        target,
      ),
    ).toBe(true);
  });
});
