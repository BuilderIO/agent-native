// @vitest-environment happy-dom

import {
  buildCodeLayerProjection,
  buildCodeLayerTree,
} from "@shared/code-layer";
import {
  CAPTURE_MAX_DIMENSION_PX,
  INTERACT_CANCEL,
  INTERACT_CAPTURE,
  INTERACT_CAPTURE_RESULT,
  INTERACT_PICK,
  INTERACT_PING,
  INTERACT_READY,
  INTERACT_REVIEW_WATCH,
  INTERACT_SELECT,
} from "@shared/interact-capture";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  toastInfo: vi.fn(),
}));

vi.mock("@agent-native/core/client/hooks", () => ({
  useActionMutation: () => ({ mutateAsync: mocks.mutateAsync }),
  actionErrorMessage: (error: unknown) =>
    error instanceof Error ? error.message : undefined,
}));
vi.mock("@agent-native/core/client/launchdarkly", () => ({
  useLaunchDarklyFlag: () => false,
}));
vi.mock("@agent-native/toolkit/ui/base-ui/toast", async () => {
  const { sonnerShapedToast } =
    await import("@/test-support/sonner-shaped-toast");
  const recorded = (() => ({
    toast: {
      error: mocks.toastError,
      success: mocks.toastSuccess,
      info: mocks.toastInfo,
    },
  }))();
  return { toast: sonnerShapedToast(recorded.toast) };
});

import { useInteractCapture } from "./use-interact-capture";

type Controls = ReturnType<typeof useInteractCapture>;

const HTML = `<!doctype html><html><body><nav data-agent-native-node-id="nav" data-layer-name="Nav"><a data-agent-native-node-id="logo">Logo</a></nav></body></html>`;
const projection = buildCodeLayerProjection(HTML, {
  source: { kind: "design-file", fileId: "home", filename: "home.html" },
});
const model = {
  fileId: "home",
  projection,
  tree: buildCodeLayerTree(projection),
};
function must<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`no ${what}`);
  return value;
}

const layerIdFor = (stableId: string) =>
  must(
    projection.nodes.find(
      (node) => node.dataAttributes["data-agent-native-node-id"] === stableId,
    ),
    stableId,
  ).id;

const unmounts: Array<() => Promise<void>> = [];
afterEach(async () => {
  for (const unmount of unmounts.splice(0).reverse()) await unmount();
  document.body.innerHTML = "";
});
beforeEach(() => {
  vi.clearAllMocks();
  (
    window as unknown as {
      happyDOM: {
        settings: {
          fetch: {
            interceptor: {
              beforeAsyncRequest: () => Promise<Response>;
            } | null;
          };
        };
      };
    }
  ).happyDOM.settings.fetch.interceptor = {
    beforeAsyncRequest: async () =>
      new Response("<!doctype html><html><body></body></html>", {
        headers: { "content-type": "text/html" },
      }),
  };
});

function interactFrame(screenId = "home"): HTMLIFrameElement {
  const frame = document.createElement("iframe");
  frame.setAttribute("data-an-prototype-preview", "");
  frame.setAttribute("data-design-source-type", "inline");
  frame.setAttribute("data-screen-iframe-id", screenId);
  frame.setAttribute("srcdoc", "<p>page</p>");
  document.body.appendChild(frame);
  return frame;
}

const PROXY_ORIGIN = "http://127.0.0.1:7331";

async function runningAppFrame(
  sourceType: "localhost" | "fusion",
  screenId = "home",
): Promise<HTMLIFrameElement> {
  const frame = document.createElement("iframe");
  frame.setAttribute("data-an-prototype-preview", "");
  frame.setAttribute("data-design-source-type", sourceType);
  frame.setAttribute("data-screen-iframe-id", screenId);
  frame.setAttribute("src", `${PROXY_ORIGIN}/live-edit?bridgeKey=k`);
  const loaded = new Promise((resolve) =>
    frame.addEventListener("load", resolve, { once: true }),
  );
  document.body.appendChild(frame);
  await loaded;
  return frame;
}

