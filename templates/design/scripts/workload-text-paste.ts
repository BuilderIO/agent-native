import assert from "node:assert/strict";

import type { Page } from "@playwright/test";
import { parse, type DefaultTreeAdapterTypes as Tree } from "parse5";

import { digest } from "./workload-fixtures.ts";

function contents(node: Tree.Node): string {
  if (node.nodeName === "#text") return (node as Tree.TextNode).value;
  if (node.nodeName === "br") {
    return node.attrs.some(
      ({ name }) => name === "data-an-text-paste-placeholder",
    )
      ? ""
      : "\n";
  }
  if (!("childNodes" in node)) return "";
  return node.childNodes
    .map(
      (child, i) =>
        (child.nodeName === "div" && i ? "\n" : "") + contents(child),
    )
    .join("");
}
function boxes(root: Tree.Node, found: string[] = []): string[] {
  if (
    "attrs" in root &&
    root.attrs.some((a) => a.name === "data-an-primitive" && a.value === "text")
  ) {
    found.push(contents(root));
    return found;
  }
  if ("childNodes" in root)
    for (const child of root.childNodes) boxes(child, found);
  return found;
}
export async function pasteWorkout(
  page: Page,
  text: string,
  readSource: () => Promise<string>,
  measure: (stage: string) => Promise<void>,
  emit: (phase: string, data: object) => void,
) {
  const card = await page.locator("[data-screen-card]").first().boundingBox();
  assert.ok(card);
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"], {
    origin: new URL(page.url()).origin,
  });
  await page.keyboard.press("t");
  await page.mouse.click(
    card.x + card.width * 0.35,
    card.y + card.height * 0.25,
  );
  const iframe = page
      .frameLocator("iframe[data-design-preview-iframe]")
      .first(),
    edit = iframe.locator('[contenteditable="true"]').first();
  await edit.waitFor({ timeout: 10000 });
  await page.evaluate((s) => navigator.clipboard.writeText(s), text);
  emit("native-paste-start", {
    bytes: Buffer.byteLength(text),
    hash: digest(text),
  });
  const start = performance.now();
  await page.keyboard.press("ControlOrMeta+v");
  emit("native-paste-key-returned", { ms: performance.now() - start });
  const pasted = boxes(parse(await edit.evaluate((node) => node.outerHTML)));
  assert.deepEqual(pasted.map(digest), [digest(text)]);
  assert.ok(text.endsWith("\n"), "The fixture must exercise a terminal line");
  await page.keyboard.press("x");
  emit("native-post-paste-type-returned", { ms: performance.now() - start });
  await page.keyboard.press("ControlOrMeta+Enter");
  emit("native-commit-key-returned", { ms: performance.now() - start });
  const expectedHash = digest(text + "x");
  async function verify(count: number, hash = expectedHash) {
    const deadline = performance.now() + 25000;
    let last:
      | { count: number; lengths: number[]; hashes: string[] }
      | undefined;
    while (performance.now() < deadline) {
      const result = boxes(parse(await readSource())),
        hashes = result.map(digest);
      last = {
        count: result.length,
        lengths: result.map((s) => s.length),
        hashes,
      };
      if (result.length === count && hashes.every((h) => h === hash)) return;
      await new Promise((r) => setTimeout(r, 500));
    }
    throw Error("Saved native text mismatch " + JSON.stringify(last));
  }
  await verify(1);
  emit("native-paste-persisted", { ms: performance.now() - start });
  await measure("native-boxes-1");
  for (let count = 2; count <= 15; count++) {
    const start = performance.now();
    await page.keyboard.press("ControlOrMeta+d");
    await verify(count);
    emit("native-duplicate", { count, ms: performance.now() - start });
    if ([5, 10, 15].includes(count)) await measure("native-boxes-" + count);
  }
  await page.reload({ waitUntil: "domcontentloaded" });
  await iframe
    .locator('[data-an-primitive="text"]')
    .first()
    .waitFor({ timeout: 45000 });
  await verify(15);
  emit("native-reopen", { boxes: 15 });
}
