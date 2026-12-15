import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  let sourceRows: Array<Record<string, unknown>> = [];
  let designData: Record<string, unknown> = {};
  const selectChain = {
    from: vi.fn(),
    where: vi.fn(),
    limit: vi.fn(),
  };
  selectChain.from.mockImplementation(() => selectChain);
  selectChain.where.mockImplementation(() => selectChain);
  selectChain.limit.mockImplementation(() => Promise.resolve(sourceRows));
  return {
    selectLimit: selectChain.limit,
    db: { select: vi.fn(() => selectChain) },
    schema: {
      designFiles: {
        id: "designFiles.id",
        designId: "designFiles.designId",
        filename: "designFiles.filename",
        fileType: "designFiles.fileType",
      },
      designFusionEdits: {
        designId: "designFusionEdits.designId",
        batchId: "designFusionEdits.batchId",
        frameId: "designFusionEdits.frameId",
        status: "designFusionEdits.status",
        change: "designFusionEdits.change",
      },
    },
    assertAccess: vi.fn(),
    createFileRun: vi.fn(),
    updateFileRun: vi.fn(),
    readFrameCapture: vi.fn(async (): Promise<unknown> => null),
    settleBuildBatch: vi.fn(async () => ({
      landed: 0,
      missed: 0,
      reapplied: 0,
      unplaced: [] as Array<Record<string, string>>,
    })),
    anStudioEnabled: vi.fn(async () => false),
    uploadFile: vi.fn(),
    saveFrameCapture: vi.fn(),
    mutateDesignData: vi.fn(
      async (options: {
        mutate: (current: Record<string, unknown>) => Record<string, unknown>;
        isApplied: (persisted: Record<string, unknown>) => boolean;
      }) => {
        designData = options.mutate(designData);
        if (!options.isApplied(designData)) {
          throw new Error("mutation did not apply");
        }
        return { data: designData, updatedAt: "now", updatedFiles: [] };
      },
    ),
    setSourceRows: (rows: Array<Record<string, unknown>>) => {
      sourceRows = rows;
    },
    setDesignData: (data: Record<string, unknown>) => {
      designData = data;
    },
    getDesignData: () => designData,
  };
});

vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: mocks.assertAccess,
}));
vi.mock("../server/db/index.js", () => ({
  getDb: () => mocks.db,
  schema: mocks.schema,
}));
vi.mock("../server/lib/design-data-mutation.js", () => ({
  mutateDesignData: mocks.mutateDesignData,
}));
vi.mock("./create-file.js", () => ({
  default: { run: mocks.createFileRun },
}));
vi.mock("./delete-file.js", () => ({ default: { run: vi.fn() } }));
vi.mock("./update-file.js", () => ({
  default: { run: mocks.updateFileRun },
}));
vi.mock("../server/lib/an-studio.js", () => ({
  isAnStudioEnabled: mocks.anStudioEnabled,
}));
vi.mock("@agent-native/core/file-upload", () => ({
  uploadFile: mocks.uploadFile,
}));
vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestUserEmail: () => "owner@example.com",
}));
vi.mock("../server/lib/build-frame-changes.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../server/lib/build-frame-changes.js")
  >()),
  settleBuildBatch: mocks.settleBuildBatch,
}));
vi.mock("../server/lib/frame-captures.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../server/lib/frame-captures.js")>()),
  saveFrameCapture: mocks.saveFrameCapture,
  readFrameCapture: mocks.readFrameCapture,
  hasFrameCapture: async () => false,
}));

import {
  CAPTURE_MAX_CHARS,
  CAPTURE_MAX_DIMENSION_PX,
} from "../shared/interact-capture.js";
import { annotateScreenHtmlForPersist } from "../shared/screen-annotation.js";
import action from "./capture-screen-to-canvas.js";

const PAGE = `<!doctype html><html><head><style>.card{color:red}</style><script>window.x=1</script></head><body class="page"><nav data-agent-native-node-id="nav"><a href="javascript:alert(1)" onclick="steal()">Home</a></nav><main data-agent-native-node-id="main"><div class="card" data-agent-native-node-id="card" data-agent-native-capture-root="">Card</div></main><iframe src="https://example.com"></iframe></body></html>`;

function capturedContent(): string {
  const call = mocks.createFileRun.mock.calls.at(-1);
  if (!call) throw new Error("create-file was not called");
  return (call[0] as { content: string }).content;
}