function fromFrame(
  frame: HTMLIFrameElement | null,
  data: unknown,
  origin?: string,
) {
  window.dispatchEvent(
    new MessageEvent("message", {
      data,
      source: (frame?.contentWindow ?? null) as MessageEventSource | null,
      ...(origin !== undefined ? { origin } : {}),
    }),
  );
}

type RefreshFrame = {
  id: string;
  name: string;
  mode: "page" | "visible";
  route: string;
  buildRunning: boolean;
  buildBatchId?: string;
};

const pricingRefresh: RefreshFrame = {
  id: "home",
  name: "Home",
  mode: "page",
  route: "/pricing",
  buildRunning: true,
};

function capturePosted(post: { mock: { calls: unknown[][] } }) {
  return post.mock.calls.find(
    ([message]) => (message as { type?: string }).type === INTERACT_CAPTURE,
  ) as
    | [{ requestId: number; mode: string; inlineResources?: boolean }, string]
    | undefined;
}

async function mount(
  options: {
    sourceType?: string;
    content?: string;
    getFileModel?: (fileId: string) => typeof model | null;
    canComment?: boolean;
    commentsHidden?: boolean;
    refreshFrame?: RefreshFrame | null;
  } = {},
) {
  const selectLayer = vi.fn();
  const onRuntimeLayerSnapshot = vi.fn();
  const showComments = vi.fn();
  const showOnCanvas = vi.fn();
  const latest: { current: Controls | null } = { current: null };
  function Harness() {
    latest.current = useInteractCapture({
      t: (key, values) =>
        values ? `${key}:${Object.values(values).join("|")}` : key,
      designId: "design-1",
      interactActive: true,
      singleScreenView: true,
      activeScreen: {
        id: "home",
        ...(options.sourceType !== undefined
          ? { sourceType: options.sourceType }
          : {}),
        content: options.content ?? HTML,
      },
      canEditDesign: true,
      canComment: options.canComment ?? true,
      commentsHidden: options.commentsHidden ?? false,
      showComments,
      getFileModel:
        options.getFileModel ??
        ((fileId) => (fileId === "home" ? model : null)),
      selectLayer,
      setActiveFileId: vi.fn(),
      onRuntimeLayerSnapshot,
      showOnCanvas,
      refreshFrame: options.refreshFrame ?? null,
    });
    return null;
  }
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => root.render(<Harness />));
  unmounts.push(() =>
    act(async () => root.unmount()).then(() => host.remove()),
  );
  const rerender = (refreshFrame: RefreshFrame | null) => {
    options.refreshFrame = refreshFrame;
    return act(async () => root.render(<Harness />));
  };
  return {
    rerender,
    latest,
    selectLayer,
    onRuntimeLayerSnapshot,
    showComments,
    showOnCanvas,
  };
}

const RECT = { left: 10, top: 40, width: 100, height: 20 };

