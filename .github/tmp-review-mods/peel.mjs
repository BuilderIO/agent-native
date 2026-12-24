import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import {
  allowance,
  clickWord,
  fixture,
  note,
  sleep,
  start,
  step,
  themes,
  tmp,
  visibleLines,
} from "./lib.mjs";
import { offline } from "./map.mjs";

const open = "Git: Peel the Stack";
const trusted = { "security.workspace.trust.enabled": false };
const parts = (page) => ({
  rail: page.locator(".peel-rail:visible"),
  tabs: page.locator(".peel-tab"),
  numbers: page.locator(".peel-number"),
  heading: page.locator(".peel-heading:visible"),
  detail: page.locator(".peel-detail:visible"),
  list: page.locator(".peel-host.peel-list"),
  one: page.locator(".peel-host.peel-isolated"),
  combined: page.locator(".peel-host:not(.peel-list):not(.peel-isolated)"),
  code: page.locator(".peel-host .monaco-diff-editor:visible"),
});
const code = (page) =>
  visibleLines(page, ".peel-host .monaco-diff-editor").then((t) =>
    t.join("\n"),
  );
async function shows(page, text, wanted = true) {
  for (let i = 0; i < 60; i++) {
    if ((await code(page)).includes(text) === wanted) return;
    await sleep(100);
  }
  throw Error((wanted ? "Missing: " : "Unexpected: ") + text);
}