describe("capture-screen-to-canvas", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.assertAccess.mockResolvedValue(undefined);
    mocks.anStudioEnabled.mockResolvedValue(false);
    mocks.setSourceRows([
      { id: "home", filename: "home.html", fileType: "html" },
    ]);
    mocks.setDesignData({
      canvasFrames: {
        home: { x: 0, y: 0, width: 1440, height: 1024 },
        about: { x: 1496, y: 0, width: 800, height: 600 },
      },
    });
    mocks.createFileRun.mockImplementation(
      async (args: { filename: string }) => {
        const id = "captured-1";
        const current = mocks.getDesignData();
        mocks.setDesignData({
          ...current,
          canvasFrames: {
            ...(current.canvasFrames as Record<string, unknown>),
            [id]: { x: 0, y: 2000, width: 1440, height: 1024 },
          },
        });
        return {
          id,
          filename: args.filename,
          urlPath: `/design/design-1?screen=${id}`,
        };
      },
    );
  });

  it("fails with a typed error when there is no live page", async () => {
    await expect(
      action.run({ designId: "design-1", sourceFileId: "home", mode: "page" }),
    ).rejects.toMatchObject({ errorCode: "capture_needs_live_page" });
    await expect(
      action.run({
        designId: "design-1",
        sourceFileId: "home",
        mode: "page",
        html: "   ",
      }),
    ).rejects.toMatchObject({ errorCode: "capture_needs_live_page" });
    expect(mocks.createFileRun).not.toHaveBeenCalled();
  });

  it("checks edit access before reading or writing anything", async () => {
    mocks.assertAccess.mockRejectedValue(
      Object.assign(new Error("Forbidden"), { statusCode: 403 }),
    );
    await expect(
      action.run({
        designId: "design-1",
        sourceFileId: "home",
        mode: "page",
        html: PAGE,
      }),
    ).rejects.toThrow("Forbidden");
    expect(mocks.assertAccess).toHaveBeenCalledWith(
      "design",
      "design-1",
      "editor",
    );
    expect(mocks.db.select).not.toHaveBeenCalled();
    expect(mocks.createFileRun).not.toHaveBeenCalled();
  });

  it("refuses a capture over the size cap with its limit", async () => {
    const html = `<html><body>${"x".repeat(CAPTURE_MAX_CHARS)}</body></html>`;
    await expect(
      action.run({
        designId: "design-1",
        sourceFileId: "home",
        mode: "page",
        html,
      }),
    ).rejects.toMatchObject({
      errorCode: "capture_too_large",
      details: { maxChars: CAPTURE_MAX_CHARS, chars: html.length },
    });
    expect(mocks.createFileRun).not.toHaveBeenCalled();
  });

  it("refuses a capture whose source screen is gone", async () => {
    mocks.setSourceRows([]);
    await expect(
      action.run({
        designId: "design-1",
        sourceFileId: "home",
        mode: "page",
        html: PAGE,
      }),
    ).rejects.toMatchObject({ errorCode: "capture_source_not_found" });
    expect(mocks.createFileRun).not.toHaveBeenCalled();
  });

  it("saves the whole page sanitized, keeping its styles", async () => {
    const result = await action.run({
      designId: "design-1",
      sourceFileId: "home",
      mode: "page",
      html: PAGE,
      viewport: { width: 1280, height: 800, scrollX: 0, scrollY: 0 },
      size: { width: 1280, height: 2400 },
    });
    const content = capturedContent();
    expect(content).toContain(".card{color:red}");
    expect(content).toContain(">Card</div>");
    expect(content).not.toContain("<script");
    expect(content).not.toContain("window.x");
    expect(content).not.toContain("onclick");
    expect(content).not.toContain("javascript:");
    expect(content).not.toContain("<iframe");
    expect(content).not.toContain("data-agent-native-capture-root");
    expect(mocks.createFileRun).toHaveBeenCalledWith(
      expect.objectContaining({
        designId: "design-1",
        filename: "home-capture.html",
        fileType: "html",
        ifNameTaken: "next-free",
      }),
      undefined,
    );
    expect(result).toMatchObject({
      id: "captured-1",
      filename: "home-capture.html",
      mode: "page",
      placement: "beside-source",
    });
  });

  it("puts the capture on the page its source frame is on", async () => {
    mocks.setSourceRows([
      { id: "home", filename: "home.html", fileType: "html", pageId: "page-2" },
    ]);
    await action.run({
      designId: "design-1",
      sourceFileId: "home",
      mode: "page",
      html: PAGE,
      viewport: { width: 1280, height: 800, scrollX: 0, scrollY: 0 },
      size: { width: 1280, height: 2400 },
    });
    expect(mocks.createFileRun).toHaveBeenCalledWith(
      expect.objectContaining({ pageId: "page-2" }),
      undefined,
    );
  });

  it("keeps the images a running app's capture inlined", async () => {
    const image = "data:image/png;base64,iVBORw0KGgo=";
    await action.run({
      designId: "design-1",
      sourceFileId: "home",
      mode: "page",
      html: PAGE.replace(
        "Card</div>",
        `Card<img src="${image}" srcset="${image} 2x"><svg><image href="${image}"></image></svg><a href="${image}">open</a></div>`,
      ),
    });
    const content = capturedContent();
    expect(content).toContain(`<img src="${image}" srcset="${image} 2x">`);
    expect(content).toContain(`<image href="${image}"></image>`);
    expect(content).toContain("<a>open</a>");
  });

  describe("running-app capture with an-studio on", () => {
    const image = "data:image/png;base64,iVBORw0KGgo=";
    const app = {
      location: { route: "/orders?tab=open", state: "empty", width: 1280 },
      elements: {
        card: { anchor: { file: "src/Card.tsx", line: 12, column: 5 } },
        gone: { anchor: { file: "src/Gone.tsx", line: 1, column: 1 } },
      },
    };
    const icon = `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3e%3c/svg%3e")`;
    const html = PAGE.replace(
      "Card</div>",
      `Card<img src="${image}"></div>`,
    ).replace(".card{color:red}", `.card{color:red;background:${icon}}`);

    beforeEach(() => {
      mocks.anStudioEnabled.mockResolvedValue(true);
      mocks.saveFrameCapture.mockImplementation(async (input) => ({
        ...input,
        capturedAt: "2026-12-01T00:00:00.000Z",
        capturedAfterRunId: "run-1",
        currentCaptureId: "capture-1",
        earlierCaptureIds: [],
      }));
    });

    it("moves images to file storage and saves the capture with its code locations", async () => {
      mocks.uploadFile.mockResolvedValue({
        url: "https://cdn.example.com/capture.png",
        provider: "test",
      });
      await action.run({
        designId: "design-1",
        sourceFileId: "home",
        mode: "page",
        html,
        app,
      });
      const content = capturedContent();
      expect(content).not.toContain("data:");
      expect(content).toContain('src="https://cdn.example.com/capture.png"');
      expect(content).toContain(
        'background:url("https://cdn.example.com/capture.png")',
      );
      expect(mocks.uploadFile).toHaveBeenCalledWith(
        expect.objectContaining({ mimeType: "image/svg+xml" }),
      );
      expect(mocks.saveFrameCapture).toHaveBeenCalledWith(
        expect.objectContaining({
          frameId: "captured-1",
          html: annotateScreenHtmlForPersist(content, "html"),
          location: app.location,
          scope: "page",
          elements: { card: app.elements.card },
        }),
      );
      expect(
        (
          mocks.getDesignData().screenMetadata as Record<
            string,
            { appCapture?: unknown }
          >
        )["captured-1"]?.appCapture,
      ).toMatchObject({ currentCaptureId: "capture-1", scope: "page" });
    });

    it("refuses to save a capture when file storage is not configured", async () => {
      mocks.uploadFile.mockResolvedValue(null);
      await expect(
        action.run({
          designId: "design-1",
          sourceFileId: "home",
          mode: "page",
          html,
          app,
        }),
      ).rejects.toMatchObject({
        errorCode: "capture_file_storage_unavailable",
      });
      expect(mocks.createFileRun).not.toHaveBeenCalled();
      expect(mocks.saveFrameCapture).not.toHaveBeenCalled();
    });

    const baseline = '<p data-agent-native-node-id="title">old</p>';
    const old = annotateScreenHtmlForPersist(baseline, "html");
    function stageRefresh(
      frameContent: string,
      writes = true,
      sent?: Array<Record<string, unknown>> | null,
    ): void {
      mocks.uploadFile.mockResolvedValue({
        url: "https://cdn.example.com/capture.png",
        provider: "test",
      });
      mocks.readFrameCapture.mockResolvedValueOnce({
        html: baseline,
        capture: {
          elements: {
            title: { anchor: { file: "src/Title.tsx", line: 3, column: 1 } },
          },
        },
      });
      mocks.selectLimit
        .mockResolvedValueOnce([
          { id: "home", filename: "home.html", fileType: "html" },
        ])
        .mockResolvedValueOnce([
          { id: "about", filename: "about.html", content: frameContent },
        ]);
      if (sent !== null) mocks.selectLimit.mockResolvedValueOnce(sent ?? []);
      if (!writes) return;
      mocks.selectLimit.mockImplementationOnce(async () => {
        const written = mocks.updateFileRun.mock.calls.at(-1)?.[0] as
          | { content: string }
          | undefined;
        return [
          {
            id: "about",
            filename: "about.html",
            content: annotateScreenHtmlForPersist(
              written?.content ?? "",
              "html",
            ),
          },
        ];
      });
    }
    const refresh = () =>
      action.run({
        designId: "design-1",
        sourceFileId: "home",
        mode: "page",
        html,
        app,
        refreshFrameId: "about",
      });

    it("refreshes a captured frame in place and keeps its place on the canvas", async () => {
      stageRefresh(old);
      const result = await refresh();
      expect(mocks.createFileRun).not.toHaveBeenCalled();
      expect(mocks.updateFileRun).toHaveBeenCalledWith(
        { id: "about", content: expect.stringContaining(">Card") },
        undefined,
      );
      expect(mocks.saveFrameCapture).toHaveBeenCalledWith(
        expect.objectContaining({ frameId: "about" }),
      );
      expect(result.placement).toBe("refreshed");
      expect(
        (mocks.getDesignData().canvasFrames as Record<string, unknown>).about,
      ).toMatchObject({ x: 1496, y: 0 });
    });

    // oracle-change: a refresh with unbuilt edits now succeeds and hands them to the build instead of refusing
    it("keeps an edit made during a refresh by handing it to the build to reapply", async () => {
      stageRefresh(
        annotateScreenHtmlForPersist(baseline.replace("old", "edited"), "html"),
      );
      await refresh();
      expect(mocks.settleBuildBatch).toHaveBeenCalledWith(
        "design-1",
        undefined,
        "about",
        undefined,
        {
          reapply: [
            expect.objectContaining({ nodeId: "title", after: "edited" }),
          ],
          keepMissed: true,
        },
      );
    });

    it("returns an edit it could not place on the new capture", async () => {
      stageRefresh(
        annotateScreenHtmlForPersist(baseline.replace("old", "edited"), "html"),
      );
      mocks.settleBuildBatch.mockResolvedValueOnce({
        landed: 0,
        missed: 0,
        reapplied: 0,
        unplaced: [
          {
            frameId: "about",
            nodeId: "title",
            anchor: { file: "src/Title.tsx", line: 3, column: 1 },
            property: "text",
            before: "old",
            after: "edited",
            scope: "all-copies",
          },
        ] as never,
      });
      const result = await refresh();
      expect(result.build?.unplaced).toEqual([
        { nodeId: "title", property: "text", before: "old", after: "edited" },
      ]);
    });

    it("discards unbuilt edits when asked, and refuses discardEdits without a refresh", async () => {
      mocks.settleBuildBatch.mockClear();
      stageRefresh(
        annotateScreenHtmlForPersist(baseline.replace("old", "edited"), "html"),
        true,
        null,
      );
      const result = await action.run({
        designId: "design-1",
        sourceFileId: "home",
        mode: "page",
        html,
        app,
        refreshFrameId: "about",
        discardEdits: true,
      });
      expect(result.placement).toBe("refreshed");
      expect(mocks.settleBuildBatch).not.toHaveBeenCalled();
      stageRefresh(
        annotateScreenHtmlForPersist(baseline.replace("old", "edited"), "html"),
        true,
        null,
      );
      await action.run({
        designId: "design-1",
        sourceFileId: "home",
        mode: "page",
        html,
        app,
        refreshFrameId: "about",
        discardEdits: true,
        buildBatchId: "batch-1",
      });
      expect(mocks.settleBuildBatch).toHaveBeenCalledWith(
        "design-1",
        "batch-1",
        "about",
        undefined,
        { reapply: [], keepMissed: false },
      );
      await expect(
        action.run({
          designId: "design-1",
          sourceFileId: "home",
          mode: "page",
          html,
          app,
          discardEdits: true,
        }),
      ).rejects.toMatchObject({ errorCode: "capture_app_invalid" });
    });

    const sentTextEdit = {
      batchId: "batch-1",
      change: JSON.stringify({
        frameId: "about",
        nodeId: "title",
        anchor: { file: "src/Title.tsx", line: 3, column: 1 },
        property: "text",
        before: "old",
        after: "edited",
        scope: "all-copies",
      }),
    };

    it("drops a sent edit that already landed instead of rebuilding it", async () => {
      stageRefresh(
        annotateScreenHtmlForPersist(baseline.replace("old", "edited"), "html"),
        true,
        [sentTextEdit],
      );
      await action.run({
        designId: "design-1",
        sourceFileId: "home",
        mode: "page",
        html,
        app,
        refreshFrameId: "about",
        buildBatchId: "batch-1",
      });
      expect(mocks.settleBuildBatch).toHaveBeenCalledWith(
        "design-1",
        "batch-1",
        "about",
        undefined,
        { reapply: [], keepMissed: true },
      );
    });

    it("does not treat an edit sent in an older batch as unbuilt", async () => {
      stageRefresh(
        annotateScreenHtmlForPersist(baseline.replace("old", "edited"), "html"),
        true,
        [{ ...sentTextEdit, batchId: "batch-0" }],
      );
      await refresh();
      expect(mocks.settleBuildBatch).not.toHaveBeenCalled();
    });

    it("keeps an undo made during the run so the build plays it back", async () => {
      stageRefresh(old, true, [sentTextEdit]);
      await action.run({
        designId: "design-1",
        sourceFileId: "home",
        mode: "page",
        html,
        app,
        refreshFrameId: "about",
        buildBatchId: "batch-1",
      });
      expect(mocks.settleBuildBatch).toHaveBeenCalledWith(
        "design-1",
        "batch-1",
        "about",
        undefined,
        {
          reapply: [expect.objectContaining({ nodeId: "title", after: "old" })],
          keepMissed: true,
        },
      );
    });

    it("puts the previous frame back when the new capture can't be saved", async () => {
      stageRefresh(old);
      mocks.saveFrameCapture.mockRejectedValueOnce(new Error("db down"));
      await expect(refresh()).rejects.toThrow("db down");
      expect(mocks.updateFileRun).toHaveBeenLastCalledWith(
        { id: "about", content: old },
        undefined,
      );
    });

    it("refuses to refresh a frame that is not a captured app frame", async () => {
      mocks.uploadFile.mockResolvedValue({
        url: "https://cdn.example.com/capture.png",
        provider: "test",
      });
      await expect(refresh()).rejects.toMatchObject({
        errorCode: "capture_frame_not_found",
      });
      expect(mocks.updateFileRun).not.toHaveBeenCalled();
      expect(mocks.saveFrameCapture).not.toHaveBeenCalled();
    });

    it("ignores the app refresh fields with an-studio off", async () => {
      mocks.uploadFile.mockResolvedValue({
        url: "https://cdn.example.com/capture.png",
        provider: "test",
      });
      mocks.anStudioEnabled.mockResolvedValue(false);
      const result = await refresh();
      expect(mocks.updateFileRun).not.toHaveBeenCalled();
      expect(result.placement).not.toBe("refreshed");
      expect(result).not.toHaveProperty("appCapture");
    });
  });

  it("refuses a frame size over the cap with a typed error and the cap", async () => {
    await expect(
      action.run({
        designId: "design-1",
        sourceFileId: "home",
        mode: "page",
        html: PAGE,
        size: { width: 1280, height: CAPTURE_MAX_DIMENSION_PX + 1 },
      }),
    ).rejects.toMatchObject({
      errorCode: "capture_size_too_large",
      details: {
        maxPx: CAPTURE_MAX_DIMENSION_PX,
        width: 1280,
        height: CAPTURE_MAX_DIMENSION_PX + 1,
      },
    });
    await expect(
      action.run({
        designId: "design-1",
        sourceFileId: "home",
        mode: "visible",
        html: PAGE,
        viewport: {
          width: CAPTURE_MAX_DIMENSION_PX + 1,
          height: 800,
          scrollX: 0,
          scrollY: 0,
        },
      }),
    ).rejects.toMatchObject({ errorCode: "capture_size_too_large" });
    expect(mocks.createFileRun).not.toHaveBeenCalled();
  });

  it("places the capture to the right of its source, past screens in the way", async () => {
    await action.run({
      designId: "design-1",
      sourceFileId: "home",
      mode: "page",
      html: PAGE,
      viewport: { width: 1280, height: 800, scrollX: 0, scrollY: 0 },
    });
    const data = mocks.getDesignData();
    const frames = data.canvasFrames as Record<
      string,
      { x: number; y: number; width: number; height: number }
    >;
    expect(frames["captured-1"]).toMatchObject({
      x: 2296 + 56,
      y: 0,
      width: 1280,
      height: 800,
    });
    expect(
      (data.screenMetadata as Record<string, unknown>)["captured-1"],
    ).toMatchObject({
      width: 1280,
      height: 800,
      heightMode: "hug",
      heightPinned: false,
    });
  });

  it("frames the whole page at the document size it was measured at, not a hug of overflowing layers", async () => {
    await action.run({
      designId: "design-1",
      sourceFileId: "home",
      mode: "page",
      html: PAGE,
      viewport: { width: 1152, height: 700, scrollX: 0, scrollY: 0 },
      size: { width: 1152, height: 700 },
    });
    const data = mocks.getDesignData();
    expect(
      (data.canvasFrames as Record<string, { height: number }>)["captured-1"],
    ).toMatchObject({ width: 1152, height: 700 });
    expect(
      (data.screenMetadata as Record<string, unknown>)["captured-1"],
    ).toMatchObject({
      width: 1152,
      height: 700,
      heightMode: "fixed",
      heightPinned: true,
    });
  });

  it("says so when the source has no canvas position", async () => {
    mocks.setDesignData({ canvasFrames: {} });
    const result = await action.run({
      designId: "design-1",
      sourceFileId: "home",
      mode: "page",
      html: PAGE,
    });
    expect(result.placement).toBe("next-row");
    const frames = mocks.getDesignData().canvasFrames as Record<
      string,
      { y: number }
    >;
    expect(frames["captured-1"]?.y).toBe(2000);
  });

  it("frames what was on screen at a fixed viewport size", async () => {
    await expect(
      action.run({
        designId: "design-1",
        sourceFileId: "home",
        mode: "visible",
        html: PAGE,
      }),
    ).rejects.toMatchObject({ errorCode: "capture_viewport_required" });

    await action.run({
      designId: "design-1",
      sourceFileId: "home",
      mode: "visible",
      html: PAGE,
      viewport: { width: 390, height: 844, scrollX: 0, scrollY: 600 },
    });
    const content = capturedContent();
    expect(content).toContain("html{width:390px;height:844px;overflow:hidden}");
    expect(content).toContain("body{position:relative;top:-600px;left:0px}");
    expect(
      (mocks.getDesignData().screenMetadata as Record<string, unknown>)[
        "captured-1"
      ],
    ).toMatchObject({
      width: 390,
      height: 844,
      heightMode: "fixed",
      heightPinned: true,
    });
  });

  it("keeps only the picked part and the page styles", async () => {
    await action.run({
      designId: "design-1",
      sourceFileId: "home",
      mode: "part",
      html: PAGE,
      size: { width: 320, height: 120 },
    });
    const content = capturedContent();
    expect(content).toContain(".card{color:red}");
    expect(content).toContain(">Card</div>");
    expect(content).toContain('<body class="page">');
    expect(content).not.toContain("Home");
    expect(content).not.toContain("<main");
    expect(
      (mocks.getDesignData().canvasFrames as Record<string, unknown>)[
        "captured-1"
      ],
    ).toMatchObject({ width: 320, height: 120 });
  });

  it("finds a part by node id when the page carries no marker", async () => {
    const unmarked = PAGE.replace(' data-agent-native-capture-root=""', "");
    await action.run({
      designId: "design-1",
      sourceFileId: "home",
      mode: "part",
      html: unmarked,
      nodeId: "nav",
    });
    expect(capturedContent()).toContain("Home");
    expect(capturedContent()).not.toContain("Card");

    await expect(
      action.run({
        designId: "design-1",
        sourceFileId: "home",
        mode: "part",
        html: unmarked,
        nodeId: "missing",
      }),
    ).rejects.toMatchObject({ errorCode: "capture_part_not_found" });

    const repeated = unmarked.replace(
      "</main>",
      '<div data-agent-native-node-id="card">Again</div></main>',
    );
    await expect(
      action.run({
        designId: "design-1",
        sourceFileId: "home",
        mode: "part",
        html: repeated,
        nodeId: "card",
      }),
    ).rejects.toMatchObject({ errorCode: "capture_part_ambiguous" });
  });

  it("refuses a capture that sanitizes to nothing", async () => {
    await expect(
      action.run({
        designId: "design-1",
        sourceFileId: "home",
        mode: "page",
        html: "<html><head></head><body><script>1</script><iframe></iframe></body></html>",
      }),
    ).rejects.toMatchObject({ errorCode: "capture_empty" });
    expect(mocks.createFileRun).not.toHaveBeenCalled();
  });
});
