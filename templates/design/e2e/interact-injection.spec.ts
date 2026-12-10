import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

import {
  prepareDesignConnectManifest,
  startDesignConnectBridge,
} from "@agent-native/core/testing";
import { expect, test, type Page } from "@playwright/test";

import { e2eBaseURL } from "./base-url";
import { waitForEditorBoot } from "./editor-boot";
import { designFrame, gotoEditor } from "./helpers";
import { INTERACT_FRAME } from "./interact-helpers";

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

function appPage(path: string): string {
  const second = path.startsWith("/second");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>App</title><style>#title{color:rgb(10, 20, 30)}</style></head><body style="margin:0;font:20px system-ui"><h1 id="title">${
    second ? "Second route" : "Running app"
  }</h1><a id="next" href="/second">Next</a><button id="go" onclick="document.getElementById('out').textContent='clicked'">Go</button><p id="out">idle</p></body></html>`;
}

test("an Interact localhost screen loads through the bridge with only the capture bridge, keeps it across navigation, and Select picks without leaving Interact", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1751, height: 897 });
  const baseURL = testInfo.project.use.baseURL as string;
  const app = http.createServer((req, res) => {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(appPage(req.url ?? "/"));
  });
  await new Promise<void>((resolve) => app.listen(0, "127.0.0.1", resolve));
  const appAddress = app.address();
  if (!appAddress || typeof appAddress === "string") {
    throw new Error("app server has no port");
  }
  const appUrl = `http://localhost:${appAddress.port}`;
  const bridgeServer = http.createServer();
  await new Promise<void>((resolve) =>
    bridgeServer.listen(0, "127.0.0.1", resolve),
  );
  const bridgeAddress = bridgeServer.address();
  if (!bridgeAddress || typeof bridgeAddress === "string") {
    throw new Error("no free bridge port");
  }
  await new Promise((resolve) => bridgeServer.close(resolve));
  const rootPath = fs.mkdtempSync(path.join(os.tmpdir(), "interact-proxy-"));
  let bridge: Awaited<ReturnType<typeof startDesignConnectBridge>> | null =
    null;
  let designId: string | undefined;
  try {
    const manifest = await prepareDesignConnectManifest({
      root: rootPath,
      url: appUrl,
      port: bridgeAddress.port,
    });
    const opened = await postAction(page, "open-visual-edit", {
      title: "Interact through the bridge",
      devServerUrl: manifest.devServerUrl,
      bridgeUrl: manifest.bridgeUrl,
      rootPath,
      routeManifest: manifest,
      routes: [{ path: "/", url: `${appUrl}/`, title: "Home" }],
      navigate: false,
      newDesign: true,
    });
    designId = opened.designId;
    bridge = await startDesignConnectBridge(manifest, {
      bridgeToken: opened.bridgeToken,
      previewToken: opened.previewToken,
      allowedOrigins: [new URL(baseURL).origin],
    });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Browser.grantPermissions", {
      origin: new URL(baseURL).origin,
      permissions: ["localNetworkAccess"],
    });
    const startedAt = Date.now();
    await page.goto(
      `${baseURL}/visual-edit/${opened.designId}?editorView=overview`,
      { waitUntil: "domcontentloaded" },
    );
    await waitForEditorBoot(page, startedAt);
    await page
      .locator('[data-design-bottom-toolbar] button[aria-label="Interact"]')
      .click();
    const frame = page.locator(INTERACT_FRAME);
    await expect(frame).toHaveAttribute("src", /\/live-edit\?/);
    const inner = frame.contentFrame();
    await expect(inner.locator("#title")).toHaveText("Running app");
    const bridges = () =>
      inner
        .locator("html")
        .evaluate(() =>
          Array.from(document.scripts).flatMap((script) =>
            script
              .getAttributeNames()
              .filter((name) => /^data-agent-native-.*-bridge$/.test(name)),
          ),
        );
    await expect
      .poll(bridges)
      .toEqual(["data-agent-native-interact-capture-bridge"]);

    await inner.locator("#go").click();
    await expect(inner.locator("#out")).toHaveText("clicked");
    await inner.locator("#next").click();
    await expect(inner.locator("#title")).toHaveText("Second route");
    await expect
      .poll(bridges)
      .toEqual(["data-agent-native-interact-capture-bridge"]);
    await inner.locator("html").evaluate(() => history.back());
    await expect(inner.locator("#title")).toHaveText("Running app");

    const toolbar = page.locator("[data-design-bottom-toolbar]");
    const select = toolbar.locator('button[aria-label="Select to edit"]');
    await expect(select).toBeEnabled();
    await select.click();
    await inner.locator("#go").click();
    const tag = page.locator("[data-interact-pick-tag]");
    await expect(tag).toBeVisible();
    await expect(inner.locator("#out")).toHaveText("idle");
    await expect(page).toHaveURL(/mode=interact/);
    await page.keyboard.press("Escape");
    await expect(tag).toHaveCount(0);
  } finally {
    await bridge?.server.close();
    await new Promise((resolve) => app.close(resolve));
    if (designId) {
      await postAction(page, "delete-design", { id: designId }).catch(
        () => undefined,
      );
    }
    fs.rmSync(rootPath, { recursive: true, force: true });
  }
});
