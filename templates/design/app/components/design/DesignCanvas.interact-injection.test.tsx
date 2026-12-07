// @vitest-environment happy-dom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const callActionMock = vi.hoisted(() => vi.fn());
const useActionQueryMock = vi.hoisted(() => vi.fn());

vi.mock("@agent-native/core/client/hooks", () => ({
  callAction: callActionMock,
  usePinchZoom: () => {},
  useActionQuery: useActionQueryMock,
}));

import { itemAt } from "@shared/item-at";

import { i18nCatalog } from "../../i18n";
import * as externalPreview from "./design-canvas/external-preview";
import { DesignCanvas } from "./DesignCanvas";

// What Edit injects into a markup screen. Interact carries none of it: the page
// runs as it would in a tab, plus the theme bridge and the links bridge.
const EDITOR_ONLY_MARKERS = [
  "data-agent-native-editor-chrome-bridge",
  "data-agent-native-hit-test-bridge",
  "data-agent-native-embedded-wheel-bridge",
  "data-agent-native-zoom-bridge",
  "data-agent-native-nav-bridge",
  "data-agent-native-tweak-bridge",
  "data-agent-native-shader-fill-preview-bridge",
  "data-agent-native-shader-runtime",
  "data-agent-native-source-provenance",
  "data-agent-native-editor-theme",
  "data-agent-native-content-size-bridge",
];

const PAGE = `<!doctype html><html><head><meta charset="utf-8"><title>Home</title></head><body><h1>Home</h1><a href="/pricing">Pricing</a></body></html>`;

let container: HTMLDivElement;
let root: Root;
const queryClient = new QueryClient();

