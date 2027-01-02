// @vitest-environment happy-dom

import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
} from "vitest";

import { CANVAS_TOOL_ARMED_EVENT } from "@/pages/design-editor/canvas-tool-armed-event";
import type { SelectedLayerTarget } from "@/pages/design-editor/code-layer-state";
import type { AskAgentSubmission } from "@/pages/design-editor/commands/ask-agent-submit";

import {
  AskAgentDock,
  askAgentDraftScope,
  type AskAgentBuildFrame,
  type AskAgentToolbarControl,
} from "./AskAgentBar";

const running = vi.hoisted(() => ({
  ids: new Set<string>(),
  observed: new Map<string, number>(),
}));
const chat = vi.hoisted(() => ({
  AGENT_CHAT_RUNNING_EVENT: "agentNative.chatRunning",
  resolveAgentChatRunningThreadId: () => null,
  requestAgentChatThreadOpen: vi.fn(),
  getAgentChatSubmitTarget: vi.fn(),
  useAgentChatRunningThreads: () => ({
    runningThreadIds: running.ids,
    observedThreadStarts: running.observed,
  }),
}));
const toastError = vi.hoisted(() => vi.fn());
const toastDismiss = vi.hoisted(() => vi.fn());
const promptBarProps = vi.hoisted(() => ({
  current: null as null | {
    placeholder?: string;
    onSubmit: (text: string) => void;
    onEscape?: () => void;
    onTextChange?: (text: string) => void;
    headerSlot?: unknown;
    draftScope?: string;
    initialText?: string;
  },
}));

vi.mock("@agent-native/core/client/agent-chat", () => chat);
vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, options?: Record<string, unknown>) =>
    options ? `${key}|${Object.values(options).join("x")}` : key,
  useFormatters: () => ({ formatDate: () => "" }),
}));
vi.mock("@agent-native/toolkit/ui/base-ui/toast", async () => {
  const { sonnerShapedToast } =
    await import("@/test-support/sonner-shaped-toast");
  const recorded = (() => ({
    toast: { error: toastError, dismiss: toastDismiss },
  }))();
  return { toast: sonnerShapedToast(recorded.toast) };
});
vi.mock("@agent-native/toolkit/app/chat/composer/index", () => ({
  PromptBar: (props: NonNullable<typeof promptBarProps.current>) => {
    promptBarProps.current = props;
    return (
      <div>
        {props.headerSlot as ReactNode}
        <div data-prompt-bar contentEditable="true" />
      </div>
    );
  },
}));
vi.mock("@/components/design/LayersPanel", () => ({
  LayerGlyph: ({ node }: { node: { type?: string } }) => (
    <svg data-glyph={node.type} />
  ),
}));
vi.mock("@/pages/design-editor/code-layer-state", () => ({
  layerTypeForCodeLayer: (node: { type: string }) => node.type,
}));

let container: HTMLDivElement;
let root: Root;
let control: AskAgentToolbarControl;

