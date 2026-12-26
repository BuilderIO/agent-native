import type { Page } from "@playwright/test";

import { FIXTURE_HTML } from "./global-setup";
import { appPath, cdpScreenshot } from "./helpers";
import { expect, test, type App } from "./rails";

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface PointHit {
  targetFound: boolean;
  hitsTarget: boolean;
  hit: string | null;
}

interface ControlSample {
  rect: Rect | null;
  visible: boolean;
  /** A disabled button lets clicks fall through, so it is not hit-tested. */
  disabled: boolean;
  hit: PointHit;
}

// oracle-change: Interact's controls moved from the floating top bar into the bottom toolbar, and the theme moved into the device panel, so it is not a toolbar control here.
const CONTROL_SELECTORS = {
  back: "[data-design-bottom-toolbar] button[aria-label='Back']",
  forward: "[data-design-bottom-toolbar] button[aria-label='Forward']",
  reload: "[data-design-bottom-toolbar] button[aria-label='Reload preview']",
  screen: "[data-design-bottom-toolbar] [data-design-interact-route]",
  device: "[data-design-bottom-toolbar] [data-design-interact-device]",
  modeSwitch: '[data-design-bottom-toolbar] button[aria-label="Design"]',
} as const;

const DEVICE_PANEL = "[data-design-interact-device-panel]";
const THEME = `${DEVICE_PANEL} [data-design-interact-theme]`;

async function openDevicePanel(page: Page): Promise<void> {
  if ((await page.locator(DEVICE_PANEL).count()) === 0) {
    await page.locator(CONTROL_SELECTORS.device).click();
  }
  await expect(page.locator(DEVICE_PANEL)).toBeVisible();
}

async function closeDevicePanel(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
  await expect(page.locator(DEVICE_PANEL)).toHaveCount(0);
}

// oracle-change: the preset dropdown lists only the current device kind's presets, so a phone preset is reached through the Mobile kind first.
async function pickDevice(page: Page, name: RegExp): Promise<void> {
  await openDevicePanel(page);
  await page
    .locator(
      `${DEVICE_PANEL} [data-design-interact-device-kind] [aria-label="Mobile"]`,
    )
    .click();
  await page
    .locator(`${DEVICE_PANEL} [data-design-interact-device-preset]`)
    .click();
  await page.getByRole("option", { name }).click();
  await closeDevicePanel(page);
}

type ControlName = keyof typeof CONTROL_SELECTORS;

// The overview keeps every screen's preview mounted; only one is interactive.
const INTERACTIVE_FRAME =
  '[data-screen-interact-mode="true"] iframe[data-design-preview-iframe]';

// oracle-change: removed the absence assertions for the floating Interact bar and the Height, Exit responsive preview, Edit and Annotate controls, none of which exist in the app
interface InteractEntrySnapshot {
  bottomToolbar: Rect | null;
  leftShell: Rect | null;
  interactPressed: string | null | undefined;
  controls: Record<ControlName, ControlSample>;
  screenShellCount: number;
  bottomToolbarCount: number;
  rightPanelCount: number;
}

