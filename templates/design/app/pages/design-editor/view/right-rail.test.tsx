// @vitest-environment happy-dom

import { act, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

import type { EditorContentAndComponents } from "../domains/use-editor-content-and-components";
import type { EditorCore } from "../domains/use-editor-core";
import type { EditorHistory } from "../domains/use-editor-history";
import { renderRightRail } from "./right-rail";

vi.mock("@/components/design/EditPanel", () => ({
  EditPanel: () => <div data-slot="edit-panel" />,
}));

function must<T>(value: T | null | undefined): T {
  if (value == null) throw new Error("expected element is missing");
  return value;
}

type RailArgs = Parameters<typeof renderRightRail>[0];

function railArgs(overrides: {
  widgetEmbed: boolean;
  rightSidebarVisible: boolean;
  minimalUi?: boolean;
  urlScreenBar?: ReactElement | null;
  leftDrawerCoversCanvas?: boolean;
  leftInset?: number;
  minimalPageSwitcher?: ReactElement | null;
  mode?: "edit" | "comment" | "interact";
}): RailArgs {
  return {
    editorCore: {
      t: (key: string) => key,
      mode: overrides.mode ?? "edit",
      hostOwnsChrome: false,
      widgetEmbed: overrides.widgetEmbed,
    } as unknown as EditorCore,
    editorHistory: {
      rightSidebarContentRef: { current: null },
      minimalUi: overrides.minimalUi ?? true,
      rightSidebarWidth: 240,
      setRightSidebarWidth: vi.fn(),
      startSidebarResize: vi.fn(),
      setFloatingTopChromeHeight: vi.fn(),
    } as unknown as EditorHistory,
    editorContentAndComponents: {
      uiHidden: false,
    } as unknown as EditorContentAndComponents,
    projectTitleControl: <button data-slot="title">Product Launch</button>,
    projectMenu: <button data-slot="app-menu" />,
    minimalUiToggle: <button data-slot="minimal-toggle" />,
    minimalPageSwitcher: overrides.minimalPageSwitcher ?? null,
    rightSidebarActions: <div data-slot="actions">Share</div>,
    urlScreenBar: overrides.urlScreenBar ?? null,
    rightSidebarVisible: overrides.rightSidebarVisible,
    floatingHeadAllowed: true,
    leftDrawerCoversCanvas: overrides.leftDrawerCoversCanvas ?? false,
    leftInset: overrides.leftInset ?? 0,
    reviewUnreadCount: 0,
    editPanelProps: {} as RailArgs["editPanelProps"],
  };
}

async function mount(element: ReactElement) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(element);
  });
  return {
    host,
    unmount: () => act(async () => root.unmount()).then(() => host.remove()),
  };
}

describe.each([
  ["an MCP widget", true],
  ["the standard editor", false],
])("minimal-UI right rail in %s", (_name, widgetEmbed) => {
  it("shows the title pill with the minimal-UI toggle", async () => {
    const { host, unmount } = await mount(
      <>
        {renderRightRail(railArgs({ widgetEmbed, rightSidebarVisible: false }))}
      </>,
    );
    const pill = host.querySelector('[data-design-minimal-bar="left"]');
    expect(pill?.querySelector('[data-slot="title"]')?.textContent).toBe(
      "Product Launch",
    );
    expect(pill?.querySelector('[data-slot="minimal-toggle"]')).not.toBeNull();
    await unmount();
  });

  it("puts the page switcher under the file name", async () => {
    const { host, unmount } = await mount(
      <>
        {renderRightRail(
          railArgs({
            widgetEmbed,
            rightSidebarVisible: false,
            minimalPageSwitcher: (
              <button data-slot="page-switcher">Home</button>
            ),
          }),
        )}
      </>,
    );
    const title = must(
      host.querySelector(
        '[data-design-minimal-bar="left"] [data-slot="title"]',
      ),
    );
    expect(title.nextElementSibling?.getAttribute("data-slot")).toBe(
      "page-switcher",
    );
    await unmount();
  });

  it("shows the right pill with Share while no inspector is open", async () => {
    const { host, unmount } = await mount(
      <>
        {renderRightRail(railArgs({ widgetEmbed, rightSidebarVisible: false }))}
      </>,
    );
    expect(
      host.querySelector(
        '[data-design-minimal-bar="right"] [data-slot="actions"]',
      ),
    ).not.toBeNull();
    await unmount();
  });

  it("keeps the same floating bar offset and inspector box", async () => {
    const { host, unmount } = await mount(
      <>
        {renderRightRail(railArgs({ widgetEmbed, rightSidebarVisible: true }))}
      </>,
    );
    const bar = host.querySelector<HTMLElement>(
      "[data-design-minimal-ui] > div",
    );
    expect(bar?.style.paddingTop).toBe("");
    const panel = host.querySelector<HTMLElement>(
      '[data-design-chrome-region="right-panel"]',
    );
    expect(panel?.style.top).toBe("");
    expect(panel?.style.width).toBe("240px");
    expect(panel?.querySelector('[data-slot="edit-panel"]')).not.toBeNull();
    expect(panel?.querySelector('[data-slot="actions"]')).not.toBeNull();
    await unmount();
  });
});

