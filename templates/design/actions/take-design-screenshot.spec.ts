import { describe, expect, it, vi } from "vitest";

const playwrightMocks = vi.hoisted(() => ({
  importPlaywright: vi.fn(),
  launchChromium: vi.fn(),
}));

const { mockAccessFilter, mockGetDb } = vi.hoisted(() => {
  const chain: Record<string, ReturnType<typeof vi.fn>> = {};
  chain.select = vi.fn(() => chain);
  chain.from = vi.fn(() => chain);
  chain.innerJoin = vi.fn(() => chain);
  chain.where = vi.fn(() => chain);
  chain.limit = vi.fn().mockResolvedValue([
    {
      id: "file_1",
      designId: "public_design",
      filename: "index.html",
      fileType: "html",
      content: "<html></html>",
    },
  ]);
  return {
    mockAccessFilter: vi.fn(() => ({ kind: "access-filter" })),
    mockGetDb: vi.fn(() => chain),
  };
});

vi.mock("@agent-native/core/collab", () => ({
  getText: vi.fn(),
  hasCollabState: vi.fn().mockResolvedValue(false),
}));
vi.mock("@agent-native/core/file-upload", () => ({ uploadFile: vi.fn() }));
vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestUserEmail: vi.fn().mockReturnValue("viewer@example.test"),
}));
vi.mock("@agent-native/core/sharing", () => ({
  accessFilter: mockAccessFilter,
  registerShareableResource: vi.fn(),
}));
vi.mock("../server/db/index.js", () => ({
  getDb: mockGetDb,
  schema: {
    designFiles: {
      id: "id",
      designId: "design_id",
      filename: "filename",
      fileType: "file_type",
      content: "content",
    },
    designs: { id: "design_id", title: "title" },
    designShares: {},
  },
}));
vi.mock("../server/lib/design-to-figma-svg.js", async () => {
  const { routeAllowedRenderRequests } = (await vi.importActual(
    "../server/lib/design-to-figma-svg.js",
  )) as typeof import("../server/lib/design-to-figma-svg.js");
  return {
    routeAllowedRenderRequests: (context: never) =>
      routeAllowedRenderRequests(context, async () => true),
  };
});
vi.mock("../server/lib/playwright-runtime.js", async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>;
  return {
    ...actual,
    importPlaywright: playwrightMocks.importPlaywright.mockRejectedValue(
      new Error("no chromium binary"),
    ),
    launchChromium: playwrightMocks.launchChromium,
  };
});
vi.mock("../server/lib/screenshot-readiness.js", () => ({
  prepareScreenshotPage: vi.fn(async (page, html) => page.setContent(html)),
}));
vi.mock("../server/source-workspace.js", () => ({
  readLiveSourceFile: vi.fn(async () => ({
    content:
      '<html><body style="background: oklch(0.7 0.3 150)"></body></html>',
  })),
}));

import { uploadFile } from "@agent-native/core/file-upload";

import { readLiveSourceFile } from "../server/source-workspace.js";
import action, {
  chromiumUnavailableReason,
  isMissingBrowserError,
  getScreenshotPngData,
  resolveViewports,
} from "./take-design-screenshot.js";

describe("public design screenshot access", () => {
  it("rejects contact samples for raw screenshots before reading a file", async () => {
    const args = {
      fileId: "file_1",
      sampleContactValues: [{ field: "contact.firstname", value: "Alex" }],
    };
    expect(action.schema.safeParse(args).success).toBe(false);
    mockGetDb.mockClear();
    await expect(action.run(args)).rejects.toThrow(
      'sampleContactValues requires templatePreview="hubspot-email"',
    );
    expect(mockGetDb).not.toHaveBeenCalled();
  });
  it("includes public link visibility when reading a specific design file", async () => {
    mockAccessFilter.mockClear();
    const result = await action.run(
      { designId: "public_design" } as never,
      {} as never,
    );

    expect(result).toMatchObject({ ok: false });
    expect(mockAccessFilter).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      undefined,
      "viewer",
      { includePublic: true },
    );
  });
});

describe("native screenshot boundary", () => {
  it("rejects an unreadable native manifest before invoking headless Chromium", async () => {
    vi.mocked(readLiveSourceFile).mockResolvedValueOnce({
      content:
        '<script type="application/x-agent-native-effects">{bad}</script>',
    } as never);
    playwrightMocks.importPlaywright.mockClear();
    await expect(
      action.run({ fileId: "file_1" } as never, {} as never),
    ).rejects.toMatchObject({
      errorCode: "native_export_live_frame_required",
    });
    expect(playwrightMocks.importPlaywright).not.toHaveBeenCalled();
  });
});

