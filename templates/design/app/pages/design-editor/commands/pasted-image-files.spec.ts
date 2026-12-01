// @vitest-environment happy-dom

import type { RefObject } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as Y from "yjs";

vi.mock("@/lib/svg-paste", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/svg-paste")>()),
  buildPastedSvgLayer: (markup: string, name: string) =>
    markup.includes("<path")
      ? {
          html: `<div data-agent-native-node-id="svg-frame" data-agent-native-layer-name="${name}" data-an-primitive="frame" style="position:absolute;width:118px;height:24px"></div>`,
          width: 118,
          height: 24,
        }
      : null,
}));

import { writeCollabText } from "../collab-sync";
import { cancelPendingPastedMediaAbsentFromContent } from "../domains/pending-pasted-media";
import { LOCAL_EDIT_ORIGIN } from "../editor-session";
import { findScreenFrameAtCanvasPoint } from "../overview-camera";
import type { DesignFile } from "../types";
import {
  canvasPointFromClient,
  pngDensityScale,
  getOverviewCanvasCenter,
  replacePastedMediaSource,
  runPastedImageFiles,
  type PastedImageFilesArgs,
} from "./pasted-image-files";
import { runRedo } from "./redo";

class DecodedImage {
  set src(_value: string) {
    queueMicrotask(() => this.onload?.());
  }
  onload?: () => void;
  naturalWidth = 132;
  naturalHeight = 80;
  decode() {
    return Promise.resolve();
  }
}

function ref<T>(current: T): RefObject<T> {
  return { current } as RefObject<T>;
}

function args(
  applyLocalContentUpdate: PastedImageFilesArgs["applyLocalContentUpdate"],
  replacePreviewContent: PastedImageFilesArgs["replacePreviewContent"],
  uploadMediaFileForHtml: PastedImageFilesArgs["uploadMediaFileForHtml"],
  getFreshActiveContent: () => string = () => "<main></main>",
): PastedImageFilesArgs {
  return {
    activeFile: { id: "screen-1" } as DesignFile,
    applyFileContentUpdate: vi.fn(),
    applyLocalContentUpdate,
    boardFileId: undefined,
    canEditDesign: true,
    canvasContainerRef: ref(null),
    getVisibleCanvasRect: () => null,
    canvasFrameGeometryById: {},
    getFreshActiveContent,
    getScreenContent: () => "<main></main>",
    overviewScreens: [],
    overviewSelectedScreenIds: [],
    pasteCascadeRef: ref(0),
    replacePreviewContent,
    selectInsertedLayers: vi.fn(),
    t: (key) => key,
    uploadMediaFileForHtml,
    viewModeRef: ref("single"),
    zoom: 100,
  };
}

function runYjsRedo(
  ydoc: Y.Doc,
  undoManager: Y.UndoManager,
  cancelPendingPastedMediaForHistoryReplay: (
    screenId: string,
    previousContent: string,
    replayedContent: string,
  ) => void,
  replacePreviewContent: PastedImageFilesArgs["replacePreviewContent"],
) {
  runRedo({
    activeEditorDragRef: ref(false),
    activeFile: {
      id: "screen-1",
      fileType: "html",
      updatedAt: "2024-01-01T00:00:00Z",
    } as DesignFile,
    canEditDesign: true,
    contentRedoStackRef: ref([]),
    fileHistoryMutationPendingRef: ref(false),
    historyOrderRef: ref([]),
    isSynced: true,
    lastLocalContentRef: ref(null),
    markPendingLocalFileContent: vi.fn(),
    pendingLiveNonStyleRedoStackRef: ref([]),
    pendingVisualStyleRedoStackRef: ref([]),
    queueFileContentSave: vi.fn(),
    redoOrderRef: ref(["content"]),
    recordLocalContentHistoryChangeFallback: vi.fn(),
    replacePreviewContent,
    setContentRenderRevision: vi.fn(),
    setHoveredElement: vi.fn(),
    setSelectedElement: vi.fn(),
    setSelectedLayerIdsState: vi.fn(),
    syncUndoRedoState: vi.fn(),
    undoManagerRef: ref(undoManager),
    viewModeRef: ref("single"),
    ydoc,
    cancelPendingPastedMediaForHistoryReplay,
  } as unknown as Parameters<typeof runRedo>[0]);
}

const file = new File(["image"], "photo.png", { type: "image/png" });

describe("canvasPointFromClient", () => {
  it("removes surface padding when mapping overview paste anchors", () => {
    const surface = document.createElement("div");
    surface.dataset.multiScreenCanvasSurface = "";
    const world = document.createElement("div");
    world.dataset.multiScreenCanvasWorld = "";
    world.style.transform = "matrix(2, 0, 0, 2, -300, -200)";
    surface.append(world);
    document.body.append(surface);
    vi.spyOn(surface, "getBoundingClientRect").mockReturnValue({
      left: 100,
      top: 50,
      right: 900,
      bottom: 650,
      width: 800,
      height: 600,
      x: 100,
      y: 50,
      toJSON: () => ({}),
    } as DOMRect);

    const frames = [
      { id: "origin", geometry: { x: 0, y: 0, width: 1000, height: 1000 } },
    ];
    const origin = canvasPointFromClient(
      { clientX: 280, clientY: 330 },
      frames,
    );
    expect(origin).toEqual({ x: 0, y: 0 });
    expect(findScreenFrameAtCanvasPoint(origin!, frames)?.id).toBe("origin");

    expect(
      canvasPointFromClient({ clientX: 1480, clientY: 1230 }, frames),
    ).toEqual({ x: 600, y: 450 });
    surface.remove();
  });
});

