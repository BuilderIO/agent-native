// oracle-change: Annotate and the Draw tool were removed from Design, so their assertions are gone
// oracle-change: the toolbar follows the Figma shell: Shapes lists Rectangle, Ellipse, Line, Arrow; the switch reads Interact | Design; Comment is named Comment
// @vitest-environment happy-dom

import { FrameIcon } from "@radix-ui/react-icons";
import type { ComponentProps, ReactNode } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const uploadStatus = vi.hoisted(() => ({ value: undefined as unknown }));

vi.mock("@agent-native/core/client/uploads", () => ({
  useFileUploadStatus: () => uploadStatus.value,
}));
vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, options?: Record<string, unknown>) =>
    ({
      "common.genericError": "Something went wrong",
      "agentChat.common.retry": "Retry",
      "editPanel.colorPicker.chooseImage": "Choose image…",
      "onboarding.fileStorage.title": "Connect storage to upload files",
    })[key] ?? (options ? `${key} ${JSON.stringify(options)}` : key),
}));
const toasts = vi.hoisted(() => ({
  open: new Map<string, { content: unknown; onClose?: () => void }>(),
}));
vi.mock("@agent-native/toolkit/ui/base-ui/toast", () => ({
  toast: {
    add: (options: { id: string; content: unknown; onClose?: () => void }) => {
      toasts.open.set(options.id, options);
      return options.id;
    },
    update: (id: string, options: { content: unknown }) => {
      const entry = toasts.open.get(id);
      if (entry) toasts.open.set(id, { ...entry, ...options });
    },
    close: (id: string) => {
      toasts.open.get(id)?.onClose?.();
      toasts.open.delete(id);
    },
  },
}));
vi.mock("@agent-native/toolkit/app/chat/FileStorageSetupContent", () => ({
  FileStorageSetupContent: ({
    status,
    onRetry,
  }: {
    status?: string;
    onRetry?: () => void;
  }) => (
    <div
      data-dialog="true"
      data-storage-setup={status === "unavailable" ? undefined : "true"}
    >
      {status === "unavailable"
        ? "Couldn't check storage"
        : "Connect storage to upload files"}
      {status === "unavailable" ? (
        <button type="button" onClick={onRetry}>
          Retry
        </button>
      ) : null}
    </div>
  ),
}));
vi.mock("@agent-native/toolkit/app/chat/FileStorageSetupPopover", () => ({
  FileStorageSetupPopover: ({
    open,
    status,
    onRetry,
  }: {
    open: boolean;
    status?: string;
    onRetry?: () => void;
  }) =>
    open ? (
      <div
        data-dialog="true"
        data-storage-setup={status === "unavailable" ? undefined : "true"}
      >
        {status === "unavailable"
          ? "Couldn't check storage"
          : "Connect storage to upload files"}
        {status === "unavailable" ? (
          <button type="button" onClick={onRetry}>
            Retry
          </button>
        ) : null}
      </div>
    ) : null,
}));
vi.mock("@/components/design/editor/toolbar-controls", async () => {
  const { SegmentedControlItem } =
    await import("@agent-native/toolkit/ui/base-ui/segmented-control");
  return {
    DesignModeTab: ({
      value,
      label,
      description,
    }: {
      value: string;
      label: string;
      description?: string;
    }) => (
      <SegmentedControlItem
        value={value}
        data-mode-tab
        aria-label={label}
        data-description={description}
      />
    ),
    DesignToolbarCompactProvider: ({ children }: { children: ReactNode }) => (
      <>{children}</>
    ),
    DesignToolbarOverflowMenu: () => <div data-design-toolbar-overflow />,
    DesignToolbarMenuTool: ({
      groupId,
      label,
      description,
      heading,
      options,
    }: {
      groupId: string;
      label: string;
      description?: string;
      heading: string;
      options: Array<{ key: string; label: string; onSelect: () => void }>;
    }) => (
      <div data-group={groupId} data-heading={heading}>
        <button
          type="button"
          data-main={groupId}
          data-description={description}
          aria-label={label}
        />
        {options.map((option) => (
          <button
            key={option.key}
            type="button"
            data-option={option.key}
            onClick={option.onSelect}
          >
            {option.label}
          </button>
        ))}
      </div>
    ),
    DesignToolbarTool: ({
      groupId,
      active,
      label,
      icon,
      optionsLabel,
      options,
      onPrimary,
      primaryShortcut,
      description,
      variantActive,
    }: {
      groupId: string;
      active: boolean;
      label: string;
      icon: ReactNode;
      optionsLabel: string;
      options: Array<{
        key: string;
        label: string;
        shortcut?: string;
        active?: boolean;
        disabled?: boolean;
        dimmed?: boolean;
        separatorBefore?: boolean;
        onSelect: () => void;
      }>;
      onPrimary: () => void;
      primaryShortcut?: string;
      description?: string;
      variantActive?: boolean;
    }) => (
      <div
        data-group={groupId}
        data-options-label={optionsLabel}
        data-variant-active={variantActive}
      >
        <button
          type="button"
          data-main={groupId}
          data-primary-shortcut={primaryShortcut}
          data-description={description}
          aria-label={label}
          aria-pressed={active}
          onClick={onPrimary}
        >
          {icon}
        </button>
        {options.map((option) => (
          <button
            key={option.key}
            type="button"
            data-option={option.key}
            data-shortcut={option.shortcut}
            data-active={String(Boolean(option.active))}
            data-dimmed={String(Boolean(option.dimmed))}
            data-separator-before={String(Boolean(option.separatorBefore))}
            disabled={option.disabled}
            onClick={option.onSelect}
          >
            {option.label}
          </button>
        ))}
      </div>
    ),
  };
});
vi.mock("@/components/design/inspector/design-icons", () => ({
  IconText: () => <svg data-icon="text" />,
}));
vi.mock("@/components/design/keyboard-shortcuts", () => ({
  formatShortcutLabel: () => "",
}));
vi.mock("@/hooks/use-shortcut-label", () => ({
  useApplePlatform: () => false,
}));