describe("screenshot image handoff", () => {
  const diagnostics = {
    documentWidthPx: 900,
    documentHeightPx: 600,
    horizontalOverflowPx: 0,
    overflowingElements: [],
    lowContrastText: [],
    unmeasuredContrastText: [],
    brokenImages: [],
    zeroSizeOrOffscreen: [],
    targets: [],
    clippedText: [],
  };

  function mockBrowser(screenshot: ReturnType<typeof vi.fn>) {
    const page = {
      on: vi.fn(),
      setContent: vi.fn().mockResolvedValue(undefined),
      evaluate: vi.fn().mockResolvedValue(diagnostics),
      waitForFunction: vi.fn().mockResolvedValue(undefined),
      screenshot,
    };
    const context = {
      addInitScript: vi.fn().mockResolvedValue(undefined),
      route: vi.fn().mockResolvedValue(undefined),
      routeWebSocket: vi.fn().mockResolvedValue(undefined),
      newPage: vi.fn().mockResolvedValue(page),
      close: vi.fn().mockResolvedValue(undefined),
    };
    const browser = {
      newContext: vi.fn().mockResolvedValue(context),
      close: vi.fn().mockResolvedValue(undefined),
    };
    playwrightMocks.importPlaywright.mockResolvedValue({ chromium: {} });
    playwrightMocks.launchChromium.mockResolvedValue(browser);
    vi.mocked(uploadFile).mockResolvedValue({
      url: "https://files.example.test/screen.png",
    } as never);
    return { page, browser, context };
  }

  it("retains PNG bytes only for MCP export calls", async () => {
    const png = Buffer.from("test png bytes");
    const { page, browser } = mockBrowser(vi.fn().mockResolvedValue(png));

    const args = { fileId: "file_1", widths: [600, 375, 500, 400, 300] };
    const screenshotResult = await action.run(args, {
      caller: "tool",
      actionName: "take-design-screenshot",
    });
    const httpExportResult = await action.run(args, {
      caller: "http",
      actionName: "export-png",
    });
    const mcpExportResult = await action.run(args, {
      caller: "mcp",
      actionName: "export-png",
    });

    // Chromium would clip a color outside sRGB; the page is rendered with its
    // CSS Color 4 sRGB fallback instead.
    const renderedHtml = String(page.setContent.mock.calls[0]?.[0]);
    expect(renderedHtml).toContain("background: #00c248");
    expect(renderedHtml).not.toContain("oklch(");

    // The agent gets the pixels inline: Claude models behind the Builder
    // gateway reject a screenshot sent as a URL.
    expect(screenshotResult._agentImages).toHaveLength(4);
    expect(screenshotResult._agentImages?.slice(0, 2)).toEqual([
      {
        data: png.toString("base64"),
        mediaType: "image/png",
        label: "index.html (600px)",
      },
      {
        data: png.toString("base64"),
        mediaType: "image/png",
        label: "index.html (375px)",
      },
    ]);
    expect(screenshotResult.screenshots[0].url).toBe(
      "https://files.example.test/screen.png",
    );
    const scales = browser.newContext.mock.calls.map(
      ([options]) => options.deviceScaleFactor,
    );
    expect(scales).toEqual([...Array(5).fill(1), ...Array(10).fill(2)]);
    expect(httpExportResult).not.toHaveProperty("_agentImages");
    expect(JSON.stringify(httpExportResult)).not.toContain(
      png.toString("base64"),
    );
    expect(
      getScreenshotPngData(screenshotResult.screenshots[0]),
    ).toBeUndefined();
    expect(
      getScreenshotPngData(httpExportResult.screenshots[0]),
    ).toBeUndefined();
    expect(getScreenshotPngData(mcpExportResult.screenshots[0])).toEqual(png);
    expect(mcpExportResult.screenshots[0].url).toBe(
      "https://files.example.test/screen.png",
    );
  });

  it("fails instead of capturing when the screen navigates the page away", async () => {
    const screenshot = vi.fn();
    const { context } = mockBrowser(screenshot);
    screenshot.mockImplementation(async () => {
      const [, handler] = context.route.mock.calls.at(-1) ?? [];
      const mainFrame = { parentFrame: () => null };
      const route = {
        request: () => ({
          url: () => "https://example.test/elsewhere",
          isNavigationRequest: () => true,
          frame: () => mainFrame,
        }),
        abort: vi.fn().mockResolvedValue(undefined),
        continue: vi.fn(),
        fetch: vi.fn(),
      };
      await handler(route);
      expect(route.abort).toHaveBeenCalledWith("blockedbyclient");
      expect(route.fetch).not.toHaveBeenCalled();
      return Buffer.from("error page");
    });
    vi.mocked(uploadFile).mockClear();

    await expect(
      action.run(
        { fileId: "file_1", widths: [600] },
        { caller: "tool", actionName: "take-design-screenshot" },
      ),
    ).rejects.toMatchObject({ errorCode: "screenshot_navigated_away" });
    expect(uploadFile).not.toHaveBeenCalled();
  });

  it("re-encodes an oversize screenshot as JPEG for the agent", async () => {
    const png = Buffer.alloc(1_600_000);
    const jpeg = Buffer.from("small jpeg bytes");
    const screenshot = vi.fn(async (options: { type: string }) =>
      options.type === "jpeg" ? jpeg : png,
    );
    mockBrowser(screenshot);

    const result = await action.run(
      { fileId: "file_1", widths: [600] },
      { caller: "tool", actionName: "take-design-screenshot" },
    );

    expect(result._agentImages).toEqual([
      {
        data: jpeg.toString("base64"),
        mediaType: "image/jpeg",
        label: "index.html (600px)",
      },
    ]);
    expect(result).not.toHaveProperty("message");
  });

  it("sends no image, and says so, when even the JPEG is too large", async () => {
    const huge = Buffer.alloc(1_600_000);
    mockBrowser(vi.fn().mockResolvedValue(huge));

    const result = await action.run(
      { fileId: "file_1", widths: [600] },
      { caller: "tool", actionName: "take-design-screenshot" },
    );

    expect(result).not.toHaveProperty("_agentImages");
    expect(result.message).toContain("600px screenshot was too large");
    expect(result.message).toContain("open its url to view it");
    expect(result.screenshots[0].url).toBe(
      "https://files.example.test/screen.png",
    );
  });

  it("gives MCP callers the pixels inline at 1x, even without file storage", async () => {
    const png = Buffer.from("test png bytes");
    const { browser } = mockBrowser(vi.fn().mockResolvedValue(png));
    vi.mocked(uploadFile).mockResolvedValue(null as never);

    const result = await action.run(
      { fileId: "file_1", widths: [600] },
      { caller: "mcp", actionName: "take-design-screenshot" },
    );

    expect(result._agentImages).toEqual([
      {
        data: png.toString("base64"),
        mediaType: "image/png",
        label: "index.html (600px)",
      },
    ]);
    expect(browser.newContext.mock.calls[0]?.[0].deviceScaleFactor).toBe(1);
    expect(result.screenshots[0]).toMatchObject({
      url: "",
      persisted: false,
      uploadError: { code: "file_storage_not_configured" },
    });
    expect(result.message).toContain("600px screenshot was not saved");
    expect(result.message).toContain("file_storage_not_configured");
  });

  it("reports a rejected upload at the top level and still sends the image", async () => {
    const png = Buffer.from("test png bytes");
    mockBrowser(vi.fn().mockResolvedValue(png));
    vi.mocked(uploadFile).mockRejectedValue(new Error("boom"));

    const result = await action.run(
      { fileId: "file_1", widths: [600] },
      { caller: "mcp", actionName: "take-design-screenshot" },
    );

    expect(result._agentImages).toHaveLength(1);
    expect(result.message).toContain("file_upload_failed");
  });

  it("says the JPEG re-encode failed instead of calling the image too large", async () => {
    const png = Buffer.alloc(1_600_000);
    const screenshot = vi.fn(async (options: { type: string }) => {
      if (options.type === "jpeg") throw new Error("encoder crashed");
      return png;
    });
    mockBrowser(screenshot);

    const result = await action.run(
      { fileId: "file_1", widths: [600] },
      { caller: "mcp", actionName: "take-design-screenshot" },
    );

    expect(result).not.toHaveProperty("_agentImages");
    expect(result.message).toContain("re-encoding it as JPEG failed");
    expect(result.message).not.toContain("too large");
    expect(result.message).toContain("open its url to view it");
  });

  it.each(["a2a", "webmcp"] as const)(
    "sends no inline image to %s, whose response path drops it",
    async (caller) => {
      mockBrowser(vi.fn().mockResolvedValue(Buffer.from("test png bytes")));

      const result = await action.run(
        { fileId: "file_1", widths: [600] },
        { caller, actionName: "take-design-screenshot" },
      );

      expect(result).not.toHaveProperty("_agentImages");
    },
  );

  it("counts contrast pairs and broken images once for the page, not per width", async () => {
    const { page } = mockBrowser(vi.fn().mockResolvedValue(Buffer.from("png")));
    const pair = {
      selector: "#cta",
      text: "Buy",
      ratio: 2.1,
      requiredRatio: 4.5,
      foreground: "rgb(170, 170, 170)",
      background: "rgb(255, 255, 255)",
    };
    page.evaluate
      .mockResolvedValueOnce({
        ...diagnostics,
        lowContrastText: [pair],
        brokenImages: ["/hero.png"],
        clippedText: [{ selector: "#title" }],
      })
      .mockResolvedValueOnce({
        ...diagnostics,
        lowContrastText: [pair, { ...pair, selector: "#footer" }],
        brokenImages: ["/hero.png"],
        clippedText: [{ selector: "#title" }],
      });

    const result = await action.run(
      { fileId: "file_1", widths: [600, 375] },
      { caller: "tool", actionName: "take-design-screenshot" },
    );

    // Two contrast pairs and one image for the page; clipping stays per width.
    expect(result.summary.totalDiagnosticIssues).toBe(5);
  });

  it("counts text it could not measure for contrast as an issue to check by eye", async () => {
    const { page } = mockBrowser(vi.fn().mockResolvedValue(Buffer.from("png")));
    page.evaluate.mockResolvedValue({
      ...diagnostics,
      unmeasuredContrastText: [
        { selector: "#hero", text: "Launch", reason: "background-image" },
      ],
    });

    const result = await action.run(
      { fileId: "file_1", widths: [600] },
      { caller: "tool", actionName: "take-design-screenshot" },
    );

    expect(result.summary.totalDiagnosticIssues).toBe(1);
    expect(result.summary.repairHints).toEqual([
      expect.stringContaining("unmeasuredContrastText"),
    ]);
  });
});

