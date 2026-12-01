import { expect, test, type Page } from "@playwright/test";

import { e2eBaseURL } from "./base-url";
import { designFrame, gotoEditor } from "./helpers";
import { INTERACT_FRAME } from "./interact-helpers";

// Interact runs the page as authored: a markup screen carries the theme bridge,
// the links bridge and the native effect runtime every canvas preview loads,
// and nothing else the editor owns. A screen served from a URL is a plain
// frame the editor puts nothing into.

const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Plain</title></head><body style="margin:0;font:20px system-ui"><h1 id="title">Plain page</h1></body></html>`;

const URL_PAGE = `<!doctype html><html><head><meta charset="utf-8"><title>App</title></head><body style="margin:0;font:20px system-ui"><h1 id="title">Running app</h1><script>window.__received=[];window.addEventListener("message",function(e){window.__received.push(e.data&&e.data.type)});</script></body></html>`;

async function postAction(
  page: Page,
  name: string,
  input: Record<string, unknown>,
): Promise<Record<string, any>> {
  const response = await page.request.post(
    `${e2eBaseURL()}/_agent-native/actions/${name}`,
    { data: input, headers: { "Content-Type": "application/json" } },
  );
  if (!response.ok()) {
    throw new Error(
      `action ${name} failed: ${response.status()} ${await response.text()}`,
    );
  }
  return response.json();
}

async function createDesign(page: Page, title: string): Promise<string> {
  const created = await postAction(page, "create-design", {
    title,
    projectType: "prototype",
  });
  const designId: string | undefined =
    created?.id ?? created?.data?.id ?? created?.design?.id;
  if (!designId) throw new Error("create-design returned no id");
  return designId;
}

test("an Interact markup preview carries the theme, links, tweaks and capture bridges and no editor bridge, and Design gets its bridges back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1751, height: 897 });
  const designId = await createDesign(page, "Interact injection");
  const file = await postAction(page, "create-file", {
    designId,
    filename: "index.html",
    content: PAGE,
    fileType: "html",
  });
  const screenId: string = file?.id ?? file?.data?.id ?? file?.file?.id;
  if (!screenId) throw new Error("create-file returned no id");
  await gotoEditor(page, designId);
  await page.waitForURL(/editorView=overview/);

  const injected = (frame: ReturnType<Page["frameLocator"]>) =>
    frame.locator("html").evaluate(() =>
      Array.from(document.scripts)
        .flatMap((script) =>
          script
            .getAttributeNames()
            .filter((name) => name.startsWith("data-agent-native")),
        )
        .sort(),
    );

  await page
    .locator('[data-design-bottom-toolbar] button[aria-label="Interact"]')
    .click();
  await page.waitForURL(
    (url) =>
      url.searchParams.get("editorView") === "single" &&
      url.searchParams.get("screen") === screenId &&
      url.searchParams.get("mode") === "interact",
  );
  const screenShell = page.locator(
    `[data-screen-shell][data-frame-id="${screenId}"]`,
  );
  await expect(screenShell).toHaveAttribute(
    "data-screen-interact-mode",
    "true",
  );
  const interact = page.frameLocator(INTERACT_FRAME);
  await expect(interact.locator("#title")).toHaveText("Plain page");
  await expect
    .poll(() => injected(interact))
    .toEqual([
      "data-agent-native-canvas-image-bootstrap",
      "data-agent-native-interact-capture-bridge",
      "data-agent-native-interact-links-bridge",
      "data-agent-native-interact-tweaks-bridge",
      "data-agent-native-native-shader-runtime",
      "data-agent-native-preview-theme-bridge",
    ]);

  await page
    .locator('[data-design-bottom-toolbar] button[aria-label="Design"]')
    .click();
  await page.waitForURL(
    (url) =>
      url.searchParams.get("editorView") === "overview" &&
      url.searchParams.get("screen") === screenId,
  );
  await expect(screenShell).toHaveAttribute(
    "data-screen-interact-mode",
    "false",
  );
  const edit = designFrame(page, screenId);
  await expect(edit.locator("#title")).toHaveText("Plain page");
  await expect
    .poll(() => injected(edit))
    .toEqual(
      expect.arrayContaining([
        "data-agent-native-editor-chrome-bridge",
        "data-agent-native-hit-test-bridge",
        "data-agent-native-preview-theme-bridge",
      ]),
    );
});

test("an Interact URL screen is a plain frame: the editor hands it no bridge", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1751, height: 897 });
  const url = "https://preview.example.test/app";
  await page.route(url, (route) =>
    route.fulfill({ contentType: "text/html", body: URL_PAGE }),
  );
  const designId = await createDesign(page, "Interact URL injection");
  const app = await postAction(page, "create-file", {
    designId,
    filename: "app.html",
    content: url,
    fileType: "html",
  });
  const appId: string = app?.id ?? app?.data?.id ?? app?.file?.id;
  await postAction(page, "update-design", {
    id: designId,
    dataOperations: [
      {
        op: "set",
        path: ["screenMetadata", appId],
        value: { sourceType: "url", url, width: 1280, height: 800 },
      },
    ],
  });
  await gotoEditor(page, designId);
  await page.waitForURL(/editorView=overview/);

  const received = (frame: ReturnType<Page["frameLocator"]>) =>
    frame
      .locator("html")
      .evaluate(
        () => (window as unknown as { __received: string[] }).__received,
      );

  // The editor posts a page its state once it loads, so a message that has
  // arrived shows the page was reachable; the bridge install is never among them.
  await page
    .locator('[data-design-bottom-toolbar] button[aria-label="Interact"]')
    .click();
  const interact = page.frameLocator(INTERACT_FRAME);
  await expect(interact.locator("#title")).toHaveText("Running app");
  await expect.poll(() => received(interact)).toContain("set-interaction-mode");
  expect(await received(interact)).not.toContain("agentNative.installBridge");
  expect(
    await interact.locator("html").evaluate(() => document.scripts.length),
  ).toBe(1);
});
