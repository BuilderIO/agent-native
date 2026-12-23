import assert from "node:assert/strict";

export const files = ["Forecast.jsx", "palette.js"];

async function tabs(page) {
  const names = page.locator(
    ".part.editor .tabs-container .tab .label-name:visible",
  );
  await names.nth(1).waitFor();
  assert.deepEqual((await names.allInnerTexts()).sort(), files);
  assert.equal(await page.locator(".editor-canvas").count(), 0);
}

export async function canvasScene(page, picture) {
  await tabs(page);
  await page.keyboard.press("Control+Meta+m");
  const cards = page.locator(
    ".editor-canvas.ready .editor-canvas-card:visible",
  );
  await cards.nth(1).waitFor();
  assert.equal(await cards.count(), 2);
  assert.deepEqual(
    (await cards.locator(".editor-canvas-card-label").allTextContents()).sort(),
    files,
  );
  for (const card of await cards.all()) {
    await card.locator(".view-lines:visible").first().waitFor();
  }
  await picture("canvas");
  await page.keyboard.press("Control+Meta+m");
  await page.locator(".editor-canvas").waitFor({ state: "detached" });
  await tabs(page);
}

export async function liveScene(page, picture) {
  await page.locator('.tab[aria-label*="Forecast.jsx"]').first().click();
  await page
    .locator(".part.editor .view-line")
    .filter({ hasText: "const swell" })
    .first()
    .click();
  assert.equal(await page.locator(".live-component").count(), 0);
  await page.keyboard.press("Meta+Shift+p");
  await page
    .locator(".quick-input-widget input:visible")
    .first()
    .fill(">Toggle Live Component");
  await page
    .locator(".quick-input-list .monaco-list-row:visible")
    .filter({ hasText: "Toggle Live Component" })
    .first()
    .click();
  const number = page.locator(".view-lines .live-number").first();
  await number.waitFor();
  const frame = page
    .frames()
    .find((f) => f.url().startsWith("http://127.0.0.1:5173/__live_component/"));
  const reading = frame.locator("#root h1");
  const bar = frame.locator("#root section > div");
  async function check(value, width) {
    await frame.getByText(value + " ft", { exact: true }).waitFor();
    assert.equal(await reading.innerText(), value + " ft");
    assert.equal(Math.round((await bar.boundingBox()).width), width);
    assert.equal(await page.locator(".live-status").textContent(), "");
  }
  assert.equal(await number.innerText(), "1.2");
  await check("1.2", 66);
  const box = await number.boundingBox();
  const x = Math.round(box.x + box.width / 2),
    y = Math.round(box.y + box.height / 2);
  await page.mouse.move(x, y);
  await page.keyboard.down("Meta");
  await page.mouse.down();
  try {
    await page.mouse.move(x + 180, y, { steps: 45 });
    await check("7.2", 396);
  } finally {
    await page.mouse.up();
    await page.keyboard.up("Meta");
  }
  assert.equal(await number.innerText(), "7.2");
  await check("7.2", 396);
  await picture("live");
  await page.keyboard.press("Meta+z");
  await check("1.2", 66);
  assert.equal(await number.innerText(), "1.2");
}