describe("runPastedImageFiles", () => {
  beforeEach(() => {
    vi.stubGlobal("Image", DecodedImage);
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async () => ({ width: 160, height: 90, close: vi.fn() })),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });

  it("inserts at the copied image's intrinsic size before replacing its URL", async () => {
    const createObjectURL = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:preview");
    const revokeObjectURL = vi.spyOn(URL, "revokeObjectURL");
    let resolveUpload!: (url: string) => void;
    const upload = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveUpload = resolve;
        }),
    );
    const updates: Array<{ content: string; persist?: boolean }> = [];
    const previews: string[] = [];
    let currentContent = "<main></main>";
    const replacePreviewContent = vi.fn((content: string) => {
      previews.push(content);
      currentContent = content;
    });
    const applyLocalContentUpdate = vi.fn((content, options) => {
      updates.push({ content, persist: options?.persist });
    });

    expect(
      runPastedImageFiles(
        args(
          applyLocalContentUpdate,
          replacePreviewContent,
          upload,
          () => currentContent,
        ),
        [file],
        { fileId: "screen-1", point: { x: 40, y: 60 } },
      ),
    ).toBe(true);
    await vi.waitFor(() => expect(previews).toHaveLength(1));
    expect(createObjectURL).toHaveBeenCalledWith(file);
    expect(updates).toHaveLength(0);
    expect(previews[0]).toContain('src="blob:preview"');
    expect(previews[0]).toMatch(/width:\s*160px/);
    expect(previews[0]).toMatch(/height:\s*90px/);
    expect(upload).toHaveBeenCalledWith(file);

    resolveUpload("https://cdn.example/photo.png");
    await vi.waitFor(() => expect(updates).toHaveLength(1));

    expect(updates[0]?.content).toContain("https://cdn.example/photo.png");
    expect(updates[0]?.content).toMatch(/width:\s*160px/);
    expect(updates[0]?.content).toMatch(/height:\s*90px/);
    expect(updates[0]?.content).not.toContain("blob:preview");
    expect(updates[0]?.persist).toBeUndefined();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:preview");
  });

  it("restores the active preview and leaves selection unchanged when publication is refused", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:refused-preview");
    const revokeObjectURL = vi.spyOn(URL, "revokeObjectURL");
    let resolveUpload!: (url: string) => void;
    const upload = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveUpload = resolve;
        }),
    );
    const previews: string[] = [];
    const replacePreviewContent = vi.fn((content: string) => {
      previews.push(content);
    });
    const applyLocalContentUpdate = vi.fn(() => ({
      status: "refused" as const,
    }));
    const selectInsertedLayers = vi.fn();
    const pasteArgs = args(
      applyLocalContentUpdate,
      replacePreviewContent,
      upload,
    );
    pasteArgs.selectInsertedLayers = selectInsertedLayers;

    expect(
      runPastedImageFiles(pasteArgs, [file], {
        fileId: "screen-1",
        point: { x: 40, y: 60 },
      }),
    ).toBe(true);
    await vi.waitFor(() => expect(previews).toHaveLength(1));
    expect(selectInsertedLayers).not.toHaveBeenCalled();

    resolveUpload("https://cdn.example/photo.png");
    await vi.waitFor(() =>
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:refused-preview"),
    );

    expect(previews[0]).toContain('src="blob:refused-preview"');
    expect(previews[1]).toBe("<main></main>");
    expect(selectInsertedLayers).not.toHaveBeenCalled();
  });

  it("preserves a small 17 by 9 image's native dimensions", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:small-icon");
    const previews: string[] = [];
    const replacePreviewContent = vi.fn((content: string) => {
      previews.push(content);
    });
    const applyLocalContentUpdate = vi.fn();
    const upload = vi.fn(async () => "https://cdn.example/small-icon.png");
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async () => ({ width: 17, height: 9, close: vi.fn() })),
    );

    runPastedImageFiles(
      args(applyLocalContentUpdate, replacePreviewContent, upload),
      [file],
      { fileId: "screen-1", point: { x: 20, y: 30 } },
    );

    await vi.waitFor(() => expect(applyLocalContentUpdate).toHaveBeenCalled());
    expect(previews[0]).toMatch(/width:\s*17px/);
    expect(previews[0]).toMatch(/height:\s*9px/);
    expect(applyLocalContentUpdate.mock.calls[0]?.[0]).toMatch(/width:\s*17px/);
    expect(applyLocalContentUpdate.mock.calls[0]?.[0]).toMatch(/height:\s*9px/);
  });

  it("removes the local preview when the upload returns no URL", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:failed");
    const applyLocalContentUpdate = vi.fn();
    const upload = vi.fn(async () => "");
    const replacePreviewContent = vi.fn();

    runPastedImageFiles(
      args(applyLocalContentUpdate, replacePreviewContent, upload),
      [file],
      { fileId: "screen-1", point: { x: 0, y: 0 } },
    );
    await vi.waitFor(() =>
      expect(replacePreviewContent).toHaveBeenCalledTimes(2),
    );

    expect(applyLocalContentUpdate).not.toHaveBeenCalled();
    expect(replacePreviewContent.mock.calls[1]?.[0]).not.toContain(
      "blob:failed",
    );
  });

  it("commits the hosted URL when the live preview is not in durable content", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:live");
    let resolveUpload!: (url: string) => void;
    const upload = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveUpload = resolve;
        }),
    );
    const replacePreviewContent = vi.fn();
    const applyLocalContentUpdate = vi.fn();

    runPastedImageFiles(
      args(
        applyLocalContentUpdate,
        replacePreviewContent,
        upload,
        () => "<main></main>",
      ),
      [file],
      { fileId: "screen-1", point: { x: 0, y: 0 } },
    );

    await vi.waitFor(() => expect(upload).toHaveBeenCalled());
    resolveUpload("https://cdn.example/live.png");
    await vi.waitFor(() => expect(applyLocalContentUpdate).toHaveBeenCalled());

    expect(applyLocalContentUpdate.mock.calls[0]?.[0]).toContain(
      "https://cdn.example/live.png",
    );
  });

  it("does not persist a pending paste after redo removes it from history", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:redo-deleted");
    const applyLocalContentUpdate = vi.fn();
    let resolveUpload!: (url: string) => void;
    const upload = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveUpload = resolve;
        }),
    );
    let previewContent: string | null = null;
    const pendingByScreen = new Map<string, Map<string, boolean>>();
    const registerPendingPastedMedia = (screenId: string, nodeId: string) => {
      let pending = pendingByScreen.get(screenId);
      if (!pending) {
        pending = new Map();
        pendingByScreen.set(screenId, pending);
      }
      pending.set(nodeId, false);
    };
    const replacePreviewContent = vi.fn((content: string) => {
      previewContent = content;
      return "applied" as const;
    });
    const clearPendingPastedMedia = vi.fn(
      (screenId: string, nodeId: string) => {
        const pending = pendingByScreen.get(screenId);
        pending?.delete(nodeId);
        if (pending?.size === 0) pendingByScreen.delete(screenId);
      },
    );
    const pasteArgs = args(
      applyLocalContentUpdate,
      replacePreviewContent,
      upload,
      () => "<main></main>",
    );
    pasteArgs.registerPendingPastedMedia = registerPendingPastedMedia;
    pasteArgs.isPendingPastedMediaCancelled = (screenId, nodeId) =>
      pendingByScreen.get(screenId)?.get(nodeId) === true;
    pasteArgs.clearPendingPastedMedia = clearPendingPastedMedia;

    runPastedImageFiles(pasteArgs, [file], {
      fileId: "screen-1",
      point: { x: 0, y: 0 },
    });

    await vi.waitFor(() => expect(upload).toHaveBeenCalledWith(file));
    await vi.waitFor(() =>
      expect(replacePreviewContent).toHaveBeenCalledOnce(),
    );
    expect(previewContent).toContain("blob:redo-deleted");
    const pastedImageId = new DOMParser()
      .parseFromString(previewContent ?? "", "text/html")
      .querySelector<HTMLImageElement>('img[src="blob:redo-deleted"]')
      ?.dataset.agentNativeNodeId;
    expect(pastedImageId).toBeTruthy();

    const ydoc = new Y.Doc();
    const ytext = ydoc.getText("content");
    ytext.insert(0, previewContent ?? "");
    const undoManager = new Y.UndoManager(ytext, {
      trackedOrigins: new Set([LOCAL_EDIT_ORIGIN]),
    });
    writeCollabText(ydoc, ytext, "<main></main>", LOCAL_EDIT_ORIGIN);
    undoManager.stopCapturing();
    undoManager.undo();

    const cancelPendingPastedMediaForHistoryReplay = (
      screenId: string,
      _previousContent: string,
      replayedContent: string,
    ) =>
      cancelPendingPastedMediaAbsentFromContent(
        pendingByScreen,
        screenId,
        replayedContent,
      );
    runYjsRedo(
      ydoc,
      undoManager,
      cancelPendingPastedMediaForHistoryReplay,
      replacePreviewContent,
    );
    const cancelledBeforeUpload =
      pendingByScreen.get("screen-1")?.get(pastedImageId!) === true;
    resolveUpload("https://cdn.example/redo-deleted.png");
    await vi.waitFor(() => expect(clearPendingPastedMedia).toHaveBeenCalled());

    expect(cancelledBeforeUpload).toBe(true);
    expect(applyLocalContentUpdate).not.toHaveBeenCalled();
    expect(previewContent).not.toContain(pastedImageId);
    undoManager.destroy();
    ydoc.destroy();
  });

  it("does not persist a pending paste after unrelated history replay", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:undo-unrelated");
    const applyLocalContentUpdate = vi.fn();
    let resolveUpload!: (url: string) => void;
    const upload = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveUpload = resolve;
        }),
    );
    let previewContent: string | null = null;
    const pendingByScreen = new Map<string, Map<string, boolean>>();
    const registerPendingPastedMedia = (screenId: string, nodeId: string) => {
      let pending = pendingByScreen.get(screenId);
      if (!pending) {
        pending = new Map();
        pendingByScreen.set(screenId, pending);
      }
      pending.set(nodeId, false);
    };
    const replacePreviewContent = vi.fn((content: string) => {
      previewContent = content;
    });
    const clearPendingPastedMedia = vi.fn(
      (screenId: string, nodeId: string) => {
        const pending = pendingByScreen.get(screenId);
        pending?.delete(nodeId);
        if (pending?.size === 0) pendingByScreen.delete(screenId);
      },
    );
    const pasteArgs = args(
      applyLocalContentUpdate,
      replacePreviewContent,
      upload,
      () => "<main></main>",
    );
    pasteArgs.registerPendingPastedMedia = registerPendingPastedMedia;
    pasteArgs.isPendingPastedMediaCancelled = (screenId, nodeId) =>
      pendingByScreen.get(screenId)?.get(nodeId) === true;
    pasteArgs.clearPendingPastedMedia = clearPendingPastedMedia;

    runPastedImageFiles(pasteArgs, [file], {
      fileId: "screen-1",
      point: { x: 0, y: 0 },
    });
    await vi.waitFor(() => expect(upload).toHaveBeenCalledWith(file));
    await vi.waitFor(() =>
      expect(replacePreviewContent).toHaveBeenCalledOnce(),
    );
    const pastedImageId = new DOMParser()
      .parseFromString(previewContent ?? "", "text/html")
      .querySelector<HTMLImageElement>('img[src="blob:undo-unrelated"]')
      ?.dataset.agentNativeNodeId;
    expect(pastedImageId).toBeTruthy();

    cancelPendingPastedMediaAbsentFromContent(
      pendingByScreen,
      "screen-1",
      "<main>unrelated undo result</main>",
    );
    const cancelledBeforeUpload =
      pendingByScreen.get("screen-1")?.get(pastedImageId!) === true;
    replacePreviewContent("<main>unrelated undo result</main>");
    resolveUpload("https://cdn.example/undo-unrelated.png");
    await vi.waitFor(() => expect(clearPendingPastedMedia).toHaveBeenCalled());

    expect(cancelledBeforeUpload).toBe(true);
    expect(applyLocalContentUpdate).not.toHaveBeenCalled();
    expect(previewContent).not.toContain(pastedImageId);
  });

  it("keeps unrelated undo content visible when a pending upload rejects", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:undo-upload-error");
    const revokeObjectURL = vi.spyOn(URL, "revokeObjectURL");
    const replayedContent = "<main>unrelated undo result</main>";
    const applyLocalContentUpdate = vi.fn();
    let rejectUpload!: (error: Error) => void;
    const upload = vi.fn(
      () =>
        new Promise<string>((_resolve, reject) => {
          rejectUpload = reject;
        }),
    );
    let previewContent: string | null = null;
    const previews: string[] = [];
    const pendingByScreen = new Map<string, Map<string, boolean>>();
    const replacePreviewContent = vi.fn((content: string) => {
      previews.push(content);
      previewContent = content;
    });
    const clearPendingPastedMedia = vi.fn(
      (screenId: string, nodeId: string) => {
        const pending = pendingByScreen.get(screenId);
        pending?.delete(nodeId);
        if (pending?.size === 0) pendingByScreen.delete(screenId);
      },
    );
    const pasteArgs = args(
      applyLocalContentUpdate,
      replacePreviewContent,
      upload,
      () => replayedContent,
    );
    pasteArgs.registerPendingPastedMedia = (screenId, nodeId) => {
      let pending = pendingByScreen.get(screenId);
      if (!pending) {
        pending = new Map();
        pendingByScreen.set(screenId, pending);
      }
      pending.set(nodeId, false);
    };
    pasteArgs.isPendingPastedMediaCancelled = (screenId, nodeId) =>
      pendingByScreen.get(screenId)?.get(nodeId) === true;
    pasteArgs.clearPendingPastedMedia = clearPendingPastedMedia;

    runPastedImageFiles(pasteArgs, [file], {
      fileId: "screen-1",
      point: { x: 0, y: 0 },
    });
    await vi.waitFor(() => expect(upload).toHaveBeenCalledWith(file));
    const pastedImageId = new DOMParser()
      .parseFromString(previewContent ?? "", "text/html")
      .querySelector<HTMLImageElement>('img[src="blob:undo-upload-error"]')
      ?.dataset.agentNativeNodeId;
    expect(pastedImageId).toBeTruthy();

    cancelPendingPastedMediaAbsentFromContent(
      pendingByScreen,
      "screen-1",
      replayedContent,
    );
    expect(pendingByScreen.get("screen-1")?.get(pastedImageId!)).toBe(true);
    replacePreviewContent(replayedContent);
    rejectUpload(new Error("upload failed"));
    await vi.waitFor(() => expect(clearPendingPastedMedia).toHaveBeenCalled());

    expect(previews).toEqual([
      expect.stringContaining("blob:undo-upload-error"),
      replayedContent,
      replayedContent,
    ]);
    expect(applyLocalContentUpdate).not.toHaveBeenCalled();
    expect(pendingByScreen.has("screen-1")).toBe(false);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:undo-upload-error");
  });

  it("does not reinsert a deleted pending image after switching screens", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:switched-delete");
    const revokeObjectURL = vi.spyOn(URL, "revokeObjectURL");
    const applyLocalContentUpdate = vi.fn();
    const replacePreviewContent = vi.fn();
    let resolveUpload!: (url: string) => void;
    const upload = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveUpload = resolve;
        }),
    );
    const activeFileIdRef = { current: "screen-1" };
    let cancelled = false;
    const clearPendingPastedMedia = vi.fn();
    const pasteArgs = args(
      applyLocalContentUpdate,
      replacePreviewContent,
      upload,
    );
    pasteArgs.activeFileIdRef = activeFileIdRef;
    pasteArgs.registerPendingPastedMedia = vi.fn();
    pasteArgs.isPendingPastedMediaCancelled = () => cancelled;
    pasteArgs.clearPendingPastedMedia = clearPendingPastedMedia;

    expect(
      runPastedImageFiles(pasteArgs, [file], {
        fileId: "screen-1",
        point: { x: 40, y: 60 },
      }),
    ).toBe(true);
    await vi.waitFor(() =>
      expect(replacePreviewContent).toHaveBeenCalledOnce(),
    );
    await vi.waitFor(() => expect(upload).toHaveBeenCalledWith(file));

    cancelled = true;
    activeFileIdRef.current = "screen-2";
    resolveUpload("https://cdn.example/deleted-after-switch.png");
    await vi.waitFor(() =>
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:switched-delete"),
    );

    expect(applyLocalContentUpdate).not.toHaveBeenCalled();
    expect(replacePreviewContent).toHaveBeenCalledOnce();
    expect(clearPendingPastedMedia).toHaveBeenCalledWith(
      "screen-1",
      expect.any(String),
    );
  });

  it("keeps a pending paste when switching away and back rebuilds its preview", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:screen-switch-back");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    let resolveUpload!: (url: string) => void;
    const upload = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveUpload = resolve;
        }),
    );
    const applyLocalContentUpdate = vi.fn();
    let previewContent: string | null = null;
    const replacePreviewContent = vi.fn((content: string) => {
      previewContent = content;
    });
    const activeFileIdRef = ref<string | null | undefined>("screen-1");
    const pasteArgs = args(
      applyLocalContentUpdate,
      replacePreviewContent,
      upload,
      () => "<main></main>",
    );
    pasteArgs.activeFileIdRef = activeFileIdRef;

    runPastedImageFiles(pasteArgs, [file], {
      fileId: "screen-1",
      point: { x: 40, y: 60 },
    });
    await vi.waitFor(() => expect(upload).toHaveBeenCalledWith(file));
    await vi.waitFor(() => expect(previewContent).toContain("blob:"));

    activeFileIdRef.current = "screen-2";
    await Promise.resolve();
    activeFileIdRef.current = "screen-1";
    previewContent = "<main></main>";
    resolveUpload("https://cdn.example/screen-switch-back.png");

    await vi.waitFor(() => expect(applyLocalContentUpdate).toHaveBeenCalled());
    expect(applyLocalContentUpdate.mock.calls[0]?.[0]).toContain(
      "https://cdn.example/screen-switch-back.png",
    );
  });

  it("inserts video at its intrinsic size and replaces the blob URL", async () => {
    const createObjectURL = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:preview-video");
    const revokeObjectURL = vi.spyOn(URL, "revokeObjectURL");
    const nativeCreateElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tagName) => {
      const element = nativeCreateElement(tagName);
      if (tagName.toLowerCase() === "video") {
        Object.defineProperty(element, "videoWidth", { value: 640 });
        Object.defineProperty(element, "videoHeight", { value: 360 });
        (element as unknown as HTMLVideoElement).load = () => {
          queueMicrotask(() =>
            element.dispatchEvent(new Event("loadedmetadata")),
          );
        };
      }
      return element;
    });
    const videoFile = new File(["video"], "prototype.mp4", {
      type: "video/mp4",
    });
    let currentContent = "<main></main>";
    const replacePreviewContent = vi.fn((content: string) => {
      currentContent = content;
    });
    const applyLocalContentUpdate = vi.fn((content: string) => {
      currentContent = content;
    });

    runPastedImageFiles(
      args(
        applyLocalContentUpdate,
        replacePreviewContent,
        vi.fn(async () => "https://cdn.example/prototype.mp4"),
        () => currentContent,
      ),
      [videoFile],
      { fileId: "screen-1", point: { x: 15, y: 25 } },
    );

    await vi.waitFor(() =>
      expect(applyLocalContentUpdate).toHaveBeenCalledOnce(),
    );
    expect(createObjectURL).toHaveBeenCalledWith(videoFile);
    expect(replacePreviewContent.mock.calls[0]?.[0]).toContain(
      '<video src="blob:preview-video"',
    );
    expect(currentContent).toContain('src="https://cdn.example/prototype.mp4"');
    expect(currentContent).toMatch(/width:\s*640px/);
    expect(currentContent).toMatch(/height:\s*360px/);
    expect(currentContent).not.toContain("blob:preview-video");
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:preview-video");
  });
});