describe("resolveViewports", () => {
  it("defaults to desktop (1280) + mobile (375) when widths is omitted", () => {
    const viewports = resolveViewports();
    expect(viewports).toEqual([
      { label: "desktop", widthPx: 1280, heightPx: 800 },
      { label: "mobile", widthPx: 375, heightPx: 812 },
    ]);
  });

  it("defaults when widths is an empty array", () => {
    expect(resolveViewports([])).toHaveLength(2);
  });

  it("derives a viewport per requested width with a device-appropriate height", () => {
    const viewports = resolveViewports([390, 768, 1440]);
    expect(viewports).toHaveLength(3);
    expect(viewports[0]).toMatchObject({ widthPx: 390, label: "mobile-390" });
    expect(viewports[1]).toMatchObject({ widthPx: 768, label: "tablet-768" });
    expect(viewports[2]).toMatchObject({
      widthPx: 1440,
      label: "desktop-1440",
    });
    for (const vp of viewports) {
      expect(vp.heightPx).toBeGreaterThan(0);
    }
  });

  it("uses an explicit `heights` entry instead of the device heuristic when provided", () => {
    const viewports = resolveViewports([960], [543]);
    expect(viewports).toEqual([
      { label: "desktop-960", widthPx: 960, heightPx: 543 },
    ]);
  });

  it("falls back to the device heuristic for indices missing from `heights`", () => {
    const viewports = resolveViewports([1280, 375], [900]);
    expect(viewports[0]).toMatchObject({ widthPx: 1280, heightPx: 900 });
    expect(viewports[1]).toMatchObject({ widthPx: 375, heightPx: 812 });
  });
});