export async function peelLocal(app) {
  const f = fixture(join(tmp, "work", "stack", "words"));
  const go = (settings = trusted) =>
    start({ ...app, name: "peel-local", folder: f.root, settings });
  let s = await go();
  let { page } = s;
  let p = parts(page);
  const branches = "main, parser, formatter, ui";
  // What the second layer changed again in the third.
  const old = "const words = readToken(text).split(' ');";
  const latest = "split(/\\s+/)";

  await step("stack: open three branches", async () => {
    await s.ask(open, branches);
    await p.list.waitFor({ timeout: 30000 });
    assert.deepEqual(await p.numbers.allInnerTexts(), [
      "parser",
      "formatter",
      "ui",
    ]);
    await s.shot("peel-local-list");
    const skipped = await s.message("Skipped", "peel-local-skipped");
    return skipped;
  });
  await step("stack: Enter shows one combined diff", async () => {
    await p.rail.focus();
    await page.keyboard.press("Enter");
    await p.combined.waitFor();
    await shows(page, latest);
    await shows(page, old, false);
    await sleep(600);
    await s.shot("peel-local-combined");
    return p.detail.innerText();
  });
  await step("stack: hover names the last layer", async () => {
    const line = page
      .locator(".peel-host .editor.modified .view-line")
      .filter({ hasText: "s+" })
      .first();
    const box = await line.boundingBox();
    await page.mouse.move(box.x + 60, box.y + 8, { steps: 4 });
    const hover = page
      .locator(".monaco-hover:visible")
      .filter({ hasText: "Split on any white space" })
      .first();
    await hover.waitFor();
    await s.shot("peel-local-hover");
    await page.mouse.move(5, 5);
  });
  await step(
    "stack: a layer shows its own patch, with lines that were replaced later",
    async () => {
      await p.tabs.nth(0).click();
      await p.one.waitFor();
      assert.equal(await p.heading.innerText(), "parser");
      await shows(page, old);
      await shows(page, latest, false);
      await sleep(500);
      await s.shot("peel-local-layer");
    },
  );
  await step("stack: arrows, Escape and back to the list", async () => {
    await page.keyboard.press("ArrowDown");
    assert.equal(await p.heading.innerText(), "formatter");
    await page.keyboard.press("ArrowUp");
    assert.equal(await p.heading.innerText(), "parser");
    await page.keyboard.press("Escape");
    await p.combined.waitFor();
    await page.keyboard.press("Escape");
    await p.list.waitFor();
    await page.keyboard.press("Enter");
    await p.combined.waitFor();
  });
  await step("stack: pull a number out and drag down", async () => {
    await sleep(500);
    const box = await p.tabs.nth(0).boundingBox();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    const seen = [];
    for (let i = 0; i < 3; i++) {
      await page.mouse.move(x + 34, y + i * box.height, { steps: 5 });
      await sleep(250);
      seen.push(await p.heading.innerText());
    }
    await s.shot("peel-local-drag");
    await page.mouse.up();
    assert.deepEqual(seen, ["parser", "formatter", "ui"]);
    await page.keyboard.press("Escape");
    await p.combined.waitFor();
  });
  /** One click at the end of a line, as a person would, and where the caret went. */
  const caret = async (text, word) => {
    await clickWord(page, ".peel-host .editor.modified", text, word);
    await sleep(250);
    const where = await page.evaluate(() => ({
      focus: document.activeElement?.className,
      status: document.querySelector('[id="status.editor.selection"]')
        ?.textContent,
    }));
    await page.keyboard.press("End");
    return JSON.stringify(where);
  };
  await step("stack: edit, undo, find, next change", async () => {
    const where = await caret("words.map(readToken)", "words");
    await page.keyboard.type(" // one");
    await shows(page, "// one").catch((error) => {
      throw Error(error.message + " " + where);
    });
    await page.keyboard.press("Meta+z");
    await shows(page, "// one", false);
    await page.keyboard.press("Meta+f");
    await page.locator(".find-widget.visible").first().waitFor();
    await page.keyboard.type("readToken");
    await sleep(600);
    const count = await page
      .locator(".find-widget.visible .matchesCount")
      .first()
      .innerText();
    assert.match(count, /of \d+/);
    await page.keyboard.press("Escape");
    const position = () =>
      page.evaluate(
        () =>
          document.querySelector(".peel-host .cursor")?.getBoundingClientRect()
            .top,
      );
    const before = await position();
    await page.keyboard.press("Alt+F5");
    await sleep(500);
    const after = await position();
    await page.keyboard.press("Shift+Alt+F5");
    return `Found ${count}. Caret at ${before}, then ${after}`;
  });
  await step("stack: save a review copy, checkout untouched", async () => {
    await caret("words.map(readToken)", "words");
    await page.keyboard.type(" // saved");
    await page.keyboard.press("Meta+s");
    await sleep(1200);
    assert.equal(f.git("status", "--porcelain"), "");
    assert.equal(f.git("rev-parse", "HEAD"), f.ui);
    const kept = readdirSync(
      join(s.profile, "User/globalStorage/vscode.git/peel-edits"),
    );
    assert.equal(kept.length, 1);
    return "Kept in User/globalStorage/vscode.git/peel-edits";
  });
  await step("stack: a local note", async () => {
    const editor = page
      .locator(".peel-host .editor.modified")
      .filter({ hasText: "words.map(readToken)" })
      .first();
    await note(page, editor, 3, "Why map here?");
    await s.shot("peel-local-note");
  });
  await step("stack: quit with an unsaved edit", async () => {
    await caret("split(/", "words");
    await page.keyboard.type(" // unsaved");
    await shows(page, "// unsaved");
    await sleep(1500);
  });
  // Ask the window to close as a person would, then look at what it says.
  await step("stack: what quitting with an unsaved edit does", async () => {
    void s.app.evaluate(({ app }) => app.quit()).catch(() => {});
    const dialog = page.locator(".monaco-dialog-box:visible");
    const closed = page.waitForEvent("close", { timeout: 15000 }).then(
      () => "closed without asking",
      () => "still open",
    );
    const asked = dialog.waitFor({ timeout: 15000 }).then(
      () => dialog.innerText(),
      () => new Promise(() => {}),
    );
    const result = await Promise.race([closed, asked]);
    if (result !== "closed without asking") await s.shot("peel-quit");
    return result.replace(/\s+/g, " ");
  });
  await s.close().catch(() => {});

  s = await go();
  ({ page } = s);
  p = parts(page);
  await step("stack: after a restart", async () => {
    const tabs = (
      await page.locator(".tabs-container .tab").allInnerTexts()
    ).map((t) => t.trim());
    const tab = page
      .locator(".tabs-container .tab")
      .filter({ hasText: "parser.ts" })
      .first();
    if (await page.locator(".part.panel:visible").count())
      await page.keyboard.press("Meta+j");
    await tab.click();
    await sleep(1500);
    await s.shot("peel-restart");
    const before = (await visibleLines(page, ".part.editor")).join("\n");
    assert(
      before.includes("// unsaved"),
      "The unsaved edit is not in its tab: " + before.slice(0, 300),
    );
    await s.command(open);
    await s.quick.locator('input[placeholder*="main..HEAD"]').waitFor();
    const last = await s.input.inputValue();
    await s.input.fill(branches);
    await page.keyboard.press("Enter");
    await p.list.waitFor({ timeout: 30000 });
    await p.rail.focus();
    await page.keyboard.press("Enter");
    await p.combined.waitFor();
    // VS Code opens its Comments panel when a file has notes.
    await sleep(1500);
    if (await page.locator(".part.panel:visible").count())
      await page.keyboard.press("Meta+j");
    await shows(page, "// saved");
    const unsaved = (await code(page)).includes("// unsaved");
    await s.clear();
    await s.shot("peel-restart-combined");
    assert(unsaved, "The unsaved edit is not in the stack");
    await caret("split(/", "words");
    await page.keyboard.press("Meta+s");
    await sleep(1500);
    await s.shot("peel-restart-saved");
    assert.equal(
      await page.locator(".notification-toast:visible").count(),
      0,
      "Saving showed a message",
    );
    const folder = join(s.profile, "User/globalStorage/vscode.git/peel-edits");
    const kept = readdirSync(folder).map((name) =>
      readFileSync(join(folder, name), "utf8"),
    );
    assert(
      kept.some((text) => text.includes("// unsaved")),
      "The edit was not saved",
    );
    assert(
      kept.some((text) => text.includes("// saved")),
      "The other edit is gone",
    );
    assert.equal(f.git("status", "--porcelain"), "");
    return `Tabs ${JSON.stringify(tabs)}. Suggested "${last}". Saved edit is back. Unsaved edit ${unsaved ? "is back" : "is gone"}.`;
  });
  await step("stack: the note is back and can be deleted", async () => {
    const body = page
      .locator(".review-widget .comment-body")
      .filter({ hasText: "Why map here?" });
    if (!(await body.count()))
      await page
        .locator(".comment-thread, .comment-thread-unresolved")
        .first()
        .click();
    await body.waitFor();
    const widget = page.locator(".review-widget:visible").first();
    await widget.hover();
    await widget.locator('[aria-label^="Delete Local Thread"]').first().click();
    await body.waitFor({ state: "detached" });
  });
  await step("stack: one layer for each commit of main..HEAD", async () => {
    await s.ask(open, "main..HEAD");
    await page
      .locator(".peel-number")
      .filter({ hasText: f.ui.slice(0, 7) })
      .first()
      .waitFor();
    await sleep(500);
    const visible = await page
      .locator(".peel-rail:visible .peel-number")
      .allInnerTexts();
    assert.deepEqual(
      visible,
      [f.parser, f.formatter, f.ui].map((x) => x.slice(0, 7)),
    );
    await s.clear();
  });
  await step("stack: messages for wrong input", async () => {
    const found = [];
    for (const [text, expected] of [
      ["main, missing", "isn't a revision"],
      ["main, ui, parser", "does not descend"],
      ["nothing", "Enter a commit range"],
      ["main..main", "non-empty"],
    ]) {
      await s.ask(open, text);
      found.push(await s.message(expected));
    }
    return found.join(" | ");
  });
  s.save({ "workbench.reduceMotion": "on" });
  await step("stack: reduced motion skips the fold", async () => {
    await sleep(1000);
    await p.rail.last().focus();
    await page.keyboard.press("Enter");
    await sleep(100);
    assert.equal(await page.locator(".peel-motion").count(), 0);
  });
  await s.close();

  s = await start({ ...app, name: "peel-none", settings: {} });
  await step("stack: no repository", async () => {
    await s.ask(open, "main..HEAD");
    return s.message("Open a Git repository", "peel-none");
  });
  await s.close();
}