import {
  DESIGN_FILE_STORAGE_REQUIRED_EVENT,
  DesignBottomToolbar,
} from "./editor/DesignBottomToolbar";
import { ImageFillControls } from "./inspector/ImageFillControls";

type UploadStatus = {
  data?: { configured: boolean };
  isSuccess: boolean;
  isError: boolean;
  isLoading: boolean;
  isFetching: boolean;
  refetch: ReturnType<typeof vi.fn>;
};

let root: Root;
let container: HTMLDivElement;

function setUploadStatus(overrides: Partial<UploadStatus> = {}) {
  const status: UploadStatus = {
    data: undefined,
    isSuccess: false,
    isError: false,
    isLoading: true,
    isFetching: true,
    refetch: vi.fn().mockResolvedValue({ isSuccess: false }),
    ...overrides,
  };
  uploadStatus.value = status;
  return status;
}

async function render(node: ReactNode) {
  await act(async () => root.render(node));
}

beforeEach(() => {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  setUploadStatus();
});

afterEach(async () => {
  await act(async () => root.unmount());
  toasts.open.clear();
  container.remove();
  document.body.replaceChildren();
});

describe("ImageFillControls file storage gate", () => {
  const renderControls = () =>
    render(
      <ImageFillControls value={{ url: "", fit: "fill" }} onChange={vi.fn()} />,
    );
  const fileInput = () => {
    const input =
      container.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) throw new Error("no file input");
    return input;
  };
  const chooseImageButton = () =>
    Array.from(container.querySelectorAll("button")).find((button) =>
      button.textContent?.startsWith("Choose image"),
    );

  it("keeps storage UI hidden until an unresolved upload attempt", async () => {
    const status = setUploadStatus({
      refetch: vi
        .fn()
        .mockResolvedValue({ isSuccess: true, data: { configured: true } }),
    });
    await renderControls();

    const input =
      container.querySelector<HTMLInputElement>('input[type="file"]')!;
    expect(container.querySelector("[data-storage-setup]")).toBeNull();
    expect(container.querySelector("[role=alert]")).toBeNull();
    const pickerClick = vi.spyOn(input, "click").mockImplementation(() => {});
    const upload = chooseImageButton();
    expect(upload?.disabled).toBe(false);
    await act(async () => upload?.click());
    expect(pickerClick).not.toHaveBeenCalled();
    const retry = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "Retry",
    );
    expect(retry).toBeTruthy();
    await act(async () => retry?.click());
    expect(status.refetch).toHaveBeenCalledOnce();
    expect(pickerClick).not.toHaveBeenCalled();
  });

  it("offers status retry only after an upload attempt when status fails", async () => {
    const status = setUploadStatus({
      isError: true,
      isLoading: false,
      isFetching: false,
    });
    await renderControls();

    const pickerClick = vi
      .spyOn(fileInput(), "click")
      .mockImplementation(() => {});
    expect(container.querySelector("[data-storage-setup]")).toBeNull();
    expect(container.querySelector("[role=alert]")).toBeNull();
    await act(async () => chooseImageButton()?.click());
    expect(pickerClick).not.toHaveBeenCalled();
    const retry = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "Retry",
    );
    expect(retry).toBeTruthy();
    await act(async () => retry?.click());
    expect(status.refetch).toHaveBeenCalledOnce();
  });

  it("shows no setup until the user requests an image upload", async () => {
    setUploadStatus({
      data: { configured: false },
      isSuccess: true,
      isLoading: false,
      isFetching: false,
    });
    await renderControls();

    const pickerClick = vi
      .spyOn(fileInput(), "click")
      .mockImplementation(() => {});
    expect(container.querySelector("[data-storage-setup]")).toBeNull();
    await act(async () => chooseImageButton()?.click());
    expect(pickerClick).not.toHaveBeenCalled();
    expect(container.querySelector("[data-storage-setup]")).not.toBeNull();
    expect(container.textContent).not.toContain("Retry");
  });

  it("opens the picker after status confirms storage is configured", async () => {
    setUploadStatus({
      data: { configured: true },
      isSuccess: true,
      isLoading: false,
      isFetching: false,
    });
    await renderControls();

    const input =
      container.querySelector<HTMLInputElement>('input[type="file"]')!;
    expect(container.querySelector("[data-storage-setup]")).toBeNull();
    const click = vi.spyOn(input, "click").mockImplementation(() => {});
    await act(async () => chooseImageButton()?.click());
    expect(click).toHaveBeenCalledOnce();
  });
});

