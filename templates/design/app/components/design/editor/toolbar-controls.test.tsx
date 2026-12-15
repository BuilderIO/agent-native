// @vitest-environment happy-dom

import { SegmentedControl } from "@agent-native/toolkit/ui/base-ui/segmented-control";
import { Toolbar } from "@agent-native/toolkit/ui/base-ui/toolbar";
import { act, cloneElement, type ReactElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  DesignModeTab,
  DesignToolbarButton,
  DesignToolbarMenuTool,
  DesignToolbarOverflowMenu,
  DesignToolbarTool,
  type DesignToolbarOption,
} from "./toolbar-controls";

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
}));
vi.mock("@/hooks/use-shortcut-label", () => ({
  useApplePlatform: () => true,
}));

let container: HTMLDivElement;
let root: Root;

const renderInToolbar = (ui: ReactNode) => root.render(<Toolbar>{ui}</Toolbar>);

beforeEach(() => {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  document.body.replaceChildren();
});

const option = (
  key: string,
  extra: Partial<DesignToolbarOption> = {},
): DesignToolbarOption => ({
  key,
  label: key,
  icon: null,
  onSelect: vi.fn(),
  ...extra,
});

function press(element: Element) {
  const init = { bubbles: true, cancelable: true, button: 0 };
  element.dispatchEvent(
    new PointerEvent("pointerdown", { ...init, pointerType: "mouse" }),
  );
  element.dispatchEvent(new MouseEvent("mousedown", init));
  element.dispatchEvent(
    new PointerEvent("pointerup", { ...init, pointerType: "mouse" }),
  );
  element.dispatchEvent(new MouseEvent("mouseup", init));
  element.dispatchEvent(new MouseEvent("click", init));
}

async function renderTool(
  props: Partial<Parameters<typeof DesignToolbarTool>[0]> = {},
) {
  await act(async () =>
    renderInToolbar(
      <DesignToolbarTool
        groupId="frame"
        active={false}
        label="Rectangle"
        icon={null}
        optionsLabel="Frame options"
        options={[option("frame"), option("rect")]}
        onPrimary={vi.fn()}
        {...props}
      />,
    ),
  );
}

async function openMenu() {
  const chevron = container.querySelector<HTMLButtonElement>(
    'button[aria-label="Frame options"]',
  )!;
  await act(async () => press(chevron));
}