describe("runPastedImageFiles durable base", () => {
  beforeEach(() => {
    vi.stubGlobal("Image", DecodedImage);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("does not write a stale live preview back over a later reparent", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:stale");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const durable =
      '<main><div data-agent-native-node-id="board-frame"><div data-agent-native-node-id="icon"></div></div></main>';
    const stalePreview =
      '<main><div data-agent-native-node-id="board-frame"></div><div data-agent-native-node-id="icon"></div></main>';
    let preview = stalePreview;
    const applyLocalContentUpdate = vi.fn();

    runPastedImageFiles(
      args(
        applyLocalContentUpdate,
        (content: string) => {
          preview = content;
        },
        async () => "https://cdn.example/photo.png",
        () => durable,
      ),
      [file],
      { fileId: "screen-1", point: { x: 0, y: 0 } },
    );

    await vi.waitFor(() => expect(applyLocalContentUpdate).toHaveBeenCalled());
    const written = new DOMParser().parseFromString(
      applyLocalContentUpdate.mock.calls[0]![0] as string,
      "text/html",
    );
    expect(
      written.querySelector('[data-agent-native-node-id="icon"]')!.parentElement
        ?.dataset.agentNativeNodeId,
    ).toBe("board-frame");
    expect(written.querySelector("img")?.getAttribute("src")).toBe(
      "https://cdn.example/photo.png",
    );
  });

  it.each([
    ["succeeds", "https://cdn.example/late.png"],
    ["returns no URL", ""],
  ])("keeps edits made while the upload %s", async (_outcome, url) => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:late");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    let durable = '<main><div data-agent-native-node-id="box">old</div></main>';
    let preview: string | null = null;
    let resolveUpload!: (url: string) => void;
    const upload = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveUpload = resolve;
        }),
    );
    const applyLocalContentUpdate = vi.fn((content: string) => {
      durable = content;
      preview = content;
    });
    const pasteArgs = args(
      applyLocalContentUpdate,
      (content: string) => {
        preview = content;
      },
      upload,
      () => durable,
    );
    pasteArgs.clearPendingPastedMedia = vi.fn();

    runPastedImageFiles(pasteArgs, [file], {
      fileId: "screen-1",
      point: { x: 0, y: 0 },
    });
    await vi.waitFor(() => expect(upload).toHaveBeenCalledOnce());

    durable = durable.replace("old", "edited");
    resolveUpload(url);
    await vi.waitFor(() =>
      expect(pasteArgs.clearPendingPastedMedia).toHaveBeenCalled(),
    );

    expect(durable).toContain("edited");
    expect(durable.includes("cdn.example/late.png")).toBe(url !== "");
    expect(preview).toContain("edited");
  });

  it("writes to the target screen without previewing it after an active screen switch", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:screen-switch");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const screenOne = '<main data-screen="one"></main>';
    const screenTwo = '<main data-screen="two"></main>';
    let activeFileId = "screen-1";
    let resolveUpload: (url: string) => void = () => {};
    const upload = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveUpload = resolve;
        }),
    );
    const activeFileIdRef = ref<string | null | undefined>(activeFileId);
    const applyLocalContentUpdate = vi.fn();
    const applyFileContentUpdate = vi.fn();
    const getFreshActiveContent = vi.fn(() =>
      activeFileId === "screen-1" ? screenOne : screenTwo,
    );
    const pasteArgs = args(
      applyLocalContentUpdate,
      vi.fn(),
      upload,
      getFreshActiveContent,
    );
    pasteArgs.activeFileIdRef = activeFileIdRef;
    pasteArgs.applyFileContentUpdate = applyFileContentUpdate;
    pasteArgs.getScreenContent = (screenId) =>
      screenId === "screen-1" ? screenOne : screenTwo;

    runPastedImageFiles(pasteArgs, [file], {
      fileId: "screen-1",
      point: { x: 0, y: 0 },
    });
    await vi.waitFor(() => expect(upload).toHaveBeenCalledOnce());

    activeFileId = "screen-2";
    activeFileIdRef.current = activeFileId;
    resolveUpload("https://cdn.example/screen-switch.png");

    await vi.waitFor(() =>
      expect(applyFileContentUpdate).toHaveBeenCalledOnce(),
    );
    expect(applyLocalContentUpdate).not.toHaveBeenCalled();
    expect(applyFileContentUpdate).toHaveBeenCalledWith(
      "screen-1",
      expect.stringContaining('data-screen="one"'),
      expect.objectContaining({ skipPreview: true }),
    );
    expect(getFreshActiveContent).toHaveBeenCalledOnce();
  });

  it("refreshes the preview when an explicit inactive target becomes active", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:inactive-target");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const screenOne = '<main data-screen="one"></main>';
    const screenTwo = '<main data-screen="two"></main>';
    let activeFileId = "screen-1";
    let resolveUpload: (url: string) => void = () => {};
    const upload = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveUpload = resolve;
        }),
    );
    const activeFileIdRef = ref<string | null | undefined>(activeFileId);
    const applyLocalContentUpdate = vi.fn();
    const applyFileContentUpdate = vi.fn();
    const getFreshActiveContent = vi.fn(() => screenOne);
    const replacePreviewContent = vi.fn();
    const pasteArgs = args(
      applyLocalContentUpdate,
      replacePreviewContent,
      upload,
      getFreshActiveContent,
    );
    pasteArgs.activeFileIdRef = activeFileIdRef;
    pasteArgs.applyFileContentUpdate = applyFileContentUpdate;
    pasteArgs.getScreenContent = (screenId) =>
      screenId === "screen-1" ? screenOne : screenTwo;

    runPastedImageFiles(pasteArgs, [file], {
      fileId: "screen-2",
      point: { x: 0, y: 0 },
    });
    await vi.waitFor(() => expect(upload).toHaveBeenCalledOnce());

    activeFileId = "screen-2";
    activeFileIdRef.current = activeFileId;
    resolveUpload("https://cdn.example/inactive-target.png");

    await vi.waitFor(() =>
      expect(applyFileContentUpdate).toHaveBeenCalledOnce(),
    );
    expect(applyFileContentUpdate).toHaveBeenCalledWith(
      "screen-2",
      expect.stringContaining('data-screen="two"'),
      expect.objectContaining({ skipPreview: false }),
    );
    expect(applyLocalContentUpdate).not.toHaveBeenCalled();
    expect(getFreshActiveContent).not.toHaveBeenCalled();
    expect(replacePreviewContent).not.toHaveBeenCalled();
  });
});

