// @vitest-environment happy-dom

import { act, type ReactNode } from "react";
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
}));
vi.mock("@agent-native/core/client/agent-chat", () => ({
  requestAgentChatThreadOpen: vi.fn(),
  getAgentChatSubmitTarget: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("@agent-native/toolkit/app/chat/composer/index", () => ({
  PromptBar: () => <div data-prompt-bar contentEditable="true" />,
}));
vi.mock("@/components/design/LayersPanel", () => ({
  LayerGlyph: () => <svg />,
}));
vi.mock("@/pages/design-editor/code-layer-state", () => ({
  layerTypeForCodeLayer: (node: { type: string }) => node.type,
}));
vi.mock("@agent-native/toolkit/app/chat/FileStorageSetupPopover", () => ({
  FileStorageSetupPopover: () => null,
}));
vi.mock("@/components/ui/tooltip", () => ({
  TooltipProvider: ({ children }: { children?: ReactNode }) => children,
  Tooltip: ({ children }: { children?: ReactNode }) => children,
  TooltipTrigger: ({ children }: { children?: ReactNode }) => children,
  TooltipContent: ({ children }: { children?: ReactNode }) => (
    <span data-tooltip>{children}</span>
  ),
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

import { AskAgentDock } from "./AskAgentBar";
import { DesignBottomToolbar } from "./DesignBottomToolbar";
import { useDesignToolbarCompact } from "./toolbar-controls";

const geometry = { dock: 1000 };
let resize: (() => void) | null = null;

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
          (sum, child) => sum + widthOf(child),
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
  onScale: vi.fn(),
  onFrame: vi.fn(),
  onText: vi.fn(),
  onShape: vi.fn(),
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
}: {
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
              frameToolDraws="frame"
              onFrameToolDrawsChange={vi.fn()}
              onMove={calls.onMove}
              onHand={calls.onHand}
              onScale={calls.onScale}
              onFrame={calls.onFrame}
              onText={calls.onText}
              onShape={calls.onShape}
              onMediaFiles={vi.fn()}
              onPen={calls.onPen}
              onCommentPin={calls.onCommentPin}
              canComment
              onAskAgent={askAgent.onAskAgent}
              askAgentActive={askAgent.askAgentActive}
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
  Array.from(
    toolbar().querySelectorAll(":scope > [data-design-toolbar-group]"),
  ).map((group) => group.getAttribute("data-design-toolbar-group"));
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
const tooltipTexts = () =>
  Array.from(
    container.querySelectorAll("[data-tooltip]"),
    (tooltip) => tooltip.textContent,
  );
const SELECT_LABEL = "designEditor.responsiveInteract.selectToEdit";
const CAPTURE_LABEL = "designEditor.responsiveInteract.capture";
const UNREACHABLE = "designEditor.interactCapture.notLoaded";

describe("DesignBottomToolbar folding in Design", () => {
  it("shows every tool on one row when they fit", async () => {
    await mount({ dock: 375 });

    expect(shownGroups()).toEqual([
      "move",
      "frame",
      "shapes",
      "text",
      "pen",
      "ask-agent",
      "comment",
    ]);
    expect(
      container.querySelector("[data-design-toolbar-overflow]"),
    ).toBeNull();
    expect(toolbar().dataset.designToolbarLayout).toBe("full");
    expect(toolbar().className).not.toContain("flex-wrap");
  });

  it("folds the trailing tools into More tools, keeping their order and shortcuts", async () => {
    await mount({ dock: 360 });

    expect(shownGroups()).toEqual(["move", "frame", "shapes", "text", "pen"]);
    expect(foldedEntries()).toEqual(["ask-agent", "comment"]);
    expect(
      container
        .querySelector("[data-design-toolbar-overflow]")
        ?.getAttribute("aria-label"),
    ).toBe("designEditor.tools.more");
    expect(entry("ask-agent").dataset.shortcut).toBe("/");
    expect(entry("comment").dataset.shortcut).toBe("C");
    expect(toolbar().dataset.designToolbarLayout).toBe("folded");
  });

  it("keeps Move and folds everything else as a submenu or a row", async () => {
    const calls = await mount({ dock: 120 });

    expect(shownGroups()).toEqual(["move"]);
    expect(foldedEntries()).toEqual([
      "frame",
      "shapes",
      "text",
      "pen",
      "ask-agent",
      "comment",
    ]);
    expect(entry("shapes").dataset.options).toBe(
      "rect,ellipse,line,arrow,polygon,star,image-video",
    );
    expect(entry("frame").dataset.options).toBe("frame,screen");
    await act(async () => entry("text").click());
    expect(calls.onText).toHaveBeenCalledOnce();
  });

  it("refolds on resize from cached widths, with hysteresis before growing back", async () => {
    await mount({ dock: 360 });
    expect(foldedEntries()).toEqual(["ask-agent", "comment"]);

    await resizeDock(380);
    expect(foldedEntries()).toEqual(["ask-agent", "comment"]);
    await resizeDock(383);
    expect(foldedEntries()).toEqual([]);
    expect(shownGroups()).toContain("comment");

    await resizeDock(374);
    expect(foldedEntries()).toEqual(["ask-agent", "comment"]);
  });

  it("still opens Ask agent on / while it is folded, and checks its row", async () => {
    await mount({ dock: 360 });
    expect(entry("ask-agent").dataset.active).toBe("false");

    await act(async () => {
      document.body.dispatchEvent(
        new KeyboardEvent("keydown", { key: "/", bubbles: true }),
      );
    });

    expect(
      container.querySelector("[data-design-ask-agent-bar]"),
    ).not.toBeNull();
    expect(entry("ask-agent").dataset.active).toBe("true");
  });
});

describe("DesignBottomToolbar folding in Interact", () => {
  it("shows Select, Ask agent, Comment and Capture at full width", async () => {
    await mount({ mode: "interact", dock: 228 });

    expect(shownGroups()).toEqual([
      "select",
      "ask-agent",
      "comment",
      "capture",
    ]);
    expect(
      container.querySelector("[data-probe]")?.getAttribute("data-probe"),
    ).toBe("full");
  });

  it("leaves Select and Capture enabled, with their help, when the screen can be reached", async () => {
    await mount({ mode: "interact", dock: 1000 });

    expect(toolButton(SELECT_LABEL).disabled).toBe(false);
    expect(toolButton(CAPTURE_LABEL).disabled).toBe(false);
    expect(
      tooltipTexts().some((text) =>
        text.includes("designEditor.responsiveInteract.selectToEditHint"),
      ),
    ).toBe(true);
    expect(tooltipTexts().some((text) => text.includes(UNREACHABLE))).toBe(
      false,
    );
  });

  it("disables Select, Comment and Capture, and shows the reason in place of their help", async () => {
    await mount({
      mode: "interact",
      dock: 1000,
      selectCaptureDisabledReason: UNREACHABLE,
    });

    expect(toolButton(SELECT_LABEL).disabled).toBe(true);
    expect(toolButton(CAPTURE_LABEL).disabled).toBe(true);
    const texts = tooltipTexts();
    expect(texts.filter((text) => text.includes(UNREACHABLE))).toHaveLength(3);
    expect(
      texts.some((text) =>
        text.includes("designEditor.responsiveInteract.selectToEditHint"),
      ),
    ).toBe(false);
    expect(
      texts.some((text) =>
        text.includes("designEditor.responsiveInteract.captureHint"),
      ),
    ).toBe(false);
  });

  it("folds disabled Select, Comment and Capture rows that carry the reason, and does not run Select", async () => {
    const calls = await mount({
      mode: "interact",
      dock: 200,
      selectCaptureDisabledReason: UNREACHABLE,
    });

    expect(entry("select").disabled).toBe(true);
    expect(entry("select").dataset.disabledReason).toBe(UNREACHABLE);
    expect(entry("capture").disabled).toBe(true);
    expect(entry("capture").dataset.disabledReason).toBe(UNREACHABLE);
    expect(entry("ask-agent").disabled).toBe(false);
    expect(entry("comment").disabled).toBe(true);
    expect(entry("comment").dataset.disabledReason).toBe(UNREACHABLE);
    await act(async () => entry("select").click());
    expect(calls.onSelectToEdit).not.toHaveBeenCalled();
  });

  it("folds all four tools at once on a smaller viewport", async () => {
    const calls = await mount({ mode: "interact", dock: 200 });

    expect(shownGroups()).toEqual([]);
    expect(foldedEntries()).toEqual([
      "select",
      "ask-agent",
      "comment",
      "capture",
    ]);
    expect(entry("select").dataset.shortcut).toBe("V");
    expect(entry("capture").dataset.options).toBe("page,visible,pick");
    expect(
      container.querySelector("[data-probe]")?.getAttribute("data-probe"),
    ).toBe("full");
    expect(toolbar().dataset.designToolbarLayout).toBe("folded");
    await act(async () => entry("select").click());
    expect(calls.onSelectToEdit).toHaveBeenCalledOnce();
  });

  it("compacts the browser controls once folding is not enough", async () => {
    await mount({ mode: "interact", dock: 120 });

    expect(foldedEntries()).toHaveLength(4);
    expect(
      container.querySelector("[data-probe]")?.getAttribute("data-probe"),
    ).toBe("compact");
    expect(toolbar().dataset.designToolbarLayout).toBe("smallest");

    await resizeDock(300);
    expect(shownGroups()).toEqual([
      "select",
      "ask-agent",
      "comment",
      "capture",
    ]);
    expect(
      container.querySelector("[data-probe]")?.getAttribute("data-probe"),
    ).toBe("full");
  });
});
