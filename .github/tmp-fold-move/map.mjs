import assert from "node:assert/strict";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { repo, sleep, start, step } from "./lib.mjs";

/** Opens the same file from the map three times, at the app's normal speed and without a network. */
export async function mapReopen(app) {
  const lines = (word, count) =>
    Array.from({ length: count }, (_, i) => `${word}(${i});\n`).join("");
  const f = repo(
    "map",
    [
      "main",
      {
        "src/a.ts": "start();\n",
        "src/b.ts": "start();\n",
        "lib/c.ts": "x;\n",
      },
    ],
    [
      "change",
      {
        "src/a.ts": "start();\n" + lines("first", 12),
        "src/b.ts": "start();\n" + lines("second", 9),
        "lib/c.ts": "x;\n" + lines("third", 6),
      },
    ],
  );
  const s = await start({
    ...app,
    name: "map",
    folder: f.root,
    settings: { "security.workspace.trust.enabled": false },
  });
  const { page } = s;
  const map = page.locator(".review-map canvas:visible");
  const patch =
    f.git("diff", "--no-color", "--find-renames", "main...HEAD", "--") + "\n";
  const load = (name) =>
    import(
      pathToFileURL(
        join(
          app.cwd,
          "out/vs/workbench/contrib/reviewMap/common",
          name + ".js",
        ),
      ).href
    );
  await step("map opens a comparison", async () => {
    await s.command("Pull Request Map: Open Comparison");
    await s.quick.locator('input[placeholder*="main..HEAD"]').waitFor();
    await s.input.fill("main...HEAD");
    await page.keyboard.press("Enter");
    await page.locator(".review-bar:visible").waitFor({ timeout: 30000 });
  });
  const { readPatch } = await load("review");
  const { layout } = await load("layout");
  for (const time of ["first", "second", "third"])
    await step(`map opens the same file, ${time} time`, async () => {
      await page.keyboard.press("Control+Meta+m");
      await map.waitFor();
      await sleep(900);
      const box = await map.boundingBox();
      const tile = layout(readPatch(patch), box.width, box.height)
        .flatMap((area) => area.tiles)
        .find((t) => t.file.path === "src/a.ts");
      assert(tile);
      await page.mouse.move(
        box.x + tile.x + tile.width / 2,
        box.y + tile.y + tile.height / 2,
        { steps: 8 },
      );
      await sleep(300);
      await page.mouse.down();
      await sleep(70);
      await page.mouse.up();
      await map.waitFor({ state: "hidden", timeout: 30000 });
      await page
        .locator(".has-review-bar .monaco-diff-editor:visible .view-line")
        .filter({ hasText: "first(0)" })
        .first()
        .waitFor();
      await page
        .locator(".tab.active:visible")
        .filter({ hasText: "a.ts" })
        .waitFor();
      const tabs = page.locator(".tab:visible").filter({ hasText: "a.ts" });
      const diffs = page.locator(".has-review-bar .monaco-diff-editor:visible");
      const seen = `${await tabs.count()} tab, ${await diffs.count()} diff`;
      assert.equal(seen, "1 tab, 1 diff");
      await s.shot("map-" + time);
      return seen;
    });
  await s.close();
}