beforeEach(() => {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal(
    "ResizeObserver",
    class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  const render = root.render.bind(root);
  root.render = (children) =>
    render(
      <QueryClientProvider client={queryClient}>
        <AgentNativeI18nProvider
          catalog={i18nCatalog}
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          {children}
        </AgentNativeI18nProvider>
      </QueryClientProvider>,
    );
  queryClient.clear();
  callActionMock.mockReset();
  useActionQueryMock.mockReset();
  useActionQueryMock.mockReturnValue({ data: undefined });
});

afterEach(async () => {
  await act(async () => root.unmount());
  queryClient.clear();
  container.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function canvas(props: {
  interactMode: boolean;
  reportRouteInInteract?: boolean;
  content?: string;
  sourceType?: "inline" | "localhost" | "fusion";
  embedded?: boolean;
  liveEditCapability?: string | null;
}) {
  const localhost = props.sourceType === "localhost";
  return (
    <DesignCanvas
      content={props.content ?? PAGE}
      contentKey="screen-home"
      screenId="screen-home"
      sourceType={props.sourceType}
      reportRouteInInteract={props.reportRouteInInteract ?? false}
      bridgeUrl={localhost ? "http://127.0.0.1:7331" : undefined}
      connectionId={localhost ? "localhost_connection" : undefined}
      previewToken={localhost ? "preview-token" : undefined}
      liveEditCapability={
        localhost && props.liveEditCapability !== null
          ? (props.liveEditCapability ?? "live-edit-capability")
          : undefined
      }
      registerRuntimeBridge
      embeddedFrame={
        props.embedded
          ? {
              viewportWidth: 390,
              viewportHeight: 844,
              displayWidth: 390,
              displayHeight: 844,
            }
          : undefined
      }
      zoom={100}
      deviceFrame="none"
      editMode={!props.interactMode}
      interactMode={props.interactMode}
      onElementSelect={() => {}}
      onElementHover={() => {}}
      tweakValues={{}}
    />
  );
}

function previewIframe(): HTMLIFrameElement | null {
  return container.querySelector<HTMLIFrameElement>(
    "iframe[data-design-preview-iframe]",
  );
}

function scriptMarkers(html: string): string[] {
  return html.match(/<script(?=[\s>])[^>]*>/gi) ?? [];
}

describe("DesignCanvas in Interact: a markup screen", () => {
  it("carries the theme, links, tweaks and capture bridges, and no editor bridge", async () => {
    await act(async () => root.render(canvas({ interactMode: true })));

    const srcdoc = previewIframe()?.getAttribute("srcdoc") ?? "";
    expect(srcdoc).toContain("<h1>Home</h1>");
    expect(srcdoc).toContain("data-agent-native-preview-theme-bridge");
    expect(srcdoc).toContain("data-agent-native-interact-links-bridge");
    for (const marker of EDITOR_ONLY_MARKERS) {
      expect(srcdoc, marker).not.toContain(marker);
    }
    expect(
      scriptMarkers(srcdoc).filter((tag) => tag.includes("-bridge")),
    ).toEqual([
      "<script data-agent-native-preview-theme-bridge>",
      "<script data-agent-native-interact-links-bridge>",
      "<script data-agent-native-interact-tweaks-bridge>",
      "<script data-agent-native-interact-capture-bridge>",
    ]);
  });

  it("carries no editor bridge in an embedded frame either, where the overview hosts it", async () => {
    await act(async () =>
      root.render(canvas({ interactMode: true, embedded: true })),
    );

    const srcdoc = previewIframe()?.getAttribute("srcdoc") ?? "";
    expect(srcdoc).toContain("data-agent-native-interact-links-bridge");
    for (const marker of EDITOR_ONLY_MARKERS) {
      expect(srcdoc, marker).not.toContain(marker);
    }
  });

  it("leaves Edit with every editor bridge, including the ones Interact drops", async () => {
    await act(async () => root.render(canvas({ interactMode: false })));

    const srcdoc = previewIframe()?.getAttribute("srcdoc") ?? "";
    for (const marker of EDITOR_ONLY_MARKERS.filter(
      (marker) => marker !== "data-agent-native-content-size-bridge",
    )) {
      expect(srcdoc, marker).toContain(marker);
    }
    expect(srcdoc).toContain("data-agent-native-preview-theme-bridge");
  });

  it("loads a fresh document when the mode changes, so no editor bridge outlives Edit", async () => {
    await act(async () => root.render(canvas({ interactMode: false })));
    const edit = previewIframe();
    expect(edit?.getAttribute("srcdoc")).toContain(
      "data-agent-native-editor-chrome-bridge",
    );

    await act(async () => root.render(canvas({ interactMode: true })));
    const interact = previewIframe();
    expect(interact).not.toBe(edit);
    expect(interact?.getAttribute("srcdoc")).not.toContain(
      "data-agent-native-editor-chrome-bridge",
    );

    await act(async () => root.render(canvas({ interactMode: false })));
    expect(previewIframe()?.getAttribute("srcdoc")).toContain(
      "data-agent-native-editor-chrome-bridge",
    );
  });

  it("builds Edit's document for Edit when the canvas first opened in Interact", async () => {
    await act(async () => root.render(canvas({ interactMode: true })));
    await act(async () => root.render(canvas({ interactMode: false })));

    const srcdoc = previewIframe()?.getAttribute("srcdoc") ?? "";
    expect(srcdoc).toMatch(/var interactionMode = false;/);
    expect(srcdoc).toMatch(/var editingSafetyEnabled = true;/);
  });
});

describe("DesignCanvas when the mode swaps a markup document", () => {
  const replacedFrame = () =>
    container.querySelector<HTMLIFrameElement>(
      "iframe[data-design-preview-replaced]",
    );
  const dispatchEvent = HTMLIFrameElement.prototype.dispatchEvent;

  // The test decides when a frame has loaded, so the document's own load
  // events are held back.
  beforeEach(() => {
    vi.spyOn(HTMLIFrameElement.prototype, "dispatchEvent").mockImplementation(
      function (this: HTMLIFrameElement, event: Event) {
        return event.type === "load" || dispatchEvent.call(this, event);
      },
    );
  });

  it("keeps the document being replaced underneath, untouched, until the new one has loaded", async () => {
    await act(async () => root.render(canvas({ interactMode: false })));
    const edit = previewIframe()!;
    const editDocument = edit.getAttribute("srcdoc");

    await act(async () => root.render(canvas({ interactMode: true })));
    const interact = previewIframe()!;

    expect(interact).not.toBe(edit);
    expect(replacedFrame()).toBe(edit);
    expect(replacedFrame()?.getAttribute("srcdoc")).toBe(editDocument);
    expect(
      replacedFrame()!.compareDocumentPosition(interact) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(replacedFrame()?.hasAttribute("data-design-preview-iframe")).toBe(
      false,
    );
    expect(replacedFrame()?.getAttribute("aria-hidden")).toBe("true");

    vi.mocked(HTMLIFrameElement.prototype.dispatchEvent).mockRestore();
    await act(async () => {
      interact.dispatchEvent(new Event("load"));
    });
    await vi.waitFor(() => expect(replacedFrame()).toBeNull());
    expect(previewIframe()).toBe(interact);
  });

  it("lets go of the replaced document when the new one never reports loading", async () => {
    vi.useFakeTimers();
    try {
      await act(async () => root.render(canvas({ interactMode: false })));
      await act(async () => root.render(canvas({ interactMode: true })));
      expect(replacedFrame()).not.toBeNull();

      await act(async () => {
        vi.advanceTimersByTime(2100);
      });

      expect(replacedFrame()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps nothing underneath when the content changes and the mode does not", async () => {
    await act(async () =>
      root.render(canvas({ interactMode: false, content: PAGE })),
    );
    await act(async () =>
      root.render(
        canvas({
          interactMode: false,
          content: PAGE.replace("Home", "Home, edited"),
        }),
      ),
    );

    expect(replacedFrame()).toBeNull();
  });
});

describe("DesignCanvas in Edit: the bridge that forwards a pinch", () => {
  async function installedBridgeScript(embedded: boolean) {
    await act(async () =>
      root.render(
        canvas({
          interactMode: false,
          content: "http://127.0.0.1:1/app",
          embedded,
        }),
      ),
    );
    const iframe = previewIframe();
    const frameWindow = iframe?.contentWindow;
    if (!iframe || !frameWindow) throw new Error("Expected the preview frame");
    const post = vi.spyOn(frameWindow, "postMessage");
    await act(async () => {
      iframe.dispatchEvent(new Event("load"));
    });
    const install = post.mock.calls.find(
      ([message]) =>
        (message as { type?: string } | null)?.type ===
        "agentNative.installBridge",
    );
    return String((install?.[0] as { script?: string } | undefined)?.script);
  }

  it("leaves a markup screen on the overview to its gesture bridge", async () => {
    await act(async () =>
      root.render(canvas({ interactMode: false, embedded: true })),
    );
    const srcdoc = previewIframe()?.getAttribute("srcdoc") ?? "";
    expect(srcdoc).toContain("embedded-canvas-wheel");
    expect(srcdoc).not.toContain("pinch-zoom-wheel");
  });

  it("gives a running app the same bridge on the overview as on its own, so Full view can take it over", async () => {
    const onOverview = await installedBridgeScript(true);
    const onItsOwn = await installedBridgeScript(false);
    expect(onOverview).toContain("pinch-zoom-wheel");
    expect(onOverview).toBe(onItsOwn);
  });
});

describe("DesignCanvas in Interact: a screen served from a URL", () => {
  function stubBridgeFetch() {
    vi.spyOn(
      externalPreview,
      "getLocalNetworkAccessPermissionState",
    ).mockResolvedValue("granted");
    const fetchMock = vi.fn(
      async (_input: RequestInfo | URL, _init?: RequestInit) =>
        new Response(JSON.stringify({ bridgeInstanceId: "bridge-instance" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  function registeredScripts(fetchMock: ReturnType<typeof stubBridgeFetch>) {
    return fetchMock.mock.calls
      .filter(([input]) => String(input).endsWith("/live-edit-bridge"))
      .map(([, init]) => {
        const body = JSON.parse(String(init?.body)) as {
          script: string;
          bridgeKey: string;
        };
        return body;
      });
  }

  const localhost = (interactMode: boolean, liveEditCapability?: null) =>
    canvas({
      interactMode,
      sourceType: "localhost",
      content: "http://localhost:5173/account",
      ...(liveEditCapability === null ? { liveEditCapability } : {}),
    });

  it("loads a running app through the bridge with only the passive capture bridge", async () => {
    const fetchMock = stubBridgeFetch();

    await act(async () => root.render(localhost(true)));

    await vi.waitFor(() => {
      expect(previewIframe()?.getAttribute("src")).toContain("/live-edit?");
    });
    expect(previewIframe()?.hasAttribute("srcdoc")).toBe(false);
    const registrations = registeredScripts(fetchMock);
    expect(registrations).toHaveLength(1);
    const registration = itemAt(registrations, 0);
    if (!registration) throw new Error("Expected one bridge registration");
    expect(scriptMarkers(registration.script).map((tag) => tag.trim())).toEqual(
      ["<script data-agent-native-interact-capture-bridge>"],
    );
    for (const marker of EDITOR_ONLY_MARKERS) {
      expect(registration.script).not.toContain(marker);
    }
    expect(
      new URL(previewIframe()?.getAttribute("src") ?? "").searchParams.get(
        "bridgeKey",
      ),
    ).toBe(registration.bridgeKey);
  });

  it("routes a running app through the editor bridge in Edit", async () => {
    const fetchMock = stubBridgeFetch();

    await act(async () => root.render(localhost(false)));

    await vi.waitFor(() => {
      expect(previewIframe()?.getAttribute("src")).toContain("/live-edit?");
    });
    expect(registeredScripts(fetchMock)[0]?.script).toContain(
      "data-agent-native-editor-chrome-bridge",
    );
  });

  it("swaps Edit's bridge for the capture bridge when Interact opens on a screen Edit had bridged", async () => {
    const fetchMock = stubBridgeFetch();

    await act(async () => root.render(localhost(false)));
    await vi.waitFor(() => {
      expect(previewIframe()?.getAttribute("src")).toContain("/live-edit?");
    });
    const editSrc = previewIframe()?.getAttribute("src");

    await act(async () => root.render(localhost(true)));
    await vi.waitFor(() => {
      const src = previewIframe()?.getAttribute("src") ?? "";
      expect(src).toContain("/live-edit?");
      expect(src).not.toBe(editSrc);
    });
    const registrations = registeredScripts(fetchMock);
    const edit = itemAt(registrations, 0);
    const interact = itemAt(registrations, -1);
    expect(edit?.bridgeKey).not.toBe(interact?.bridgeKey);
    expect(interact?.script).not.toContain(
      "data-agent-native-editor-chrome-bridge",
    );
    expect(interact?.script).toContain(
      "data-agent-native-interact-capture-bridge",
    );
  });

  it("keeps a running app at its own address in Interact when this viewer cannot register a bridge", async () => {
    const fetchMock = stubBridgeFetch();

    await act(async () => root.render(localhost(true, null)));

    expect(previewIframe()?.getAttribute("src")).toBe(
      "http://localhost:5173/account",
    );
    expect(registeredScripts(fetchMock)).toEqual([]);
  });

  it("hands a Builder app's container only the capture bridge in Interact", async () => {
    await act(async () =>
      root.render(
        canvas({
          interactMode: true,
          sourceType: "fusion",
          content: "https://branch.builder.test/app",
        }),
      ),
    );
    const iframe = previewIframe();
    const target = iframe?.contentWindow;
    if (!iframe || !target) throw new Error("Expected the preview frame");
    const post = vi.spyOn(target, "postMessage");
    await act(async () => {
      iframe.dispatchEvent(new Event("load"));
    });
    const installs = post.mock.calls.filter(
      ([message]) =>
        (message as { type?: string } | null)?.type ===
        "agentNative.installBridge",
    );
    expect(installs).toHaveLength(1);
    const install = itemAt(installs, 0);
    if (!install) throw new Error("Expected a bridge install");
    const [message, targetOrigin] = install;
    expect(targetOrigin).toBe("https://branch.builder.test");
    const script = String((message as { script?: string }).script);
    expect(scriptMarkers(script).map((tag) => tag.trim())).toEqual([
      "<script data-agent-native-interact-capture-bridge>",
    ]);
    expect(script).not.toContain("data-agent-native-editor-chrome-bridge");
    expect(
      container.querySelector(".bg-surface-app\\/85"),
      "no blocking cover waits for an editor bridge Interact never installs",
    ).toBeNull();
  });

  it("adds the route and source bridges for a Builder app only when Studio asks for them", async () => {
    await act(async () =>
      root.render(
        canvas({
          interactMode: true,
          reportRouteInInteract: true,
          sourceType: "fusion",
          content: "https://branch.builder.test/app",
        }),
      ),
    );
    const iframe = previewIframe();
    const target = iframe?.contentWindow;
    if (!iframe || !target) throw new Error("Expected the preview frame");
    const post = vi.spyOn(target, "postMessage");
    await act(async () => {
      iframe.dispatchEvent(new Event("load"));
    });
    const install = post.mock.calls.find(
      ([message]) =>
        (message as { type?: string } | null)?.type ===
        "agentNative.installBridge",
    );
    const script = String((install?.[0] as { script?: string }).script);
    expect(scriptMarkers(script).map((tag) => tag.trim())).toEqual([
      "<script data-agent-native-live-route-bridge>",
      `<script data-agent-native-interact-source-bridge data-host-origin="${window.location.origin}">`,
      "<script data-agent-native-interact-capture-bridge>",
    ]);
  });

  it("does not hand the editor bridge to a page served from another origin", async () => {
    const url = "http://127.0.0.1:1/app";
    const installs = async (interactMode: boolean) => {
      await act(async () =>
        root.render(canvas({ interactMode, content: url })),
      );
      const iframe = previewIframe();
      const target = iframe?.contentWindow;
      expect(target).toBeTruthy();
      const post = vi.spyOn(target!, "postMessage");
      await act(async () => {
        iframe!.dispatchEvent(new Event("load"));
      });
      return post.mock.calls.filter(
        ([message]) =>
          (message as { type?: string } | null)?.type ===
          "agentNative.installBridge",
      );
    };

    expect(await installs(false)).toHaveLength(1);
    expect(await installs(true)).toEqual([]);
  });
});
