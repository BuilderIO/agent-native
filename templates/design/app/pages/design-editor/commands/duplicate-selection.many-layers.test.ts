// @vitest-environment happy-dom

import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import {
  buildCodeLayerProjection,
  buildCodeLayerTree,
} from "@shared/code-layer";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { SelectedCanvasLayerSnapshot } from "@/pages/design-editor/command-types";
import type { ApplyFileContentUpdateResult } from "@/pages/design-editor/commands/apply-file-content-update";
import type { ContentHistoryEntry } from "@/pages/design-editor/history";
import { prepareCanonicalSourceContent } from "@/pages/design-editor/source-publication";
import type { DesignFile } from "@/pages/design-editor/types";

import {
  runDuplicateSelection,
  type DuplicateSelectionArgs,
} from "./duplicate-selection";

function screen(id: string, count: number): DesignFile {
  const shapes = Array.from(
    { length: count },
    (_, index) =>
      `<div id="shape" data-agent-native-node-id="${id}-${index}" style="position:absolute;left:${index}px;top:0px">${index}</div>`,
  ).join("");
  return {
    id,
    filename: `${id}.html`,
    fileType: "html",
    content: `<!DOCTYPE html><html><head></head><body>${shapes}</body></html>`,
    createdAt: "",
    updatedAt: "",
  };
}

function snapshotsOf(file: DesignFile): SelectedCanvasLayerSnapshot[] {
  const projection = buildCodeLayerProjection(file.content, {
    source: { kind: "design-file", fileId: file.id },
  });
  const tree = buildCodeLayerTree(projection);
  return projection.nodes.flatMap((node) => {
    const rootNodeId = node.dataAttributes["data-agent-native-node-id"];
    return rootNodeId && node.source
      ? [
          {
            html: file.content.slice(node.source.start, node.source.end),
            rootNodeId,
            sourceFileId: file.id,
            node,
            sourceIndex: node.source.start,
            tree,
          },
        ]
      : [];
  });
}

function duplicate(
  files: DesignFile[],
  options: Partial<DuplicateSelectionArgs> & {
    refuse?: string;
    snapshots?: SelectedCanvasLayerSnapshot[];
  } = {},
) {
  const { refuse, snapshots, ...overrides } = options;
  const contents = new Map(files.map((file) => [file.id, file.content]));
  const setSelectedLayerIdsState = vi.fn();
  const applyFileContentUpdate = vi.fn<
    DuplicateSelectionArgs["applyFileContentUpdate"]
  >((fileId, next): ApplyFileContentUpdateResult => {
    if (fileId === refuse) return { status: "refused" };
    const publication = prepareCanonicalSourceContent(next, {
      fileId,
      fileType: "html",
    });
    contents.set(fileId, publication.content);
    return {
      status: "accepted",
      content: publication.content,
      nodeIdMap: publication.nodeIdMap,
    };
  });
  const applyLocalContentUpdate = vi.fn();
  runDuplicateSelection({
    activeFile: files[0],
    designId: "design",
    applyFileContentUpdate,
    applyLocalContentUpdate,
    canEditDesign: true,
    files,
    getFreshActiveContent: () => contents.get(files[0]?.id ?? "") ?? "",
    getScreenContent: (id) => contents.get(id) ?? "",
    getSelectedLayerSnapshots: () => snapshots ?? files.flatMap(snapshotsOf),
    handleDuplicateScreen: vi.fn(),
    lastDuplicateTransformRef: { current: null },
    overviewSelectedScreenIds: [],
    selectedCanvasSelector: "",
    selectedElement: null,
    selectedLayerIdsState: [],
    setOverviewSelectedScreenIds: vi.fn(),
    setSelectedElement: vi.fn(),
    setSelectedLayerIdsState,
    t: (key) => key,
    undoManagerRef: { current: null },
    viewModeRef: { current: "overview" },
    ...overrides,
  });
  return {
    applyFileContentUpdate,
    applyLocalContentUpdate,
    contents,
    setSelectedLayerIdsState,
  };
}

function shapesIn(content: string | undefined) {
  const doc = new DOMParser().parseFromString(content ?? "", "text/html");
  return Array.from(doc.querySelectorAll("body > div"));
}

