import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const playwrightMocks = vi.hoisted(() => ({
  importPlaywright: vi.fn(),
  launchChromium: vi.fn(),
}));

vi.mock("../server/lib/playwright-runtime.js", () => ({
  importPlaywright: playwrightMocks.importPlaywright,
  launchChromium: playwrightMocks.launchChromium,
}));

const storageMocks = vi.hoisted(() => {
  class StagedUploadError extends Error {
    constructor(
      readonly kind: string,
      message: string,
    ) {
      super(message);
    }
  }
  return {
    StagedUploadError,
    readStagedUpload: vi.fn(),
    getTransportCeilingBytes: vi.fn(),
    hydrateOwnedImageUrl: vi.fn(),
    stageServerBytes: vi.fn(),
    getStagedUploadReadUrl: vi.fn(),
    deleteStagedUploads: vi.fn(),
  };
});

vi.mock("@agent-native/core/staged-upload", () => ({
  StagedUploadError: storageMocks.StagedUploadError,
  deleteStagedUploads: storageMocks.deleteStagedUploads,
  getStagedUploadReadUrl: storageMocks.getStagedUploadReadUrl,
  getTransportCeilingBytes: storageMocks.getTransportCeilingBytes,
  isStagedUploadHandle: (value: unknown) =>
    typeof value === "string" && value.startsWith("staged-upload:"),
  readStagedUpload: storageMocks.readStagedUpload,
  stageServerBytes: storageMocks.stageServerBytes,
}));

vi.mock("@agent-native/core/file-upload", () => ({
  hydrateOwnedImageUrl: storageMocks.hydrateOwnedImageUrl,
}));

let action: (typeof import("./render-export-png.js"))["default"];

function makePage(evaluateResults: unknown[]) {
  const page = {
    setContent: vi.fn().mockResolvedValue(undefined),
    evaluate: vi.fn(),
    screenshot: vi.fn(),
  };
  for (const result of evaluateResults) {
    page.evaluate.mockResolvedValueOnce(result);
  }
  const png = Buffer.alloc(24);
  png[0] = 0x89;
  png.write("PNG", 1, "ascii");
  png.write("IHDR", 12, "ascii");
  png.writeUInt32BE(800, 16);
  png.writeUInt32BE(600, 20);
  page.screenshot.mockResolvedValue(png);
  return page;
}

function makeContext(page: ReturnType<typeof makePage>) {
  return {
    route: vi.fn().mockResolvedValue(undefined),
    routeWebSocket: vi.fn().mockResolvedValue(undefined),
    newPage: vi.fn().mockResolvedValue(page),
    close: vi.fn().mockResolvedValue(undefined),
  };
}

function makeBrowser(contexts: ReturnType<typeof makeContext>[]) {
  let nextContext = 0;
  return {
    isConnected: vi.fn().mockReturnValue(true),
    on: vi.fn(),
    newContext: vi
      .fn()
      .mockImplementation(() => Promise.resolve(contexts[nextContext++])),
    close: vi.fn().mockResolvedValue(undefined),
  };
}

const completeResources = {
  marker: null,
  brokenImages: [],
  failedFonts: [],
  loadingFonts: [],
};
const onePixelPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/0yoAAAAASUVORK5CYII=",
  "base64",
);

function makeRenderer(evaluateResults: unknown[]) {
  const page = makePage(evaluateResults);
  const context = makeContext(page);
  const browser = makeBrowser([context]);
  playwrightMocks.importPlaywright.mockResolvedValue({ chromium: {} });
  playwrightMocks.launchChromium.mockResolvedValue(browser);
  return { page, context, browser };
}

function pngWithSize(width: number, height: number): Buffer {
  const png = Buffer.from(onePixelPng);
  png.writeUInt32BE(width, 16);
  png.writeUInt32BE(height, 20);
  return png;
}