const pull = "https://github.com/pytorch/pytorch/pull/210511";
export async function peelPublic(app) {
  await step("GitHub has requests left", () => allowance(30));
  const s = await start({ ...app, name: "peel-public" });
  const { page } = s;
  const p = parts(page);
  await step("stack: open a public stack of 21 pull requests", async () => {
    let begin = Date.now();
    await s.ask(open, pull);
    const slow = page
      .locator(".notification-toast:visible")
      .filter({ hasText: "Couldn't download" });
    const first = await Promise.race([
      p.list.waitFor({ timeout: 180000 }).then(() => ""),
      slow.waitFor({ timeout: 180000 }).then(
        () => "The first download stopped. ",
        () => new Promise(() => {}),
      ),
    ]);
    if (first) {
      await s.clear();
      begin = Date.now();
      await s.ask(open, pull);
      await p.list.waitFor({ timeout: 180000 });
    }
    const seconds = ((Date.now() - begin) / 1000).toFixed(1);
    const ids = await p.numbers.allInnerTexts();
    assert.equal(ids.length, 21);
    assert(ids.includes("#210511"));
    return first + seconds + " s until the list";
  });
  await step("stack: the big combined diff", async () => {
    await p.rail.focus();
    const begin = Date.now();
    await page.keyboard.press("Enter");
    await p.combined.waitFor();
    await page
      .locator(".peel-host .peel-change:visible")
      .first()
      .waitFor({ timeout: 60000 });
    return `${((Date.now() - begin) / 1000).toFixed(1)} s, ${await p.detail.innerText()}`;
  });
  for (const [name, theme] of Object.entries(themes))
    await step("stack: " + name + " theme", async () => {
      s.save({ "workbench.colorTheme": theme });
      await sleep(1500);
      await s.shot("peel-" + name + "-combined");
      await p.tabs.nth(1).click();
      await p.one.waitFor();
      await sleep(900);
      await s.shot("peel-" + name + "-layer");
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      await p.list.waitFor();
      await sleep(600);
      await s.shot("peel-" + name + "-list");
      await page.keyboard.press("Enter");
      await p.combined.waitFor();
    });
  await step("stack: every layer opens", async () => {
    for (let i = 0; i < 21; i++) {
      await p.tabs.nth(i).click();
      await page
        .locator(".peel-host .peel-change:visible")
        .first()
        .waitFor({ timeout: 30000 });
      if (i < 20) await page.keyboard.press("Escape");
    }
  });
  await step("stack: cancel while it loads", async () => {
    await s.ask(open, "https://github.com/facebook/react/pull/38857");
    const toast = page
      .locator(".notification-toast:visible")
      .filter({ hasText: "Peel the Stack" })
      .first();
    await toast.waitFor();
    await toast.getByRole("button", { name: "Cancel" }).click();
    await toast.waitFor({ state: "detached", timeout: 30000 });
    assert.equal(await page.locator(".monaco-dialog-box:visible").count(), 0);
  });
  await step("stack: pull requests linked by their branches", async () => {
    await s.ask(open, "https://github.com/facebook/react/pull/38857");
    await page
      .locator(".peel-heading:visible")
      .filter({ hasText: "pull requests" })
      .waitFor({ timeout: 180000 });
    await sleep(800);
    await s.shot("peel-linked");
    return (
      await page.locator(".peel-rail:visible .peel-number").allInnerTexts()
    ).join(" ");
  });
  await step("stack: a missing or private pull request", async () => {
    await s.ask(open, "https://github.com/pytorch/pytorch/pull/999999999");
    return s.message("GitHub found no public", "peel-missing");
  });
  await step("stack: no connection", async () => {
    offline(true);
    try {
      await sleep(6000);
      await s.ask(open, "https://github.com/facebook/react/pull/38835");
      const text = await s.message("Couldn't reach GitHub", "peel-offline");
      await s.ask(open, pull);
      await page
        .locator(".peel-heading:visible")
        .filter({ hasText: "21 pull requests" })
        .waitFor({ timeout: 60000 });
      return text + " | a stack opened in the last hour still opens";
    } finally {
      offline(false);
    }
  });
  await s.close();
}

export async function peelSmoke(app, name) {
  const f = fixture(join(tmp, "work", name));
  const s = await start({ ...app, name, folder: f.root, settings: trusted });
  const { page } = s;
  const p = parts(page);
  await step("stack still works (" + name + ")", async () => {
    await s.ask(open, "main, parser, formatter, ui");
    await p.list.waitFor({ timeout: 30000 });
    await s.clear();
    await p.rail.focus();
    await page.keyboard.press("Enter");
    await p.combined.waitFor();
    await p.tabs.nth(1).click();
    await p.one.waitFor();
    await shows(page, "split(/\\s+/)");
    await sleep(500);
    await s.shot(name);
  });
  await s.close();
}