describe("DesignToolbarTool", () => {
  it("is disabled with the reason as its help line, and does not run", async () => {
    const onPrimary = vi.fn();
    await renderTool({
      label: "Select to edit",
      onPrimary,
      description: "Click an element to edit it",
      disabled: true,
      disabledReason: "Open a design screen to use this",
    });

    const tool = must(
      container.querySelector<HTMLButtonElement>(
        'button[aria-label="Select to edit"]',
      ),
    );
    expect(tool.disabled).toBe(true);
    await act(async () => tool.click());
    expect(onPrimary).not.toHaveBeenCalled();
    const tooltip = must(container.querySelector("[data-tooltip]"));
    expect(tooltip.textContent).toBe(
      "Select to editOpen a design screen to use this",
    );
  });

  it("is a toggle tool beside a toolbar-button chevron", async () => {
    await renderTool();

    const group = container.querySelector<HTMLElement>(
      '[data-design-toolbar-group="frame"]',
    )!;
    // oracle-change: toolbar group and button styling moved from Tailwind class strings to design-system part classes and data-color attributes
    expect(group.className).toContain("toolbar-group");
    const buttons = group.querySelectorAll("button");
    expect(buttons.item(0).className).toContain("toggle");
    expect(buttons.item(1).className).toContain("toolbar-button");
  });

  it("names the tool by the armed variant and the chevron by the group", async () => {
    await renderTool({ active: true });

    const tool = container.querySelector('button[aria-label="Rectangle"]');
    expect(tool?.getAttribute("aria-pressed")).toBe("true");
    expect(
      container.querySelector('button[aria-label="Frame options"]'),
    ).not.toBeNull();
    expect(tool?.getAttribute("data-color")).toBe("accent");
    expect(
      container
        .querySelector('button[aria-label="Frame options"]')
        ?.getAttribute("data-color"),
    ).toBeNull();
  });

  it("leaves the armed tool gray while it is not armed", async () => {
    await renderTool({ active: false });

    const tool = container.querySelector('button[aria-label="Rectangle"]');
    expect(tool?.getAttribute("aria-pressed")).toBe("false");
    expect(tool?.getAttribute("data-color")).toBe("gray");
  });

  it("drops the chevron for a group with a single item", async () => {
    await renderTool({ options: [option("pen")], optionsLabel: "Pen options" });

    expect(container.querySelectorAll("button")).toHaveLength(1);
    expect(
      container.querySelector('button[aria-label="Pen options"]'),
    ).toBeNull();
  });

  it("runs the primary action from the tool, not the chevron", async () => {
    const onPrimary = vi.fn();
    await renderTool({ onPrimary });

    await act(async () =>
      container
        .querySelector<HTMLButtonElement>('button[aria-label="Rectangle"]')
        ?.click(),
    );
    expect(onPrimary).toHaveBeenCalledOnce();
  });

  it("shows the primary shortcut in the tooltip beside the label", async () => {
    await renderTool({ primaryShortcut: "R" });

    expect(container.querySelector("[data-tooltip]")?.textContent).toBe(
      "RectangleR",
    );
  });

  it("shows the shortcut as keycaps and a line of help under the name", async () => {
    await renderTool({
      label: "Arrow",
      primaryShortcut: "shift+l",
      description: "Drag to draw a line with an arrowhead",
    });

    const tooltip = container.querySelector("[data-tooltip]");
    if (!tooltip) throw new Error("Tooltip missing");
    expect(
      Array.from(tooltip.querySelectorAll("kbd")).map((kbd) => kbd.textContent),
    ).toEqual(["⇧", "L"]);
    expect(tooltip.textContent).toBe(
      "Arrow⇧LDrag to draw a line with an arrowhead",
    );
  });

  it("opens a menu that lists the items, draws a divider where asked, and dims without disabling", async () => {
    const onSelect = vi.fn();
    await renderTool({
      options: [
        option("frame", { shortcut: "F" }),
        option("image-video", { dimmed: true, onSelect }),
        option("rect", { separatorBefore: true }),
      ],
    });

    await openMenu();

    const items = Array.from(
      document.body.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    );
    expect(items.map((item) => item.dataset.option)).toEqual([
      "frame",
      "image-video",
      "rect",
    ]);
    expect(document.body.querySelectorAll('[role="separator"]')).toHaveLength(
      1,
    );
    const dimmed = items[1]!;
    expect(dimmed.getAttribute("aria-disabled")).toBe("true");
    expect(dimmed.hasAttribute("data-disabled")).toBe(false);
    expect(dimmed.className).toContain("opacity-50");
    expect(items[0]!.textContent).toContain("F");
    await act(async () => dimmed.click());
    expect(onSelect).toHaveBeenCalledOnce();
  });
});

describe("DesignModeTab", () => {
  it("names the mode in its tooltip with a line of help", async () => {
    await act(async () =>
      root.render(
        <SegmentedControl value="interact">
          <DesignModeTab
            value="interact"
            label="Interact"
            description="Use the running app"
            icon={null}
          />
        </SegmentedControl>,
      ),
    );

    expect(container.querySelector("[data-tooltip]")?.textContent).toBe(
      "InteractUse the running app",
    );
    expect(
      container
        .querySelector('button[aria-label="Interact"]')
        ?.getAttribute("aria-pressed"),
    ).toBe("true");
  });
});

function must<T>(value: T | null | undefined): T {
  if (value == null) throw new Error("expected element is missing");
  return value;
}