// oracle-change: Interact's controls moved into the bottom toolbar, so the top slot only carries a URL screen's bar, which Design shows outside minimal UI alone; minimal UI has no centre slot any more
describe("URL screen bar in the right rail", () => {
  const urlBar = <div data-slot="url-bar" />;

  it("floats over the canvas where the docked editor has no top bar", async () => {
    const { host, unmount } = await mount(
      <>
        {renderRightRail(
          railArgs({
            widgetEmbed: false,
            rightSidebarVisible: false,
            minimalUi: false,
            urlScreenBar: urlBar,
          }),
        )}
      </>,
    );
    expect(
      host.querySelector('[data-design-url-screen-slot] [data-slot="url-bar"]'),
    ).not.toBeNull();
    expect(host.querySelector("[data-design-minimal-ui]")).toBeNull();
    await unmount();
  });

  it("gives minimal UI no centre slot, only the left and right bars", async () => {
    const { host, unmount } = await mount(
      <>
        {renderRightRail(
          railArgs({ widgetEmbed: false, rightSidebarVisible: false }),
        )}
      </>,
    );
    expect(
      Array.from(
        host.querySelectorAll<HTMLElement>("[data-design-minimal-bar]"),
      ).map((bar) => bar.dataset.designMinimalBar),
    ).toEqual(["left", "right"]);
    await unmount();
  });
});