type RouteHandler = (route: {
  request: () => { url: () => string };
  abort: (reason?: string) => Promise<void>;
  continue: () => Promise<void>;
  fulfill: (response: Record<string, unknown>) => Promise<void>;
}) => Promise<void>;

function fakeRoute(url: string) {
  return {
    request: () => ({ url: () => url }),
    abort: vi.fn().mockResolvedValue(undefined),
    continue: vi.fn().mockResolvedValue(undefined),
    fulfill: vi.fn().mockResolvedValue(undefined),
  };
}

function requestDuringLoad(
  renderer: ReturnType<typeof makeRenderer>,
  url: string,
) {
  const route = fakeRoute(url);
  renderer.page.setContent.mockImplementation(async () => {
    const handler = renderer.context.route.mock.calls[0]?.[1] as RouteHandler;
    await handler(route);
  });
  return route;
}

function runAction(
  overrides: Partial<{
    clip: { x: number; y: number; width: number; height: number };
    html: string;
    height: number;
    resources: Array<
      { key: string; ownedUrl: string } | { key: string; handle: string }
    >;
    scale: number;
    width: number;
  }> = {},
) {
  return action.run(
    {
      html: "<!doctype html><html><body>Design</body></html>",
      width: 800,
      height: 600,
      scale: 1,
      ...overrides,
    },
    { caller: "frontend" },
  );
}