describe("DesignToolbarButton", () => {
  it("runs its action, and neither runs nor looks live while disabled", async () => {
    const onClick = vi.fn();
    await act(async () =>
      renderInToolbar(
        <>
          <DesignToolbarButton label="Back" icon={null} onClick={onClick} />
          <DesignToolbarButton
            label="Forward"
            icon={null}
            disabled
            onClick={onClick}
          />
        </>,
      ),
    );
    const back = must(
      container.querySelector<HTMLButtonElement>('button[aria-label="Back"]'),
    );
    const forward = must(
      container.querySelector<HTMLButtonElement>(
        'button[aria-label="Forward"]',
      ),
    );
    expect(back.hasAttribute("aria-pressed")).toBe(false);
    expect(forward.disabled).toBe(true);
    await act(async () => {
      back.click();
      forward.click();
    });
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe("DesignToolbarMenuTool", () => {
  it("opens its menu from the tool itself, under a heading", async () => {
    const onSelect = vi.fn();
    await act(async () =>
      renderInToolbar(
        <DesignToolbarMenuTool
          groupId="capture"
          label="Capture to the canvas"
          icon={null}
          heading="Capture to the canvas"
          options={[option("page", { onSelect }), option("visible")]}
        />,
      ),
    );
    const tool = must(
      container.querySelector<HTMLButtonElement>(
        'button[aria-label="Capture to the canvas"]',
      ),
    );
    await act(async () => press(tool));
    const menu = document.body.querySelector('[role="menu"]');
    expect(menu?.firstElementChild?.textContent).toBe("Capture to the canvas");
    const items = Array.from(
      document.body.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    );
    expect(items.map((item) => item.dataset.option)).toEqual([
      "page",
      "visible",
    ]);
    await act(async () => must(items[0]).click());
    expect(onSelect).toHaveBeenCalledOnce();
  });
});

describe("DesignToolbarOverflowMenu", () => {
  it("lists a disabled row with its reason on hover, and does not run it", async () => {
    const onSelect = vi.fn();
    await act(async () =>
      renderInToolbar(
        <DesignToolbarOverflowMenu
          label="More tools"
          entries={[
            {
              key: "select",
              label: "Select to edit",
              icon: null,
              shortcut: "V",
              disabled: true,
              disabledReason: "Open a design screen to use this",
              onSelect,
            },
          ]}
        />,
      ),
    );
    const trigger = must(
      container.querySelector<HTMLButtonElement>(
        'button[aria-label="More tools"]',
      ),
    );
    await act(async () => press(trigger));

    const row = must(
      document.body.querySelector<HTMLElement>(
        '[data-overflow-entry="select"]',
      ),
    );
    expect(row.getAttribute("data-disabled")).not.toBeNull();
    expect(
      Array.from(document.body.querySelectorAll("[data-tooltip]")).map(
        (tooltip) => tooltip.textContent,
      ),
    ).toContain("Open a design screen to use this");
    await act(async () => row.click());
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("is a More tools menu button whose rows carry the shortcut and a check while on", async () => {
    const onComment = vi.fn();
    await act(async () =>
      renderInToolbar(
        <DesignToolbarOverflowMenu
          label="More tools"
          entries={[
            {
              key: "select",
              label: "Select to edit",
              icon: null,
              shortcut: "V",
              active: true,
              onSelect: vi.fn(),
            },
            {
              key: "comment",
              label: "Comment",
              icon: null,
              shortcut: "C",
              onSelect: onComment,
            },
            {
              key: "capture",
              label: "Capture to the canvas",
              icon: null,
              options: [option("page"), option("visible"), option("pick")],
            },
          ]}
        />,
      ),
    );
    const trigger = must(
      container.querySelector<HTMLButtonElement>(
        'button[aria-label="More tools"]',
      ),
    );
    expect(container.querySelector("[data-tooltip]")?.textContent).toBe(
      "More tools",
    );
    expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");

    await act(async () => press(trigger));

    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    const rows = Array.from(
      document.body.querySelectorAll<HTMLElement>("[data-overflow-entry]"),
    );
    expect(rows.map((row) => row.dataset.overflowEntry)).toEqual([
      "select",
      "comment",
      "capture",
    ]);
    const [select, comment, capture] = rows;
    expect(must(select).getAttribute("aria-current")).toBe("true");
    expect(must(select).querySelector("svg")).not.toBeNull();
    expect(must(select).textContent).toBe("Select to editV");
    expect(must(comment).getAttribute("aria-current")).toBeNull();
    expect(must(comment).querySelector("svg")).toBeNull();
    expect(must(capture).getAttribute("aria-haspopup")).toBe("menu");

    await act(async () => must(comment).click());
    expect(onComment).toHaveBeenCalledOnce();
  });
});
