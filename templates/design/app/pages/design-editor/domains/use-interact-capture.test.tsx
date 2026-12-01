// @vitest-environment happy-dom

import {
  buildCodeLayerProjection,
  buildCodeLayerTree,
} from "@shared/code-layer";
import {
  INTERACT_CANCEL,
  INTERACT_CAPTURE,
  INTERACT_CAPTURE_RESULT,
  INTERACT_PICK,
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
vi.mock("sonner", () => ({
  toast: {
    error: mocks.toastError,
    success: mocks.toastSuccess,
    info: mocks.toastInfo,
  },
}));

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

function fromFrame(frame: HTMLIFrameElement | null, data: unknown) {
  window.dispatchEvent(
    new MessageEvent("message", {
      data,
      source: (frame?.contentWindow ?? null) as MessageEventSource | null,
    }),
  );
}

async function mount(options: { sourceType?: string; content?: string } = {}) {
  const selectLayer = vi.fn();
  const latest: { current: Controls | null } = { current: null };
  function Harness() {
    latest.current = useInteractCapture({
      t: (key, values) => (values?.name ? `${key}:${values.name}` : key),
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
      getFileModel: (fileId) => (fileId === "home" ? model : null),
      selectLayer,
      setActiveFileId: vi.fn(),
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
  return { latest, selectLayer };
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
      name: "localhost",
      sourceType: "localhost",
      content: HTML,
      reason: "designEditor.interactCapture.unsupportedRunningApp",
    },
    {
      name: "fusion",
      sourceType: "fusion",
      content: HTML,
      reason: "designEditor.interactCapture.unsupportedRunningApp",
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

  it("says why a running app cannot use Select or Capture", async () => {
    const frame = interactFrame();
    const post = vi.spyOn(
      must(frame.contentWindow, "frame window"),
      "postMessage",
    );
    const { latest } = await mount({ sourceType: "localhost" });
    expect(must(latest.current, "controls").selectCaptureDisabledReason).toBe(
      "designEditor.interactCapture.unsupportedRunningApp",
    );
    await act(async () => must(latest.current, "controls").toggleSelect());
    await act(async () => must(latest.current, "controls").capture("page"));
    expect(must(latest.current, "controls").selectActive).toBe(false);
    expect(post).not.toHaveBeenCalled();
    expect(mocks.toastError).toHaveBeenCalledWith(
      "designEditor.interactCapture.unsupportedRunningApp",
    );
    expect(mocks.mutateAsync).not.toHaveBeenCalled();
  });

  it("saves what was on screen through the capture action", async () => {
    const frame = interactFrame();
    const post = vi.spyOn(
      must(frame.contentWindow, "frame window"),
      "postMessage",
    );
    mocks.mutateAsync.mockResolvedValue({ filename: "home-capture.html" });
    const { latest } = await mount();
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
    mocks.mutateAsync.mockResolvedValue({ filename: "home-capture.html" });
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
