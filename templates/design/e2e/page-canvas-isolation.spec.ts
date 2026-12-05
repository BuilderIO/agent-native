import { type Page } from "@playwright/test";

import { appPath, gotoEditor } from "./helpers";
import { expect, test } from "./rails";

type DesignFile = { filename: string; pageId?: string | null; content: string };

async function readFiles(page: Page, designId: string): Promise<DesignFile[]> {
  const response = await page.request.get(
    appPath(`/_agent-native/actions/get-design?id=${designId}`),
  );
  if (!response.ok()) throw new Error(await response.text());
  return ((await response.json()) as { files?: DesignFile[] }).files ?? [];
}

test("a frame drawn on a new page lives in that page's own board", async ({
  app,
  page,
}) => {
  test.setTimeout(120_000);
  const designId = await app.seed(
    `<!doctype html><html lang="en"><head><title>Home</title></head><body style="margin:0"><main style="height:640px">Home</main></body></html>`,
    {},
  );
  await gotoEditor(page, designId);

  const rows = page.locator(".design-file-panel-page");
  await page.locator('[data-layers-panel-action="add-page"]').click();
  await expect(rows).toHaveCount(2);
  await expect(page.getByText("No layers")).toBeVisible();

  await page.getByRole("button", { name: "Frame", exact: true }).click();
  const canvas = page.locator("[data-multi-screen-canvas], main").first();
  const box = await canvas.boundingBox();
  if (!box) throw new Error("canvas not laid out");
  await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.3);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.5, {
    steps: 8,
  });
  await page.mouse.up();
  await expect(page.getByRole("treeitem", { name: "Frame" })).toHaveCount(1);

  await expect
    .poll(async () => {
      const boards = (await readFiles(page, designId)).filter((file) =>
        file.filename.startsWith("__board__"),
      );
      const own = boards.filter((file) => file.pageId);
      const shared = boards.filter((file) => !file.pageId);
      return {
        ownFrames: own.map((file) => /data-an-primitive/.test(file.content)),
        sharedFrames: shared.some((file) =>
          /data-an-primitive/.test(file.content),
        ),
      };
    })
    .toEqual({ ownFrames: [true], sharedFrames: false });

  await rows.first().click();
  await expect(page.getByRole("treeitem", { name: "Frame" })).toHaveCount(0);
});
