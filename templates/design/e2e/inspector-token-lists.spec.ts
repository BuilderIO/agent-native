import type { Locator, Page } from "@playwright/test";

import { appPath, designFrame } from "./helpers";
import { expect, styleOf, test, type App } from "./rails";

const SCREEN_HTML = `<!doctype html>
<html><head><meta charset="utf-8"><title>Token lists</title>
<style>:root{--font-size-lg:24px;--leading-tight:1.2;}</style>
</head>
<body style="margin:0;min-height:600px">
<main data-agent-native-node-id="main" style="position:relative;min-height:600px">
  <p data-agent-native-node-id="copy" style="position:absolute;left:40px;top:40px;margin:0;font-size:var(--font-size-lg)">Token copy</p>
  <p data-agent-native-node-id="note" style="position:absolute;left:40px;top:200px;margin:0;font-size:var(--font-size-4xl)">Token note</p>
</main></body></html>`;

const LIBRARY_TOKENS = [
  {
    cssVar: "--font-size-4xl",
    value: "36px",
    type: "font-size",
    source: "brand.tokens.json",
  },
  {
    cssVar: "--font-display",
    value: "Georgia, serif",
    type: "font-family",
    source: "brand.tokens.json",
  },
  {
    cssVar: "--font-weight-bold",
    value: "700",
    type: "font-weight",
    source: "brand.tokens.json",
  },
];

async function openScreen(app: App, page: Page) {
  const designId = await app.seed(SCREEN_HTML, { title: "Inspector lists" });
  const response = await page.request.post(
    appPath("/_agent-native/actions/apply-design-token-edit"),
    { data: { designId, edits: LIBRARY_TOKENS } },
  );
  expect(response.ok(), `apply-design-token-edit ${response.status()}`).toBe(
    true,
  );
  await app.open(designId);
  await app.zoomToFit();
  return designId;
}

async function selectLayer(app: App, nodeId: string, add = false) {
  const rect = await app.designRect(nodeId);
  const point = await app.pagePoint(
    rect.x + rect.width / 2,
    rect.y + rect.height / 2,
  );
  await app.page.keyboard.down("ControlOrMeta");
  if (add) await app.page.keyboard.down("Shift");
  await app.page.mouse.click(point.x, point.y);
  if (add) await app.page.keyboard.up("Shift");
  await app.page.keyboard.up("ControlOrMeta");
}

async function listOf(field: Locator) {
  await expect(field).toHaveAttribute("aria-expanded", "true");
  const id = await field.getAttribute("aria-controls");
  if (!id) throw new Error("open field names no list");
  return field.page().locator(`[id="${id}"]`);
}

async function optionNames(field: Locator) {
  return (await listOf(field))
    .getByRole("option")
    .evaluateAll((options) =>
      options.map((option) =>
        option.getAttribute("data-property-token-option"),
      ),
    );
}

test("clicking the field opens its token list with every library's tokens and nothing highlighted", async ({
  app,
  page,
}) => {
  await openScreen(app, page);
  await selectLayer(app, "copy");
  const size = page.getByRole("combobox", { name: "Size", exact: true });
  await expect(size).toHaveValue("font-size-lg");

  // oracle-change: clicking the field opens the list and keeps focus in it; there is no chevron button or search field
  await size.click();
  await expect(size).toBeFocused();
  const list = await listOf(size);
  await expect(
    list.locator('[data-property-token-option="detach"]'),
  ).toHaveText("Detach token");
  await expect(list.locator("[data-highlighted]")).toHaveCount(0);
  // oracle-change: the list has no library headings; tokens from every library share one group after Detach
  await expect(list.locator(".combobox-group-label")).toHaveCount(0);
  // oracle-change: this file's token, then the brand library's, in one list
  expect(await optionNames(size)).toEqual([
    "detach",
    "font-size-lg",
    "font-size-4xl",
  ]);

  // oracle-change: typing in the field itself filters the list
  await size.fill("zzz");
  await expect(list).toHaveText('No Size tokens match "zzz"');
  await page.keyboard.press("Escape");
  await expect(size).toBeFocused();
  await expect(size).toHaveAttribute("aria-expanded", "false");

  const lineHeight = page.getByRole("combobox", {
    name: "Line Height",
    exact: true,
  });
  await lineHeight.focus();
  await page.keyboard.press("ArrowDown");
  expect((await optionNames(lineHeight)).slice(0, 2)).toEqual([
    "normal",
    "leading-tight",
  ]);
});

test("a typed number lists the equal token, then Use, and Use applies to the canvas", async ({
  app,
  page,
}) => {
  const designId = await openScreen(app, page);
  await selectLayer(app, "copy");
  const size = page.getByRole("combobox", { name: "Size", exact: true });

  await size.focus();
  await size.fill("36");
  await expect.poll(() => optionNames(size)).toEqual(["font-size-4xl", "use"]);
  await expect(
    (await listOf(size)).locator("[data-highlighted]"),
  ).toHaveAttribute("data-property-token-option", "font-size-4xl");

  await size.fill("45");
  await expect.poll(() => optionNames(size)).toEqual(["use", "create"]);
  await expect(page.getByRole("option", { name: "Use 45" })).toHaveAttribute(
    "data-highlighted",
    "",
  );
  await expect(
    page.getByRole("option", { name: "Create token from 45…" }),
  ).toBeVisible();
  await page.keyboard.press("Enter");
  await app.settled();

  expect(
    styleOf((await app.savedNodes(designId)).get("copy"))["font-size"],
  ).toBe("45px");
  await expect
    .poll(() =>
      designFrame(page)
        .locator('[data-agent-native-node-id="copy"]')
        .evaluate((node) => getComputedStyle(node).fontSize),
    )
    .toBe("45px");
});

