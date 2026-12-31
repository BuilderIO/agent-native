import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { _electron, type Locator } from "playwright-core";

const executablePath = resolve(
  process.argv[2],
  "Contents/MacOS/Blood Browser Local",
);
const profile = mkdtempSync(join(tmpdir(), "blood-store-"));

async function decodedWidth(image: Locator) {
  await image.waitFor();
  return image.evaluate(async (el: HTMLImageElement) => {
    await el.decode();
    if (!el.src.startsWith("data:image/png;base64,"))
      throw Error("Expected an inline PNG");
    return el.naturalWidth;
  });
}

async function exercise(mods: string, layout: string, first = false) {
  const errors: string[] = [];
  const desktop = await _electron.launch({
    executablePath,
    args: ["--user-data-dir=" + profile],
    env: {
      HOME: profile,
      PATH: "/usr/bin:/bin",
      TMPDIR: profile,
      LANG: "en_US.UTF-8",
      BLOOD_STORE_PROFILE: profile,
      BLOOD_STORE_MODS: mods,
    },
    timeout: 20000,
  });
  try {
    desktop.context().on("request", (r) => {
      if (/^https?:/i.test(r.url())) errors.push("Unexpected site request");
    });
    const page = await desktop.firstWindow({ timeout: 12000 });
    page.setDefaultTimeout(10000);
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 180));
    });
    assert.deepEqual(
      await desktop.evaluate(({ app }) => [
        app.getPath("userData"),
        app.getPath("sessionData"),
      ]),
      [profile, profile],
    );
    await page.locator("#safety").filter({ hasText: "Testing only" }).waitFor();
    await page
      .locator("#safety span")
      .filter({ hasText: "Offline edition" })
      .waitFor();
    await page.locator(layout).waitFor();
    const config = await page.evaluate(() =>
      (
        window as Window &
          typeof globalThis & {
            guide: {
              init(): Promise<{
                online: boolean;
                managed: boolean;
                layouts: string[];
                variant: string;
              }>;
            };
          }
      ).guide.init(),
    );
    assert.equal(config.managed, true);
    assert.equal(config.online, false);
    const enabled = mods ? mods.split(",") : [];
    assert.deepEqual(
      config.layouts.toSorted(),
      ["default", ...enabled].toSorted(),
    );
    assert.equal(config.variant, enabled.at(-1) ?? "default");
    const frame = (text: string) =>
      page.locator(`.blood-paper img[alt*="${text}"]`).first();
    assert.ok(
      (await decodedWidth(frame(first ? "quiet coast" : "Under the pines"))) >
        0,
    );
    const bar = await page.locator("#safety").evaluate((node) => {
      const { top, bottom } = node.getBoundingClientRect();
      return { top, bottom, height: innerHeight };
    });
    assert.equal(
      Math.round(layout === ".cc-shell" ? bar.height - bar.bottom : bar.top),
      0,
    );
    if (first) {
      await page.locator('[data-action="read"]').click();
      await frame("narrow path").waitFor();
      await page.locator('[data-action="next"]').click();
      await frame("Under the pines").waitFor();
      await page.getByRole("button", { name: "Back", exact: true }).click();
      await frame("narrow path").waitFor();
      await page.getByRole("button", { name: "Forward", exact: true }).click();
      await frame("Under the pines").waitFor();

      const address = page.getByLabel("Address", { exact: true });
      await address.fill("https://offline.invalid/");
      await address.press("Enter");
      await page
        .locator("#notice")
        .filter({ hasText: "Offline edition" })
        .waitFor();
      assert.equal(await page.locator("#trust").isVisible(), false);
      assert.equal(await address.inputValue(), "blood://garden");
      await frame("Under the pines").waitFor();

      await page.getByRole("button", { name: "Edit an article" }).click();
      const article = page.locator("#article");
      await article.locator("[name=title]").fill("Light on the headland");
      await article
        .locator("textarea")
        .fill("At dawn the herons returned to the inlet.");
      await article.getByRole("button", { name: "Render with Blood" }).click();
      await article
        .locator("pre")
        .filter({ hasText: "# Light on the headland" })
        .filter({ hasText: "the herons returned" })
        .waitFor();
      assert.equal(await decodedWidth(article.locator("img")), 1440);
      await page.keyboard.press("Escape");
      await article.waitFor({ state: "hidden" });
    }
    assert.deepEqual(errors, []);
    console.log("Verified managed offline layout", config.variant);
  } finally {
    await desktop.close();
  }
}
try {
  await exercise("", ".guide-shell", true);
  await exercise("chrome", ".cc-shell");
  await exercise("chrome,arc-sidebar", ".a-frame");
  await exercise("arc-sidebar,chrome", ".cc-shell");
  await exercise("", ".guide-shell");
} finally {
  rmSync(profile, { recursive: true, force: true, maxRetries: 2 });
}