describe("render-export-png action", () => {
  beforeEach(async () => {
    playwrightMocks.importPlaywright.mockReset();
    playwrightMocks.launchChromium.mockReset();
    for (const mock of [
      storageMocks.readStagedUpload,
      storageMocks.getTransportCeilingBytes,
      storageMocks.hydrateOwnedImageUrl,
      storageMocks.stageServerBytes,
      storageMocks.getStagedUploadReadUrl,
      storageMocks.deleteStagedUploads,
    ]) {
      mock.mockReset();
    }
    storageMocks.getTransportCeilingBytes.mockReturnValue(null);
    vi.resetModules();
    ({ default: action } = await import("./render-export-png.js"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("rejects an oversized embedded image before launching Chromium", async () => {
    const png = Buffer.from(onePixelPng);
    png.writeUInt32BE(20_000, 16);
    png.writeUInt32BE(2_000, 20);

    await expect(
      runAction({
        html: `<div style="background-image:url(data:image/png;base64,${png.toString("base64")})"></div>`,
      }),
    ).rejects.toMatchObject({ errorCode: "export_too_large", statusCode: 413 });
    expect(playwrightMocks.launchChromium).not.toHaveBeenCalled();
  });

  it("renders a color outside sRGB as its sRGB fallback, not the browser's clip", async () => {
    const { page } = makeRenderer([
      undefined,
      completeResources,
      { width: 800, height: 600 },
    ]);

    await runAction({
      html: '<div style="background: oklch(0.7 0.3 150)"><svg><rect fill="color(display-p3 1 0 0)"/></svg></div>',
    });

    const rendered = String(page.setContent.mock.calls[0]?.[0]);
    expect(rendered).toContain("background: #00c248");
    expect(rendered).toContain('fill="#ff0b0c"');
    expect(rendered).not.toMatch(/oklch|display-p3/);
  });

  it("accepts bounded embedded PNG images", async () => {
    makeRenderer([undefined, completeResources, { width: 800, height: 600 }]);

    await expect(
      runAction({
        html: `<img src="data:image/png;base64,${onePixelPng.toString("base64")}">`,
      }),
    ).resolves.toMatchObject({ status: 200 });
    expect(playwrightMocks.launchChromium).toHaveBeenCalledOnce();
  });

  it("accepts a quoted SVG data URL with spaces and nested parentheses", async () => {
    makeRenderer([undefined, completeResources, { width: 800, height: 600 }]);
    const svg =
      "data:image/svg+xml,%3Csvg xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22 width%3D%2224%22 height%3D%2224%22%3E%3Cdefs%3E%3Cfilter id%3D%22n%22%3E%3CfeGaussianBlur stdDeviation%3D%220%22%2F%3E%3C%2Ffilter%3E%3C%2Fdefs%3E%3Cpath filter%3D%22url(%23n)%22 fill%3D%22%237c3aed%22 d%3D%22M0 0h4v4H0z%22%2F%3E%3C%2Fsvg%3E";

    await expect(
      runAction({
        html: `<style>.background { background-image: url("${svg}"); }</style>`,
      }),
    ).resolves.toMatchObject({ status: 200 });
    expect(playwrightMocks.launchChromium).toHaveBeenCalledOnce();
  });

  it("rejects a full-page raster over the pixel cap even when the viewport fits", async () => {
    const { page } = makeRenderer([
      undefined,
      completeResources,
      { width: 10_000, height: 7_000 },
    ]);

    await expect(
      action.run(
        {
          html: "<!doctype html><html><body></body></html>",
          width: 5_000,
          height: 5_000,
          scale: 1,
        },
        { caller: "frontend" },
      ),
    ).rejects.toThrow("PNG export exceeds the maximum raster size.");
    expect(page.screenshot).not.toHaveBeenCalled();
  });

  it("rasterizes only the requested crop from a document larger than the full-page cap", async () => {
    const { page } = makeRenderer([
      undefined,
      completeResources,
      { width: 10_000, height: 7_000 },
    ]);
    const clip = { x: 4_000, y: 6_000, width: 100, height: 80 };

    await runAction({ width: 5_000, height: 900, scale: 2, clip });

    expect(page.screenshot).toHaveBeenCalledWith(
      expect.objectContaining({ clip, fullPage: false }),
    );
  });

  it("rejects a viewport over the pixel cap even when its crop fits", async () => {
    await expect(
      runAction({
        width: 10_000,
        height: 7_000,
        scale: 1,
        clip: { x: 4_000, y: 6_000, width: 100, height: 80 },
      }),
    ).rejects.toMatchObject({ errorCode: "export_too_large", statusCode: 413 });
    expect(playwrightMocks.launchChromium).not.toHaveBeenCalled();
  });

  it("rejects fonts that are still loading after the readiness timeout", async () => {
    const { page } = makeRenderer([
      undefined,
      {
        ...completeResources,
        loadingFonts: ["Wrenfield Display"],
      },
    ]);

    await expect(runAction()).rejects.toThrow(
      /PNG export snapshot has resources that could not be rendered exactly/,
    );
    expect(page.evaluate).toHaveBeenCalledTimes(2);
    expect(page.screenshot).not.toHaveBeenCalled();
  });

  it("maps browser launch failures to the typed Chromium-unavailable failure", async () => {
    playwrightMocks.importPlaywright.mockResolvedValue({ chromium: {} });
    playwrightMocks.launchChromium.mockRejectedValue(
      new Error("download failed"),
    );

    await expect(runAction()).rejects.toMatchObject({
      errorCode: "export_chromium_unavailable",
      statusCode: 503,
    });
  });

  it("returns a typed timeout before the serverless execution ceiling and closes a late browser", async () => {
    vi.useFakeTimers();
    const { browser } = makeRenderer([
      undefined,
      completeResources,
      { width: 800, height: 600 },
    ]);
    let resolveLaunch!: (value: typeof browser) => void;
    const launch = new Promise<typeof browser>((resolve) => {
      resolveLaunch = resolve;
    });
    playwrightMocks.launchChromium.mockReturnValue(launch);

    const request = runAction();
    const rejected = expect(request).rejects.toMatchObject({
      errorCode: "export_render_timeout",
      statusCode: 504,
    });
    await vi.advanceTimersByTimeAsync(45_000);
    await rejected;

    resolveLaunch(browser);
    await vi.waitFor(() => expect(browser.close).toHaveBeenCalledOnce());
  });

  it("reuses one browser while giving each call its own context", async () => {
    const firstPage = makePage([
      undefined,
      completeResources,
      { width: 800, height: 600 },
    ]);
    const secondPage = makePage([
      undefined,
      completeResources,
      { width: 800, height: 600 },
    ]);
    const contexts = [makeContext(firstPage), makeContext(secondPage)];
    const browser = makeBrowser(contexts);
    playwrightMocks.importPlaywright.mockResolvedValue({ chromium: {} });
    playwrightMocks.launchChromium.mockResolvedValue(browser);

    await runAction();
    await runAction();

    expect(playwrightMocks.launchChromium).toHaveBeenCalledOnce();
    expect(browser.newContext).toHaveBeenCalledTimes(2);
    expect(contexts[0].close).toHaveBeenCalledOnce();
    expect(contexts[1].close).toHaveBeenCalledOnce();
    expect(browser.close).not.toHaveBeenCalled();
  });

  it("rejects render requests above the per-process concurrency cap", async () => {
    let finishSetContent!: () => void;
    const setContentGate = new Promise<void>((resolve) => {
      finishSetContent = resolve;
    });
    const firstPage = makePage([
      undefined,
      completeResources,
      { width: 800, height: 600 },
    ]);
    const secondPage = makePage([
      undefined,
      completeResources,
      { width: 800, height: 600 },
    ]);
    firstPage.setContent.mockReturnValue(setContentGate);
    secondPage.setContent.mockReturnValue(setContentGate);
    const browser = makeBrowser([
      makeContext(firstPage),
      makeContext(secondPage),
    ]);
    playwrightMocks.importPlaywright.mockResolvedValue({ chromium: {} });
    playwrightMocks.launchChromium.mockResolvedValue(browser);

    const first = runAction();
    const second = runAction();
    await vi.waitFor(() => expect(browser.newContext).toHaveBeenCalledTimes(2));

    await expect(runAction()).rejects.toMatchObject({
      errorCode: "export_render_busy",
      statusCode: 503,
    });

    finishSetContent();
    await Promise.all([first, second]);
  });

  it("holds a timed-out render slot until its context cleanup finishes", async () => {
    vi.useFakeTimers();
    let finishFirstSetContent!: () => void;
    let finishFirstClose!: () => void;
    const firstSetContent = new Promise<void>((resolve) => {
      finishFirstSetContent = resolve;
    });
    const firstContextClose = new Promise<void>((resolve) => {
      finishFirstClose = resolve;
    });
    let finishSecondSetContent!: () => void;
    const secondSetContent = new Promise<void>((resolve) => {
      finishSecondSetContent = resolve;
    });

    const firstPage = makePage([
      undefined,
      completeResources,
      { width: 800, height: 600 },
    ]);
    const firstContext = makeContext(firstPage);
    firstPage.setContent.mockReturnValue(firstSetContent);
    firstContext.close.mockReturnValue(firstContextClose);
    const firstBrowser = makeBrowser([firstContext]);
    let firstContextStarted!: () => void;
    const firstContextReady = new Promise<void>((resolve) => {
      firstContextStarted = resolve;
    });
    firstBrowser.newContext.mockImplementation(() => {
      firstContextStarted();
      return Promise.resolve(firstContext);
    });

    const secondPage = makePage([
      undefined,
      completeResources,
      { width: 800, height: 600 },
    ]);
    const secondContext = makeContext(secondPage);
    secondPage.setContent.mockReturnValue(secondSetContent);
    const sparePage = makePage([
      undefined,
      completeResources,
      { width: 800, height: 600 },
    ]);
    const spareContext = makeContext(sparePage);
    const secondBrowser = makeBrowser([secondContext, spareContext]);
    let secondContextStarted!: () => void;
    let secondContextCount = 0;
    const secondContextReady = new Promise<void>((resolve) => {
      secondContextStarted = resolve;
    });
    secondBrowser.newContext.mockImplementation(() => {
      secondContextStarted();
      return Promise.resolve(
        secondContextCount++ === 0 ? secondContext : spareContext,
      );
    });
    playwrightMocks.importPlaywright.mockResolvedValue({ chromium: {} });
    playwrightMocks.launchChromium
      .mockResolvedValueOnce(firstBrowser)
      .mockResolvedValueOnce(secondBrowser);

    const firstRequest = runAction();
    const firstTimeout = expect(firstRequest).rejects.toMatchObject({
      errorCode: "export_render_timeout",
      statusCode: 504,
    });
    await firstContextReady;
    await vi.advanceTimersByTimeAsync(45_000);
    await firstTimeout;

    const secondRequest = runAction();
    await secondContextReady;
    await expect(runAction()).rejects.toMatchObject({
      errorCode: "export_render_busy",
      statusCode: 503,
    });

    finishSecondSetContent();
    await secondRequest;
    finishFirstSetContent();
    finishFirstClose();
    await vi.advanceTimersByTimeAsync(0);
    await runAction();
  });

  it("preserves the typed rendering failure when context cleanup also fails", async () => {
    const { context } = makeRenderer([
      undefined,
      {
        ...completeResources,
        brokenImages: ["data:image/png;base64,broken"],
      },
    ]);
    context.close.mockRejectedValue(new Error("context cleanup failed"));

    await expect(runAction()).rejects.toMatchObject({
      errorCode: "export_resources_unavailable",
      statusCode: 424,
    });
  });

  describe("placeholder resources", () => {
    const placeholder = "https://export.invalid/r/r0";

    it("serves a placeholder from a staged upload", async () => {
      storageMocks.readStagedUpload.mockResolvedValue({
        bytes: onePixelPng,
        mimeType: "image/png",
        sha256: "unused",
        byteLength: onePixelPng.byteLength,
      });
      const renderer = makeRenderer([
        undefined,
        completeResources,
        { width: 800, height: 600 },
      ]);
      const route = requestDuringLoad(renderer, placeholder);

      await expect(
        runAction({
          html: `<img src="${placeholder}">`,
          resources: [{ key: "r0", handle: "staged-upload:one" }],
        }),
      ).resolves.toMatchObject({ status: 200 });

      expect(route.fulfill).toHaveBeenCalledWith(
        expect.objectContaining({
          contentType: "image/png",
          body: onePixelPng,
        }),
      );
      expect(route.abort).not.toHaveBeenCalled();
    });

    it("serves a placeholder from an owned upload URL", async () => {
      storageMocks.hydrateOwnedImageUrl.mockResolvedValue({
        kind: "hydrated",
        dataUrl: `data:image/png;base64,${onePixelPng.toString("base64")}`,
        mediaType: "image/png",
        provider: "s3",
      });
      const renderer = makeRenderer([
        undefined,
        completeResources,
        { width: 800, height: 600 },
      ]);
      const route = requestDuringLoad(renderer, placeholder);

      await runAction({
        html: `<img src="${placeholder}">`,
        resources: [
          { key: "r0", ownedUrl: "https://uploads.example.com/a.png" },
        ],
      });

      expect(storageMocks.hydrateOwnedImageUrl).toHaveBeenCalledWith(
        "https://uploads.example.com/a.png",
      );
      expect(route.fulfill).toHaveBeenCalledWith(
        expect.objectContaining({
          contentType: "image/png",
          body: Buffer.from(onePixelPng),
        }),
      );
    });

    it("blocks a placeholder that is not in the manifest", async () => {
      const renderer = makeRenderer([undefined, completeResources]);
      const route = requestDuringLoad(renderer, "https://export.invalid/r/r9");

      await expect(
        runAction({ html: '<img src="https://export.invalid/r/r9">' }),
      ).rejects.toMatchObject({
        errorCode: "export_resources_unavailable",
        statusCode: 424,
        message: expect.stringContaining("unknownPlaceholders=1"),
      });
      expect(route.abort).toHaveBeenCalledWith("blockedbyclient");
      expect(renderer.page.screenshot).not.toHaveBeenCalled();
    });

    it("refuses an unclaimed owned URL before reading staged uploads or launching Chromium", async () => {
      storageMocks.hydrateOwnedImageUrl.mockResolvedValue({
        kind: "unowned",
        code: "unowned-url",
      });

      await expect(
        runAction({
          html: `<img src="${placeholder}"><img src="https://export.invalid/r/r1">`,
          resources: [
            { key: "r0", ownedUrl: "https://elsewhere.example.com/a.png" },
            { key: "r1", handle: "staged-upload:kept" },
          ],
        }),
      ).rejects.toMatchObject({
        errorCode: "export_owned_resource_refused",
        statusCode: 424,
        details: { refusedKeys: ["r0"] },
      });
      expect(playwrightMocks.launchChromium).not.toHaveBeenCalled();
      expect(storageMocks.readStagedUpload).not.toHaveBeenCalled();
    });

    it("rejects a staged file over the per-file cap", async () => {
      const { MAX_EXPORT_RESOURCE_BYTES } =
        await import("../shared/export-limits.js");
      storageMocks.readStagedUpload.mockResolvedValue({
        bytes: Buffer.alloc(MAX_EXPORT_RESOURCE_BYTES + 1),
        mimeType: "font/woff2",
        sha256: "unused",
        byteLength: MAX_EXPORT_RESOURCE_BYTES + 1,
      });

      await expect(
        runAction({
          html: `<style>@font-face { src: url("${placeholder}"); }</style>`,
          resources: [{ key: "r0", handle: "staged-upload:big" }],
        }),
      ).rejects.toMatchObject({
        errorCode: "export_file_too_large",
        statusCode: 413,
      });
      expect(playwrightMocks.launchChromium).not.toHaveBeenCalled();
    });

    it("shares the decoded-pixel budget across staged files", async () => {
      storageMocks.readStagedUpload.mockResolvedValue({
        bytes: pngWithSize(5_000, 4_000),
        mimeType: "image/png",
        sha256: "unused",
        byteLength: 24,
      });

      await expect(
        runAction({
          html: `<img src="${placeholder}"><img src="https://export.invalid/r/r1">`,
          resources: [
            { key: "r0", handle: "staged-upload:one" },
            { key: "r1", handle: "staged-upload:two" },
          ],
        }),
      ).rejects.toMatchObject({
        errorCode: "export_too_large",
        statusCode: 413,
      });
      expect(playwrightMocks.launchChromium).not.toHaveBeenCalled();
    });

    it("maps an expired staged upload to the typed unavailable failure", async () => {
      storageMocks.readStagedUpload.mockRejectedValue(
        new storageMocks.StagedUploadError("expired", "expired"),
      );

      await expect(
        runAction({
          html: `<img src="${placeholder}">`,
          resources: [{ key: "r0", handle: "staged-upload:old" }],
        }),
      ).rejects.toMatchObject({
        errorCode: "export_resources_unavailable",
        statusCode: 424,
      });
    });
  });

  describe("PNG delivery", () => {
    it("streams a PNG at or under the transport ceiling", async () => {
      storageMocks.getTransportCeilingBytes.mockReturnValue(4_000_000);
      makeRenderer([undefined, completeResources, { width: 800, height: 600 }]);

      await expect(runAction()).resolves.toMatchObject({ status: 200 });
      expect(storageMocks.stageServerBytes).not.toHaveBeenCalled();
    });

    it("returns a storage link for a PNG over the transport ceiling", async () => {
      storageMocks.getTransportCeilingBytes.mockReturnValue(10);
      storageMocks.stageServerBytes.mockResolvedValue({
        handle: "staged-upload:png",
        expiresAt: 1,
      });
      storageMocks.getStagedUploadReadUrl.mockResolvedValue({
        url: "https://bucket.example.com/png?signature=fake",
        expiresAt: "2026-12-02T01:00:00.000Z",
      });
      makeRenderer([undefined, completeResources, { width: 800, height: 600 }]);

      await expect(runAction()).resolves.toEqual({
        downloadUrl: "https://bucket.example.com/png?signature=fake",
        expiresAt: "2026-12-02T01:00:00.000Z",
      });
      expect(storageMocks.stageServerBytes).toHaveBeenCalledWith(
        expect.any(Buffer),
        { purpose: "design-export-png", mimeType: "image/png" },
      );
      expect(storageMocks.getStagedUploadReadUrl).toHaveBeenCalledWith(
        "staged-upload:png",
        { contentType: "image/png" },
      );
      expect(storageMocks.deleteStagedUploads).not.toHaveBeenCalled();
    });

    it("deletes the staged PNG and streams it when storage cannot hand out a link", async () => {
      storageMocks.getTransportCeilingBytes.mockReturnValue(10);
      storageMocks.stageServerBytes.mockResolvedValue({
        handle: "staged-upload:png",
        expiresAt: 1,
      });
      storageMocks.getStagedUploadReadUrl.mockResolvedValue(null);
      storageMocks.deleteStagedUploads.mockResolvedValue(undefined);
      makeRenderer([undefined, completeResources, { width: 800, height: 600 }]);

      await expect(runAction()).resolves.toMatchObject({ status: 200 });
      expect(storageMocks.deleteStagedUploads).toHaveBeenCalledWith([
        "staged-upload:png",
      ]);
    });

    it("streams a PNG under 20 MB when no storage is connected", async () => {
      storageMocks.getTransportCeilingBytes.mockReturnValue(10);
      storageMocks.stageServerBytes.mockRejectedValue(
        new storageMocks.StagedUploadError(
          "storage_unavailable",
          "No storage.",
        ),
      );
      makeRenderer([undefined, completeResources, { width: 800, height: 600 }]);

      await expect(runAction()).resolves.toMatchObject({ status: 200 });
      expect(storageMocks.getStagedUploadReadUrl).not.toHaveBeenCalled();
    });

    it("streams a PNG under 20 MB when the staging quota is full", async () => {
      storageMocks.getTransportCeilingBytes.mockReturnValue(10);
      storageMocks.stageServerBytes.mockRejectedValue(
        new storageMocks.StagedUploadError(
          "quota_exceeded",
          "Too many staged bytes.",
        ),
      );
      makeRenderer([undefined, completeResources, { width: 800, height: 600 }]);

      await expect(runAction()).resolves.toMatchObject({ status: 200 });
      expect(storageMocks.getStagedUploadReadUrl).not.toHaveBeenCalled();
    });

    it("keeps other staging failures loud", async () => {
      storageMocks.getTransportCeilingBytes.mockReturnValue(10);
      const mismatch = new storageMocks.StagedUploadError(
        "hash_mismatch",
        "Stored bytes do not match.",
      );
      storageMocks.stageServerBytes.mockRejectedValue(mismatch);
      makeRenderer([undefined, completeResources, { width: 800, height: 600 }]);

      await expect(runAction()).rejects.toBe(mismatch);
    });
  });

  describe("staged HTML snapshot", () => {
    const stagedHtml =
      "<!doctype html><html><body><p>Staged Design</p></body></html>";

    it("renders from htmlHandle and sends the staged HTML to the page", async () => {
      storageMocks.readStagedUpload.mockResolvedValue({
        bytes: Buffer.from(stagedHtml),
        mimeType: "text/html",
        sha256: "unused",
        byteLength: Buffer.byteLength(stagedHtml),
      });
      const { page } = makeRenderer([
        undefined,
        completeResources,
        { width: 800, height: 600 },
      ]);

      await expect(
        action.run(
          {
            htmlHandle: "staged-upload:html",
            width: 800,
            height: 600,
            scale: 1,
          },
          { caller: "frontend" },
        ),
      ).resolves.toMatchObject({ status: 200 });

      expect(storageMocks.readStagedUpload).toHaveBeenCalledWith(
        "staged-upload:html",
      );
      expect(String(page.setContent.mock.calls[0]?.[0])).toContain(
        "Staged Design",
      );
    });

    it("rejects a request with both html and htmlHandle", async () => {
      await expect(
        action.run(
          {
            html: stagedHtml,
            htmlHandle: "staged-upload:html",
            width: 800,
            height: 600,
            scale: 1,
          },
          { caller: "frontend" },
        ),
      ).rejects.toMatchObject({
        errorCode: "export_resources_unavailable",
        statusCode: 400,
      });
      expect(storageMocks.readStagedUpload).not.toHaveBeenCalled();
      expect(playwrightMocks.launchChromium).not.toHaveBeenCalled();
    });

    it("rejects a request with neither html nor htmlHandle", async () => {
      await expect(
        action.run(
          { width: 800, height: 600, scale: 1 },
          { caller: "frontend" },
        ),
      ).rejects.toMatchObject({
        errorCode: "export_resources_unavailable",
        statusCode: 400,
      });
      expect(playwrightMocks.launchChromium).not.toHaveBeenCalled();
    });

    it("rejects an htmlHandle whose upload is not text/html", async () => {
      storageMocks.readStagedUpload.mockResolvedValue({
        bytes: Buffer.from(stagedHtml),
        mimeType: "text/plain",
        sha256: "unused",
        byteLength: Buffer.byteLength(stagedHtml),
      });

      await expect(
        action.run(
          {
            htmlHandle: "staged-upload:plain",
            width: 800,
            height: 600,
            scale: 1,
          },
          { caller: "frontend" },
        ),
      ).rejects.toMatchObject({
        errorCode: "export_resources_unavailable",
        statusCode: 400,
      });
      expect(playwrightMocks.launchChromium).not.toHaveBeenCalled();
    });

    it("rejects an htmlHandle over the per-file cap", async () => {
      const { MAX_EXPORT_RESOURCE_BYTES } =
        await import("../shared/export-limits.js");
      storageMocks.readStagedUpload.mockResolvedValue({
        bytes: Buffer.from(stagedHtml),
        mimeType: "text/html",
        sha256: "unused",
        byteLength: MAX_EXPORT_RESOURCE_BYTES + 1,
      });

      await expect(
        action.run(
          {
            htmlHandle: "staged-upload:big",
            width: 800,
            height: 600,
            scale: 1,
          },
          { caller: "frontend" },
        ),
      ).rejects.toMatchObject({
        errorCode: "export_file_too_large",
        statusCode: 413,
        details: { limitBytes: MAX_EXPORT_RESOURCE_BYTES },
      });
      expect(playwrightMocks.launchChromium).not.toHaveBeenCalled();
    });

    it("rejects staged HTML that is not valid UTF-8", async () => {
      storageMocks.readStagedUpload.mockResolvedValue({
        bytes: Buffer.from([0xff, 0xfe]),
        mimeType: "text/html",
        sha256: "unused",
        byteLength: 2,
      });

      await expect(
        action.run(
          {
            htmlHandle: "staged-upload:garbled",
            width: 800,
            height: 600,
            scale: 1,
          },
          { caller: "frontend" },
        ),
      ).rejects.toMatchObject({
        errorCode: "export_resources_unavailable",
        statusCode: 400,
        message: "PNG export HTML is not valid UTF-8.",
      });
      expect(playwrightMocks.launchChromium).not.toHaveBeenCalled();
    });
  });
});