describe("right column", () => {
  it("puts the head above the inspector and a keyboard separator on its inner edge", async () => {
    const { host, unmount } = await mount(
      <>
        {renderRightRail(
          railArgs({
            widgetEmbed: false,
            rightSidebarVisible: true,
            minimalUi: false,
          }),
        )}
      </>,
    );
    const panel = must(
      host.querySelector<HTMLElement>(
        '[data-design-chrome-region="right-panel"]',
      ),
    );
    expect(panel.querySelector('[data-slot="actions"]')).not.toBeNull();
    expect(panel.querySelector('[data-slot="edit-panel"]')).not.toBeNull();
    const handle = must(panel.querySelector('[role="separator"]'));
    expect(handle.getAttribute("tabindex")).toBe("0");
    // oracle-change: the inspector's minimum width is 240 now, to match the Figma app shell.
    expect(handle.getAttribute("aria-valuemin")).toBe("240");
    expect(handle.getAttribute("aria-valuemax")).toBe("400");
    await unmount();
  });

  // oracle-change: Comments is a popover from the header button; the right column never swaps the inspector for it.
  it("keeps the inspector in the column while comments are open", async () => {
    const { host, unmount } = await mount(
      <>
        {renderRightRail(
          railArgs({
            widgetEmbed: false,
            rightSidebarVisible: true,
            minimalUi: false,
          }),
        )}
      </>,
    );
    expect(host.querySelector('[data-slot="comments-panel"]')).toBeNull();
    expect(host.querySelector('[data-slot="edit-panel"]')).not.toBeNull();
    await unmount();
  });

  it("keeps the inspector in the column while the Comment tool is armed, and drops it in Interact", async () => {
    for (const [mode, expected] of [
      ["comment", true],
      ["interact", false],
    ] as const) {
      const { host, unmount } = await mount(
        <>
          {renderRightRail(
            railArgs({
              widgetEmbed: false,
              rightSidebarVisible: true,
              minimalUi: false,
              mode,
            }),
          )}
        </>,
      );
      expect(host.querySelector('[data-slot="edit-panel"]') !== null).toBe(
        expected,
      );
      await unmount();
    }
  });

  it("floats the head where the column is absent outside minimal UI", async () => {
    const { host, unmount } = await mount(
      <>
        {renderRightRail(
          railArgs({
            widgetEmbed: false,
            rightSidebarVisible: false,
            minimalUi: false,
          }),
        )}
      </>,
    );
    expect(
      host.querySelector(
        '[data-design-floating-right-head] [data-slot="actions"]',
      ),
    ).not.toBeNull();
    await unmount();
  });

  it("keeps the floating head off a phone's open left drawer", async () => {
    const { host, unmount } = await mount(
      <>
        {renderRightRail(
          railArgs({
            widgetEmbed: false,
            rightSidebarVisible: false,
            minimalUi: false,
            leftDrawerCoversCanvas: true,
            urlScreenBar: <div data-slot="url-bar" />,
          }),
        )}
      </>,
    );
    expect(host.querySelector("[data-design-floating-right-head]")).toBeNull();
    expect(host.querySelector('[data-slot="url-bar"]')).toBeNull();
    await unmount();
  });

  it("centres the floating bar between the left column and the floating head", async () => {
    const { host, unmount } = await mount(
      <>
        {renderRightRail(
          railArgs({
            widgetEmbed: false,
            rightSidebarVisible: false,
            minimalUi: false,
            leftInset: 320,
            urlScreenBar: <div data-slot="url-bar" />,
          }),
        )}
      </>,
    );
    const row = must(
      host.querySelector<HTMLElement>("[data-design-floating-top]"),
    );
    expect(row.style.left).toBe("320px");
    expect(row.style.right).toBe("0px");
    const bar = must(row.querySelector("[data-design-url-screen-slot]"));
    const head = must(row.querySelector("[data-design-floating-right-head]"));
    expect(
      Boolean(
        bar.compareDocumentPosition(head) & Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);
    await unmount();
  });

  it("reserves the docked column's width on the right", async () => {
    const { host, unmount } = await mount(
      <>
        {renderRightRail(
          railArgs({
            widgetEmbed: false,
            rightSidebarVisible: true,
            minimalUi: false,
            urlScreenBar: <div data-slot="url-bar" />,
          }),
        )}
      </>,
    );
    expect(
      must(host.querySelector<HTMLElement>("[data-design-floating-top]")).style
        .right,
    ).toBe("240px");
    await unmount();
  });
});

describe("Interact's floating actions", () => {
  it.each([
    ["the floating head", false, "[data-design-floating-right-head]"],
    ["the minimal-UI right card", true, '[data-design-minimal-bar="right"]'],
  ])("fold %s into one button", async (_name, minimalUi, slot) => {
    const { host, unmount } = await mount(
      <>
        {renderRightRail(
          railArgs({
            widgetEmbed: false,
            rightSidebarVisible: false,
            minimalUi,
            mode: "interact",
          }),
        )}
      </>,
    );
    const island = must(
      host.querySelector(`${slot} [data-design-actions-island="folded"]`),
    );
    expect(
      island
        .querySelector("[data-design-actions-island-toggle]")
        ?.getAttribute("aria-label"),
    ).toBe("designEditor.columnHead.shareAndPeople");
    await unmount();
  });

  it("leaves Design's floating head unfolded", async () => {
    const { host, unmount } = await mount(
      <>
        {renderRightRail(
          railArgs({
            widgetEmbed: false,
            rightSidebarVisible: false,
            minimalUi: false,
          }),
        )}
      </>,
    );
    expect(host.querySelector("[data-design-actions-island]")).toBeNull();
    expect(
      host.querySelector(
        '[data-design-floating-right-head] [data-slot="actions"]',
      ),
    ).not.toBeNull();
    await unmount();
  });
});
