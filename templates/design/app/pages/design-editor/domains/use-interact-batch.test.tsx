// @vitest-environment happy-dom

import {
  INTERACT_MARK_STYLE,
  INTERACT_PIN_CLEAR,
  INTERACT_PIN_STYLE,
} from "@shared/interact-pins";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { InteractPick } from "./use-interact-capture";

const mocks = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
  send: vi.fn(),
  toast: vi.fn(),
}));

vi.mock("@agent-native/core/client/hooks", () => ({
  actionErrorMessage: () => null,
  useActionMutation: () => ({ mutateAsync: mocks.mutateAsync }),
}));
vi.mock("@agent-native/core/client/agent-chat", () => ({
  generateTabId: () => "tab-1",
}));
vi.mock("@/lib/agent-chat", () => ({
  sendToDesignAgentChatAndConfirm: mocks.send,
}));
vi.mock("@agent-native/toolkit/ui/base-ui/toast", () => ({
  toast: { add: mocks.toast },
}));

const { useInteractBatch } = await import("./use-interact-batch");
type Batch = ReturnType<typeof useInteractBatch>;

const unmounts: Array<() => Promise<void>> = [];

beforeEach(() => {
  mocks.mutateAsync.mockReset().mockResolvedValue({});
  mocks.send.mockReset().mockResolvedValue({ delivered: true });
  mocks.toast.mockReset();
});

afterEach(async () => {
  for (const unmount of unmounts.splice(0).reverse()) await unmount();
  document.body.innerHTML = "";
});

function interactFrame(screenId: string, runningApp = false) {
  const frame = document.createElement("iframe");
  frame.setAttribute("data-an-prototype-preview", "");
  frame.setAttribute("data-screen-iframe-id", screenId);
  frame.setAttribute(
    "data-design-source-type",
    runningApp ? "localhost" : "inline",
  );
  if (!runningApp) frame.setAttribute("srcdoc", "<p>page</p>");
  else frame.setAttribute("src", "http://127.0.0.1:7331/");
  document.body.appendChild(frame);
  return frame;
}

const PICK: InteractPick = {
  fileId: "home",
  steps: [{ layerId: "title", label: "Hero title", chainIndex: 0 }],
  activeLayerId: "title",
  selector: "#title",
  tag: "h1",
  anchor: { left: 0, top: 0, width: 10, height: 10 },
  route: null,
};

async function mount(options: { runningApp?: boolean } = {}) {
  const latest: { current: Batch | null } = { current: null };
  function Harness() {
    latest.current = useInteractBatch({
      t: (key, values) =>
        values ? `${key}:${Object.values(values).join("|")}` : key,
      designId: "design-1",
      designTitle: "Landing",
      interactActive: true,
      activeScreenId: "home",
      pick: PICK,
      screens: [
        { id: "home", name: "Home", runningApp: options.runningApp ?? false },
      ],
      startSelect: vi.fn(),
    });
    return null;
  }
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => root.render(<Harness />));
  unmounts.push(() => act(async () => root.unmount()));
  return latest;
}

function markStyle(frame: HTMLIFrameElement) {
  window.dispatchEvent(
    new MessageEvent("message", {
      data: {
        type: INTERACT_MARK_STYLE,
        styles: { fontSize: "16px", fontWeight: "600" },
        text: "Build",
        layout: "block",
      },
      source: frame.contentWindow as MessageEventSource,
    }),
  );
}

const must = <T,>(value: T | null): T => {
  if (value === null) throw new Error("hook did not render");
  return value;
};

describe("useInteractBatch", () => {
  it("previews a change on the page as a numbered pin from the value it had", async () => {
    const frame = interactFrame("home");
    const post = vi.spyOn(frame.contentWindow as Window, "postMessage");
    const latest = await mount();
    await act(async () => markStyle(frame));
    await act(async () => must(latest.current).setStyle("fontSize", "18px"));
    expect(post).toHaveBeenCalledWith(
      {
        type: INTERACT_PIN_STYLE,
        pin: "pin-1",
        selector: "#title",
        styles: { fontSize: "18px" },
      },
      "*",
    );
    expect(must(latest.current).pins).toEqual([
      expect.objectContaining({
        id: "pin-1",
        layerId: "title",
        label: "Hero title",
        styles: { fontSize: { from: "16px", to: "18px" } },
      }),
    ]);
    await act(async () => must(latest.current).setStyle("fontSize", "16px"));
    expect(must(latest.current).pins).toEqual([]);
  });

  it("saves an inline screen's batch through apply-visual-edit and clears the previews", async () => {
    const frame = interactFrame("home");
    const post = vi.spyOn(frame.contentWindow as Window, "postMessage");
    const latest = await mount();
    await act(async () => markStyle(frame));
    await act(async () => must(latest.current).setStyle("fontWeight", "700"));
    await act(async () => must(latest.current).save());
    expect(mocks.mutateAsync).toHaveBeenCalledExactlyOnceWith({
      source: { kind: "design-file", designId: "design-1", fileId: "home" },
      intent: [
        {
          kind: "style",
          target: { nodeId: "title" },
          property: "fontWeight",
          value: "700",
        },
      ],
    });
    expect(mocks.send).not.toHaveBeenCalled();
    expect(post).toHaveBeenCalledWith(
      { type: INTERACT_PIN_CLEAR, pins: ["pin-1"] },
      "*",
    );
    expect(must(latest.current).pins).toEqual([]);
  });

  it("hands a running app's batch to the agent on Save, and keeps it if the send fails", async () => {
    const frame = interactFrame("home", true);
    const latest = await mount({ runningApp: true });
    await act(async () => markStyle(frame));
    await act(async () => must(latest.current).setStyle("fontWeight", "700"));
    mocks.send.mockResolvedValueOnce({ delivered: false });
    await act(async () => must(latest.current).save());
    expect(mocks.mutateAsync).not.toHaveBeenCalled();
    expect(mocks.send).toHaveBeenCalledOnce();
    expect(must(latest.current).pins).toHaveLength(1);
    expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({ type: "error" }),
    );
  });

  it("sends every pin with its note to the agent in one message", async () => {
    const frame = interactFrame("home");
    const latest = await mount();
    await act(async () => markStyle(frame));
    await act(async () => must(latest.current).setNote("match the nav"));
    await act(async () => must(latest.current).send());
    const [message] = mocks.send.mock.calls[0] as [
      { message: string; context: string },
    ];
    expect(message.message).toBe("designEditor.interactBatch.sendMessage:1");
    expect(message.context).toContain('1. Hero title (layer id: "title"');
    expect(message.context).toContain("Note: match the nav");
    expect(must(latest.current).pins).toEqual([]);
  });
});