async function enterInteractAndSampleImmediately(
  app: App,
  width: number,
  height: number,
  { phone = false }: { phone?: boolean } = {},
): Promise<InteractEntrySnapshot> {
  const page = app.page;
  await page.setViewportSize({ width, height });
  await app.open(await app.seed(FIXTURE_HTML));

  const screenShell = page.locator("[data-screen-shell]");
  await expect(screenShell).toHaveCount(1);
  await expect(screenShell).toHaveAttribute(
    "data-screen-interact-mode",
    "false",
  );
  const previewIframe = screenShell.locator(
    "iframe[data-design-preview-iframe]",
  );
  await expect(previewIframe).toBeVisible();
  // oracle-change: phones open with the left drawer closed (minimal UI), so the mode switch is reachable without closing it first
  if (phone) {
    await expect(
      page.locator('[data-design-chrome-region="left-shell"]'),
    ).toHaveCount(0);
  }
  await page
    .locator('[data-design-bottom-toolbar] button[aria-label="Interact"]')
    .click();
  await expect(screenShell).toHaveAttribute(
    "data-screen-interact-mode",
    "true",
  );
  await expect(page.locator(CONTROL_SELECTORS.screen)).toBeVisible();
  if (phone) {
    await expect
      .poll(() =>
        page.evaluate((selector) => {
          const target = document.querySelector(selector);
          if (!target) return false;
          const { x, y, width, height } = target.getBoundingClientRect();
          return target.contains(
            document.elementFromPoint(x + width / 2, y + height / 2),
          );
        }, CONTROL_SELECTORS.modeSwitch),
      )
      .toBe(true);
  }
  await expect(screenShell.locator("[data-frame-full-view]")).toHaveCount(0);
  // Interact loads the page afresh, with only its own bridges, so the preview
  // is a new iframe. The screen still has exactly one.
  await expect(previewIframe).toHaveCount(1);
  await expect(previewIframe).toBeVisible();

  return page.evaluate((selectors) => {
    const bounds = (element: Element | null): Rect | null => {
      if (!element) return null;
      const { x, y, width, height } = element.getBoundingClientRect();
      return { x, y, width, height };
    };
    const controls = Object.fromEntries(
      Object.entries(selectors).map(([name, selector]) => {
        const target = document.querySelector(selector);
        const rect = bounds(target);
        const visible = Boolean(rect && rect.width > 0 && rect.height > 0);
        const point =
          rect && visible
            ? { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
            : null;
        const hit = point ? document.elementFromPoint(point.x, point.y) : null;
        return [
          name,
          {
            rect,
            visible,
            disabled: target instanceof HTMLButtonElement && target.disabled,
            hit: {
              targetFound: target !== null,
              hitsTarget: Boolean(target && hit && target.contains(hit)),
              hit: hit?.tagName.toLowerCase() ?? null,
            },
          },
        ];
      }),
    ) as unknown as Record<ControlName, ControlSample>;
    const count = (selector: string) =>
      document.querySelectorAll(selector).length;
    return {
      bottomToolbar: bounds(
        document.querySelector("[data-design-bottom-toolbar]"),
      ),
      leftShell: bounds(
        document.querySelector('[data-design-chrome-region="left-shell"]'),
      ),
      interactPressed: document
        .querySelector(
          '[data-design-bottom-toolbar] button[aria-label="Interact"]',
        )
        ?.getAttribute("aria-pressed"),
      controls,
      screenShellCount: document.querySelectorAll("[data-screen-shell]").length,
      bottomToolbarCount: count("[data-design-bottom-toolbar]"),
      rightPanelCount: document.querySelectorAll(
        '[data-design-chrome-region="right-panel"]',
      ).length,
    };
  }, CONTROL_SELECTORS);
}

function must<T>(value: T | null | undefined, what: string): T {
  if (value == null) throw new Error(`${what} is missing`);
  return value;
}

function expectInsideBar(snapshot: InteractEntrySnapshot, name: ControlName) {
  const bar = must(snapshot.bottomToolbar, "bottom toolbar");
  const rect = must(snapshot.controls[name].rect, name);
  expect.soft(rect.x, `${name} left edge`).toBeGreaterThanOrEqual(bar.x);
  expect
    .soft(rect.x + rect.width, `${name} right edge`)
    .toBeLessThanOrEqual(bar.x + bar.width + 0.5);
  expect.soft(rect.y, `${name} top edge`).toBeGreaterThanOrEqual(bar.y);
  expect
    .soft(rect.y + rect.height, `${name} bottom edge`)
    .toBeLessThanOrEqual(bar.y + bar.height + 0.5);
}

// oracle-change: Interact's controls sit in the bottom toolbar with the mode switch; the floating top bar and its Exit are gone.
test("Interact controls sit in the bottom toolbar and clear the right edge at Tiana's 1751×897 viewport", async ({
  app,
  page,
}, testInfo) => {
  const snapshot = await enterInteractAndSampleImmediately(app, 1751, 897);

  expect(snapshot.screenShellCount).toBe(1);
  expect(snapshot.bottomToolbarCount).toBe(1);
  expect(snapshot.rightPanelCount).toBe(0);
  const toolbar = must(snapshot.bottomToolbar, "bottom toolbar");
  const leftShell = must(snapshot.leftShell, "left shell");
  expect(toolbar.x + toolbar.width).toBeLessThanOrEqual(1751);
  expect(toolbar.x).toBeGreaterThanOrEqual(leftShell.x + leftShell.width);
  expect(snapshot.interactPressed).toBe("true");

  for (const name of Object.keys(CONTROL_SELECTORS) as ControlName[]) {
    const control = snapshot.controls[name];
    expect.soft(control.visible, `${name} is visible`).toBe(true);
    if (!control.disabled) {
      expect
        .soft(control.hit, `${name} center should hit itself`)
        .toMatchObject({ targetFound: true, hitsTarget: true });
    }
    if (control.rect) expectInsideBar(snapshot, name);
  }
  // Nothing has been visited yet, so there is nowhere to go back or forward to.
  expect(snapshot.controls.back.disabled).toBe(true);
  expect(snapshot.controls.forward.disabled).toBe(true);

  const rect = (name: ControlName) => must(snapshot.controls[name].rect, name);
  const order = Object.keys(CONTROL_SELECTORS) as ControlName[];
  order.slice(1).forEach((name, index) => {
    const previous = must(order[index], "previous control");
    expect(rect(previous).x, `${previous} before ${name}`).toBeLessThan(
      rect(name).x,
    );
  });
  for (const name of ["device", "back", "reload"] as const) {
    expect(rect(name).height, `${name} height`).toBe(32);
  }
  // oracle-change: the screen picker is a design system Select at the standard 24px control height, not a 32px toolbar button.
  expect(rect("screen").height, "screen height").toBe(24);
  // The picker names a screen; it does not read like a route picker.
  await expect(page.locator(CONTROL_SELECTORS.screen)).not.toContainText("/");
  await expect(page.locator(CONTROL_SELECTORS.screen)).toHaveAttribute(
    "aria-label",
    "Page",
  );

  await cdpScreenshot(page, testInfo.outputPath("tiana-interact.png"));
});

test("Interact controls stay inside the bottom toolbar at Damian's 1456×410 viewport", async ({
  app,
  page,
}, testInfo) => {
  const snapshot = await enterInteractAndSampleImmediately(app, 1456, 410);

  expect(snapshot.screenShellCount).toBe(1);
  expect(snapshot.bottomToolbarCount).toBe(1);
  expect(snapshot.rightPanelCount).toBe(0);
  for (const name of Object.keys(CONTROL_SELECTORS) as ControlName[]) {
    const control = snapshot.controls[name];
    expect.soft(control.visible, `${name} is visible`).toBe(true);
    if (!control.disabled) {
      expect
        .soft(control.hit, `${name} center should hit itself`)
        .toMatchObject({ targetFound: true, hitsTarget: true });
    }
    if (control.rect) expectInsideBar(snapshot, name);
  }

  const previewDockGap = async () => {
    const [frame, dock] = await Promise.all([
      page.locator(INTERACTIVE_FRAME).boundingBox(),
      page.locator("[data-design-bottom-toolbar-dock]").boundingBox(),
    ]);
    return frame && dock ? dock.y - (frame.y + frame.height) : null;
  };
  await expect.poll(previewDockGap).toBeGreaterThanOrEqual(0);
  await expect.poll(previewDockGap).toBeLessThan(48);

  await cdpScreenshot(page, testInfo.outputPath("damian-interact.png"));
});

test("Interact keeps tall authored content reachable by scrolling the preview", async ({
  app,
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const cueText = "PAUSE / MOVE OVER THE POSTER TO RAISE THE TERRAIN";
  const tallFixture = FIXTURE_HTML.replace(
    "</main>",
    `<p data-testid="interact-terrain-cue" style="margin:900px 0 0">${cueText}</p></main>`,
  );
  await app.open(await app.seed(tallFixture));
  await enterInteractOnceSettled(page);

  const cue = page
    .locator(INTERACTIVE_FRAME)
    .contentFrame()
    .getByTestId("interact-terrain-cue");
  const cueFitsPreview = () =>
    cue.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return (
        rect.top >= 0 && rect.bottom <= document.documentElement.clientHeight
      );
    });

  await expect(cue).toBeVisible();
  await expect.poll(cueFitsPreview).toBe(false);
  await page.locator(INTERACTIVE_FRAME).hover();
  await page.mouse.wheel(0, 1200);
  await expect.poll(cueFitsPreview).toBe(true);
});