describe("isMissingBrowserError", () => {
  it("recognizes a missing-executable Playwright error", () => {
    expect(
      isMissingBrowserError(
        new Error(
          "Executable doesn't exist at /root/.cache/ms-playwright/chromium-1234/chrome-linux/chrome",
        ),
      ),
    ).toBe(true);
  });

  it("recognizes a 'playwright install' hint message", () => {
    expect(
      isMissingBrowserError(
        new Error(
          "Looks like Playwright Test or Playwright wasn't installed. Please run 'npx playwright install'",
        ),
      ),
    ).toBe(true);
  });

  it("does not flag an unrelated error", () => {
    expect(isMissingBrowserError(new Error("Design file not found"))).toBe(
      false,
    );
  });

  it("handles non-Error thrown values", () => {
    expect(isMissingBrowserError("chromium not found")).toBe(true);
    expect(isMissingBrowserError("some other string")).toBe(false);
  });
});

describe("chromiumUnavailableReason", () => {
  it("produces a model-actionable message that names the manual fallback", () => {
    const reason = chromiumUnavailableReason(
      new Error("Executable doesn't exist"),
    );
    expect(reason).toContain("by-eye");
    expect(reason).toContain("Executable doesn't exist");
    expect(reason.toLowerCase()).not.toContain("stack trace");
  });
});
// oracle-change: the module-scope contrast helpers and their tests are deleted; collectPageDiagnostics in core owns contrast, covered by page-diagnostics.spec.ts and the screenshot-diagnostics e2e