describe("runPastedImageFiles placement", () => {
  beforeEach(() => {
    vi.stubGlobal("Image", DecodedImage);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("pastes an image at its natural size, centred on the target point", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:sized");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const previews: string[] = [];

    runPastedImageFiles(
      args(
        vi.fn(),
        (content: string) => previews.push(content),
        () => new Promise<string>(() => {}),
      ),
      [file],
      { fileId: "screen-1", point: { x: 960, y: 540 } },
    );

    await vi.waitFor(() => expect(previews).toHaveLength(1));
    const image = new DOMParser()
      .parseFromString(previews[0]!, "text/html")
      .querySelector<HTMLImageElement>("img")!;
    expect(image.style.width).toBe("132px");
    expect(image.style.height).toBe("80px");
    expect(image.style.left).toBe("894px");
    expect(image.style.top).toBe("500px");
  });

  it("fans out files dropped together and cascades repeated screen pastes", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:sized");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const applyLocalContentUpdate = vi.fn();
    const pasteArgs = args(
      applyLocalContentUpdate,
      vi.fn(),
      async () => "https://cdn.example/photo.png",
    );
    const leftOf = (call: number) =>
      new DOMParser()
        .parseFromString(
          applyLocalContentUpdate.mock.calls[call]?.[0] as string,
          "text/html",
        )
        .querySelector<HTMLImageElement>("img")?.style.left;

    runPastedImageFiles(pasteArgs, [file, file], {
      fileId: "screen-1",
      point: { x: 960, y: 540 },
    });
    await vi.waitFor(() =>
      expect(applyLocalContentUpdate).toHaveBeenCalledTimes(2),
    );
    expect([leftOf(0), leftOf(1)]).toEqual(["894px", "910px"]);

    for (let paste = 0; paste < 2; paste += 1) {
      runPastedImageFiles(pasteArgs, [file], {
        fileId: "screen-1",
        point: { x: 960, y: 540 },
        cascade: true,
      });
      await vi.waitFor(() =>
        expect(applyLocalContentUpdate).toHaveBeenCalledTimes(3 + paste),
      );
    }
    expect([leftOf(2), leftOf(3)]).toEqual(["894px", "910px"]);
  });

  it("pastes an SVG file as vector layers without uploading it", async () => {
    const upload = vi.fn(async () => "https://cdn.example/unused.png");
    const applyLocalContentUpdate = vi.fn();
    const svg = new File(
      ['<svg width="118" height="24"><path d="M0 0H10V10Z"/></svg>'],
      "builderLogo.svg",
      { type: "image/svg+xml" },
    );

    runPastedImageFiles(args(applyLocalContentUpdate, vi.fn(), upload), [svg], {
      fileId: "screen-1",
      point: { x: 960, y: 540 },
    });

    await vi.waitFor(() => expect(applyLocalContentUpdate).toHaveBeenCalled());
    const frame = new DOMParser()
      .parseFromString(
        applyLocalContentUpdate.mock.calls[0]![0] as string,
        "text/html",
      )
      .querySelector<HTMLElement>('[data-an-primitive="frame"]')!;
    expect(frame.dataset.agentNativeLayerName).toBe("builderLogo");
    expect(frame.style.left).toBe("901px");
    expect(frame.style.top).toBe("528px");
    expect(upload).not.toHaveBeenCalled();
  });
});

