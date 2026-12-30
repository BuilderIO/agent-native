// @vitest-environment happy-dom

import { act, cloneElement, type ReactElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { DesignToolbarOverflowEntry } from "./toolbar-controls";

vi.mock("@agent-native/core/client/uploads", () => ({
  useFileUploadStatus: () => ({
    isSuccess: true,
    data: { configured: true },
    refetch: vi.fn(),
  }),
}));
vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
  useFormatters: () => ({ formatDate: () => "" }),
}));
vi.mock("@agent-native/core/client/agent-chat", () => ({
  AGENT_CHAT_RUNNING_EVENT: "agentNative.chatRunning",
  requestAgentChatThreadOpen: vi.fn(),
  getAgentChatSubmitTarget: vi.fn(),
  useAgentChatRunningThreads: () => ({ runningThreadIds: new Set<string>() }),
}));
// oracle-change: the toolbar raises and closes the storage-setup toast by id, so the mock needs add/update/close rather than sonner's error.
vi.mock("@agent-native/toolkit/ui/base-ui/toast", () => ({
  toast: { add: vi.fn(), update: vi.fn(), close: vi.fn() },
}));
vi.mock("@agent-native/toolkit/app/chat/composer/index", () => ({
  PromptBar: () => <div data-prompt-bar contentEditable="true" />,
}));
vi.mock("@/components/design/LayersPanel", () => ({
  LayerGlyph: () => <svg />,
}));
vi.mock("@/pages/design-editor/code-layer-state", () => ({
  layerTypeForCodeLayer: (node: { type: string }) => node.type,
}));
vi.mock("@agent-native/toolkit/app/chat/FileStorageSetupContent", () => ({
  FileStorageSetupContent: () => null,
}));
vi.mock("@agent-native/toolkit/ui/base-ui/tooltip", () => ({
  Tooltip: ({ children }: { children?: ReactNode }) => children,
  TooltipTrigger: ({
    render,
    children,
  }: {
    render?: ReactElement;
    children?: ReactNode;
  }) => (render ? cloneElement(render, undefined, children) : children),
  TooltipPopup: ({ children }: { children?: ReactNode }) => (
    <span data-tooltip>{children}</span>
  ),
  TooltipProvider: ({ children }: { children?: ReactNode }) => children,
}));
vi.mock("@/hooks/use-shortcut-label", () => ({
  useApplePlatform: () => true,
}));
vi.mock("./toolbar-controls", async (importActual) => ({
  ...(await importActual<typeof import("./toolbar-controls")>()),
  DesignToolbarOverflowMenu: ({
    label,
    entries,
  }: {
    label: string;
    entries: DesignToolbarOverflowEntry[];
  }) => (
    <div data-design-toolbar-overflow aria-label={label}>
      {entries.map((entry) => (
        <button
          key={entry.key}
          type="button"
          data-overflow-entry={entry.key}
          data-shortcut={entry.shortcut}
          data-active={String(Boolean(entry.active))}
          data-options={entry.options?.map((option) => option.key).join(",")}
          data-disabled-reason={entry.disabledReason}
          disabled={entry.disabled}
          onClick={entry.onSelect}
        />
      ))}
    </div>
  ),
}));

import { CANVAS_TOOL_ARMED_EVENT } from "@/pages/design-editor/canvas-tool-armed-event";

import { AskAgentDock, requestAskAgentBar } from "./AskAgentBar";
import { DesignBottomToolbar } from "./DesignBottomToolbar";
import { useDesignToolbarCompact } from "./toolbar-controls";

const geometry = { dock: 1000 };
let resize: (() => void) | null = null;

// oracle-change: the tools sit in a ToggleGroup, so the fake layout sums widths through that wrapper.
function widthOf(element: Element) {
  if (element.hasAttribute("data-design-toolbar-overflow")) return 32;
  if (element.hasAttribute("data-design-toolbar-group"))
    return element.querySelectorAll("button").length > 1 ? 49 : 32;
  return 0;
}

const originals = {
  rect: Element.prototype.getBoundingClientRect,
  scrollWidth: Object.getOwnPropertyDescriptor(
    Element.prototype,
    "scrollWidth",
  ),
  clientWidth: Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    "clientWidth",
  ),
  ResizeObserver: globalThis.ResizeObserver,
};