test("Interact keeps the fitted preview reachable with Ask Agent open", async ({
  app,
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await app.open(await app.seed(FIXTURE_HTML));
  await page.waitForURL(/editorView=overview/);
  const screenId = await page
    .locator("[data-screen-shell]")
    .getAttribute("data-frame-id");
  if (!screenId) throw new Error("Interact screen is missing");
  const interactUrl = new URL(page.url());
  interactUrl.searchParams.set("editorView", "single");
  interactUrl.searchParams.set("screen", screenId);
  interactUrl.searchParams.set("mode", "interact");
  await page.goto(interactUrl.toString());
  await expect(
    page.locator("iframe[data-design-preview-iframe]"),
  ).toBeVisible();

  await page.evaluate(() => {
    window.dispatchEvent(
      new CustomEvent("design:ask-agent-open", { detail: { mode: "ask" } }),
    );
  });
  await expect(page.locator("[data-design-ask-agent-bar]")).toBeVisible();

  const scrollState = () =>
    page.evaluate(() => {
      const frame = document.querySelector<HTMLElement>(
        "iframe[data-design-preview-iframe]",
      );
      const canvas = document.querySelector<HTMLElement>(
        '[data-hotkeys-scope="canvas"]',
      );
      const dock = document.querySelector<HTMLElement>(
        "[data-design-bottom-toolbar-dock]",
      );
      if (!frame || !canvas || !dock) return null;
      const overflowY = getComputedStyle(canvas).overflowY;
      return {
        frameBottom: frame.getBoundingClientRect().bottom,
        canvasRect: canvas.getBoundingClientRect().toJSON(),
        canvasScrollTop: canvas.scrollTop,
        canvasCanScroll:
          (overflowY === "auto" || overflowY === "scroll") &&
          canvas.scrollHeight > canvas.clientHeight,
        dockTop: dock.getBoundingClientRect().top,
      };
    });

  await expect
    .poll(async () => (await scrollState())?.canvasCanScroll ?? false)
    .toBe(true);
  const clipped = await scrollState();
  if (!clipped) throw new Error("Interact preview or dock is missing");
  expect(clipped.frameBottom).toBeGreaterThan(clipped.dockTop + 1);

  await page.mouse.move(
    clipped.canvasRect.x + 2,
    clipped.canvasRect.y + clipped.canvasRect.height / 2,
  );
  await page.mouse.wheel(0, 1200);
  await expect
    .poll(async () => {
      const state = await scrollState();
      return state
        ? state.canvasScrollTop > clipped.canvasScrollTop &&
            state.frameBottom <= state.dockTop + 1
        : false;
    })
    .toBe(true);
});

test("the Interact page starts below the right column head", async ({
  app,
  page,
}) => {
  await enterInteractAndSampleImmediately(app, 1280, 720);

  await expect
    .poll(async () => {
      const chrome = await page
        .locator("[data-design-floating-top]")
        .boundingBox();
      const frame = await page.locator(INTERACTIVE_FRAME).boundingBox();
      return chrome && frame ? frame.y - (chrome.y + chrome.height) : null;
    })
    .toBeGreaterThanOrEqual(0);
});

test("Interact keeps the mode switch, device and screen on a 390px viewport", async ({
  app,
  page,
}, testInfo) => {
  const snapshot = await enterInteractAndSampleImmediately(app, 390, 844, {
    phone: true,
  });

  for (const name of ["modeSwitch", "device", "screen"] as const) {
    const control = snapshot.controls[name];
    expect.soft(control.visible, `${name} is visible`).toBe(true);
    expect
      .soft(control.hit, `${name} center should hit itself`)
      .toMatchObject({ targetFound: true, hitsTarget: true });
    if (control.rect) expectInsideBar(snapshot, name);
  }
  const screen = must(snapshot.controls.screen.rect, "screen");
  expect(screen.x + screen.width).toBeLessThanOrEqual(390.5);
  // Back, forward and reload give way below `sm`; the screen dropdown stays.
  for (const name of ["back", "forward", "reload"] as const) {
    expect
      .soft(snapshot.controls[name].visible, `${name} is hidden`)
      .toBe(false);
  }

  await cdpScreenshot(page, testInfo.outputPath("phone-interact.png"));
});

async function postAction(
  page: Page,
  name: string,
  input: Record<string, unknown>,
): Promise<Record<string, any>> {
  const response = await page.request.post(
    appPath(`/_agent-native/actions/${name}`),
    { data: input, headers: { "Content-Type": "application/json" } },
  );
  if (!response.ok()) {
    throw new Error(
      `action ${name} failed: ${response.status()} ${await response.text()}`,
    );
  }
  return response.json();
}

const html = (title: string, extra = "") =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title><style>body{margin:0;font:20px system-ui;background:#ffffff;color:#111111}${extra}</style></head><body><h1 id="title">${title}</h1><a id="link" href="/pricing">Pricing link</a></body></html>`;

// An option is the screen's name and nothing else: no route sits beside it.
function screenOption(page: Page, name: string) {
  return page.getByRole("option", { name, exact: true });
}

const DARK_CSS =
  "@media (prefers-color-scheme: dark){body{background:#111111;color:#ffffff}}";

// The editor writes its overview URL a moment after it loads. A click on
// Interact that lands before that is overwritten by it and drops back to Design.
async function enterInteractOnceSettled(page: Page): Promise<void> {
  await page.waitForURL(/editorView=overview/);
  await page
    .locator('[data-design-bottom-toolbar] button[aria-label="Interact"]')
    .click();
}

function seedRoutedDesign(app: App): Promise<string> {
  return app.seed(html("Home screen", DARK_CSS), {
    title: "Interact routes",
    files: {
      "pricing.html": html("Pricing screen", DARK_CSS),
      "docs.html": html("Docs screen"),
    },
  });
}

test("screen picker, history, reload, device and theme drive the preview", async ({
  app,
  page,
}) => {
  await page.setViewportSize({ width: 1751, height: 897 });
  await app.open(await seedRoutedDesign(app));

  await enterInteractOnceSettled(page);
  const screen = page.locator(CONTROL_SELECTORS.screen);
  await expect(screen).toBeVisible();
  const back = page.locator(CONTROL_SELECTORS.back);
  const forward = page.locator(CONTROL_SELECTORS.forward);
  await expect(back).toBeDisabled();
  await expect(forward).toBeDisabled();

  const startScreen = (await screen.innerText()).trim();
  const jumpTo = async (target: string) => {
    await screen.click();
    await screenOption(page, target).click();
    await expect(screen).toHaveText(target);
  };
  const other = startScreen === "Pricing" ? "Docs" : "Pricing";

  // The list names screens and carries no route text.
  await screen.click();
  await expect(screenOption(page, "Pricing")).toBeVisible();
  const names = (await page.getByRole("option").allInnerTexts()).map((name) =>
    name.trim(),
  );
  expect(names).toEqual(expect.arrayContaining(["Home", "Pricing", "Docs"]));
  expect(names.filter((name) => name.includes("/"))).toEqual([]);
  // Re-picking the current screen closes the list without leaving it.
  await screenOption(page, startScreen).click();
  await expect(screen).toHaveText(startScreen);

  await jumpTo(other);
  await expect(back).toBeEnabled();
  await expect(forward).toBeDisabled();

  await back.click();
  await expect(screen).toHaveText(startScreen);
  await expect(forward).toBeEnabled();
  await forward.click();
  await expect(screen).toHaveText(other);

  // Reload remounts the preview document.
  const frameHandle = await page.locator(INTERACTIVE_FRAME).elementHandle();
  await page.locator(CONTROL_SELECTORS.reload).click();
  await expect
    .poll(() => frameHandle!.evaluate((frame) => frame.isConnected))
    .toBe(false);
  await expect(screen).toHaveText(other);

  // Device: a preset resizes the preview and keeps its choice across screens.
  await pickDevice(page, /iPhone 17\b(?! P)/);
  await expect(page.locator(CONTROL_SELECTORS.device)).toContainText(
    "402 × 874",
  );
  await jumpTo(startScreen);
  await expect(page.locator(CONTROL_SELECTORS.device)).toContainText(
    "402 × 874",
  );
  await openDevicePanel(page);
  await expect(
    page.locator(`${DEVICE_PANEL} [data-design-interact-device-preset]`),
  ).toContainText("iPhone 17");
  await closeDevicePanel(page);
  await expect
    .poll(async () =>
      page
        .locator(INTERACTIVE_FRAME)
        .evaluate((frame) => (frame as HTMLIFrameElement).clientWidth),
    )
    .toBe(402);
});

test("the Screen panel's segments and size fields fit it on every device kind", async ({
  app,
  page,
}) => {
  await page.setViewportSize({ width: 1751, height: 897 });
  await app.open(await seedRoutedDesign(app));
  await enterInteractOnceSettled(page);
  await openDevicePanel(page);
  const kind = (label: string) =>
    page.locator(
      `${DEVICE_PANEL} [data-design-interact-device-kind] [aria-label="${label}"]`,
    );
  const measure = () =>
    page.evaluate(async (panelSelector) => {
      const panel = document.querySelector<HTMLElement>(panelSelector);
      const control = panel?.querySelector<HTMLElement>(
        "[data-design-interact-device-kind]",
      );
      if (!panel || !control) return null;
      // The selection thumb springs past the last segment before settling.
      await Promise.all(
        control
          .getAnimations({ subtree: true })
          .map((animation) => animation.finished),
      );
      return {
        panelRight: panel.getBoundingClientRect().right,
        controlRight: control.getBoundingClientRect().right,
        control: {
          scrollWidth: control.scrollWidth,
          clientWidth: control.clientWidth,
        },
        inputs: Array.from(
          panel.querySelectorAll<HTMLInputElement>(
            'input[inputmode="numeric"]',
          ),
          (input) => ({
            scrollWidth: input.scrollWidth,
            clientWidth: input.clientWidth,
          }),
        ),
      };
    }, DEVICE_PANEL);
  for (const label of [null, "Desktop", "Tablet", "Mobile"]) {
    if (label) await kind(label).click();
    if (label === "Mobile") {
      await page
        .locator(`${DEVICE_PANEL} [data-design-interact-device-preset]`)
        .click();
      await page.getByRole("option", { name: /iPhone 17\b(?! P)/ }).click();
      await expect(
        page.locator(`${DEVICE_PANEL} [data-design-interact-rotate]`),
      ).toBeVisible();
    }
    const sample = must(await measure(), "the Screen panel");
    if (label === "Mobile") expect(sample.inputs).toHaveLength(2);
    expect(sample.controlRight).toBeLessThanOrEqual(sample.panelRight);
    expect(sample.control.scrollWidth).toBeLessThanOrEqual(
      sample.control.clientWidth,
    );
    for (const input of sample.inputs) {
      expect(input.scrollWidth).toBeLessThanOrEqual(input.clientWidth);
    }
  }
});

// oracle-change: the Theme row is Light | Dark only; Interact opens on the design as authored with the matching segment on, and there is no System to go back to
test("Interact opens on the design as authored, Light and Dark force a scheme, and only Dark without dark styles asks the agent", async ({
  app,
  page,
}) => {
  await page.setViewportSize({ width: 1751, height: 897 });
  await page.emulateMedia({ colorScheme: "light" });
  await app.open(await seedRoutedDesign(app));

  await enterInteractOnceSettled(page);
  const screen = page.locator(CONTROL_SELECTORS.screen);
  await expect(screen).toBeVisible();
  // oracle-change: the theme is a Light | Dark | System row in the device panel, not a dropdown in the top bar; its segments are pressed toggle buttons.
  const theme = page.locator(THEME);
  const option = (label: string) =>
    theme.getByRole("button", { name: label, exact: true });

  const pick = async (label: string) => {
    await openDevicePanel(page);
    await option(label).click();
  };
  const background = () =>
    page
      .frameLocator(INTERACTIVE_FRAME)
      .locator("body")
      .evaluate((body) => getComputedStyle(body).backgroundColor);
  const prefersDark = () =>
    page
      .frameLocator(INTERACTIVE_FRAME)
      .locator("body")
      .evaluate(
        () => window.matchMedia("(prefers-color-scheme: dark)").matches,
      );
  const publishedInteract = () =>
    page.evaluate(
      () =>
        (window as unknown as { __designSelection?: { interact?: unknown } })
          .__designSelection?.interact,
    );

  await screen.click();
  await screenOption(page, "Home").click();
  await openDevicePanel(page);
  await expect(option("Light")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(background).toBe("rgb(255, 255, 255)");
  expect(await prefersDark()).toBe(false);
  expect(await publishedInteract()).toMatchObject({ theme: "system" });

  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(background).toBe("rgb(17, 17, 17)");
  expect(await prefersDark()).toBe(true);
  await expect(option("Dark")).toHaveAttribute("aria-pressed", "true");

  // Light forces Light even while the browser prefers dark.
  await pick("Light");
  await expect.poll(background).toBe("rgb(255, 255, 255)");
  expect(await prefersDark()).toBe(false);
  await page.emulateMedia({ colorScheme: "light" });

  await pick("Dark");
  await expect.poll(background).toBe("rgb(17, 17, 17)");
  expect(await prefersDark()).toBe(true);
  expect(await publishedInteract()).toMatchObject({ theme: "dark" });

  await openDevicePanel(page);
  await expect(theme.getByRole("button")).toHaveText(["Light", "Dark"]);
  await option("Dark").click();
  await expect(option("Dark")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(background).toBe("rgb(17, 17, 17)");
  await closeDevicePanel(page);
  await screen.click();
  await screenOption(page, "Docs").click();

  // Dark is listed as unavailable, and choosing it leaves the preview as it is
  // and puts the request in the agent chat, unsent.
  await pick("Light");
  const dark = option("Dark");
  await expect(dark).toHaveAttribute("data-design-theme-unavailable", "true");
  await dark.hover();
  await expect(page.getByText("This design has no dark styles.")).toBeVisible();
  await dark.click();
  await expect.poll(background).toBe("rgb(255, 255, 255)");
  expect(await prefersDark()).toBe(false);
  await expect(page.getByText(/Add a dark theme to this design/)).toBeVisible();
  await openDevicePanel(page);
  await expect(option("Light")).toHaveAttribute("aria-pressed", "true");
  await closeDevicePanel(page);
});

test("a URL screen has no theme row at all, while screens and reload still work", async ({
  app,
  page,
}) => {
  await page.setViewportSize({ width: 1751, height: 897 });
  // A loopback URL is a localhost screen, which needs a bridge connection to
  // render at all; any other host is a plain URL screen, answered here.
  const url = "https://preview.example.test/robots.txt";
  await page.route(url, (route) =>
    route.fulfill({
      contentType: "text/plain",
      body: "User-agent: *\nAllow: /\n",
    }),
  );
  const designId = await app.seed(html("Home screen"), {
    title: "URL screen",
    files: { "app.html": url },
  });
  const appId = (await app.savedRecord(designId)).files.find(
    (file) => file.filename === "app.html",
  )?.id;
  if (!appId) throw new Error("seeded design has no app.html screen");
  await postAction(page, "update-design", {
    id: designId,
    dataOperations: [
      {
        op: "set",
        path: ["screenMetadata", appId],
        value: { sourceType: "url", url, width: 1280, height: 800 },
      },
    ],
  });
  await app.open(designId);

  await enterInteractOnceSettled(page);
  const screen = page.locator(CONTROL_SELECTORS.screen);
  await expect(screen).toBeVisible();
  const theme = page.locator(THEME);
  const device = page.locator(CONTROL_SELECTORS.device);
  await openDevicePanel(page);
  await expect(theme).toHaveCount(1);
  await closeDevicePanel(page);
  const screenBefore = await screen.boundingBox();

  await screen.click();
  await screenOption(page, "App").click();
  await expect(screen).toHaveText("App");
  await expect(page.locator(INTERACTIVE_FRAME)).toHaveAttribute("src", url);
  await openDevicePanel(page);
  await expect(theme).toHaveCount(0);
  await expect(
    page.locator("[data-design-interact-theme-unavailable]"),
  ).toHaveCount(0);
  await closeDevicePanel(page);
  await expect(device).toBeVisible();
  const screenAfter = await screen.boundingBox();
  expect(screenAfter!.x).toBeCloseTo(screenBefore!.x, 0);
  expect(screenAfter!.width).toBeCloseTo(screenBefore!.width, 0);

  // Back still walks the screens visited, and Reload remounts the URL frame.
  const frame = await page.locator(INTERACTIVE_FRAME).elementHandle();
  await page.locator(CONTROL_SELECTORS.reload).click();
  await expect
    .poll(() => frame!.evaluate((element) => element.isConnected))
    .toBe(false);
  await page.locator(CONTROL_SELECTORS.back).click();
  await openDevicePanel(page);
  await expect(theme).toHaveCount(1);
  await closeDevicePanel(page);
});

test("Escape and the mode switch leave Interact", async ({ app, page }) => {
  await page.setViewportSize({ width: 1751, height: 897 });
  await app.open(await app.seed(FIXTURE_HTML));
  const interact = page.locator(
    '[data-design-bottom-toolbar] button[aria-label="Interact"]',
  );
  const design = page.locator(
    '[data-design-bottom-toolbar] button[aria-label="Design"]',
  );

  await interact.click();
  await expect(page.locator(CONTROL_SELECTORS.screen)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(design).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(CONTROL_SELECTORS.screen)).toHaveCount(0);

  await interact.click();
  await expect(page.locator(CONTROL_SELECTORS.screen)).toBeVisible();
  await design.click();
  await expect(design).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(CONTROL_SELECTORS.screen)).toHaveCount(0);
});

async function expectReachable(page: Page, selector: string): Promise<void> {
  await expect(page.locator(selector).first()).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate((target) => {
        const element = document.querySelector(target);
        if (!element) return false;
        const { x, y, width, height } = element.getBoundingClientRect();
        return element.contains(
          document.elementFromPoint(x + width / 2, y + height / 2),
        );
      }, selector),
    )
    .toBe(true);
}

const COMMENTS_TOGGLE = "[data-design-comments-toggle]";
const COMMENTS_PANEL = "[data-review-comments-panel]";

async function toggleCommentsAndExpectPanel(page: Page): Promise<void> {
  await expectReachable(page, COMMENTS_TOGGLE);
  await page.locator(COMMENTS_TOGGLE).first().click();
  await expect(page.locator(COMMENTS_PANEL)).toBeVisible();
  // oracle-change: Comments is a popover trigger, so an open panel reads as aria-expanded rather than aria-pressed.
  await expect(page.locator(COMMENTS_TOGGLE).first()).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await page.locator(COMMENTS_TOGGLE).first().click();
  await expect(page.locator(COMMENTS_PANEL)).toHaveCount(0);
}

async function unfoldInteractActions(page: Page): Promise<void> {
  const toggle = page.locator("[data-design-actions-island-toggle]");
  await expect(toggle).toBeVisible();
  await toggle.click();
  await expect(
    page.locator('[data-design-actions-island="open"]'),
  ).toBeVisible();
}

test("a phone opens with the left drawer closed and Share, Comments and the mode switch in reach", async ({
  app,
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await app.open(await app.seed(FIXTURE_HTML));

  await expect(
    page.locator('[data-design-chrome-region="left-shell"]'),
  ).toHaveCount(0);
  await expectReachable(page, '[data-design-minimal-bar="right"]');
  await expectReachable(
    page,
    '[data-design-bottom-toolbar] button[aria-label="Interact"]',
  );
  await toggleCommentsAndExpectPanel(page);

  await page.locator('[data-design-minimal-toggle="ui"]').click();
  await expect(
    page.locator('[data-design-chrome-region="left-shell"]'),
  ).toBeVisible();
  await expect(page.locator("[data-design-bottom-toolbar]")).toHaveCount(0);
  await page.locator('[data-design-minimal-toggle="ui"]').click();
  await expect(
    page.locator('[data-design-chrome-region="left-shell"]'),
  ).toHaveCount(0);
  await expectReachable(
    page,
    '[data-design-bottom-toolbar] button[aria-label="Interact"]',
  );
});

test("Comments opens a visible panel in Design, Interact and minimal UI", async ({
  app,
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await app.open(await app.seed(FIXTURE_HTML));

  await toggleCommentsAndExpectPanel(page);

  await enterInteractOnceSettled(page);
  await expect(page.locator(CONTROL_SELECTORS.screen)).toBeVisible();
  await unfoldInteractActions(page);
  await toggleCommentsAndExpectPanel(page);
  await page
    .locator('[data-design-bottom-toolbar] button[aria-label="Design"]')
    .click();

  await page.locator('[data-design-minimal-toggle="ui"]').click();
  await expect(page.locator("[data-design-minimal-ui]")).toBeVisible();
  await toggleCommentsAndExpectPanel(page);
});
