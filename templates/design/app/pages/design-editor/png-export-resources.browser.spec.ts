import { createServer } from "node:http";

import { chromium } from "@playwright/test";
import { build } from "esbuild";
import { expect, it } from "vitest";

import { editorChromeBridgeScript } from "../../../.generated/bridge/editor-chrome.generated";

const coreClientStubs = {
  name: "core-client-stubs",
  setup(build: import("esbuild").PluginBuild) {
    build.onResolve(
      { filter: /^@agent-native\/core\/client\/(?:hooks|staged-upload)$/ },
      (args) => ({ path: args.path, namespace: "core-client-stub" }),
    );
    build.onLoad({ filter: /.*/, namespace: "core-client-stub" }, (args) => ({
      contents: args.path.endsWith("/hooks")
        ? "export const callActionBlob = (...args) => window.__callActionBlob(...args);"
        : "export const getTransportCeilingBytes = async () => window.__ceiling ?? null; export const stageUpload = (...args) => window.__stageUpload(...args);",
      loader: "js",
    }));
  },
};

async function bundleExporter(contents: string): Promise<string> {
  const exporter = await build({
    stdin: { contents, resolveDir: process.cwd() },
    bundle: true,
    platform: "browser",
    format: "iife",
    globalName: "exportResources",
    write: false,
    logLevel: "silent",
    plugins: [coreClientStubs],
    define: {
      "process.env.NODE_ENV": '"production"',
      "import.meta.env": "{}",
    },
  });
  return exporter.outputFiles.map((file) => file.text).join("\n");
}

const pixelPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/0yoAAAAASUVORK5CYII=",
  "base64",
);

type RenderRequest = {
  html: string;
  resources?: Array<{ key: string; ownedUrl?: string; handle?: string }>;
};

type ExportFixtureWindow = Window & {
  __ceiling?: number | null;
  __stageUpload?: (data: Blob) => Promise<{ handle: string }>;
  __callActionBlob?: (name: string, args: RenderRequest) => Promise<Blob>;
  __anEditorChromeBridgeInstance: {
    collectExportResources: (html: string) => Promise<{
      html: string;
      complete: boolean;
      errorCode?: string;
      resources: unknown[];
    }>;
  };
  exportResources: {
    materializeRuntimeSnapshot: (
      html: string,
      resources: unknown[],
    ) => Promise<string>;
    renderNativeExportPng: (args: {
      html: string;
      resources: unknown[];
      width: number;
      height: number;
      scale: number;
    }) => Promise<Blob>;
  };
};

function bridgeScript(runtimeSnapshots: boolean): string {
  return editorChromeBridgeScript
    .replace("__READ_ONLY__", "false")
    .replace("__TEXT_EDITING_ENABLED__", "false")
    .replace("__EDITOR_CHROME_SCALE_X__", "1")
    .replace("__EDITOR_CHROME_SCALE_Y__", "1")
    .replace("__DESIGN_CANVAS_SCREEN_ID__", '"export-fixture"')
    .replace("__DESIGN_CANVAS_BOARD_SURFACE__", "true")
    .replace("__DESIGN_CANVAS_CONTENT_OFFSET_X__", "0")
    .replace("__DESIGN_CANVAS_CONTENT_OFFSET_Y__", "0")
    .replace("__RUNTIME_LAYER_SNAPSHOT_ENABLED__", String(runtimeSnapshots))
    .replace(/__INITIAL_SOURCE_HEAD__/g, '""');
}

