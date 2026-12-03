// oracle-change: Annotate and the Draw tool were removed from Design, so their assertions are gone
// oracle-change: the toolbar follows the Figma shell: Shapes lists Rectangle, Ellipse, Line, Arrow; the switch reads Interact | Design; Comment is named Comment
// @vitest-environment happy-dom

import type {
  ButtonHTMLAttributes,
  ComponentProps,
  InputHTMLAttributes,
  ReactNode,
} from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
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
vi.mock("@/components/ui/button", () => ({
  Button: ({
    children,
    className,
    size: _size,
    variant: _variant,
    ...props
  }: ButtonHTMLAttributes<HTMLButtonElement> & {
    size?: string;
    variant?: string;
  }) => (
    <button {...props} className={className}>
      {children}
    </button>
  ),
}));
vi.mock("@/components/ui/input", () => ({
  Input: (props: InputHTMLAttributes<HTMLInputElement>) => <input {...props} />,
}));
vi.mock("@/components/ui/select", () => ({
  Select: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SelectContent: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  SelectItem: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SelectTrigger: ({
    children,
    ...props
  }: ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button {...props}>{children}</button>
  ),
  SelectValue: () => null,
}));
vi.mock("@/components/ui/tooltip", () => ({
  TooltipProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
  Tooltip: ({ children }: { children: ReactNode }) => <>{children}</>,
  TooltipContent: ({ children }: { children: ReactNode }) => <>{children}</>,
  TooltipTrigger: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/ui/dialog", () => ({
  Dialog: ({ open, children }: { open: boolean; children: ReactNode }) =>
    open ? <div data-dialog="true">{children}</div> : null,
  DialogContent: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  DialogHeader: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  DialogTitle: ({ children }: { children: ReactNode }) => <h2>{children}</h2>,
}));
vi.mock("@/components/design/editor/toolbar-controls", () => ({
  DesignModeTab: ({
    active,
    label,
    description,
    onClick,
  }: {
    active: boolean;
    label: string;
    description?: string;
    onClick: () => void;
  }) => (
    <button
      type="button"
      data-mode-tab
      aria-label={label}
      aria-pressed={active}
      data-description={description}
      onClick={onClick}
    />
  ),
  DesignPenToolIcon: () => <svg data-icon="pen" />,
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
  }) => (
    <div data-group={groupId} data-options-label={optionsLabel}>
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
}));
vi.mock("@/components/design/inspector/design-icons", () => ({
  IconText: () => <svg data-icon="text" />,
}));
vi.mock("@/components/design/keyboard-shortcuts", () => ({
  formatShortcutLabel: () => "",
}));
vi.mock("@/hooks/use-shortcut-label", () => ({
  useApplePlatform: () => false,
}));

import { DesignBottomToolbar } from "./editor/DesignBottomToolbar";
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
  container.remove();
  document.body.replaceChildren();
});