test("Create files the token in the chosen library, binds it, and Undo removes it", async ({
  app,
  page,
}) => {
  const designId = await openScreen(app, page);
  await selectLayer(app, "copy");
  const size = page.getByRole("combobox", { name: "Size", exact: true });

  await size.focus();
  await size.fill("45");
  await expect.poll(() => optionNames(size)).toEqual(["use", "create"]);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  const name = page.getByRole("textbox", { name: "Name" });
  await expect(name).toBeFocused();
  await expect(name).toHaveValue("font-size-45");
  await expect(page.getByRole("combobox", { name: "Library" })).toHaveText(
    "brand",
  );
  await page.keyboard.press("Enter");
  await app.settled();

  await expect(size).toHaveValue("font-size-45");
  expect(
    styleOf((await app.savedNodes(designId)).get("copy"))["font-size"],
  ).toBe("var(--font-size-45)");
  const saved = (await app.savedRecord(designId)).data as {
    tokens: { items: Record<string, { value: string; source?: string }> };
  };
  // oracle-change: value and library are one token entry now, checked together in one assertion
  expect(saved.tokens.items["--font-size-45"]).toMatchObject({
    value: "45px",
    source: "brand.tokens.json",
  });
  await expect(page.getByText("Created font-size-45")).toBeVisible();
  await expect(page.getByText("In brand, applied to Size.")).toBeVisible();

  await page.getByRole("button", { name: "Undo" }).click();
  await app.settled();
  await expect
    .poll(
      async () =>
        styleOf((await app.savedNodes(designId)).get("copy"))["font-size"],
    )
    .toBe("var(--font-size-lg)");
  await expect
    .poll(async () => {
      const data = (await app.savedRecord(designId)).data as {
        tokens?: { items: Record<string, unknown> };
      };
      return "--font-size-45" in (data.tokens?.items ?? {});
    })
    .toBe(false);
});

test("the Font and Weight pickers bind tokens from their lists", async ({
  app,
  page,
}) => {
  const designId = await openScreen(app, page);
  await selectLayer(app, "copy");

  // oracle-change: the font field opens one list that holds the tokens; there are no tabs
  const font = page.getByRole("combobox", { name: "Font", exact: true });
  await font.click();
  await page.getByRole("option", { name: "font-display" }).click();
  await app.settled();
  expect(
    styleOf((await app.savedNodes(designId)).get("copy"))["font-family"],
  ).toBe("var(--font-display)");

  await expect(font).toHaveValue("font-display");

  // oracle-change: the weight picker is a Select listing weights, then the tokens; there are no tabs
  const weight = page.getByRole("combobox", { name: "Weight", exact: true });
  await weight.click();
  await page.getByRole("option", { name: /font-weight-bold/ }).click();
  await app.settled();
  expect(
    styleOf((await app.savedNodes(designId)).get("copy"))["font-weight"],
  ).toBe("var(--font-weight-bold)");
  // oracle-change: the weight trigger is a combobox
  // oracle-change: a bound weight shows a chip with the weight it resolves to
  await expect(weight).toHaveText("Bold");

  await weight.click();
  await expect(
    page.getByRole("option", { name: /font-weight-bold/ }),
  ).toHaveAttribute("aria-selected", "true");
  await page.getByRole("option", { name: "Detach token" }).click();
  await app.settled();
  expect(
    styleOf((await app.savedNodes(designId)).get("copy"))["font-weight"],
  ).toBe("700");
  await expect(page.getByText("Detached font-weight-bold")).toBeVisible();
});

test("layers bound to different tokens read Mixed tokens, detach to their own values, and Undo restores the tokens", async ({
  app,
  page,
}) => {
  const designId = await openScreen(app, page);
  await selectLayer(app, "copy");
  await selectLayer(app, "note", true);
  const size = page.getByRole("combobox", { name: "Size", exact: true });
  await expect(size).toHaveAttribute("placeholder", "Mixed tokens");

  await size.focus();
  await page.keyboard.press("ArrowDown");
  const list = await listOf(size);
  await expect(
    list.locator('[data-property-token-option="detach"]'),
  ).toHaveText("Detach from 2 layers");
  await expect(list.locator('[aria-selected="true"]')).toHaveCount(0);
  await page.keyboard.press("Backspace");
  await app.settled();

  const detached = await app.savedNodes(designId);
  expect(styleOf(detached.get("copy"))["font-size"]).toBe("24px");
  expect(styleOf(detached.get("note"))["font-size"]).toBe("36px");
  await expect(page.getByText("Detached size from 2 layers")).toBeVisible();

  await page.getByRole("button", { name: "Undo" }).click();
  await app.settled();
  await expect
    .poll(async () => {
      const nodes = await app.savedNodes(designId);
      return [
        styleOf(nodes.get("copy"))["font-size"],
        styleOf(nodes.get("note"))["font-size"],
      ];
    })
    .toEqual(["var(--font-size-lg)", "var(--font-size-4xl)"]);
});