it.each(["direct", "runtime"])(
  "%s export recovers opaque stylesheet CSSOM through resource inlining",
  { timeout: 30_000 },
  async (mode) => {
    let unavailable = false;
    const requested: string[] = [];
    const server = createServer((request, response) => {
      requested.push(request.url ?? "");
      if (request.url === "/theme.css") {
        response.writeHead(unavailable ? 503 : 200, {
          "content-type": "text/css",
          "access-control-allow-origin": "*",
        });
        response.end(
          '@import url("/imported.css"); #promo { color: rgb(12, 34, 56); font-size: 32px; background: url("/pixel.png") no-repeat; }',
        );
      } else if (request.url === "/imported.css") {
        response.writeHead(200, {
          "content-type": "text/css",
          "access-control-allow-origin": "*",
        });
        response.end("#promo { letter-spacing: 3px; }");
      } else if (request.url === "/pixel.png") {
        response.writeHead(200, {
          "content-type": "image/png",
          "access-control-allow-origin": "*",
        });
        response.end(pixelPng);
      } else {
        response.writeHead(200, { "content-type": "text/html" });
        response.end(`<!doctype html><html><head>
<link rel="stylesheet" href="http://localhost:${(server.address() as { port: number }).port}/theme.css">
</head><body><h1 id="promo">Local promo fixture</h1></body></html>`);
      }
    });
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage();
      await page.goto(
        `http://127.0.0.1:${(server.address() as { port: number }).port}/`,
      );
      expect(
        await page
          .locator("#promo")
          .evaluate((element) => getComputedStyle(element).color),
      ).toBe("rgb(12, 34, 56)");
      expect(
        await page.evaluate(() => {
          try {
            document.styleSheets[0]!.cssRules;
            return null;
          } catch (error) {
            return (error as DOMException).name;
          }
        }),
      ).toBe("SecurityError");

      const exporter = await bundleExporter(
        'export { preserveLiveStylesheets } from "./app/pages/design-editor/png-export-render"; export { materializeRuntimeSnapshot } from "./app/components/design/bridge/runtime-snapshot-resources";',
      );
      await page.addScriptTag({ content: exporter });
      await page.evaluate(() => {
        (window as any).__snapshots = [];
        window.addEventListener("message", (event) => {
          if (event.data?.type === "agent-native:runtime-layer-snapshot")
            (window as any).__snapshots.push(event.data.payload.html);
          if (
            event.data?.type ===
            "agent-native:runtime-layer-snapshot-reservation-request"
          )
            window.postMessage(
              {
                type: "grant-runtime-layer-snapshot-reservation",
                requestId: event.data.requestId,
                documentId: event.data.documentId,
                reservationToken: "local-export-fixture",
              },
              "*",
            );
        });
      });
      await page.addScriptTag({ content: bridgeScript(mode === "runtime") });
      if (mode === "runtime")
        await page.waitForFunction(
          () => (window as any).__snapshots.length > 0,
        );

      const placeholderRequests: string[] = [];
      page.on("request", (request) => {
        if (new URL(request.url()).hostname === "export.invalid")
          placeholderRequests.push(request.url());
      });
      const serialized = await page.evaluate(async (mode) => {
        if (mode === "runtime") return (window as any).__snapshots[0] as string;
        const iframe = document.createElement("iframe");
        const ready = new Promise<void>(
          (resolve) => (iframe.onload = () => resolve()),
        );
        iframe.srcdoc = `<!doctype html><html><head>${document.querySelector("link[rel=stylesheet]")!.outerHTML}</head><body><h1 id="promo">Local promo fixture</h1></body></html>`;
        document.body.appendChild(iframe);
        await ready;
        const source = iframe.contentDocument!;
        const clone = source.cloneNode(true) as Document;
        (window as any).exportResources.preserveLiveStylesheets(source, clone);
        return "<!doctype html>" + clone.documentElement.outerHTML;
      }, mode);
      await page.waitForLoadState("networkidle");
      requested.length = 0;
      const inlined = await page.evaluate(async (html) => {
        const win = window as unknown as ExportFixtureWindow;
        const result =
          await win.__anEditorChromeBridgeInstance.collectExportResources(html);
        return {
          complete: result.complete,
          errorCode: result.errorCode,
          html: await win.exportResources.materializeRuntimeSnapshot(
            result.html,
            result.resources,
          ),
        };
      }, serialized);
      expect(placeholderRequests).toEqual([]);
      expect(inlined.errorCode).toBeUndefined();
      expect(inlined.complete).toBe(true);
      expect([...requested].sort()).toEqual(
        mode === "direct" ? ["/imported.css", "/pixel.png", "/theme.css"] : [],
      );
      expect(
        await page.evaluate(
          (html) =>
            new DOMParser()
              .parseFromString(html, "text/html")
              .documentElement.getAttribute(
                "data-agent-native-export-resource-failures",
              ),
          inlined.html,
        ),
      ).toBeNull();
      const rendered = await browser.newPage({ javaScriptEnabled: false });
      const external: string[] = [];
      await rendered.route("**/*", (route) => {
        external.push(route.request().url());
        return route.abort();
      });
      await rendered.setContent(inlined.html);
      expect(
        await rendered
          .locator("#promo")
          .evaluate((element) => getComputedStyle(element).color),
      ).toBe("rgb(12, 34, 56)");
      expect(
        await rendered
          .locator("#promo")
          .evaluate((element) => getComputedStyle(element).letterSpacing),
      ).toBe("3px");
      expect(
        await rendered
          .locator("#promo")
          .evaluate((element) => getComputedStyle(element).backgroundImage),
      ).toContain("data:image/png;base64,");
      expect(inlined.html).not.toContain("export.invalid");
      expect(external).toEqual([]);

      unavailable = true;
      const rejected = await page.evaluate(async () => {
        const html = `<!doctype html><html><head>${document.querySelector("link[rel=stylesheet]")!.outerHTML}</head><body></body></html>`;
        return await (
          window as any
        ).__anEditorChromeBridgeInstance.collectExportResources(html);
      });
      expect(rejected.complete).toBe(false);
      expect(rejected.errorCode).toBe("export_resources_unavailable");
      expect(rejected.html).toContain("stylesheet-link");
      const rechecked = await page.evaluate(async (html) => {
        return await (
          window as any
        ).__anEditorChromeBridgeInstance.collectExportResources(html);
      }, rejected.html);
      expect(rechecked.complete).toBe(false);
      expect(rechecked.errorCode).toBe("export_resources_unavailable");
      const inheritedFailure = await page.evaluate(async () => {
        const result = await (
          window as any
        ).__anEditorChromeBridgeInstance.collectExportResources(
          '<!doctype html><html data-agent-native-export-resource-failures="canvas-unavailable,embedded-document-unavailable"><head></head><body></body></html>',
        );
        return {
          complete: result.complete,
          errorCode: result.errorCode,
          failures: new DOMParser()
            .parseFromString(result.html, "text/html")
            .documentElement.getAttribute(
              "data-agent-native-export-resource-failures",
            ),
        };
      });
      expect(inheritedFailure).toEqual({
        complete: false,
        errorCode: "export_resources_unavailable",
        failures: "canvas-unavailable,embedded-document-unavailable",
      });
    } finally {
      await browser.close();
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    }
  },
);