function fullPageParses(count: number): number {
  const parse = vi.spyOn(DOMParser.prototype, "parseFromString");
  duplicate([screen("one", count)]);
  const pages = parse.mock.calls.filter(([html]) =>
    String(html).includes("<body"),
  ).length;
  parse.mockRestore();
  return pages;
}

describe("runDuplicateSelection with many layers", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("puts every copy after its original and selects the copies", () => {
    const { applyFileContentUpdate, contents, setSelectedLayerIdsState } =
      duplicate([screen("one", 40)]);

    const shapes = shapesIn(contents.get("one"));
    expect(shapes.map((shape) => shape.textContent)).toEqual(
      Array.from({ length: 40 }, (_, index) => [
        String(index),
        String(index),
      ]).flat(),
    );
    const nodeIds = shapes.map((shape) =>
      shape.getAttribute("data-agent-native-node-id"),
    );
    expect(new Set(nodeIds).size).toBe(80);
    expect(nodeIds.filter((_, index) => index % 2 === 0)).toEqual(
      Array.from({ length: 40 }, (_, index) => `one-${index}`),
    );
    expect(applyFileContentUpdate).toHaveBeenCalledOnce();
    expect(setSelectedLayerIdsState.mock.calls[0]?.[0]).toHaveLength(40);
  });

  it("gives every copy the next free authored id", () => {
    const { contents } = duplicate([screen("one", 12)]);
    const ids = shapesIn(contents.get("one")).map((shape) => shape.id);
    const copies = ids.filter((id) => id !== "shape");
    expect(new Set(copies)).toEqual(
      new Set(Array.from({ length: 12 }, (_, index) => `shape-${index + 2}`)),
    );
    expect(copies).toHaveLength(12);
  });

  it("reads the page a fixed number of times however many layers are selected", () => {
    expect(fullPageParses(60)).toBe(fullPageParses(3));
  });

  it("changes no screen and says so when one of them cannot take its copies", () => {
    const add = vi.spyOn(toast, "add");
    const files = [screen("one", 3), screen("two", 3)];
    const snapshots = files.flatMap(snapshotsOf);
    for (const snapshot of snapshots) {
      if (snapshot.rootNodeId === "two-0") {
        snapshot.html = `<div data-agent-native-component-ref="missing" data-agent-native-node-id="two-0"></div>`;
      }
    }
    const { applyFileContentUpdate, applyLocalContentUpdate, contents } =
      duplicate(files, { snapshots });

    expect(applyFileContentUpdate).not.toHaveBeenCalled();
    expect(applyLocalContentUpdate).not.toHaveBeenCalled();
    expect(contents.get("one")).toBe(files[0]?.content);
    expect(add).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        type: "error",
        title: "designEditor.toasts.duplicateElementFailed",
      }),
    );
  });

  it("puts earlier screens back and says so when a later one refuses the change", () => {
    const add = vi.spyOn(toast, "add");
    const recordContentHistoryEntry = vi.fn();
    const files = [screen("one", 3), screen("two", 3)];
    const { applyLocalContentUpdate, contents, setSelectedLayerIdsState } =
      duplicate(files, { refuse: "two", recordContentHistoryEntry });

    expect(shapesIn(contents.get("one"))).toHaveLength(3);
    expect(shapesIn(contents.get("two"))).toHaveLength(3);
    expect(applyLocalContentUpdate).not.toHaveBeenCalled();
    expect(recordContentHistoryEntry).not.toHaveBeenCalled();
    expect(setSelectedLayerIdsState).not.toHaveBeenCalled();
    expect(add).toHaveBeenCalledOnce();
  });

  it("records one undo step for a duplicate that spans several screens", () => {
    const entries: ContentHistoryEntry[] = [];
    const files = [screen("one", 3), screen("two", 2)];
    const { applyFileContentUpdate, contents } = duplicate(files, {
      recordContentHistoryEntry: (entry) => entries.push(entry),
    });

    expect(
      applyFileContentUpdate.mock.calls.map(
        ([, , options]) => options?.recordHistory,
      ),
    ).toEqual([false, false]);
    expect(entries).toEqual([
      {
        changes: files.map((file) => ({
          fileId: file.id,
          before: file.content,
          after: contents.get(file.id),
        })),
      },
    ]);
  });
});
