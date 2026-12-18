import assert from "node:assert/strict";

import { chromium, webkit, type Locator, type Page } from "playwright";

import { storyPage, story } from "./story-page.ts";

const [, , directory, engine] = process.argv;
if (!directory || (engine && engine !== "chromium" && engine !== "webkit")) {
  throw new Error(
    "Expected the static Storybook directory and optionally chromium or webkit",
  );
}
const guard = "[data-base-ui-focus-guard]";

async function keyTo(key: string, target: Locator) {
  const page = target.page();
  await page.keyboard.press(key);
  const element = await target.elementHandle();
  await page.waitForFunction(
    (el) => el.ownerDocument.activeElement === el,
    element,
  );
  assert(
    await target.evaluate(
      (el, selector) => !el.closest(selector),
      guard + ', [inert], [aria-hidden="true"]',
    ),
    key + " landed in hidden content",
  );
}

async function nestedDialogs(page: Page) {
  await story(page, "components-dialog--nested");
  const outer = page.getByRole("button", { name: "Open outer dialog" });
  const inner = page.getByRole("button", { name: "Open inner dialog" });
  const modal = page.getByRole("dialog", { name: "Inner", exact: true });
  const field = modal.getByRole("textbox", { name: "Inner field" });
  const close = modal.getByRole("button", { name: "Close" });
  await keyTo("Tab", outer);
  await keyTo("Enter", inner);
  await keyTo("Enter", field);

  const guards = await page.locator(guard).evaluateAll((nodes) =>
    nodes
      .filter((node) => node.tabIndex === 0)
      .map((node) => ({
        hidden: node.getAttribute("aria-hidden"),
        role: node.getAttribute("role"),
      })),
  );
  assert(guards.length > 0, "The modal must exercise Base UI's focus guards");
  for (const node of guards)
    assert(
      node.hidden === "true" || node.role === "button",
      "Unexpected focus guard semantics",
    );
  await keyTo("Shift+Tab", close);
  await keyTo("Tab", field);
  await keyTo("Tab", close);
  await keyTo("Shift+Tab", field);
  await keyTo("Escape", inner);
  await modal.waitFor({ state: "hidden" });
  await keyTo("Escape", outer);
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page.locator(guard).first().waitFor({ state: "detached" });
}

async function nestedPopover(page: Page) {
  await story(page, "components-popover--inside-dialog");
  const opener = page.getByRole("button", { name: "Edit layer" });
  const dimensions = page.getByRole("button", { name: "Dimensions" });
  const field = page.getByRole("textbox", { name: "Width" });
  await keyTo("Tab", opener);
  await keyTo("Enter", dimensions);
  await keyTo("Enter", field);
  await keyTo("Escape", dimensions);
  await field.waitFor({ state: "hidden" });
  await keyTo("Shift+Tab", page.getByRole("button", { name: "Close" }));
  await keyTo("Tab", dimensions);
  await keyTo("Escape", opener);
  await page.getByRole("dialog").waitFor({ state: "hidden" });
}

async function menuExit(page: Page) {
  await story(page, "components-menu--tab-from-submenu");
  const trigger = page.getByRole("button", { name: "Open menu" });
  await keyTo("Tab", trigger);
  await keyTo("ArrowDown", page.getByRole("menuitem", { name: "Rename" }));
  await keyTo("End", page.getByRole("menuitem", { name: "Move to trash" }));
  await keyTo("ArrowUp", page.getByRole("menuitem", { name: "Export" }));
  await keyTo("ArrowRight", page.getByRole("menuitem", { name: "PDF" }));
  await keyTo("Tab", page.getByRole("button", { name: "Save document" }));
  await page.getByRole("menu").first().waitFor({ state: "hidden" });
  await keyTo("Shift+Tab", trigger);
}

for (const browserType of [chromium, webkit]) {
  if (engine && browserType.name() !== engine) continue;
  const browser = await browserType.launch();
  try {
    const { page, errors } = await storyPage(browser, directory);
    await nestedDialogs(page);
    await nestedPopover(page);
    await menuExit(page);
    assert.deepEqual(errors, []);
    console.log(
      browserType.name(),
      "passed native dialog, popover and submenu focus checks",
    );
  } finally {
    await browser.close();
  }
}