function contentWidth(element: Element): number {
  return (
    widthOf(element) ||
    Array.from(element.children).reduce(
      (sum, child) => sum + contentWidth(child),
      0,
    )
  );
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  geometry.dock = 1000;
  Element.prototype.getBoundingClientRect = function () {
    return { width: widthOf(this) } as DOMRect;
  };
  Object.defineProperty(Element.prototype, "scrollWidth", {
    configurable: true,
    get(this: Element) {
      if (!this.hasAttribute("data-design-bottom-toolbar")) return 0;
      return (
        100 +
        Array.from(this.children).reduce(
          (sum, child) => sum + contentWidth(child),
          0,
        )
      );
    },
  });
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get(this: Element) {
      return this.hasAttribute("data-design-bottom-toolbar-dock")
        ? geometry.dock
        : 0;
    },
  });
  globalThis.ResizeObserver = class {
    private targets: Element[] = [];
    constructor(private callback: ResizeObserverCallback) {}
    observe(target: Element) {
      this.targets.push(target);
      resize = () =>
        this.callback(
          this.targets.map((observed) => ({
            target: observed,
            contentRect: { width: geometry.dock } as DOMRectReadOnly,
          })) as ResizeObserverEntry[],
          this as unknown as ResizeObserver,
        );
    }
    unobserve() {}
    disconnect() {
      resize = null;
    }
  } as unknown as typeof ResizeObserver;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  document.body.replaceChildren();
  Element.prototype.getBoundingClientRect = originals.rect;
  if (originals.scrollWidth)
    Object.defineProperty(
      Element.prototype,
      "scrollWidth",
      originals.scrollWidth,
    );
  if (originals.clientWidth)
    Object.defineProperty(
      HTMLElement.prototype,
      "clientWidth",
      originals.clientWidth,
    );
  else Reflect.deleteProperty(HTMLElement.prototype, "clientWidth");
  globalThis.ResizeObserver = originals.ResizeObserver;
});

function CompactProbe() {
  return <span data-probe={useDesignToolbarCompact() ? "compact" : "full"} />;
}

const handlers = () => ({
  onMove: vi.fn(),
  onHand: vi.fn(),
  onFrame: vi.fn(),
  onText: vi.fn(),
  onPen: vi.fn(),
  onCommentPin: vi.fn(),
  onCapture: vi.fn(),
  onSelectToEdit: vi.fn(),
  onInteractComment: vi.fn(),
});

async function mount({
  mode = "edit",
  dock = 1000,
  calls = handlers(),
  selectCaptureDisabledReason,
  withCommands = false,
}: {
  withCommands?: boolean;
  mode?: "edit" | "interact";
  dock?: number;
  calls?: ReturnType<typeof handlers>;
  selectCaptureDisabledReason?: string | null;
} = {}) {
  geometry.dock = dock;
  await act(async () =>
    root.render(
      <div data-design-bottom-toolbar-dock>
        <AskAgentDock available selectedLayers={[]} onSubmit={() => null}>
          {(askAgent) => (
            <DesignBottomToolbar
              mode={mode}
              activeTool="move"
              pinMode={false}
              hasActiveFile
              onFrameToolDrawsChange={vi.fn()}
              onMove={calls.onMove}
              onHand={calls.onHand}
              onFrame={calls.onFrame}
              onText={calls.onText}
              onPen={calls.onPen}
              onCommentPin={calls.onCommentPin}
              canComment
              onCommands={withCommands ? vi.fn() : undefined}
              imageActive={askAgent.imageActive}
              interactControls={
                mode === "interact" ? <CompactProbe /> : undefined
              }
              onSelectToEdit={calls.onSelectToEdit}
              onInteractComment={calls.onInteractComment}
              onCapture={calls.onCapture}
              selectCaptureDisabledReason={selectCaptureDisabledReason}
              onModeChange={vi.fn()}
              showModeTabs
            />
          )}
        </AskAgentDock>
      </div>,
    ),
  );
  return calls;
}

async function resizeDock(width: number) {
  geometry.dock = width;
  await act(async () => resize?.());
}

function must<T>(value: T | null): T {
  if (value === null) throw new Error("expected element is missing");
  return value;
}

const toolbar = () =>
  must(container.querySelector<HTMLElement>("[data-design-bottom-toolbar]"));
const shownGroups = () =>
  Array.from(toolbar().querySelectorAll("[data-design-toolbar-group]")).map(
    (group) => group.getAttribute("data-design-toolbar-group"),
  );
const foldedEntries = () =>
  Array.from(
    container.querySelectorAll<HTMLElement>("[data-overflow-entry]"),
  ).map((entry) => entry.dataset.overflowEntry);
const entry = (key: string) =>
  must(
    container.querySelector<HTMLButtonElement>(
      `[data-overflow-entry="${key}"]`,
    ),
  );