describe("useInteractCapture", () => {
  it("turns Select on in the screen's preview and feeds a pick into the selection", async () => {
    const frame = interactFrame();
    const post = vi.spyOn(
      must(frame.contentWindow, "frame window"),
      "postMessage",
    );
    const { latest, selectLayer } = await mount();

    await act(async () => must(latest.current, "controls").toggleSelect());
    expect(must(latest.current, "controls").selectActive).toBe(true);
    expect(post).toHaveBeenCalledWith(
      { type: INTERACT_SELECT, active: true },
      "*",
    );

    await act(async () =>
      fromFrame(frame, {
        type: INTERACT_PICK,
        chain: [
          { sourceId: "logo", selector: "a", tag: "a", rect: RECT },
          { sourceId: "nav", selector: "nav", tag: "nav", rect: RECT },
        ],
      }),
    );
    expect(selectLayer).toHaveBeenCalledWith(layerIdFor("logo"));
    expect(
      must(latest.current, "controls").pick?.steps.map((step) => step.layerId),
    ).toEqual([layerIdFor("nav"), layerIdFor("logo")]);

    await act(async () =>
      must(latest.current, "controls").selectPickStep(layerIdFor("nav")),
    );
    expect(selectLayer).toHaveBeenLastCalledWith(layerIdFor("nav"));
    expect(post).toHaveBeenCalledWith(
      { type: "agent-native:interact-mark", index: 1 },
      "*",
    );
  });

  it("ends Select on Escape before Interact's own Escape handler can leave Interact", async () => {
    interactFrame();
    const seenByInteract: boolean[] = [];
    const interactEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") seenByInteract.push(event.defaultPrevented);
    };
    window.addEventListener("keydown", interactEscape);
    try {
      const { latest } = await mount();
      await act(async () => must(latest.current, "controls").toggleSelect());
      await act(async () => {
        window.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", cancelable: true }),
        );
      });
      expect(must(latest.current, "controls").selectActive).toBe(false);
      expect(seenByInteract).toEqual([true]);
    } finally {
      window.removeEventListener("keydown", interactEscape);
    }
  });

  it("turns Comment on with C, never alongside Select, and Escape leaves it without leaving Interact", async () => {
    interactFrame();
    const seenByInteract: boolean[] = [];
    const interactEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") seenByInteract.push(event.defaultPrevented);
    };
    window.addEventListener("keydown", interactEscape);
    const press = (key: string) =>
      act(async () => {
        window.dispatchEvent(
          new KeyboardEvent("keydown", { key, cancelable: true }),
        );
      });
    try {
      const { latest } = await mount();
      await press("c");
      expect(must(latest.current, "controls").commentActive).toBe(true);

      await press("v");
      expect(must(latest.current, "controls").selectActive).toBe(true);
      expect(must(latest.current, "controls").commentActive).toBe(false);

      await press("C");
      expect(must(latest.current, "controls").commentActive).toBe(true);
      expect(must(latest.current, "controls").selectActive).toBe(false);

      await press("Escape");
      expect(must(latest.current, "controls").commentActive).toBe(false);
      expect(seenByInteract).toEqual([true]);
    } finally {
      window.removeEventListener("keydown", interactEscape);
    }
  });

  it("lets an open comment card take Escape first, and keeps Interact open meanwhile", async () => {
    interactFrame();
    const seenByInteract: boolean[] = [];
    const interactEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") seenByInteract.push(event.defaultPrevented);
    };
    window.addEventListener("keydown", interactEscape);
    const card = document.createElement("div");
    card.setAttribute("data-review-popover", "");
    document.body.appendChild(card);
    try {
      const { latest } = await mount();
      await act(async () => must(latest.current, "controls").toggleComment());
      await act(async () => {
        window.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", cancelable: true }),
        );
      });
      expect(must(latest.current, "controls").commentActive).toBe(true);
      expect(seenByInteract).toEqual([true]);
    } finally {
      card.remove();
      window.removeEventListener("keydown", interactEscape);
    }
  });

  it("keeps Comment off without comment access, and on a page without the bridge says why", async () => {
    interactFrame();
    const noAccess = await mount({ canComment: false });
    await act(async () =>
      must(noAccess.latest.current, "controls").toggleComment(),
    );
    expect(must(noAccess.latest.current, "controls").commentActive).toBe(false);

    await runningAppFrame("localhost", "app");
    const offline = await mount({ sourceType: "localhost" });
    await act(async () =>
      must(offline.latest.current, "controls").toggleComment(),
    );
    expect(must(offline.latest.current, "controls").commentActive).toBe(false);
    expect(must(offline.latest.current, "controls").commentPinsShown).toBe(
      false,
    );
    expect(mocks.toastError).toHaveBeenCalledWith(
      "designEditor.interactCapture.notLoaded",
    );
  });

  it("asks the page to report layout for pins only while they are shown", async () => {
    const frame = interactFrame();
    const post = vi.spyOn(
      must(frame.contentWindow, "frame window"),
      "postMessage",
    );
    const hidden = await mount({ commentsHidden: true });
    expect(must(hidden.latest.current, "controls").commentPinsShown).toBe(
      false,
    );
    await act(async () =>
      must(hidden.latest.current, "controls").toggleComment(),
    );
    expect(hidden.showComments).toHaveBeenCalledTimes(1);
    expect(must(hidden.latest.current, "controls").commentActive).toBe(true);
    expect(post).not.toHaveBeenCalledWith(
      { type: INTERACT_REVIEW_WATCH, active: true },
      "*",
    );
    for (const unmount of unmounts.splice(0).reverse()) await unmount();

    const shown = await mount();
    expect(must(shown.latest.current, "controls").commentPinsShown).toBe(true);
    expect(post).toHaveBeenCalledWith(
      { type: INTERACT_REVIEW_WATCH, active: true },
      "*",
    );
    for (const unmount of unmounts.splice(0).reverse()) await unmount();
    expect(post).toHaveBeenLastCalledWith(
      { type: INTERACT_REVIEW_WATCH, active: false },
      "*",
    );
  });

  it("ignores a pick from a window that is not an Interact preview", async () => {
    interactFrame();
    const stranger = document.createElement("iframe");
    document.body.appendChild(stranger);
    const { latest, selectLayer } = await mount();
    await act(async () => must(latest.current, "controls").toggleSelect());
    await act(async () =>
      fromFrame(stranger, {
        type: INTERACT_PICK,
        chain: [{ sourceId: "logo", selector: "a", tag: "a", rect: RECT }],
      }),
    );
    expect(selectLayer).not.toHaveBeenCalled();
    expect(must(latest.current, "controls").pick).toBeNull();
  });

  it("hands the page back on Escape, from the editor or from the page", async () => {
    const frame = interactFrame();
    const post = vi.spyOn(
      must(frame.contentWindow, "frame window"),
      "postMessage",
    );
    const { latest } = await mount();
    await act(async () => must(latest.current, "controls").toggleSelect());
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(must(latest.current, "controls").selectActive).toBe(false);
    expect(post).toHaveBeenLastCalledWith(
      { type: INTERACT_SELECT, active: false },
      "*",
    );

    await act(async () => must(latest.current, "controls").toggleSelect());
    await act(async () => fromFrame(frame, { type: INTERACT_CANCEL }));
    expect(must(latest.current, "controls").selectActive).toBe(false);
  });

  it.each([
    { name: "inline", sourceType: "inline", content: HTML, reason: null },
    {
      name: "localhost (not connected yet)",
      sourceType: "localhost",
      content: HTML,
      reason: "designEditor.interactCapture.notLoaded",
    },
    {
      name: "fusion (not connected yet)",
      sourceType: "fusion",
      content: HTML,
      reason: "designEditor.interactCapture.notLoaded",
    },
    {
      name: "url",
      sourceType: "inline",
      content: "https://example.com/page",
      reason: "designEditor.interactCapture.unsupportedUrlPage",
    },
  ])(
    "gives the disabled reason for $name screens, and null when Select and Capture work",
    async ({ sourceType, content, reason }) => {
      const { latest } = await mount({ sourceType, content });
      expect(must(latest.current, "controls").selectCaptureDisabledReason).toBe(
        reason,
      );
    },
  );

  it("keeps a running app's Select and Capture off until its bridge says it is there", async () => {
    const frame = await runningAppFrame("localhost");
    const post = vi.spyOn(
      must(frame.contentWindow, "frame window"),
      "postMessage",
    );
    const { latest } = await mount({ sourceType: "localhost" });
    expect(post).toHaveBeenCalledWith({ type: INTERACT_PING }, PROXY_ORIGIN);
    expect(must(latest.current, "controls").selectCaptureDisabledReason).toBe(
      "designEditor.interactCapture.notLoaded",
    );
    await act(async () => must(latest.current, "controls").toggleSelect());
    await act(async () => must(latest.current, "controls").capture("page"));
    expect(must(latest.current, "controls").selectActive).toBe(false);
    expect(capturePosted(post)).toBeUndefined();
    expect(mocks.toastError).toHaveBeenCalledWith(
      "designEditor.interactCapture.notLoaded",
    );

    await act(async () =>
      fromFrame(frame, { type: INTERACT_READY }, "http://evil.test"),
    );
    expect(must(latest.current, "controls").selectCaptureDisabledReason).toBe(
      "designEditor.interactCapture.notLoaded",
    );

    await act(async () =>
      fromFrame(frame, { type: INTERACT_READY }, PROXY_ORIGIN),
    );
    expect(
      must(latest.current, "controls").selectCaptureDisabledReason,
    ).toBeNull();
    await act(async () => must(latest.current, "controls").toggleSelect());
    expect(post).toHaveBeenCalledWith(
      { type: INTERACT_SELECT, active: true },
      PROXY_ORIGIN,
    );
  });

  it("asks a running app's frame again after it reloads, and waits for a fresh answer", async () => {
    const frame = await runningAppFrame("fusion");
    const post = vi.spyOn(
      must(frame.contentWindow, "frame window"),
      "postMessage",
    );
    const { latest } = await mount({ sourceType: "fusion" });
    await act(async () =>
      fromFrame(frame, { type: INTERACT_READY }, PROXY_ORIGIN),
    );
    expect(
      must(latest.current, "controls").selectCaptureDisabledReason,
    ).toBeNull();
    post.mockClear();

    await act(async () => {
      frame.dispatchEvent(new Event("load"));
    });
    expect(must(latest.current, "controls").selectCaptureDisabledReason).toBe(
      "designEditor.interactCapture.notLoaded",
    );
    expect(post).toHaveBeenCalledWith({ type: INTERACT_PING }, PROXY_ORIGIN);
  });

  it("captures a running app with its resources inlined", async () => {
    const frame = await runningAppFrame("localhost");
    const post = vi.spyOn(
      must(frame.contentWindow, "frame window"),
      "postMessage",
    );
    mocks.mutateAsync.mockResolvedValue({
      id: "capture-1",
      filename: "home-capture.html",
    });
    const { latest } = await mount({ sourceType: "localhost" });
    await act(async () =>
      fromFrame(frame, { type: INTERACT_READY }, PROXY_ORIGIN),
    );
    await act(async () => must(latest.current, "controls").capture("page"));
    const [request, targetOrigin] = must(capturePosted(post), "capture");
    expect(request).toMatchObject({ mode: "page", inlineResources: true });
    expect(targetOrigin).toBe(PROXY_ORIGIN);

    await act(async () =>
      fromFrame(
        frame,
        {
          type: INTERACT_CAPTURE_RESULT,
          requestId: request.requestId,
          ok: false,
          reason: "snapshot-too-large",
        },
        PROXY_ORIGIN,
      ),
    );
    expect(mocks.mutateAsync).not.toHaveBeenCalled();
    expect(mocks.toastError).toHaveBeenCalledWith(
      "designEditor.interactCapture.tooLarge",
    );
  });

  it("reads a running app's page as its layers before resolving a pick", async () => {
    const frame = await runningAppFrame("localhost");
    const post = vi.spyOn(
      must(frame.contentWindow, "frame window"),
      "postMessage",
    );
    const runtimeModel: { current: typeof model | null } = { current: null };
    const { latest, selectLayer, onRuntimeLayerSnapshot } = await mount({
      sourceType: "localhost",
      getFileModel: () => runtimeModel.current,
    });
    onRuntimeLayerSnapshot.mockImplementation(
      (_fileId: string, snapshot: { html: string }) => {
        const runtime = buildCodeLayerProjection(snapshot.html, {
          source: {
            kind: "design-file",
            fileId: "home",
            filename: "home.html",
          },
        });
        runtimeModel.current = {
          fileId: "home",
          projection: runtime,
          tree: buildCodeLayerTree(runtime),
        };
      },
    );
    await act(async () =>
      fromFrame(frame, { type: INTERACT_READY }, PROXY_ORIGIN),
    );
    await act(async () => must(latest.current, "controls").toggleSelect());
    await act(async () =>
      fromFrame(
        frame,
        {
          type: INTERACT_PICK,
          chain: [
            { sourceId: "logo", selector: "a", tag: "a", rect: RECT },
            { sourceId: "nav", selector: "nav", tag: "nav", rect: RECT },
          ],
        },
        PROXY_ORIGIN,
      ),
    );
    const [request] = must(capturePosted(post), "layers request");
    expect(request.mode).toBe("page");
    expect(request.inlineResources).toBeUndefined();
    await act(async () =>
      fromFrame(
        frame,
        {
          type: INTERACT_CAPTURE_RESULT,
          requestId: request.requestId,
          ok: true,
          html: HTML,
          viewport: { width: 800, height: 600, scrollX: 0, scrollY: 0 },
          documentHeight: 600,
        },
        PROXY_ORIGIN,
      ),
    );
    await vi.waitFor(() => expect(selectLayer).toHaveBeenCalled());
    expect(onRuntimeLayerSnapshot).toHaveBeenCalledWith(
      "home",
      expect.objectContaining({ html: HTML, nodeCount: 2 }),
    );
    const logo = must(
      runtimeModel.current?.projection.nodes.find(
        (node) => node.dataAttributes["data-agent-native-node-id"] === "logo",
      ),
      "runtime logo",
    );
    expect(selectLayer).toHaveBeenCalledWith(logo.id);
    expect(
      must(latest.current, "controls").pick?.steps.map((step) => step.label),
    ).toHaveLength(2);
  });

  it("saves what was on screen through the capture action", async () => {
    const frame = interactFrame();
    const post = vi.spyOn(
      must(frame.contentWindow, "frame window"),
      "postMessage",
    );
    mocks.mutateAsync.mockResolvedValue({
      id: "capture-1",
      filename: "home-capture.html",
    });
    const { latest, showOnCanvas } = await mount();
    await act(async () => must(latest.current, "controls").capture("visible"));
    const request = post.mock.calls.find(
      ([message]) => (message as { type?: string }).type === INTERACT_CAPTURE,
    )?.[0] as { requestId: number; mode: string };
    expect(request.mode).toBe("visible");
    await act(async () =>
      fromFrame(frame, {
        type: INTERACT_CAPTURE_RESULT,
        requestId: request.requestId,
        ok: true,
        html: "<html><body><p>hi</p></body></html>",
        viewport: { width: 390, height: 844, scrollX: 0, scrollY: 120 },
        documentHeight: 2000,
      }),
    );
    expect(mocks.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        designId: "design-1",
        sourceFileId: "home",
        mode: "visible",
        viewport: { width: 390, height: 844, scrollX: 0, scrollY: 120 },
      }),
    );
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      "designEditor.interactCapture.captured:home-capture.html",
      {
        action: {
          label: "designEditor.interactCapture.showOnCanvas",
          onClick: expect.any(Function),
        },
      },
    );
    expect(showOnCanvas).not.toHaveBeenCalled();
    const [, options] = mocks.toastSuccess.mock.calls[0] as [
      string,
      { action: { onClick: () => void } },
    ];
    act(() => options.action.onClick());
    expect(showOnCanvas).toHaveBeenCalledExactlyOnceWith("capture-1");
  });

  it("ignores a build landing when the only ready was on another route", async () => {
    const frame = interactFrame();
    const post = vi.spyOn(
      must(frame.contentWindow, "frame window"),
      "postMessage",
    );
    const { rerender } = await mount({ refreshFrame: pricingRefresh });
    await act(async () =>
      fromFrame(frame, { type: INTERACT_READY, route: "/about" }, PROXY_ORIGIN),
    );
    await rerender({
      ...pricingRefresh,
      buildRunning: false,
      buildBatchId: "b1",
    });
    expect(capturePosted(post)).toBeUndefined();
  });

  it("still refreshes after a build when the ready came before the batch id", async () => {
    const frame = interactFrame();
    const post = vi.spyOn(
      must(frame.contentWindow, "frame window"),
      "postMessage",
    );
    const { rerender } = await mount({ refreshFrame: pricingRefresh });
    await act(async () =>
      fromFrame(
        frame,
        { type: INTERACT_READY, route: "/pricing" },
        PROXY_ORIGIN,
      ),
    );
    await rerender({
      ...pricingRefresh,
      buildRunning: false,
      buildBatchId: "b1",
    });
    expect(capturePosted(post)).toBeDefined();
  });

  it("captures the top of a page taller than the size cap and says so", async () => {
    const frame = interactFrame();
    const post = vi.spyOn(
      must(frame.contentWindow, "frame window"),
      "postMessage",
    );
    mocks.mutateAsync.mockResolvedValue({
      id: "capture-1",
      filename: "home-capture.html",
    });
    const { latest } = await mount();
    await act(async () => must(latest.current, "controls").capture("page"));
    const request = capturePosted(post)?.[0];
    await act(async () =>
      fromFrame(frame, {
        type: INTERACT_CAPTURE_RESULT,
        requestId: must(request, "capture request").requestId,
        ok: true,
        html: "<html><body><p>hi</p></body></html>",
        viewport: { width: 1280, height: 800, scrollX: 0, scrollY: 0 },
        documentHeight: 31_240,
      }),
    );
    expect(mocks.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: "page",
        size: { width: 1280, height: CAPTURE_MAX_DIMENSION_PX },
      }),
    );
    expect(mocks.toastSuccess).toHaveBeenCalledWith(
      `designEditor.interactCapture.capturedPageTop:home-capture.html|${CAPTURE_MAX_DIMENSION_PX.toLocaleString()}|${(31_240).toLocaleString()}`,
      expect.objectContaining({ action: expect.anything() }),
    );
  });

  it("reports a failed capture instead of saving an empty screen", async () => {
    const frame = interactFrame();
    const post = vi.spyOn(
      must(frame.contentWindow, "frame window"),
      "postMessage",
    );
    const { latest } = await mount();
    await act(async () => must(latest.current, "controls").capture("page"));
    const request = post.mock.calls.find(
      ([message]) => (message as { type?: string }).type === INTERACT_CAPTURE,
    )?.[0] as { requestId: number };
    await act(async () =>
      fromFrame(frame, {
        type: INTERACT_CAPTURE_RESULT,
        requestId: request.requestId,
        ok: true,
        html: "",
        viewport: { width: 390, height: 844, scrollX: 0, scrollY: 0 },
        documentHeight: 844,
      }),
    );
    expect(mocks.mutateAsync).not.toHaveBeenCalled();
    expect(mocks.toastError).toHaveBeenCalledWith(
      "designEditor.interactCapture.unreadable",
    );
  });

  it("captures the part picked after Pick a part, then turns Select off", async () => {
    const frame = interactFrame();
    const post = vi.spyOn(
      must(frame.contentWindow, "frame window"),
      "postMessage",
    );
    mocks.mutateAsync.mockResolvedValue({
      id: "capture-1",
      filename: "home-capture.html",
    });
    const { latest, selectLayer } = await mount();
    await act(async () => must(latest.current, "controls").capture("pick"));
    expect(must(latest.current, "controls").selectActive).toBe(true);
    await act(async () =>
      fromFrame(frame, {
        type: INTERACT_PICK,
        chain: [{ sourceId: "logo", selector: "a", tag: "a", rect: RECT }],
      }),
    );
    expect(selectLayer).not.toHaveBeenCalled();
    const request = post.mock.calls.find(
      ([message]) => (message as { type?: string }).type === INTERACT_CAPTURE,
    )?.[0] as { requestId: number; mode: string };
    expect(request.mode).toBe("part");
    expect(must(latest.current, "controls").selectActive).toBe(true);
    await act(async () =>
      fromFrame(frame, {
        type: INTERACT_CAPTURE_RESULT,
        requestId: request.requestId,
        ok: true,
        html: '<html><body><a data-agent-native-capture-root="">Logo</a></body></html>',
        viewport: { width: 800, height: 600, scrollX: 0, scrollY: 0 },
        documentHeight: 600,
        part: { nodeId: "logo", width: 80, height: 24 },
      }),
    );
    expect(mocks.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: "part",
        nodeId: "logo",
        size: { width: 80, height: 24 },
      }),
    );
    expect(must(latest.current, "controls").selectActive).toBe(false);
  });
});
