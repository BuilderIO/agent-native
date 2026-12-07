// @vitest-environment happy-dom

import { Toolbar } from "@agent-native/toolkit/ui/base-ui/toolbar";
import { TooltipProvider } from "@agent-native/toolkit/ui/base-ui/tooltip";
import type { InteractPreviewTheme } from "@shared/preview-color-scheme";
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renderInteractBrowserControls } from "./responsive-interact-toolbar";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, options?: Record<string, unknown>) =>
    options ? `${key}|${Object.values(options).join("|")}` : key,
}));

const unmounts: Array<() => Promise<void>> = [];

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(async () => {
  while (unmounts.length) await unmounts.pop()!();
  vi.unstubAllGlobals();
});

async function mount(node: ReactNode) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <TooltipProvider>
        <Toolbar>{node}</Toolbar>
      </TooltipProvider>,
    );
  });
  unmounts.push(() =>
    act(async () => root.unmount()).then(() => host.remove()),
  );
  return host;
}

function makeArgs() {
  const editorModes = {
    interactZoom: 67,
    interactPreviewSize: { width: 1104, height: 848 },
    interactScreens: [
      { screenId: "home", title: "Home" },
      { screenId: "docs", title: "Docs" },
    ],
    canGoBackInteractScreen: true,
    canGoForwardInteractScreen: false,
    handleInteractScreenSelect: vi.fn(),
    handleInteractScreenBack: vi.fn(),
    handleInteractScreenForward: vi.fn(),
    handleScreenReload: vi.fn(),
    handleInteractThemeChange: vi.fn(),
    interactPreviewTheme: {
      scheme: "light",
      displayMode: "light",
      shownScheme: "light",
      pickerVisible: true,
      darkAvailable: true,
    } as InteractPreviewTheme,
  };
  const editorActiveScreenAndGeometry = {
    interactDeviceName: 'MacBook Air 13"',
    interactDeviceSize: { width: 1440, height: 900 },
    interactFormat: "responsive",
    setInteractFormat: vi.fn(),
    handleInteractDeviceChange: vi.fn(),
    handleInteractRotate: vi.fn(),
    handleInteractFixedSizeChange: vi.fn(),
  };
  return {
    editorModes,
    editorActiveScreenAndGeometry,
    activeScreenId: "home",
  };
}

type Args = ReturnType<typeof makeArgs>;
const asArgs = (args: Args) =>
  args as unknown as Parameters<typeof renderInteractBrowserControls>[0];

async function click(element: Element | null) {
  await act(async () => {
    element?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

// oracle-change(templates/design/app/components/design/editor/InteractControls.mode-exit.test.tsx): the floating bar and its Exit are gone, the mode switch in the bottom toolbar leaves Interact
// oracle-change: the floating top bar is gone; its controls sit at the start of the bottom toolbar and the theme moved into the device panel, so the Exit test is deleted (the mode switch leaves Interact)
describe("renderInteractBrowserControls", () => {
  it("runs back, forward, reload, the page dropdown, then the device, with no Exit", async () => {
    const host = await mount(renderInteractBrowserControls(asArgs(makeArgs())));
    const order = Array.from(
      host.querySelectorAll<HTMLElement>(
        "button[aria-label], [data-design-interact-route]",
      ),
    ).map((element) =>
      element.hasAttribute("data-design-interact-route")
        ? "page"
        : element.getAttribute("aria-label"),
    );
    expect(order).toEqual([
      "designEditor.responsiveInteract.back",
      "designEditor.responsiveInteract.forward",
      "designEditor.responsiveInteract.reload",
      "page",
      "designEditor.responsiveInteract.deviceScreen",
    ]);
    expect(host.innerHTML).not.toContain("responsiveInteract.exit");
  });

  it("puts the theme in the device panel, and leaves it out when the screen cannot take a theme", async () => {
    const args = makeArgs();
    let host = await mount(renderInteractBrowserControls(asArgs(args)));
    await click(host.querySelector("[data-design-interact-device]"));
    expect(
      document.querySelector(
        "[data-design-interact-device-panel] [data-design-interact-theme]",
      ),
    ).not.toBeNull();
    for (const unmount of unmounts.splice(0).reverse()) await unmount();

    args.editorModes.interactPreviewTheme = {
      scheme: null,
      displayMode: "light",
      shownScheme: "light",
      pickerVisible: false,
      darkAvailable: false,
    };
    host = await mount(renderInteractBrowserControls(asArgs(args)));
    await click(host.querySelector("[data-design-interact-device]"));
    expect(
      document.querySelector("[data-design-interact-device-panel]"),
    ).not.toBeNull();
    expect(document.querySelector("[data-design-interact-theme]")).toBeNull();
  });

  it("wires back, forward and reload to the editor's handlers", async () => {
    const args = makeArgs();
    const host = await mount(renderInteractBrowserControls(asArgs(args)));
    const press = (label: string) =>
      click(
        host.querySelector(
          `button[aria-label='designEditor.responsiveInteract.${label}']`,
        ),
      );
    await press("back");
    await press("forward");
    await press("reload");
    expect(args.editorModes.handleInteractScreenBack).toHaveBeenCalledTimes(1);
    expect(args.editorModes.handleInteractScreenForward).not.toHaveBeenCalled();
    expect(args.editorModes.handleScreenReload).toHaveBeenCalledTimes(1);
  });

  // oracle-change: the Format row is gone; picking a device kind in the Screen row is what leaves Responsive
  it("reads the pane's rendered size on the device button, not the device's, and wires the device kinds", async () => {
    const args = makeArgs();
    const host = await mount(renderInteractBrowserControls(asArgs(args)));
    const device = host.querySelector("[data-design-interact-device]");
    expect(device?.textContent).toContain(
      "designEditor.responsiveInteract.deviceSize|1104|848",
    );
    await click(device);
    const desktop = document.querySelector(
      "[data-design-interact-device-kind] [aria-label='designEditor.responsiveInteract.deviceDesktop']",
    );
    await click(desktop);
    expect(
      args.editorActiveScreenAndGeometry.handleInteractDeviceChange,
    ).toHaveBeenCalledExactlyOnceWith('MacBook Air 13"');
  });
});
