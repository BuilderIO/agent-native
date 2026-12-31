// FILMCRAFT_URL=http://127.0.0.1:8765 pnpm exec playwright test mods/filmcraft/header.spec.ts
import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 1440, height: 820 }, deviceScaleFactor: 1 });

test.beforeEach(async ({ page }) => {
  await page.goto(process.env.FILMCRAFT_URL!);
  await page.waitForFunction("window.filmcraftLoad?.readyMs");
});

for (const mac of [true, false]) {
  const host = mac
    ? "Macintosh; Intel Mac OS X 10_15_7"
    : "Windows NT 10.0; Win64; x64";
  test.describe(host, () => {
    test.use({
      userAgent: `Mozilla/5.0 (${host}) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36`,
    });
    test("shows the host shortcut labels", async ({ page }) => {
      const labels =
        await page.evaluate(`Promise.all(["file.open", "file.save", "file.closeProject"].map(async command =>
      (await filmcraft.execute("shortcuts.get", { command })).shortcuts[0].display))`);
      expect(labels).toEqual(
        mac ? ["⌘O", "⌘S", "⇧⌘W"] : ["Ctrl+O", "Ctrl+S", "Ctrl+Shift+W"],
      );
    });
  });
}

test("Home stays selected only in Import", async ({ page }) => {
  const controls: { id: string; rect: number[] }[] = await page.evaluate(
    'filmcraft.request("ui.elements", {prefix:"header."})',
  );
  function bounds(id: string) {
    const [x, y, width, height] = controls.find(
      (c) => c.id === "header." + id,
    )!.rect;
    return { x, y, width, height };
  }
  const click = async (id: string) => {
    const { x, y, width, height } = bounds(id);
    await page.mouse.click(x + width / 2, y + height / 2);
    await page.mouse.move(800, 400);
  };
  const home = () => page.screenshot({ clip: bounds("home") });
  const inactive = await home();
  await click("mode.import");
  await expect.poll(home).not.toEqual(inactive);
  const active = await home();
  await click("home");
  const mode = () =>
    page.evaluate("filmcraft.uiInspect().then(state => state.ui.mode)");
  await expect.poll(mode).toBe("Import");
  await click("mode.export");
  await expect.poll(home).toEqual(inactive);
  await click("home");
  await expect.poll(mode).toBe("Import");
  await expect.poll(home).toEqual(active);
});
