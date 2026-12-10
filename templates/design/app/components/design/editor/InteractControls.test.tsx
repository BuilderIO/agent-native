// @vitest-environment happy-dom

import { Toolbar } from "@agent-native/toolkit/ui/base-ui/toolbar";
import { TooltipProvider } from "@agent-native/toolkit/ui/base-ui/tooltip";
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  InteractDevicePanel,
  InteractScreenControls,
  type InteractThemeControl,
} from "./InteractControls";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, options?: Record<string, unknown>) =>
    options ? `${key}|${Object.values(options).join("x")}` : key,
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
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.hasPointerCapture = () => false;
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

async function click(element: Element | null | undefined) {
  await act(async () => {
    element?.dispatchEvent(
      new MouseEvent("click", { bubbles: true, cancelable: true }),
    );
  });
}

/** Radix Select opens on ArrowDown and picks on Enter; it ignores synthetic clicks. */
async function openSelect(trigger: Element | null) {
  await act(async () => {
    (trigger as HTMLElement | null)?.focus();
    trigger?.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "ArrowDown",
        bubbles: true,
        cancelable: true,
      }),
    );
  });
}

async function chooseSelectOption(option: HTMLElement | undefined) {
  await act(async () => {
    option?.focus();
    option?.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        bubbles: true,
        cancelable: true,
      }),
    );
  });
}

// oracle-change: the device picker and theme picker moved from the floating top bar into the toolbar's device panel; the theme is a segmented row there instead of a dropdown, so these tests open the panel
function must<T>(value: T | null | undefined): T {
  if (value == null) throw new Error("expected element is missing");
  return value;
}