const toolButton = (label: string) =>
  must(
    container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`),
  );

// oracle-change: Shapes and Scale left the toolbar, Pen is its own button after Text, Hand became its own fixed button next to Move, and Frame lost its chevron (a plain 32px button), and Ask agent is reached through / and Quick Actions rather than a button, so the full Design toolbar is 292px and the folding order is Frame, Text, Pen, Comment.
describe("DesignBottomToolbar folding in Design", () => {
  it("shows every tool on one row when they fit", async () => {
    await mount({ dock: 292 });

    expect(shownGroups()).toEqual([
      "move",
      "hand",
      "frame",
      "text",
      "pen",
      "comment",
    ]);
    expect(
      container.querySelector("[data-design-toolbar-overflow]"),
    ).toBeNull();
    expect(toolbar().dataset.designToolbarLayout).toBe("full");
    expect(toolbar().className).not.toContain("flex-wrap");
  });

  it("folds the trailing tools into More tools, keeping their order and shortcuts", async () => {
    await mount({ dock: 272 });

    expect(shownGroups()).toEqual(["move", "hand", "frame", "text"]);
    expect(foldedEntries()).toEqual(["pen", "comment"]);
    expect(
      container
        .querySelector("[data-design-toolbar-overflow]")
        ?.getAttribute("aria-label"),
    ).toBe("designEditor.tools.more");
    expect(entry("comment").dataset.shortcut).toBe("C");
    expect(toolbar().dataset.designToolbarLayout).toBe("folded");
  });

  it("keeps Move and Hand and folds everything else as a submenu or a row", async () => {
    const calls = await mount({ dock: 120 });

    expect(shownGroups()).toEqual(["move", "hand"]);
    expect(foldedEntries()).toEqual(["frame", "text", "pen", "comment"]);
    await act(async () => entry("text").click());
    expect(calls.onText).toHaveBeenCalledOnce();
  });

  it("refolds on resize from cached widths, with hysteresis before growing back", async () => {
    await mount({ dock: 272 });
    expect(foldedEntries()).toEqual(["pen", "comment"]);

    await resizeDock(298);
    expect(foldedEntries()).toEqual(["pen", "comment"]);
    await resizeDock(300);
    expect(foldedEntries()).toEqual([]);
    expect(shownGroups()).toContain("comment");

    await resizeDock(291);
    expect(foldedEntries()).toEqual(["pen", "comment"]);
  });

  it("subtracts the wrapper's padding and border from the width the tools can use", async () => {
    await mount({ dock: 292 });
    expect(foldedEntries()).toEqual([]);

    const wrapper = must(toolbar().parentElement);
    wrapper.style.paddingLeft = "8px";
    wrapper.style.paddingRight = "8px";
    wrapper.style.borderLeftWidth = "1px";
    wrapper.style.borderRightWidth = "1px";
    await resizeDock(292);

    expect(foldedEntries()).toEqual(["pen", "comment"]);
  });

  it("opens the ask bar on / with no toolbar button for it", async () => {
    await mount({ dock: 292 });
    expect(container.querySelector("[data-tool-id='ask-agent']")).toBeNull();

    await act(async () => {
      document.body.dispatchEvent(
        new KeyboardEvent("keydown", { key: "/", bubbles: true }),
      );
    });

    expect(
      container.querySelector("[data-design-ask-agent-bar]"),
    ).not.toBeNull();
  });
});

describe("DesignBottomToolbar sections in Design", () => {
  // oracle-change: Quick actions joins the tool cluster after Comment, so the zoom area on the right stands alone
  // oracle-change: the tools read as one cluster, so Quick actions joins zoom in its own section after the tools.
  it("keeps Comment beside Text and Quick actions at the end of the tool cluster", async () => {
    await mount({ withCommands: true });

    const order = Array.from(
      toolbar().querySelectorAll<HTMLElement>(
        "[data-design-toolbar-group], [data-design-toolbar-separator]",
      ),
      (item) =>
        item.hasAttribute("data-design-toolbar-separator")
          ? "|"
          : item.getAttribute("data-design-toolbar-group"),
    );
    expect(order).toEqual([
      "move",
      "hand",
      "frame",
      "text",
      "pen",
      "comment",
      "|",
      "commands",
      "|",
    ]);
  });
});

describe("DesignBottomToolbar tool exclusivity", () => {
  const pressed = (label: string) =>
    toolButton(label).getAttribute("aria-pressed");

  // oracle-change: Image left the toolbar; Quick Actions opens the image bar through requestAskAgentBar, so the tests open it that way.
  it("presents no tool as pressed while the image bar is open", async () => {
    await mount();
    expect(pressed("designEditor.tools.move")).toBe("true");
    await act(async () => requestAskAgentBar("image"));
    expect(pressed("designEditor.tools.move")).toBe("false");
    expect(
      container.querySelector("[data-design-ask-agent-bar]"),
    ).not.toBeNull();
  });

  it("closes the image bar when any canvas tool is armed, but not the ask bar", async () => {
    await mount();
    await act(async () => requestAskAgentBar("image"));
    await act(async () => {
      window.dispatchEvent(new Event(CANVAS_TOOL_ARMED_EVENT));
    });
    expect(container.querySelector("[data-design-ask-agent-bar]")).toBeNull();
    expect(pressed("designEditor.tools.move")).toBe("true");

    await act(async () => requestAskAgentBar("ask"));
    await act(async () => {
      window.dispatchEvent(new Event(CANVAS_TOOL_ARMED_EVENT));
    });
    expect(
      container.querySelector("[data-design-ask-agent-bar]"),
    ).not.toBeNull();
  });

  it("swaps the ask bar and the image bar rather than showing both", async () => {
    await mount();
    await act(async () => requestAskAgentBar("ask"));
    await act(async () => requestAskAgentBar("image"));
    expect(
      container.querySelectorAll("[data-design-ask-agent-bar]").length,
    ).toBe(1);
  });
});