describe("ImageFillControls file storage gate", () => {
  const renderControls = () =>
    render(
      <ImageFillControls value={{ url: "", fit: "fill" }} onChange={vi.fn()} />,
    );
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
    expect(input.disabled).toBe(true);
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

    expect(
      container.querySelector<HTMLInputElement>('input[type="file"]')?.disabled,
    ).toBe(true);
    expect(container.querySelector("[data-storage-setup]")).toBeNull();
    expect(container.querySelector("[role=alert]")).toBeNull();
    await act(async () => chooseImageButton()?.click());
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

    expect(
      container.querySelector<HTMLInputElement>('input[type="file"]')?.disabled,
    ).toBe(true);
    expect(container.querySelector("[data-storage-setup]")).toBeNull();
    await act(async () => chooseImageButton()?.click());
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
    expect(input.disabled).toBe(false);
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
        onMediaFiles={vi.fn()}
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
  /** The icon a group's main button draws: a Tabler icon's name, or the stand-in's. */
  const iconOf = (group: string) => {
    const svg = mainButton(group)?.querySelector("svg");
    return (
      svg?.getAttribute("data-icon") ??
      Array.from(svg?.classList ?? [])
        .find((name) => name.startsWith("tabler-icon-"))
        ?.replace("tabler-icon-", "")
    );
  };
  const pressed = (group: string) =>
    mainButton(group)?.getAttribute("aria-pressed");

  it("offers Move, Frame, Shapes, Text, Pen and Comment in Design, in that order, with no Agent", async () => {
    await renderToolbar();

    expect(groups()).toEqual([
      "move",
      "frame",
      "shapes",
      "text",
      "pen",
      "comment",
    ]);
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
      "shapes",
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

    const toolbar = container.querySelector<HTMLElement>(
      "[data-design-bottom-toolbar]",
    );
    expect(toolbar?.className).toContain("bg-[var(--design-editor-panel-bg)]");
    expect(toolbar?.className).toContain("border-border");
    expect(toolbar?.className).toContain("text-foreground");
    expect(toolbar?.className).not.toContain("dock");
    expect(toolbar?.className).not.toContain("text-white");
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
      ["shapes", "rect"],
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
    await renderToolbar({ activeTool: "frame", frameToolDraws: "screen" });
    expect(mainButton("frame")?.dataset.description).toBe(
      "designEditor.toolHelp.screen",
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

  it("lists the Frame group as Frame and Screen only", async () => {
    await renderToolbar();

    expect(optionKeys("frame")).toEqual(["frame", "screen"]);
  });

  it("lists the Shapes group as the six shapes, then Image/video after a divider", async () => {
    await renderToolbar();

    expect(optionKeys("shapes")).toEqual([
      "rect",
      "ellipse",
      "line",
      "arrow",
      "polygon",
      "star",
      "image-video",
    ]);
    expect(
      Array.from(
        container.querySelectorAll<HTMLElement>(
          '[data-group="shapes"] [data-separator-before="true"]',
        ),
      ).map((item) => item.dataset.option),
    ).toEqual(["image-video"]);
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

  it("arms the Frame, Screen and shape tools through the right handlers", async () => {
    const onFrame = vi.fn();
    const onFrameToolDrawsChange = vi.fn();
    const onShape = vi.fn();
    await renderToolbar({ onFrame, onFrameToolDrawsChange, onShape });

    await act(async () => option("screen")?.click());
    expect(onFrameToolDrawsChange).toHaveBeenLastCalledWith("screen");
    expect(onFrame).toHaveBeenCalledOnce();
    await act(async () => option("frame")?.click());
    expect(onFrameToolDrawsChange).toHaveBeenLastCalledWith("frame");
    expect(onFrame).toHaveBeenCalledTimes(2);
    await act(async () => option("star")?.click());
    expect(onShape).toHaveBeenLastCalledWith("star");
  });

  it("shows the armed shape on the Shapes button while inserting, and keeps it, unarmed, afterwards", async () => {
    const onShape = vi.fn();
    await renderToolbar({ onShape });
    expect(iconOf("shapes")).toBe("square");
    expect(pressed("shapes")).toBe("false");

    await renderToolbar({ onShape, activeTool: "ellipse" });
    expect(mainButton("shapes")?.getAttribute("aria-label")).toBe(
      "designEditor.tools.ellipse",
    );
    expect(iconOf("shapes")).toBe("oval");
    expect(pressed("shapes")).toBe("true");

    // The tool changes under the toolbar, as a hotkey would change it.
    await renderToolbar({ onShape, activeTool: "line" });
    expect(iconOf("shapes")).toBe("line");
    expect(pressed("shapes")).toBe("true");

    // Drawing is over and the canvas is back on Move.
    await renderToolbar({ onShape, activeTool: "move" });
    expect(iconOf("shapes")).toBe("line");
    expect(pressed("shapes")).toBe("false");
    expect(pressed("move")).toBe("true");
    await act(async () => mainButton("shapes")?.click());
    expect(onShape).toHaveBeenCalledExactlyOnceWith("line");
  });

  it("highlights a group while any of its tools is armed, and only that group", async () => {
    await renderToolbar({ activeTool: "star" });
    expect(pressed("shapes")).toBe("true");
    for (const group of ["move", "frame", "text", "pen", "comment"]) {
      expect(pressed(group), group).toBe("false");
    }

    await renderToolbar({ activeTool: "text" });
    expect(pressed("text")).toBe("true");
    expect(pressed("shapes")).toBe("false");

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

  it("shows the armed Frame or Screen on the Frame button and keeps the last one once another tool is armed", async () => {
    await renderToolbar();
    expect(iconOf("frame")).toBe("frame");

    await renderToolbar({ activeTool: "frame", frameToolDraws: "screen" });
    expect(mainButton("frame")?.getAttribute("aria-label")).toBe(
      "designEditor.tools.screen",
    );
    expect(iconOf("frame")).toBe("devices");
    expect(pressed("frame")).toBe("true");

    await renderToolbar({ activeTool: "rect", frameToolDraws: "screen" });
    expect(mainButton("frame")?.getAttribute("aria-label")).toBe(
      "designEditor.tools.screen",
    );
    expect(pressed("frame")).toBe("false");
    expect(pressed("shapes")).toBe("true");
  });

  it("names every chevron after its group, not after the armed variant", async () => {
    await renderToolbar({ activeTool: "ellipse" });

    const optionsLabel = (group: string) =>
      container
        .querySelector<HTMLElement>(`[data-group="${group}"]`)
        ?.getAttribute("data-options-label");
    expect(optionsLabel("frame")).toBe(
      'designEditor.tools.options {"tool":"designEditor.tools.frame"}',
    );
    expect(optionsLabel("shapes")).toBe(
      'designEditor.tools.options {"tool":"designEditor.tools.shapes"}',
    );
  });

  it("dims Image/video until storage is configured but keeps it clickable", async () => {
    await renderToolbar();
    expect(option("image-video")?.getAttribute("data-dimmed")).toBe("true");

    setUploadStatus({
      data: { configured: true },
      isSuccess: true,
      isLoading: false,
      isFetching: false,
    });
    await renderToolbar();
    expect(option("image-video")?.getAttribute("data-dimmed")).toBe("false");
  });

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
    expect(groups()).toEqual(["move", "frame", "shapes", "text", "pen"]);
    expect(modeTab("edit")).toBeTruthy();
    expect(modeTab("interact")).toBeTruthy();
  });

  async function openImageVideoGate() {
    const imageVideo = container.querySelector<HTMLButtonElement>(
      '[data-option="image-video"]',
    );
    expect(imageVideo).toBeTruthy();
    await act(async () => imageVideo?.click());
  }

  it("shows retry instead of setup while status is unresolved", async () => {
    const initialStatus = setUploadStatus();
    await renderToolbar();

    expect(container.querySelector("[data-dialog]")).toBeNull();
    await openImageVideoGate();
    expect(container.querySelector("[data-dialog]")).not.toBeNull();
    const pendingRetry = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "Retry",
    );
    expect(pendingRetry).toBeTruthy();
    await act(async () => pendingRetry?.click());
    expect(initialStatus.refetch).toHaveBeenCalledOnce();

    const status = setUploadStatus({
      isError: true,
      isLoading: false,
      isFetching: false,
    });
    await renderToolbar();

    expect(
      container.querySelector<HTMLInputElement>('input[type="file"]')?.disabled,
    ).toBe(true);
    expect(container.querySelector("[data-dialog]")).not.toBeNull();
    expect(container.querySelector("[data-storage-setup]")).toBeNull();
    expect(container.textContent).toContain("Couldn't check storage");
    const retry = Array.from(container.querySelectorAll("button")).find(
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

    expect(container.querySelector("[data-dialog]")).toBeNull();
    await openImageVideoGate();
    expect(container.querySelector("[data-storage-setup]")).not.toBeNull();
    expect(container.textContent).not.toContain("Retry");
  });

  it("enables media selection only after status confirms storage is configured", async () => {
    setUploadStatus({
      data: { configured: true },
      isSuccess: true,
      isLoading: false,
      isFetching: false,
    });
    await renderToolbar();

    const mediaInput =
      container.querySelector<HTMLInputElement>('input[type="file"]');
    expect(mediaInput?.disabled).toBe(false);
    const click = vi.spyOn(mediaInput!, "click");
    await openImageVideoGate();
    expect(click).toHaveBeenCalledOnce();
    expect(container.querySelector("[data-storage-setup]")).toBeNull();
  });
});