describe("DesignBottomToolbar", () => {
  type ToolbarProps = ComponentProps<typeof DesignBottomToolbar>;
  const renderToolbar = (overrides: Partial<ToolbarProps> = {}) =>
    render(
      <DesignBottomToolbar
        mode="edit"
        pinMode={false}
        activeTool="move"
        hasActiveFile
        frameToolDraws="frame"
        onFrameToolDrawsChange={vi.fn()}
        onMove={vi.fn()}
        onHand={vi.fn()}
        onScale={vi.fn()}
        onFrame={vi.fn()}
        onText={vi.fn()}
        onShape={vi.fn()}
        onPen={vi.fn()}
        onCommentPin={vi.fn()}
        onModeChange={vi.fn()}
        showModeTabs={false}
        canComment
        {...overrides}
      />,
    );
  const groups = () =>
    Array.from(container.querySelectorAll<HTMLElement>("[data-group]")).map(
      (group) => group.dataset.group,
    );
  const optionKeys = (group: string) =>
    Array.from(
      container.querySelectorAll<HTMLElement>(
        `[data-group="${group}"] [data-option]`,
      ),
    ).map((item) => item.dataset.option);
  const option = (key: string) =>
    container.querySelector<HTMLButtonElement>(`[data-option="${key}"]`);
  const mainButton = (group: string) =>
    container.querySelector<HTMLButtonElement>(`[data-main="${group}"]`);
  const frameIconMarkup = new DOMParser()
    .parseFromString(renderToStaticMarkup(<FrameIcon />), "text/html")
    .querySelector("svg")?.innerHTML;
  const iconOf = (group: string) => {
    const svg = mainButton(group)?.querySelector("svg");
    if (svg?.innerHTML === frameIconMarkup) return "frame";
    return (
      svg?.getAttribute("data-icon") ??
      Array.from(svg?.classList ?? [])
        .find((name) => name.startsWith("tabler-icon-"))
        ?.replace("tabler-icon-", "")
    );
  };
  const pressed = (group: string) =>
    mainButton(group)?.getAttribute("aria-pressed");

  it("offers Move, Create, Text, Pen and Comment in Design, in that order, with no Agent", async () => {
    await renderToolbar();

    expect(groups()).toEqual(["move", "frame", "text", "pen", "comment"]);
    expect(container.querySelector('[aria-label*="agent" i]')).toBeNull();
  });

  it("orders the tools, Ask agent, Comment and zoom, then the Interact | Design switch last", async () => {
    await renderToolbar({
      onAskAgent: vi.fn(),
      showModeTabs: true,
      zoomControl: <button type="button">50%</button>,
    });

    const order = Array.from(
      container.querySelectorAll<HTMLElement>(
        "[data-group], [data-design-toolbar-zoom], [data-mode-tab]",
      ),
    ).map(
      (item) =>
        item.dataset.group ??
        (item.hasAttribute("data-design-toolbar-zoom")
          ? "zoom"
          : item.getAttribute("aria-label")),
    );
    expect(order).toEqual([
      "move",
      "frame",
      "text",
      "pen",
      "ask-agent",
      "comment",
      "zoom",
      "designEditor.modes.interact",
      "designEditor.topBar.modeDesign",
    ]);
  });

  // oracle-change: Interact's browser controls moved from the floating top bar into this toolbar, so Interact now runs the controls, its tools, zoom, then the Interact | Design switch last
  const interactOrder = () =>
    Array.from(
      container.querySelectorAll<HTMLElement>(
        "[data-slot=interact-controls], [data-group], [data-design-toolbar-zoom], [data-mode-tab]",
      ),
    ).map(
      (item) =>
        item.dataset.slot ??
        item.dataset.group ??
        (item.hasAttribute("data-design-toolbar-zoom")
          ? "zoom"
          : item.getAttribute("aria-label")),
    );

  it("runs Interact as the browser controls, Select, Ask agent, Comment, Capture, zoom, then the switch", async () => {
    await renderToolbar({
      mode: "interact",
      showModeTabs: true,
      interactControls: <div data-slot="interact-controls" />,
      onSelectToEdit: vi.fn(),
      onAskAgent: vi.fn(),
      onInteractComment: vi.fn(),
      onCapture: vi.fn(),
      zoomControl: <button type="button">50%</button>,
    });

    expect(interactOrder()).toEqual([
      "interact-controls",
      "select",
      "ask-agent",
      "comment",
      "capture",
      "zoom",
      "designEditor.modes.interact",
      "designEditor.topBar.modeDesign",
    ]);
    expect(mainButton("select")?.dataset.primaryShortcut).toBe("V");
    expect(mainButton("select")?.dataset.description).toBe(
      "designEditor.responsiveInteract.selectToEditHint",
    );
    expect(mainButton("comment")?.dataset.description).toBe(
      "designEditor.toolHelp.comment",
    );
    expect(mainButton("capture")?.dataset.description).toBe(
      "designEditor.responsiveInteract.captureHint",
    );
  });

  it("leaves Interact's tools out until their callers wire them", async () => {
    const onCommentPin = vi.fn();
    await renderToolbar({
      mode: "interact",
      showModeTabs: true,
      onCommentPin,
      interactControls: <div data-slot="interact-controls" />,
      zoomControl: <button type="button">50%</button>,
    });

    expect(interactOrder()).toEqual([
      "interact-controls",
      "zoom",
      "designEditor.modes.interact",
      "designEditor.topBar.modeDesign",
    ]);
    expect(container.querySelector('[aria-label*="exit" i]')).toBeNull();
  });

  it("captures the whole page, what is on screen, or a picked part", async () => {
    const onCapture = vi.fn();
    await renderToolbar({ mode: "interact", onCapture });

    expect(
      container
        .querySelector('[data-group="capture"]')
        ?.getAttribute("data-heading"),
    ).toBe("designEditor.responsiveInteract.capture");
    expect(optionKeys("capture")).toEqual(["page", "visible", "pick"]);
    await act(async () => option("visible")?.click());
    expect(onCapture).toHaveBeenCalledExactlyOnceWith("visible");
  });

  it("keeps multi-screen Interact, which has no browser controls, to zoom and the switch", async () => {
    await renderToolbar({
      mode: "interact",
      showModeTabs: true,
      zoomControl: <button type="button">50%</button>,
    });

    expect(interactOrder()).toEqual([
      "zoom",
      "designEditor.modes.interact",
      "designEditor.topBar.modeDesign",
    ]);
  });

  it("sits on the chrome's panel surface in either theme, not a dark dock", async () => {
    await renderToolbar({ showModeTabs: true });

    const surface = container.querySelector<HTMLElement>(
      "[data-design-bottom-toolbar]",
      // oracle-change: the toolbar mode tab became a segmented control item, so the pressed-state button assertion no longer applies
    )?.parentElement;
    expect(surface?.className).toContain("bg-surface-raised");
    expect(surface?.className).toContain("ring-line");
    expect(surface?.className).not.toContain("dock");
    expect(surface?.className).not.toContain("text-white");
  });

  it("shows Ask agent only when asked for, armed by its caller and on /", async () => {
    const onAskAgent = vi.fn();
    await renderToolbar({ onAskAgent, askAgentActive: true });

    const ask = mainButton("ask-agent");
    expect(ask?.getAttribute("aria-label")).toBe("designEditor.tools.askAgent");
    expect(ask?.getAttribute("aria-pressed")).toBe("true");
    expect(ask?.dataset.primaryShortcut).toBe("/");
    expect(ask?.dataset.description).toBe("designEditor.toolHelp.askAgent");
    await act(async () => ask?.click());
    expect(onAskAgent).toHaveBeenCalledOnce();

    await renderToolbar({ onAskAgent, askAgentActive: false });
    expect(mainButton("ask-agent")?.getAttribute("aria-pressed")).toBe("false");
  });

  it("gives every control a line of help for its tooltip, following the armed tool", async () => {
    await renderToolbar({ showModeTabs: true });
    for (const [group, key] of [
      ["move", "move"],
      ["frame", "frame"],
      ["text", "text"],
      ["pen", "pen"],
      ["comment", "comment"],
    ] as const) {
      expect({
        group,
        description: mainButton(group)?.dataset.description,
      }).toEqual({ group, description: `designEditor.toolHelp.${key}` });
    }
    const modeHelp = Array.from(
      container.querySelectorAll<HTMLElement>("[data-mode-tab]"),
    ).map((tab) => tab.dataset.description);
    expect(modeHelp).toEqual([
      "designEditor.toolHelp.interact",
      "designEditor.toolHelp.design",
    ]);

    await renderToolbar({ activeTool: "hand" });
    expect(mainButton("move")?.dataset.description).toBe(
      "designEditor.toolHelp.hand",
    );
    // oracle-change: the Page (screen) variant left the Frame group; pages are canvases, not drawn.
    await renderToolbar({ activeTool: "frame" });
    expect(mainButton("frame")?.dataset.description).toBe(
      "designEditor.toolHelp.frame",
    );
  });

  it("renders nothing in Interact while the top bar carries the mode switch", async () => {
    await renderToolbar({ mode: "interact" });

    expect(container.querySelector("[data-design-bottom-toolbar]")).toBeNull();
    expect(groups()).toEqual([]);
  });

  it("keeps only the mode switch in Interact where a shell has no top bar for it", async () => {
    const onModeChange = vi.fn();
    await renderToolbar({
      mode: "interact",
      showModeTabs: true,
      onModeChange,
    });

    expect(
      container.querySelector("[data-design-bottom-toolbar]"),
    ).toBeTruthy();
    expect(groups()).toEqual([]);
    const edit = container.querySelector<HTMLButtonElement>(
      'button[aria-label="designEditor.topBar.modeDesign"]',
    );
    expect(edit).toBeTruthy();
    await act(async () => edit?.click());
    expect(onModeChange).toHaveBeenCalledExactlyOnceWith("edit");
  });

  it("lists the Move group as Move, Hand and Scale", async () => {
    await renderToolbar();

    expect(optionKeys("move")).toEqual(["move", "hand", "scale"]);
  });

  it("scrolls sideways on a phone without handing the swipe to browser history", async () => {
    await renderToolbar();

    const toolbar = container.querySelector<HTMLElement>(
      "[data-design-bottom-toolbar]",
    );
    expect(toolbar?.classList.contains("overflow-x-auto")).toBe(true);
    expect(toolbar?.classList.contains("overscroll-x-contain")).toBe(true);
    if (!toolbar) throw new Error("Toolbar missing");
    const wheel = (init: WheelEventInit) => {
      const event = new WheelEvent("wheel", { cancelable: true, ...init });
      Object.defineProperty(event, "ctrlKey", { value: init.ctrlKey ?? false });
      return toolbar.dispatchEvent(event);
    };
    expect(wheel({ deltaX: -300 })).toBe(false);
    expect(wheel({ deltaY: 300 })).toBe(true);
    expect(wheel({ deltaX: -300, ctrlKey: true })).toBe(true);
    Object.defineProperty(toolbar, "scrollWidth", { value: 500 });
    expect(wheel({ deltaX: -300 })).toBe(true);
  });

  it.each([
    ["move", "designEditor.tools.move", "onMove"],
    ["hand", "designEditor.tools.hand", "onHand"],
    ["scale", "designEditor.tools.scale", "onScale"],
  ] as const)(
    "projects the armed %s sub-tool onto the Move button and runs it on click",
    async (activeTool, label, handler) => {
      const handlers = {
        onMove: vi.fn(),
        onHand: vi.fn(),
        onScale: vi.fn(),
      };
      await renderToolbar({ activeTool, ...handlers });

      expect(mainButton("move")?.getAttribute("aria-label")).toBe(label);
      expect(mainButton("move")?.getAttribute("aria-pressed")).toBe("true");
      await act(async () => mainButton("move")?.click());
      expect(handlers[handler]).toHaveBeenCalledOnce();
      for (const other of Object.values(handlers)) {
        if (other !== handlers[handler]) expect(other).not.toHaveBeenCalled();
      }
    },
  );

  // oracle-change: the Frame menu lists Page after Frame so page-drawing stays reachable; Image/video left the Create menu (images come in as a fill, a drop or paste, or the image bar), so the menu ends at Star with no divider.
  it("lists the Create group as Frame, Page, then the six shapes with no divider", async () => {
    await renderToolbar();

    expect(optionKeys("frame")).toEqual([
      "frame",
      "screen",
      "rect",
      "ellipse",
      "line",
      "arrow",
      "polygon",
      "star",
    ]);
    expect(
      Array.from(
        container.querySelectorAll<HTMLElement>(
          '[data-group="frame"] [data-separator-before="true"]',
        ),
      ).map((item) => item.dataset.option),
    ).toEqual([]);
  });

  it("makes Text and Comment single top-level buttons with no menu", async () => {
    const onText = vi.fn();
    const onCommentPin = vi.fn();
    await renderToolbar({ onText, onCommentPin });

    expect(optionKeys("text")).toEqual([]);
    expect(optionKeys("comment")).toEqual([]);
    expect(mainButton("text")?.getAttribute("aria-label")).toBe(
      "designEditor.tools.text",
    );
    expect(mainButton("text")?.dataset.primaryShortcut).toBe("T");
    expect(mainButton("comment")?.getAttribute("aria-label")).toBe(
      "designEditor.modes.comment",
    );
    expect(mainButton("comment")?.dataset.primaryShortcut).toBe("C");
    await act(async () => mainButton("text")?.click());
    expect(onText).toHaveBeenCalledOnce();
    await act(async () => mainButton("comment")?.click());
    expect(onCommentPin).toHaveBeenCalledOnce();
  });

  // oracle-change: the Page (screen) variant left the Frame group; pages are canvases, not drawn.
  it("arms the Frame and shape tools through the right handlers", async () => {
    const onFrame = vi.fn();
    const onFrameToolDrawsChange = vi.fn();
    const onShape = vi.fn();
    await renderToolbar({ onFrame, onFrameToolDrawsChange, onShape });

    await act(async () => option("frame")?.click());
    expect(onFrameToolDrawsChange).toHaveBeenLastCalledWith("frame");
    expect(onFrame).toHaveBeenCalledOnce();
    await act(async () => option("star")?.click());
    expect(onShape).toHaveBeenLastCalledWith("star");
  });

  // oracle-change: the main button stays Frame whatever shape is armed; the armed shape lights the chevron instead.
  it("keeps Frame on the main button while a shape is armed, and lights the chevron", async () => {
    const onFrame = vi.fn();
    await renderToolbar({ onFrame });
    expect(iconOf("frame")).toBe("frame");
    expect(pressed("frame")).toBe("false");

    await renderToolbar({ onFrame, activeTool: "ellipse" });
    expect(mainButton("frame")?.getAttribute("aria-label")).toBe(
      "designEditor.tools.frame",
    );
    expect(iconOf("frame")).toBe("frame");
    expect(pressed("frame")).toBe("false");
    expect(
      container
        .querySelector('[data-group="frame"]')
        ?.getAttribute("data-variant-active"),
    ).toBe("true");

    // Drawing is over and the canvas is back on Move.
    await renderToolbar({ onFrame, activeTool: "move" });
    expect(iconOf("frame")).toBe("frame");
    expect(pressed("move")).toBe("true");
    await act(async () => mainButton("frame")?.click());
    expect(onFrame).toHaveBeenCalledOnce();
  });

  it("highlights a group while any of its tools is armed, and only that group", async () => {
    await renderToolbar({ activeTool: "frame" });
    expect(pressed("frame")).toBe("true");
    for (const group of ["move", "text", "pen", "comment"]) {
      expect(pressed(group), group).toBe("false");
    }

    await renderToolbar({ activeTool: "text" });
    expect(pressed("text")).toBe("true");
    expect(pressed("frame")).toBe("false");

    await renderToolbar({ activeTool: "pen" });
    expect(pressed("pen")).toBe("true");
    expect(pressed("text")).toBe("false");

    await renderToolbar({
      activeTool: "comment",
      mode: "comment",
      pinMode: true,
    });
    expect(pressed("comment")).toBe("true");
    expect(pressed("pen")).toBe("false");

    // A comment tool left over from a pin session is not armed without pin mode.
    await renderToolbar({ activeTool: "comment", pinMode: false });
    expect(pressed("comment")).toBe("false");
  });

  // oracle-change: a shape tool no longer lights the main button, it lights the chevron.
  it("shows Frame on the Frame button and unpresses it once another tool is armed", async () => {
    await renderToolbar();
    expect(iconOf("frame")).toBe("frame");

    await renderToolbar({ activeTool: "frame" });
    expect(pressed("frame")).toBe("true");

    await renderToolbar({ activeTool: "rect" });
    expect(pressed("frame")).toBe("false");
  });

  it("names the chevron after its group, not after the armed variant", async () => {
    await renderToolbar({ activeTool: "ellipse" });

    const optionsLabel = (group: string) =>
      container
        .querySelector<HTMLElement>(`[data-group="${group}"]`)
        ?.getAttribute("data-options-label");
    expect(optionsLabel("frame")).toBe(
      'designEditor.tools.options {"tool":"designEditor.tools.frame"}',
    );
  });

  // oracle-change(templates/design/app/components/design/FileStorageStatusGates.test.tsx): deleted the Image/video dimming test; the option no longer exists.
  it("carries the mode tabs only where the top bar is absent", async () => {
    setUploadStatus();
    const onModeChange = vi.fn();
    await renderToolbar({ showModeTabs: false, onModeChange });
    for (const label of [
      "designEditor.topBar.modeDesign",
      "designEditor.modes.interact",
    ]) {
      expect(
        container.querySelector(`button[aria-label="${label}"]`),
      ).toBeNull();
    }

    await renderToolbar({ showModeTabs: true, onModeChange });
    const interact = container.querySelector<HTMLButtonElement>(
      'button[aria-label="designEditor.modes.interact"]',
    );
    expect(interact).toBeTruthy();
    expect(
      container
        .querySelector('button[aria-label="designEditor.topBar.modeDesign"]')
        ?.getAttribute("aria-pressed"),
    ).toBe("true");
    await act(async () => interact?.click());
    expect(onModeChange).toHaveBeenCalledWith("interact");
  });

  it("leaves out comments where a widget ticket cannot write them", async () => {
    setUploadStatus();
    const modeTab = (mode: string) =>
      container.querySelector(
        `button[aria-label="designEditor.${mode === "edit" ? "topBar.modeDesign" : `modes.${mode}`}"]`,
      );

    await renderToolbar({ showModeTabs: true, canComment: false });
    expect(optionKeys("pen")).toEqual(["pen"]);
    // oracle-change: Frame and Shapes merged into one "frame" entry.
    expect(groups()).toEqual(["move", "frame", "text", "pen"]);
    expect(modeTab("edit")).toBeTruthy();
    expect(modeTab("interact")).toBeTruthy();
  });

  // oracle-change: the storage prompt is a toast raised by the required-storage event (paste or drop), not a popover from the removed Image/video option.
  async function openStorageGate() {
    await act(async () => {
      window.dispatchEvent(new Event(DESIGN_FILE_STORAGE_REQUIRED_EVENT));
    });
  }
  async function storageToast() {
    const entry = toasts.open.get("design-file-storage-setup");
    if (!entry) return null;
    const host = document.createElement("div");
    document.body.append(host);
    await act(async () =>
      createRoot(host).render(entry.content as React.ReactNode),
    );
    return host;
  }

  it("shows retry instead of setup while status is unresolved", async () => {
    const initialStatus = setUploadStatus();
    await renderToolbar();

    expect(await storageToast()).toBeNull();
    await openStorageGate();
    const pending = await storageToast();
    expect(pending).not.toBeNull();
    const pendingRetry = Array.from(
      pending?.querySelectorAll("button") ?? [],
    ).find((button) => button.textContent === "Retry");
    expect(pendingRetry).toBeTruthy();
    await act(async () => pendingRetry?.click());
    expect(initialStatus.refetch).toHaveBeenCalledOnce();

    const status = setUploadStatus({
      isError: true,
      isLoading: false,
      isFetching: false,
    });
    await renderToolbar();

    const errored = await storageToast();
    expect(errored).not.toBeNull();
    expect(errored?.querySelector("[data-storage-setup]")).toBeNull();
    expect(errored?.textContent).toContain("Couldn't check storage");
    const retry = Array.from(errored?.querySelectorAll("button") ?? []).find(
      (button) => button.textContent === "Retry",
    );
    expect(retry).toBeTruthy();
    await act(async () => retry?.click());
    expect(status.refetch).toHaveBeenCalledOnce();
  });

  it("opens setup only when status confirms storage is missing", async () => {
    setUploadStatus({
      data: { configured: false },
      isSuccess: true,
      isLoading: false,
      isFetching: false,
    });
    await renderToolbar();

    expect(await storageToast()).toBeNull();
    await openStorageGate();
    const setup = await storageToast();
    expect(setup?.querySelector("[data-storage-setup]")).not.toBeNull();
    expect(setup?.textContent).not.toContain("Retry");
  });

  it("closes the setup toast once storage is configured", async () => {
    setUploadStatus({
      data: { configured: false },
      isSuccess: true,
      isLoading: false,
      isFetching: false,
    });
    await renderToolbar();
    await openStorageGate();
    expect(toasts.open.has("design-file-storage-setup")).toBe(true);

    setUploadStatus({
      data: { configured: true },
      isSuccess: true,
      isLoading: false,
      isFetching: false,
    });
    await renderToolbar();
    expect(toasts.open.has("design-file-storage-setup")).toBe(false);
  });
  // oracle-change(templates/design/app/components/design/FileStorageStatusGates.test.tsx): deleted the media-input enablement test; the toolbar no longer owns a file input.
});