describe("pngDensityScale", () => {
  const png = (chunks: Array<[string, number[]]>) => {
    const bytes = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    for (const [type, data] of chunks) {
      const length = data.length;
      bytes.push(
        length >>> 24,
        (length >>> 16) & 255,
        (length >>> 8) & 255,
        length & 255,
      );
      bytes.push(
        ...Array.from(type, (char) => char.charCodeAt(0)),
        ...data,
        0,
        0,
        0,
        0,
      );
    }
    return new Uint8Array(bytes);
  };
  const phys = (pixelsPerMetre: number) => {
    const b = [
      pixelsPerMetre >>> 24,
      (pixelsPerMetre >>> 16) & 255,
      (pixelsPerMetre >>> 8) & 255,
      pixelsPerMetre & 255,
    ];
    return [...b, ...b, 1];
  };

  it("halves a 144-dpi export", () => {
    expect(
      pngDensityScale(
        png([
          ["IHDR", Array(13).fill(0)],
          ["pHYs", phys(5669)],
          ["IDAT", [0]],
        ]),
      ),
    ).toBe(2);
  });

  it("keeps 72-dpi and density-less images at one image pixel per CSS pixel", () => {
    expect(
      pngDensityScale(
        png([
          ["pHYs", phys(2835)],
          ["IDAT", [0]],
        ]),
      ),
    ).toBe(1);
    expect(
      pngDensityScale(
        png([
          ["IHDR", Array(13).fill(0)],
          ["IDAT", [0]],
        ]),
      ),
    ).toBe(1);
  });
});

