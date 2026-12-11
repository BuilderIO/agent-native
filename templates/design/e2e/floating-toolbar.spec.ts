import { expect, test, type Page } from "@playwright/test";

import { waitForEditorBoot } from "./editor-boot";
import {
  appPath,
  frameToolButton,
  gotoEditor,
  readSeedDesignId,
  resetPersistedCanvasState,
  selectTool,
} from "./helpers";

test.use({ viewport: { width: 1440, height: 1000 } });

const TOOLBAR = "[data-design-bottom-toolbar]";

function toolbarGroups(page: Page) {
  return page
    .locator(`${TOOLBAR} [data-design-toolbar-group]`)
    .evaluateAll((groups) =>
      groups.map((group) => group.getAttribute("data-design-toolbar-group")),
    );
}

async function agentContext(page: Page) {
  const response = await page.request.get(
    appPath("/_agent-native/application-state/design-selection"),
  );
  expect(response.ok()).toBe(true);
  return (await response.json()) as {
    mode?: string;
    activeTool?: string;
    leftPanel?: string;
  };
}

test.describe("floating toolbar", () => {
  for (const width of [320, 768]) {
    test(`all dock controls receive pointer hits at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await gotoEditor(page, await readSeedDesignId());
      const dock = page.locator(TOOLBAR);
      const zoom = dock.getByRole("button", { name: /^\d+%$/ });
      await expect(zoom).toBeVisible();
      const obstructed = await dock.getByRole("button").evaluateAll((buttons) =>
        buttons
          .filter((button) => {
            const rect = button.getBoundingClientRect();
            const hit = document.elementFromPoint(
              rect.x + rect.width / 2,
              rect.y + rect.height / 2,
            );
            return !button.contains(hit);
          })
          .map(
            (button) => button.getAttribute("aria-label") || button.textContent,
          ),
      );
      expect(obstructed).toEqual([]);
      await zoom.click();
      const input = page.getByRole("textbox", { name: "Zoom percentage" });
      await input.fill("75%");
      await input.press("Enter");
      await expect(zoom).toHaveText("75%");
    });
  }

  async function foldedEntries(page: Page) {
    const more = page
      .locator(TOOLBAR)
      .getByRole("button", { name: "More tools", exact: true });
    await expect(more).toHaveAttribute("aria-haspopup", "menu");
    await more.click();
    await expect(page.locator("[data-overflow-entry]").first()).toBeVisible();
    const entries = await page
      .locator("[data-overflow-entry]")
      .evaluateAll((rows) =>
        rows.map((row) => row.getAttribute("data-overflow-entry")),
      );
    await page.keyboard.press("Escape");
    return entries;
  }

  const DESIGN_TOOLS = [
    "move",
    "hand",
    "frame",
    "text",
    "pen",
    "comment",
    "commands",
  ];

  test("at 1024px the toolbar stays one row and folds what does not fit into More tools", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 900 });
    await gotoEditor(page, await readSeedDesignId());
    const toolbar = page.locator(TOOLBAR);
    await expect(toolbar).toHaveAttribute(
      "data-design-toolbar-layout",
      "folded",
    );
    for (const name of ["Move", "Design", "Interact"]) {
      await expect(
        toolbar.getByRole("button", { name, exact: true }),
      ).toBeVisible();
    }
    await expect(toolbar.getByRole("button", { name: /^\d+%$/ })).toBeVisible();
    expect((await toolbar.boundingBox())?.height).toBeLessThan(64);
    expect(
      await toolbar.evaluate(
        (element) => element.scrollWidth <= element.clientWidth,
      ),
    ).toBe(true);

    const shown = await toolbarGroups(page);
    const folded = await foldedEntries(page);
    expect(folded.length).toBeGreaterThan(0);
    expect([...shown, ...folded]).toEqual(DESIGN_TOOLS);
  });

  // oracle-change: at 768px the canvas gap between the open panels is narrower than Move, More tools, zoom and the mode switch, so after folding every tool the toolbar wraps instead of scrolling controls out of reach.
  test("at 768px every tool folds into More tools and the toolbar wraps rather than scrolls", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 768, height: 900 });
    await gotoEditor(page, await readSeedDesignId());
    const toolbar = page.locator(TOOLBAR);
    await expect(toolbar).toHaveAttribute(
      "data-design-toolbar-layout",
      "wrapped",
    );
    for (const name of ["Move", "Design", "Interact"]) {
      await expect(
        toolbar.getByRole("button", { name, exact: true }),
      ).toBeVisible();
    }
    expect(
      await toolbar.evaluate(
        (element) => element.scrollWidth <= element.clientWidth,
      ),
    ).toBe(true);

    expect(await toolbarGroups(page)).toEqual(["move", "hand"]);
    expect(["move", "hand", ...(await foldedEntries(page))]).toEqual(
      DESIGN_TOOLS,
    );
  });

  // oracle-change: Ask agent is a toolbar button between Pen and Comment (ENG-14611), so the toolbar no longer has zero agent controls.
  // oracle-change: shapes live in the Frame options menu and Image is a button of its own, so there is no Shapes group.
  // oracle-change: the toolbar is Move, Hand, Frame, Text, Pen and Comment buttons plus command search; no group has a menu, and shapes are reached by shortcut.
  test("offers the editor tools and command search as plain buttons", async ({
    page,
  }) => {
    await gotoEditor(page, await readSeedDesignId());

    expect(await toolbarGroups(page)).toEqual(DESIGN_TOOLS);
    await expect(
      page.locator(TOOLBAR).getByRole("button", { name: /options$/ }),
    ).toHaveCount(0);
    for (const name of ["Move", "Pan", "Frame", "Text", "Pen", "Comment"]) {
      await expect(
        page.locator(TOOLBAR).getByRole("button", { name, exact: true }),
      ).toBeVisible();
    }
  });

  // oracle-change: the command search button is Quick actions, and its menu lists commands once you type.
  test("toolbar search and the command shortcut both change the active tool", async ({
    page,
  }) => {
    await gotoEditor(page, await readSeedDesignId());
    const toolbar = page.locator(TOOLBAR);
    const search = toolbar.getByRole("button", {
      name: "Quick actions",
      exact: true,
    });
    await expect(search).toHaveAttribute("aria-haspopup", "dialog");
    await search.focus();
    await search.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Search commands" });
    const input = dialog.getByRole("combobox");
    await expect(input).toBeFocused();
    await input.press("Escape");
    await expect(search).toBeFocused();
    await search.click();
    await input.fill("Frame tool");
    await input.press("Enter");
    await expect(
      toolbar.getByRole("button", { name: "Frame", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("ControlOrMeta+k");
    await input.fill("Move tool");
    await dialog
      .getByRole("option", { name: /^Move tool/ })
      .first()
      .click();
    await expect(
      toolbar.getByRole("button", { name: "Move", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  test("Text is a button of its own and follows the tool", async ({ page }) => {
    await gotoEditor(page, await readSeedDesignId());
    const toolbar = page.locator(TOOLBAR);

    await selectTool(page, "Text");

    const text = toolbar.getByRole("button", { name: "Text", exact: true });
    await expect(text).toHaveAttribute("aria-pressed", "true");
    await expect(
      toolbar.getByRole("button", { name: "Move", exact: true }),
    ).toHaveAttribute("aria-pressed", "false");

    await selectTool(page, "Move");
    await expect(text).toHaveAttribute("aria-pressed", "false");
    await text.click();
    await expect(text).toHaveAttribute("aria-pressed", "true");
  });

  test("C pins comments, and its rows are in the shortcuts dialog", async ({
    page,
  }) => {
    await gotoEditor(page, await readSeedDesignId());
    const toolbar = page.locator(TOOLBAR);
    const comment = toolbar.getByRole("button", {
      name: "Comment",
      exact: true,
    });
    await expect(comment).toHaveAttribute("aria-pressed", "false");

    await page.keyboard.press("c");

    await expect(comment).toHaveAttribute("aria-pressed", "true");
    // oracle-change: Comments opens in the right column and leaves the left tab alone, so the published left panel stays File.
    await expect
      .poll(() => agentContext(page))
      .toMatchObject({ activeTool: "comment", leftPanel: "file" });

    // oracle-change: Comments is a top-bar widget, so C only arms pinning and never opens Threads.
    await page.keyboard.press("c");
    await expect(comment).toHaveAttribute("aria-pressed", "false");

    await page.keyboard.press("Control+Shift+/");
    const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" });
    await expect(dialog).toBeVisible();
    for (const id of [
      "text-tool",
      "rectangle",
      "comment-tool",
      "toggle-comments",
    ]) {
      await expect(dialog.locator(`[data-shortcut-id="${id}"]`)).toBeVisible();
    }
    await expect(dialog.locator('[data-shortcut-id="draw-tool"]')).toHaveCount(
      0,
    );
  });

  // oracle-change: Interact's bottom toolbar carries its own Select, Ask agent, Image, Comment and Capture controls (ENG-14611); the Design tool groups still leave.
  test("Interact swaps the Design tools for its own controls in the bottom toolbar, and tool shortcuts arm nothing there", async ({
    page,
  }) => {
    await gotoEditor(page, await readSeedDesignId());
    const interact = page.locator(
      '[data-design-bottom-toolbar] button[aria-label="Interact"]',
    );
    const toolbar = page.locator(TOOLBAR);
    await expect(toolbar).toBeVisible();

    await interact.click();

    await expect(interact).toHaveAttribute("aria-pressed", "true");
    // oracle-change: the bottom toolbar stays in Interact for the mode switch and zoom; only the tool buttons leave.
    await expect(
      toolbar.getByRole("button", { name: "Move", exact: true }),
    ).toHaveCount(0);
    await expect
      .poll(() => toolbarGroups(page))
      .toEqual(["select", "comment", "capture", "commands"]);
    await toolbar
      .getByRole("button", { name: "Quick actions", exact: true })
      .click();
    const search = page.getByRole("dialog", { name: "Search commands" });
    await search.getByRole("combobox").fill("capture");
    await expect(
      search.getByRole("option", { name: /Whole page/ }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(search).toBeHidden();
    for (const key of ["r", "t", "p", "h", "k", "f"]) {
      await page.keyboard.press(key);
    }
    await expect(interact).toHaveAttribute("aria-pressed", "true");
    await expect(
      toolbar.getByRole("button", { name: "Move", exact: true }),
    ).toHaveCount(0);
    await expect
      .poll(() => agentContext(page))
      .toMatchObject({ mode: "interact", activeTool: "move" });
  });

  test("a stale ?tool=agent link lands on Move", async ({ page }) => {
    const designId = await readSeedDesignId();
    await resetPersistedCanvasState(page);
    await page.goto(appPath(`/design/${designId}?tool=agent`), {
      waitUntil: "domcontentloaded",
    });
    await waitForEditorBoot(page);
    const toolbar = page.locator(TOOLBAR);
    const move = toolbar.getByRole("button", { name: "Move", exact: true });

    await expect(move).toBeVisible({ timeout: 30_000 });

    await expect(move).toHaveAttribute("aria-pressed", "true");
    // oracle-change: Ask agent has no toolbar button; a stale agent tool link just lands on Move.
    await expect
      .poll(() => agentContext(page))
      .toMatchObject({ activeTool: "move" });
  });
});