beforeEach(() => {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  promptBarProps.current = null;
  running.ids = new Set();
  running.observed.clear();
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  document.body.replaceChildren();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

function layer(id: string, name: string): SelectedLayerTarget {
  return {
    layerId: id,
    fileId: "screen-1",
    node: { id, layerName: name, tag: "h1" },
    tree: [{ id, name, type: "text", tag: "h1", detail: "", children: [] }],
    elementInfo: {},
  } as unknown as SelectedLayerTarget;
}

function submission(delivered: boolean): AskAgentSubmission {
  return {
    submitMessageId: "submit-1",
    tabId: "tab-1",
    delivery: Promise.resolve({ tabId: "tab-1", delivered }),
  };
}

async function mount({
  available = true,
  selectedLayers = [] as SelectedLayerTarget[],
  onSubmit = vi.fn(() => submission(true)),
  buildFrames = [] as AskAgentBuildFrame[],
  onBuild = vi.fn(),
} = {}) {
  await act(async () =>
    root.render(
      <AskAgentDock
        available={available}
        designId="design-1"
        selectedLayers={selectedLayers}
        onSubmit={onSubmit}
        buildFrames={buildFrames}
        onBuild={onBuild}
      >
        {(next) => {
          control = next;
          return (
            <button
              type="button"
              data-ask-agent-button
              data-active={next.askAgentActive}
              onClick={next.onAskAgent}
            />
          );
        }}
      </AskAgentDock>,
    ),
  );
  return { onSubmit, onBuild };
}

const bar = () => container.querySelector("[data-design-ask-agent-bar]");

function requireButton(
  scope: ParentNode,
  matches: (button: HTMLButtonElement) => boolean,
): HTMLButtonElement {
  const button = [...scope.querySelectorAll("button")].find(matches);
  if (!button) throw new Error("button not rendered");
  return button;
}

async function clickButton() {
  const button = requireButton(container, (candidate) =>
    candidate.hasAttribute("data-ask-agent-button"),
  );
  await act(async () => button.click());
}

async function pressKey(key: string, target: EventTarget = document.body) {
  await act(async () => {
    target.dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
    );
  });
}

describe("AskAgentDock", () => {
  it("toggles the bar from the toolbar button and marks the button active", async () => {
    await mount();
    expect(bar()).toBeNull();

    await clickButton();
    expect(bar()).not.toBeNull();
    expect(control.askAgentActive).toBe(true);
    expect(promptBarProps.current?.placeholder).toBe(
      "designEditor.askAgentBar.placeholder",
    );

    await clickButton();
    expect(bar()).toBeNull();
    expect(control.askAgentActive).toBe(false);
  });

  it("opens on / from the canvas but not while typing in a field", async () => {
    await mount();
    const input = document.createElement("input");
    document.body.append(input);
    input.focus();
    await pressKey("/", input);
    expect(bar()).toBeNull();

    input.blur();
    await pressKey("/");
    expect(bar()).not.toBeNull();
  });

  it("opens on / even when the focused Layers row consumes printable keys", async () => {
    await mount();
    const row = document.createElement("div");
    row.setAttribute("role", "treeitem");
    row.tabIndex = 0;
    row.addEventListener("keydown", (event) => event.preventDefault());
    document.body.append(row);
    row.focus();
    await pressKey("/", row);
    expect(bar()).not.toBeNull();
  });

  it("keeps a separate saved draft per tool and per design", async () => {
    await mount();
    await clickButton();
    const ask = promptBarProps.current?.draftScope;
    await act(async () => control.onImage?.());
    const image = promptBarProps.current?.draftScope;
    expect(ask).toBe("design-ask-agent:design-1");
    expect(image).toBe("design-create-image:design-1");
    expect(askAgentDraftScope("ask", "design-2")).not.toBe(ask);
    await act(async () => control.onAskAgent?.());
    expect(promptBarProps.current?.draftScope).toBe(ask);
  });

  it("disarms the canvas tool when Image opens, and Image closes when a canvas tool is armed", async () => {
    const onArmImage = vi.fn();
    await act(async () =>
      root.render(
        <AskAgentDock
          available
          designId="design-1"
          selectedLayers={[]}
          onSubmit={vi.fn(() => submission(true))}
          onArmImage={onArmImage}
        >
          {(next) => {
            control = next;
            return null;
          }}
        </AskAgentDock>,
      ),
    );
    await act(async () => control.onImage?.());
    expect(onArmImage).toHaveBeenCalledTimes(1);
    expect(control.imageActive).toBe(true);
    await act(async () => control.onAskAgent?.());
    expect(control.imageActive).toBe(false);
    await act(async () => control.onImage?.());
    await act(async () => {
      window.dispatchEvent(new Event(CANVAS_TOOL_ARMED_EVENT));
    });
    expect(control.imageActive).toBe(false);
    expect(bar()).toBeNull();
  });

  it("moves focus into the composer as soon as the bar opens", async () => {
    await mount();
    await clickButton();
    const editor = container.querySelector<HTMLElement>(
      '[contenteditable="true"]',
    );
    expect(document.activeElement).toBe(editor);
  });

  it("closes on Escape from the canvas and from the composer", async () => {
    await mount();
    await pressKey("/");
    expect(bar()).not.toBeNull();
    await pressKey("Escape");
    expect(bar()).toBeNull();

    await pressKey("/");
    expect(bar()).not.toBeNull();
    await act(async () => promptBarProps.current?.onEscape?.());
    expect(bar()).toBeNull();
  });

  it("offers no button and ignores / when the agent chat is unavailable", async () => {
    await mount({ available: false });
    expect(control.onAskAgent).toBeUndefined();
    await pressKey("/");
    expect(bar()).toBeNull();
  });

  it("shows two layer chips, then +N, and counts the selection in the placeholder", async () => {
    await mount({
      selectedLayers: [
        layer("a", "Hero title"),
        layer("b", "Hero subtitle"),
        layer("c", "Button"),
      ],
    });
    await clickButton();

    const chips = [
      ...container.querySelectorAll("[data-ask-agent-layer-chip]"),
    ].map((chip) => chip.textContent);
    expect(chips).toEqual(["Hero title", "Hero subtitle"]);
    expect(
      container.querySelector("[data-glyph]")?.getAttribute("data-glyph"),
    ).toBe("text");
    expect(
      container.querySelector("[data-ask-agent-layer-chip-more]")?.textContent,
    ).toBe("designEditor.askAgentBar.moreLayers|1");
    expect(promptBarProps.current?.placeholder).toBe(
      "designEditor.askAgentBar.placeholderSelection|3",
    );
  });

  it("sends with the selected layers, reports it, and opens the new thread", async () => {
    chat.getAgentChatSubmitTarget.mockReturnValue({
      tabId: "tab-1",
      threadId: "thread-1",
    });
    const { onSubmit } = await mount({
      selectedLayers: [
        layer("a", "Hero title"),
        layer("b", "Hero subtitle"),
        layer("c", "Button"),
      ],
    });
    await clickButton();
    await act(async () => promptBarProps.current?.onSubmit("Fix the type"));

    expect(onSubmit).toHaveBeenCalledWith(
      "Fix the type",
      expect.arrayContaining([
        expect.objectContaining({ layerId: "a", name: "Hero title" }),
      ]),
    );
    const status = container.querySelector("[data-ask-agent-status]");
    expect(status?.textContent).toContain(
      "designEditor.askAgentBar.onItWithLayers|Hero title, Hero subtitle designEditor.askAgentBar.moreLayers|1",
    );
    expect(container.querySelector("[data-ask-agent-layer-chips]")).toBeNull();
    expect(promptBarProps.current?.placeholder).toBe(
      "designEditor.askAgentBar.placeholder",
    );

    const openChat = requireButton(
      container,
      (button) =>
        button.closest("[data-ask-agent-status]") !== null &&
        button.textContent === "designEditor.askAgentBar.openChat",
    );
    await act(async () => openChat.click());
    expect(chat.getAgentChatSubmitTarget).toHaveBeenCalledWith("submit-1");
    expect(chat.requestAgentChatThreadOpen).toHaveBeenCalledWith({
      threadId: "thread-1",
    });
    expect(bar()).not.toBeNull();
  });

  it("attaches a suggested Build chip and sends it as a build request", async () => {
    const frame: AskAgentBuildFrame = {
      id: "copy-1",
      name: "Home copy",
      route: "/",
      places: 2,
      stale: false,
    };
    const { onSubmit, onBuild } = await mount({ buildFrames: [frame] });
    await clickButton();
    const suggested = container.querySelector<HTMLButtonElement>(
      '[data-ask-agent-build-chip="suggested"]',
    );
    if (!suggested) throw new Error("build chip not rendered");
    await act(async () => suggested.click());
    expect(
      container.querySelector('[data-ask-agent-build-chip="attached"]'),
    ).not.toBeNull();

    await act(async () => promptBarProps.current?.onSubmit(""));
    expect(onBuild).toHaveBeenCalledWith(expect.any(String), [frame]);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("falls back to the tab id when the thread is not known yet", async () => {
    chat.getAgentChatSubmitTarget.mockReturnValue(null);
    await mount();
    await clickButton();
    await act(async () => promptBarProps.current?.onSubmit("Hello"));
    const openChat = requireButton(
      container,
      (button) => button.closest("[data-ask-agent-status]") !== null,
    );
    await act(async () => openChat.click());
    expect(chat.requestAgentChatThreadOpen).toHaveBeenCalledWith({
      threadId: "tab-1",
    });
  });

  it("clears the status once its run has started and finished", async () => {
    chat.getAgentChatSubmitTarget.mockReturnValue({
      tabId: "tab-1",
      threadId: "thread-1",
    });
    const { onSubmit } = await mount();
    await clickButton();
    await act(async () => promptBarProps.current?.onSubmit("Hello"));
    const status = () => container.querySelector("[data-ask-agent-status]");
    running.ids = new Set(["thread-1"]);
    await mount({ onSubmit });
    expect(status()).not.toBeNull();

    running.ids = new Set();
    await mount({ onSubmit });
    expect(status()).toBeNull();
  });

  it("says so when the prompt is not delivered", async () => {
    await mount({ onSubmit: vi.fn(() => submission(false)) });
    await clickButton();
    await act(async () => promptBarProps.current?.onSubmit("Hello"));

    expect(toastError).toHaveBeenCalledWith(
      "designEditor.askAgentBar.sendFailed",
    );
    expect(container.querySelector("[data-ask-agent-status]")).toBeNull();
  });
});

describe("AskAgentDock when a sent prompt's run fails", () => {
  const THREAD_ID = "thread-1";
  const erroredRun = {
    active: false,
    status: "errored",
    terminalReason: "error:runtime_error",
    retryable: true,
  };

  beforeEach(() => {
    chat.getAgentChatSubmitTarget.mockReturnValue({
      tabId: "tab-1",
      threadId: THREAD_ID,
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, json: async () => erroredRun })),
    );
  });

  // The hook's outcome check is a chain of resolved promises, with no timers.
  async function settleRuns() {
    await act(async () => {
      for (let tick = 0; tick < 25; tick += 1) await Promise.resolve();
    });
  }

  // Send a prompt, then let its run start and end. Mounting again re-renders
  // the dock so the hook sees the changed running set.
  async function sendAndFail(
    onSubmit: Mock<() => AskAgentSubmission>,
    text: string,
  ) {
    await mount({ onSubmit });
    await clickButton();
    await act(async () => promptBarProps.current?.onSubmit(text));
    running.observed.set(THREAD_ID, Date.now());
    running.ids = new Set([THREAD_ID]);
    await mount({ onSubmit });
    running.ids = new Set();
    await mount({ onSubmit });
    await settleRuns();
  }

  it("shows the error and puts the prompt back in the bar", async () => {
    const onSubmit = vi.fn(() => submission(true));
    await sendAndFail(onSubmit, "Fix the type");

    expect(toastError).toHaveBeenCalledWith(
      "designEditor.askAgentBar.runFailed",
      expect.objectContaining({ id: "ask-agent-failed:submit-1" }),
    );
    expect(promptBarProps.current?.initialText).toBe("Fix the type");
  });

  it("shows the error but keeps newer text the person typed instead of restoring the prompt", async () => {
    const onSubmit = vi.fn(() => submission(true));
    await mount({ onSubmit });
    await clickButton();
    await act(async () => promptBarProps.current?.onSubmit("Fix the type"));
    await act(async () =>
      promptBarProps.current?.onTextChange?.("A newer thought"),
    );
    running.observed.set(THREAD_ID, Date.now());
    running.ids = new Set([THREAD_ID]);
    await mount({ onSubmit });
    running.ids = new Set();
    await mount({ onSubmit });
    await settleRuns();

    expect(toastError).toHaveBeenCalledWith(
      "designEditor.askAgentBar.runFailed",
      expect.anything(),
    );
    expect(promptBarProps.current?.initialText).toBeUndefined();
  });

  it("restores the prompt when the bar is reopened after the run failed while it was closed", async () => {
    const onSubmit = vi.fn(() => submission(true));
    await mount({ onSubmit });
    await clickButton();
    await act(async () => promptBarProps.current?.onSubmit("Fix the type"));
    running.observed.set(THREAD_ID, Date.now());
    running.ids = new Set([THREAD_ID]);
    await clickButton();
    expect(bar()).toBeNull();
    running.ids = new Set();
    await mount({ onSubmit });
    await settleRuns();

    await clickButton();
    expect(bar()).not.toBeNull();
    expect(promptBarProps.current?.initialText).toBe("Fix the type");
  });

  it("does not restore over edits made after the prompt was put back, across later closes and reopens", async () => {
    const onSubmit = vi.fn(() => submission(true));
    await sendAndFail(onSubmit, "Fix the type");
    expect(promptBarProps.current?.initialText).toBe("Fix the type");

    await act(async () =>
      promptBarProps.current?.onTextChange?.("Edited after restore"),
    );
    await clickButton();
    await clickButton();
    expect(promptBarProps.current?.initialText).toBeUndefined();

    await act(async () =>
      promptBarProps.current?.onTextChange?.("Edited again"),
    );
    await clickButton();
    await clickButton();

    expect(promptBarProps.current?.initialText).toBeUndefined();
  });

  describe("for a Build", () => {
    const frame = (id: string): AskAgentBuildFrame => ({
      id,
      name: id,
      route: `/${id}`,
      places: 1,
      stale: false,
    });
    const buildFrames = [frame("home"), frame("about")];
    const chips = (state: "attached" | "suggested") => [
      ...container.querySelectorAll<HTMLElement>(
        `[data-ask-agent-build-chip="${state}"]`,
      ),
    ];
    const attachFirst = () => act(async () => chips("suggested")[0]?.click());

    async function sendBuild(text: string, delivered = true) {
      const onBuild = vi.fn(() => submission(delivered));
      await mount({ buildFrames, onBuild });
      await clickButton();
      await attachFirst();
      await act(async () => promptBarProps.current?.onSubmit(text));
      return onBuild;
    }

    async function failRun(onBuild: Mock<() => AskAgentSubmission>) {
      running.observed.set(THREAD_ID, Date.now());
      running.ids = new Set([THREAD_ID]);
      await mount({ buildFrames, onBuild });
      running.ids = new Set();
      await mount({ buildFrames, onBuild });
      await settleRuns();
    }

    it.each([
      ["with a note", "Match the header", "Match the header"],
      ["with frames only", "", undefined],
    ])("attaches the frames again %s", async (_name, text, restoredText) => {
      const onBuild = await sendBuild(text);
      expect(chips("attached")).toHaveLength(0);
      await failRun(onBuild);

      expect(chips("attached")).toHaveLength(1);
      expect(promptBarProps.current?.initialText).toBe(restoredText);
      await act(async () => promptBarProps.current?.onSubmit(text));
      expect(onBuild).toHaveBeenLastCalledWith(expect.any(String), [
        buildFrames[0],
      ]);
    });

    it("attaches them when the bar is reopened after failing while closed", async () => {
      const onBuild = await sendBuild("");
      await clickButton();
      await failRun(onBuild);
      await clickButton();

      expect(chips("attached")).toHaveLength(1);
    });

    it("puts the text back but leaves a newer choice of frames alone", async () => {
      const onBuild = await sendBuild("Match the header");
      await act(async () => chips("suggested")[1]?.click());
      await failRun(onBuild);

      expect(promptBarProps.current?.initialText).toBe("Match the header");
      await act(async () => promptBarProps.current?.onSubmit(""));
      expect(onBuild).toHaveBeenLastCalledWith(expect.any(String), [
        buildFrames[1],
      ]);
    });

    it("attaches them again when the prompt was never delivered", async () => {
      await sendBuild("", false);
      await settleRuns();

      expect(chips("attached")).toHaveLength(1);
    });

    // Sends a Build whose delivery fails only once `meanwhile` has happened.
    async function failDeliveryAfter(meanwhile: () => void) {
      let fail = () => {};
      const onBuild = vi.fn(() => ({
        ...submission(false),
        delivery: new Promise<{ tabId: string; delivered: boolean }>(
          (resolve) => {
            fail = () => resolve({ tabId: "tab-1", delivered: false });
          },
        ),
      }));
      await mount({ buildFrames, onBuild });
      await clickButton();
      await attachFirst();
      await act(async () =>
        promptBarProps.current?.onSubmit("Match the header"),
      );
      await act(async () => meanwhile());
      await act(async () => fail());
      return onBuild;
    }

    it("keeps text typed while a delivery that fails was pending", async () => {
      await failDeliveryAfter(() =>
        promptBarProps.current?.onTextChange?.("A newer thought"),
      );

      expect(toastError).toHaveBeenCalledWith(
        "designEditor.askAgentBar.sendFailed",
      );
      expect(promptBarProps.current?.initialText).toBeUndefined();
      expect(chips("attached")).toHaveLength(0);
    });

    it("keeps frames chosen while a delivery that fails was pending", async () => {
      const onBuild = await failDeliveryAfter(() =>
        chips("suggested")[1]?.click(),
      );

      expect(promptBarProps.current?.initialText).toBe("Match the header");
      await act(async () => promptBarProps.current?.onSubmit(""));
      expect(onBuild).toHaveBeenLastCalledWith(expect.any(String), [
        buildFrames[1],
      ]);
    });
  });

  it("opens the failed run's thread from the error and closes the error", async () => {
    const onSubmit = vi.fn(() => submission(true));
    await sendAndFail(onSubmit, "Fix the type");

    const [, options] = toastError.mock.calls[0] as unknown as [
      string,
      { action: { onClick: () => void } },
    ];
    await act(async () => options.action.onClick());

    expect(chat.requestAgentChatThreadOpen).toHaveBeenCalledWith({
      threadId: THREAD_ID,
    });
    expect(toastDismiss).toHaveBeenCalledWith("ask-agent-failed:submit-1");
  });
});