describe("replacePastedMediaSource", () => {
  it("changes only the image source for the inserted node", () => {
    const content =
      '<main><img data-agent-native-node-id="image-1" src="blob:preview" /></main>';

    const replaced = replacePastedMediaSource(
      content,
      "image-1",
      "https://cdn.example/image.png",
    );

    expect(replaced).toContain('src="https://cdn.example/image.png"');
    expect(replaced).not.toContain("blob:preview");
  });

  it("changes or removes only the video with the matching node id", () => {
    const content =
      '<main><video data-agent-native-node-id="video-1" src="blob:one"></video><video data-agent-native-node-id="video-2" src="blob:two"></video></main>';

    const replaced = replacePastedMediaSource(
      content,
      "video-1",
      "https://cdn.example/video.mp4",
    );
    expect(replaced).toContain('src="https://cdn.example/video.mp4"');
    expect(replaced).toContain('src="blob:two"');

    const removed = replacePastedMediaSource(replaced, "video-2", null);
    expect(removed).toContain('src="https://cdn.example/video.mp4"');
    expect(removed).not.toContain('src="blob:two"');
  });
});

describe("overview paste placement", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("maps the viewport center through overview pan and zoom before targeting a Screen", async () => {
    class MatrixStub {
      a: number;
      e: number;
      f: number;

      constructor(transform?: string) {
        const values = /^matrix\(([^)]+)\)$/
          .exec(transform ?? "")?.[1]
          ?.split(/\s*,\s*/)
          .map(Number) ?? [1, 0, 0, 1, 0, 0];
        this.a = values[0] ?? 1;
        this.e = values[4] ?? 0;
        this.f = values[5] ?? 0;
      }
    }
    vi.stubGlobal("DOMMatrixReadOnly", MatrixStub);
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async () => ({ width: 160, height: 90, close: vi.fn() })),
    );
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:overview-paste");

    const container = document.createElement("div");
    const world = document.createElement("div");
    world.setAttribute("data-multi-screen-canvas-world", "");
    world.style.transform = "matrix(2, 0, 0, 2, -680, -480)";
    container.append(world);
    vi.spyOn(container, "getBoundingClientRect").mockReturnValue({
      left: 50,
      top: 70,
      right: 850,
      bottom: 670,
      width: 800,
      height: 600,
      x: 50,
      y: 70,
      toJSON: () => ({}),
    } as DOMRect);
    document.body.append(container);

    expect(getOverviewCanvasCenter(container)).toEqual({ x: 300, y: 150 });

    world.style.transform = "matrix(0.5, 0, 0, 0.5, 120, 40)";
    expect(getOverviewCanvasCenter(container)).toEqual({ x: 320, y: 280 });
    world.style.transform = "matrix(2, 0, 0, 2, -680, -480)";

    const applyLocalContentUpdate = vi.fn();
    const selectInsertedLayers = vi.fn();
    const pasteArgs = args(
      applyLocalContentUpdate,
      vi.fn(),
      vi.fn(async () => "https://cdn.example/photo.png"),
    );
    pasteArgs.canvasContainerRef = ref(container);
    pasteArgs.boardFileId = "board-1";
    pasteArgs.viewModeRef = ref("overview");
    pasteArgs.overviewScreens = [
      {
        id: "origin",
        filename: "origin.html",
        content: "<main></main>",
        updatedAt: "",
        heightPinned: false,
        width: 1000,
        height: 1000,
      },
      {
        id: "screen-1",
        filename: "screen.html",
        content: "<main></main>",
        updatedAt: "",
        heightPinned: false,
        width: 1000,
        height: 1000,
      },
    ];
    pasteArgs.canvasFrameGeometryById = {
      origin: { x: 0, y: 0, width: 1000, height: 1000 },
      "screen-1": { x: 200, y: 50, width: 1000, height: 1000 },
    };
    pasteArgs.selectInsertedLayers = selectInsertedLayers;
    pasteArgs.getScreenContent = () => "<main></main>";
    pasteArgs.overviewSelectedScreenIds = ["screen-1"];

    expect(runPastedImageFiles(pasteArgs, [file])).toBe(true);
    await vi.waitFor(() => expect(applyLocalContentUpdate).toHaveBeenCalled());

    const insertedContent = applyLocalContentUpdate.mock.calls[0]?.[0];
    const insertedImage = new DOMParser()
      .parseFromString(insertedContent ?? "", "text/html")
      .querySelector<HTMLImageElement>('img[alt="photo.png"]');
    expect(selectInsertedLayers).toHaveBeenCalledWith(
      "screen-1",
      expect.any(String),
      expect.any(Array),
    );
    expect(insertedImage?.style.left).toBe("420px");
    expect(insertedImage?.style.top).toBe("455px");
  });
});