it(
  "export transport inlines under the ceiling, stages over it, and retries a refused owned URL",
  { timeout: 30_000 },
  async () => {
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage();
      await page.setContent("<!doctype html><html><body></body></html>");
      await page.addScriptTag({
        content: await bundleExporter(
          'export { renderNativeExportPng } from "./app/pages/design-editor/native-export-render";',
        ),
      });
      await page.addScriptTag({ content: bridgeScript(false) });

      const runs = await page.evaluate(async () => {
        const pixel = Uint8Array.from(
          atob(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/0yoAAAAASUVORK5CYII=",
          ),
          (character) => character.charCodeAt(0),
        );
        const png = new Blob([pixel, new Uint8Array(3_000)], {
          type: "image/png",
        });
        window.fetch = (async () => new Response(png)) as typeof fetch;
        const win = window as unknown as ExportFixtureWindow;
        const html =
          '<!doctype html><html><body><img id="owned" src="https://uploads.example.test/owned.png"><img id="local" src="http://export-local.test/local.png"></body></html>';
        const toBase64 = async (blob: Blob) =>
          btoa(
            Array.from(new Uint8Array(await blob.arrayBuffer()), (byte) =>
              String.fromCharCode(byte),
            ).join(""),
          );

        async function run(ceiling: number | null, refuseOwned: boolean) {
          const requests: RenderRequest[] = [];
          const staged: Record<string, { type: string; base64: string }> = {};
          win.__ceiling = ceiling;
          win.__stageUpload = async (data: Blob) => {
            const handle = `staged-upload:${Object.keys(staged).length}`;
            staged[handle] = { type: data.type, base64: await toBase64(data) };
            return { handle };
          };
          win.__callActionBlob = async (_name, args) => {
            requests.push(structuredClone(args));
            const owned = (args.resources ?? []).find(
              (resource) => "ownedUrl" in resource,
            );
            if (refuseOwned && owned) {
              throw Object.assign(new Error("refused"), {
                errorCode: "export_owned_resource_refused",
                status: 424,
                details: { refusedKeys: [owned.key] },
              });
            }
            return new Blob(["png"], { type: "image/png" });
          };
          const collected =
            await win.__anEditorChromeBridgeInstance.collectExportResources(
              html,
            );
          await win.exportResources.renderNativeExportPng({
            html: collected.html,
            resources: collected.resources,
            width: 100,
            height: 100,
            scale: 1,
          });
          return { requests, staged };
        }

        return {
          fast: await run(null, false),
          staged: await run(1_500, false),
          retried: await run(1_500, true),
        };
      });

      expect(runs.fast.requests).toHaveLength(1);
      expect(runs.fast.requests[0]?.resources).toBeUndefined();
      expect(runs.fast.requests[0]?.html).not.toContain(
        "https://export.invalid/r/",
      );
      expect(runs.fast.requests[0]?.html).toContain("data:image/png;base64,");
      expect(runs.fast.staged).toEqual({});

      expect(runs.staged.requests).toHaveLength(1);
      expect(runs.staged.requests[0]?.resources).toEqual([
        { key: "r0", ownedUrl: "https://uploads.example.test/owned.png" },
        { key: "r1", handle: "staged-upload:0" },
      ]);
      expect(runs.staged.requests[0]?.html).toContain(
        'src="https://export.invalid/r/r0"',
      );
      expect(runs.staged.requests[0]?.html).not.toContain("data:");

      expect(runs.retried.requests).toHaveLength(2);
      expect(runs.retried.requests[1]?.resources).toEqual([
        { key: "r0", handle: "staged-upload:1" },
        { key: "r1", handle: "staged-upload:0" },
      ]);

      const finalRequest = runs.retried.requests.find(
        (request, index) => index === 1 && request.resources,
      );
      if (!finalRequest) throw new Error("retry request missing");
      const rendered = await browser.newPage({ javaScriptEnabled: false });
      const blocked: string[] = [];
      await rendered.route("**/*", (route) => {
        const url = route.request().url();
        const key = url.slice("https://export.invalid/r/".length);
        const reference = finalRequest.resources?.find(
          (resource) => resource.key === key,
        );
        const upload = reference?.handle
          ? runs.retried.staged[reference.handle]
          : undefined;
        if (!url.startsWith("https://export.invalid/r/") || !upload) {
          blocked.push(url);
          return route.abort();
        }
        return route.fulfill({
          contentType: upload.type,
          body: Buffer.from(upload.base64, "base64"),
        });
      });
      await rendered.setContent(finalRequest.html);
      expect(
        await rendered.evaluate(() =>
          Array.from(document.images, (image) => image.naturalWidth),
        ),
      ).toEqual([1, 1]);
      expect(blocked).toEqual([]);
    } finally {
      await browser.close();
    }
  },
);