describe("InteractDevicePanel", () => {
  const theme = (overrides: Partial<InteractThemeControl> = {}) => ({
    scheme: "light" as const,
    darkAvailable: true,
    onChange: vi.fn(),
    ...overrides,
  });

  async function openPanel(
    overrides: Partial<Parameters<typeof InteractDevicePanel>[0]> = {},
  ) {
    const onDeviceChange = vi.fn();
    const onFormatChange = vi.fn();
    const onRotate = vi.fn();
    const onFixedSizeChange = vi.fn();
    const host = await mount(
      <InteractDevicePanel
        deviceName="iPhone 17"
        format="fixed"
        width={402}
        height={874}
        onDeviceChange={onDeviceChange}
        onFormatChange={onFormatChange}
        onRotate={onRotate}
        onFixedSizeChange={onFixedSizeChange}
        theme={theme()}
        {...overrides}
      />,
    );
    const trigger = host.querySelector("[data-design-interact-device]");
    await click(trigger);
    const panel = document.querySelector<HTMLElement>(
      "[data-design-interact-device-panel]",
    );
    return {
      host,
      trigger,
      panel,
      onDeviceChange,
      onFormatChange,
      onRotate,
      onFixedSizeChange,
    };
  }

  const screenItems = (panel: HTMLElement | null) =>
    Array.from(
      panel?.querySelectorAll<HTMLElement>(
        "[data-design-interact-device-kind] button",
      ) ?? [],
    );
  const kinds = (panel: HTMLElement | null) => screenItems(panel).slice(1);
  const rotateButton = (panel: HTMLElement | null) =>
    panel?.querySelector<HTMLElement>("[data-design-interact-rotate]") ?? null;
  const sizeInput = (panel: HTMLElement | null, axis: "width" | "height") =>
    must(
      panel?.querySelector<HTMLInputElement>(
        `input[aria-label='designEditor.responsiveInteract.${axis}']`,
      ),
    );
  const presetTrigger = (panel: HTMLElement | null) =>
    panel?.querySelector("[data-design-interact-device-preset]") ?? null;

  async function type(input: HTMLInputElement, text: string, key?: string) {
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )?.set?.call(input, text);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    if (!key) return;
    await act(async () => {
      input.dispatchEvent(
        new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
      );
    });
  }

  const themeItems = (panel: HTMLElement | null) =>
    Array.from(
      panel?.querySelectorAll<HTMLElement>(
        "[data-design-interact-theme] button",
      ) ?? [],
    );

  it("reads the screen size on a button named Screen that opens the panel", async () => {
    const { trigger, panel } = await openPanel();
    expect(trigger?.getAttribute("aria-label")).toBe(
      "designEditor.responsiveInteract.deviceScreen",
    );
    expect(trigger?.textContent).toContain(
      "designEditor.responsiveInteract.deviceSize|402x874",
    );
    expect(panel).not.toBeNull();
  });

  it("marks the preset's device kind and picks a kind's first preset", async () => {
    const { panel, onDeviceChange } = await openPanel();
    const items = kinds(panel);
    const tablet = must(items[1]);
    const phone = must(items[2]);
    expect(items.map((item) => item.getAttribute("aria-label"))).toEqual([
      "designEditor.responsiveInteract.deviceDesktop",
      "designEditor.responsiveInteract.deviceTablet",
      "designEditor.responsiveInteract.devicePhone",
    ]);
    expect(phone.getAttribute("aria-pressed")).toBe("true");
    await click(phone);
    expect(onDeviceChange).not.toHaveBeenCalled();
    await click(tablet);
    expect(onDeviceChange).toHaveBeenCalledExactlyOnceWith(
      'iPad Pro 11" Portrait',
    );
  });

  it("leads the Screen row with Responsive, on in Responsive, and reports either pick", async () => {
    const { panel, onFormatChange, onDeviceChange } = await openPanel({
      format: "responsive",
    });
    const items = screenItems(panel);
    expect(items.map((item) => item.textContent)).toContain(
      "designEditor.responsiveInteract.formatResponsive",
    );
    expect(items[0]?.textContent).toBe(
      "designEditor.responsiveInteract.formatResponsive",
    );
    expect(items.map((item) => item.getAttribute("aria-pressed"))).toEqual([
      "true",
      "false",
      "false",
      "false",
    ]);
    expect(panel?.querySelector("[data-design-interact-format]")).toBeNull();
    await click(items[0]);
    expect(onFormatChange).not.toHaveBeenCalled();
    await click(items[3]);
    expect(onDeviceChange).toHaveBeenCalledExactlyOnceWith("iPhone 17");
    expect(onFormatChange).not.toHaveBeenCalled();
  });

  it("leaves a fixed device for Responsive through the Screen row", async () => {
    const { panel, onFormatChange } = await openPanel();
    await click(screenItems(panel)[0]);
    expect(onFormatChange).toHaveBeenCalledExactlyOnceWith("responsive");
  });

  it("rotates a tablet or phone in Fixed, and offers no Rotate for a desktop or in Responsive", async () => {
    let { panel, onRotate } = await openPanel();
    await click(rotateButton(panel));
    expect(onRotate).toHaveBeenCalledOnce();
    for (const unmount of unmounts.splice(0).reverse()) await unmount();
    ({ panel } = await openPanel({
      deviceName: 'MacBook Air 13"',
      width: 1440,
      height: 900,
    }));
    expect(panel?.querySelector("input")).not.toBeNull();
    expect(rotateButton(panel)).toBeNull();
    for (const unmount of unmounts.splice(0).reverse()) await unmount();
    ({ panel } = await openPanel({ format: "responsive" }));
    expect(rotateButton(panel)).toBeNull();
  });

  it("reads the pane's size on the toolbar button in both formats", async () => {
    const { trigger } = await openPanel({
      format: "responsive",
      deviceName: 'MacBook Air 13"',
      width: 1104,
      height: 848,
    });
    expect(trigger?.textContent).toContain(
      "designEditor.responsiveInteract.deviceSize|1104x848",
    );
  });

  // oracle-change: W and H are typed-in fields in Fixed now; they stay read-only readings in Responsive, which is what this case covers
  it("shows W and H as readings, not inputs, in Responsive", async () => {
    const { panel } = await openPanel({ format: "responsive" });
    expect(panel?.querySelector("input")).toBeNull();
    expect(
      Array.from(panel?.querySelectorAll("output") ?? []).map((field) => [
        field.getAttribute("aria-label"),
        field.textContent,
      ]),
    ).toEqual([
      ["designEditor.responsiveInteract.width", "402"],
      ["designEditor.responsiveInteract.height", "874"],
    ]);
  });

  it("types W and H in Fixed, committing on Enter and on blur", async () => {
    const { panel, onFixedSizeChange } = await openPanel();
    const width = sizeInput(panel, "width");
    const height = sizeInput(panel, "height");
    expect([width.value, height.value]).toEqual(["402", "874"]);
    await type(width, "1280");
    expect(onFixedSizeChange).not.toHaveBeenCalled();
    await type(width, "1280", "Enter");
    expect(onFixedSizeChange).toHaveBeenCalledExactlyOnceWith({ width: 1280 });
    await type(height, "700");
    await act(async () => {
      height.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    });
    expect(onFixedSizeChange).toHaveBeenLastCalledWith({ height: 700 });
  });

  it("drops an empty or Escaped entry instead of committing it", async () => {
    const { panel, onFixedSizeChange } = await openPanel();
    const width = sizeInput(panel, "width");
    await type(width, "", "Enter");
    expect(width.value).toBe("402");
    await type(width, "900", "Escape");
    expect(width.value).toBe("402");
    await type(width, "402", "Enter");
    expect(onFixedSizeChange).not.toHaveBeenCalled();
  });

  // oracle-change: the preset dropdown lists only the current device kind's presets, so it picks another phone instead of jumping to a desktop
  it("names the preset, and picks another of its kind through the preset dropdown", async () => {
    const { panel, onDeviceChange } = await openPanel();
    const preset = presetTrigger(panel);
    expect(preset?.textContent).toContain("iPhone 17");
    await openSelect(preset);
    const options = Array.from(
      document.querySelectorAll<HTMLElement>("[role=option]"),
    );
    expect(options.map((option) => option.textContent)).toEqual([
      "iPhone SEdesignEditor.responsiveInteract.deviceSize|320x568",
      "iPhone 17designEditor.responsiveInteract.deviceSize|402x874",
      "iPhone 17 Pro MaxdesignEditor.responsiveInteract.deviceSize|440x956",
      "Android CompactdesignEditor.responsiveInteract.deviceSize|412x917",
    ]);
    await chooseSelectOption(
      options.find((option) => option.textContent.includes("Pro Max")),
    );
    expect(onDeviceChange).toHaveBeenCalledWith("iPhone 17 Pro Max");
  });

  it("shows the preset dropdown in Fixed for every kind, even one with a single preset", async () => {
    const optionNames = async (panel: HTMLElement | null) => {
      await openSelect(presetTrigger(panel));
      return Array.from(
        document.querySelectorAll<HTMLElement>("[role=option]"),
        (option) => option.textContent,
      );
    };
    let { panel } = await openPanel({ format: "responsive" });
    expect(presetTrigger(panel)).toBeNull();
    for (const unmount of unmounts.splice(0).reverse()) await unmount();
    ({ panel } = await openPanel({
      deviceName: 'MacBook Air 13"',
      width: 1440,
      height: 900,
    }));
    expect(presetTrigger(panel)?.textContent).toContain('MacBook Air 13"');
    expect(await optionNames(panel)).toEqual([
      'MacBook Air 13"designEditor.responsiveInteract.deviceSize|1440x900',
    ]);
    for (const unmount of unmounts.splice(0).reverse()) await unmount();
    ({ panel } = await openPanel({
      deviceName: 'iPad Pro 11" Portrait',
      width: 834,
      height: 1194,
    }));
    expect(await optionNames(panel)).toEqual([
      'iPad Pro 11" PortraitdesignEditor.responsiveInteract.deviceSize|834x1194',
    ]);
    for (const unmount of unmounts.splice(0).reverse()) await unmount();
    ({ panel } = await openPanel({
      deviceName: "iPhone 17",
      width: 874,
      height: 402,
    }));
    expect(presetTrigger(panel)?.textContent).toContain("iPhone 17");
    expect(await optionNames(panel)).toHaveLength(4);
  });

  it("offers every preset from Custom, so it can be left", async () => {
    const { panel } = await openPanel({
      deviceName: "Custom",
      width: 1000,
      height: 700,
    });
    await openSelect(presetTrigger(panel));
    const options = Array.from(
      document.querySelectorAll<HTMLElement>("[role=option]"),
    );
    expect(options).toHaveLength(8);
    expect(options[0]?.getAttribute("aria-disabled")).toBe("true");
  });

  it("shows a screen that matches no preset as Custom with its size and no kind", async () => {
    const { panel } = await openPanel({
      deviceName: "Custom",
      width: 1000,
      height: 700,
    });
    expect(
      panel?.querySelector("[data-design-interact-device-preset]")?.textContent,
    ).toContain("designEditor.responsiveInteract.deviceCustom|1000x700");
    expect(
      kinds(panel).filter(
        (item) => item.getAttribute("aria-pressed") === "true",
      ),
    ).toEqual([]);
  });

  it("ends with a Theme row of Light and Dark, the shown scheme on, and reports a pick", async () => {
    const onChange = vi.fn();
    const { panel } = await openPanel({
      theme: theme({ scheme: "dark", onChange }),
    });
    const items = themeItems(panel);
    expect(items.map((item) => item.textContent)).toEqual([
      "designEditor.responsiveInteract.themeLight",
      "designEditor.responsiveInteract.themeDark",
    ]);
    expect(items.map((item) => item.getAttribute("aria-pressed"))).toEqual([
      "false",
      "true",
    ]);
    expect(
      panel?.lastElementChild?.querySelector("[data-design-interact-theme]"),
    ).not.toBeNull();
    await click(items[0]);
    expect(onChange).toHaveBeenCalledExactlyOnceWith("light");
    await click(items[1]);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("marks Dark, and only Dark, as unavailable when the design has no dark styles, but still reports the pick", async () => {
    const onChange = vi.fn();
    const { panel } = await openPanel({
      theme: theme({ darkAvailable: false, onChange }),
    });
    const items = themeItems(panel);
    const light = must(items[0]);
    const dark = must(items[1]);
    expect(light.hasAttribute("data-design-theme-unavailable")).toBe(false);
    expect(dark.hasAttribute("data-design-theme-unavailable")).toBe(true);
    expect(dark.hasAttribute("disabled")).toBe(false);
    await click(dark);
    expect(onChange).toHaveBeenCalledWith("dark");
  });

  it("has no Theme row when the screen cannot take a theme", async () => {
    const { panel } = await openPanel({ theme: null });
    expect(panel).not.toBeNull();
    expect(panel?.querySelector("[data-design-interact-theme]")).toBeNull();
  });
});

describe("InteractScreenControls", () => {
  const screens = [
    { screenId: "home", title: "Screen 1" },
    { screenId: "docs", title: "Docs" },
  ];

  function renderControls(
    overrides: Partial<Parameters<typeof InteractScreenControls>[0]> = {},
  ) {
    const handlers = {
      onSelect: vi.fn(),
      onBack: vi.fn(),
      onForward: vi.fn(),
      onReload: vi.fn(),
    };
    return mount(
      <InteractScreenControls
        screens={screens}
        activeScreenId="home"
        canGoBack
        canGoForward
        {...handlers}
        {...overrides}
      />,
    ).then((host) => ({ host, ...handlers }));
  }

  const button = (host: HTMLElement, label: string) =>
    host.querySelector<HTMLButtonElement>(
      `button[aria-label='designEditor.responsiveInteract.${label}']`,
    );

  const trigger = (host: HTMLElement) =>
    host.querySelector("[data-design-interact-route]");

  it("names the active screen, with no route beside it", async () => {
    const { host } = await renderControls({ activeScreenId: "docs" });
    expect(trigger(host)?.textContent).toBe("Docs");
    expect(trigger(host)?.textContent).not.toContain("/");
    expect(trigger(host)?.querySelector("[data-design-route-path]")).toBeNull();
    expect(
      trigger(host)?.querySelector("[data-design-screen-title]")?.textContent,
    ).toBe("Docs");
  });

  it("calls itself a screen picker, not a route picker", async () => {
    const { host } = await renderControls();
    expect(trigger(host)?.getAttribute("aria-label")).toBe(
      "designEditor.responsiveInteract.screen",
    );
    expect(host.innerHTML).not.toContain("responsiveInteract.route");
  });

  it("selects the first screen when none is active, not a blank or a bare slash", async () => {
    const { host } = await renderControls({ activeScreenId: null });
    expect(trigger(host)?.textContent).toBe("Screen 1");
  });

  it("selects the first screen when the active one is not a screen of the design", async () => {
    const { host } = await renderControls({ activeScreenId: "deleted" });
    expect(trigger(host)?.textContent).toBe("Screen 1");
  });

  it("works for a one-screen design", async () => {
    const { host } = await renderControls({
      screens: [{ screenId: "home", title: "Home" }],
      activeScreenId: null,
    });
    expect(trigger(host)?.textContent).toBe("Home");
  });

  it("shows nothing for a design with no screens", async () => {
    const { host } = await renderControls({
      screens: [],
      activeScreenId: null,
    });
    expect(trigger(host)?.textContent).toBe("");
    expect(trigger(host)?.getAttribute("data-disabled")).not.toBeNull();
  });

  it("lists every screen by name only, and checks the current one", async () => {
    const many = [
      { screenId: "home", title: "Screen 1" },
      { screenId: "docs", title: "Docs" },
      { screenId: "pricing", title: "Pricing" },
      { screenId: "blog", title: "Blog" },
    ];
    const { host, onSelect } = await renderControls({
      screens: many,
      activeScreenId: "pricing",
    });
    await openSelect(trigger(host));
    const items = Array.from(
      document.querySelectorAll<HTMLElement>("[role=option]"),
    );
    expect(items.map((item) => item.textContent)).toEqual([
      "Screen 1",
      "Docs",
      "Pricing",
      "Blog",
    ]);
    expect(document.querySelector("[data-design-route-path]")).toBeNull();
    expect(items.map((item) => item.getAttribute("aria-selected"))).toEqual([
      "false",
      "false",
      "true",
      "false",
    ]);
    await chooseSelectOption(items[1]);
    expect(onSelect).toHaveBeenCalledWith("docs");
  });

  it("checks the first screen in the list when nothing is active", async () => {
    const { host } = await renderControls({ activeScreenId: null });
    await openSelect(trigger(host));
    const items = Array.from(
      document.querySelectorAll<HTMLElement>("[role=option]"),
    );
    expect(items.map((item) => item.getAttribute("aria-selected"))).toEqual([
      "true",
      "false",
    ]);
  });

  it("heads the page menu with Go to", async () => {
    const { host } = await renderControls();
    await openSelect(trigger(host));
    expect(
      document.querySelector("[role=listbox] [role=group]")?.firstElementChild
        ?.textContent,
    ).toBe("designEditor.responsiveInteract.goTo");
  });

  it("calls back, forward and reload", async () => {
    const { host, onBack, onForward, onReload } = await renderControls();
    await click(button(host, "back"));
    await click(button(host, "forward"));
    await click(button(host, "reload"));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onForward).toHaveBeenCalledTimes(1);
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it("disables back and forward when there is nowhere to go, not reload", async () => {
    const { host, onBack, onForward } = await renderControls({
      canGoBack: false,
      canGoForward: false,
    });
    expect(button(host, "back")?.disabled).toBe(true);
    expect(button(host, "forward")?.disabled).toBe(true);
    expect(button(host, "reload")?.disabled).toBe(false);
    await click(button(host, "back"));
    await click(button(host, "forward"));
    expect(onBack).not.toHaveBeenCalled();
    expect(onForward).not.toHaveBeenCalled();
  });

  it("sheds back, forward and reload below sm but keeps the screen dropdown", async () => {
    const { host } = await renderControls();
    for (const label of ["back", "forward", "reload"]) {
      const wrapper = button(host, label)?.closest("div");
      expect(wrapper?.classList.contains("hidden")).toBe(true);
      expect(wrapper?.classList.contains("sm:flex")).toBe(true);
    }
    expect(
      host.querySelector("[data-design-interact-route]")?.closest(".hidden"),
    ).toBeNull();
  });
});
