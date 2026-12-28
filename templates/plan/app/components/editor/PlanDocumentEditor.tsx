import {
  type BlockRegistry,
  type BlockDataChangeMeta,
} from "@agent-native/core/blocks/server";
import { generateTabId } from "@agent-native/core/client/agent-chat";
import {
  useCollaborativeDoc,
  isReconcileLeadClient,
  type UseCollaborativeDocResult,
} from "@agent-native/core/client/collab";
import { callAction } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { useOptionalBlockRegistry } from "@agent-native/toolkit/app/blocks";
import {
  applyDocSurgically,
  DragHandle,
  RICH_MARKDOWN_PROGRAMMATIC_TRANSACTION,
  RunId,
  SharedRichEditor,
  type DragHandleDropContext,
  type DragHandleOptions,
  type RichMarkdownCollabUser,
} from "@agent-native/toolkit/editor";
import { isNotionCompatibleBlockType } from "@shared/notion-compat";
import {
  createPlanBlockId,
  type PlanBlock,
  type PlanContent,
} from "@shared/plan-content";
import { blocksToProseJSON, proseJSONToBlocks } from "@shared/plan-doc";
import {
  adoptSnapshot,
  documentIsAheadOfSaved,
  hasUnknownStructuredData,
  knownBlocksById,
  normalizeBlocksValue,
  PlanBlockDataUnknownError,
} from "@shared/plan-doc-adoption";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { EditorView } from "@tiptap/pm/view";
import type { Editor } from "@tiptap/react";
import { prosemirrorToYDoc } from "@tiptap/y-tiptap";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { encodeStateAsUpdate } from "yjs";

import { Button } from "@/components/ui/button";

import { usePlanImageUpload } from "../../hooks/use-plan-image-upload";
import type { SavedPlanBlocks } from "../../lib/plan-block-save";
import { PlanBlockView } from "../plan/DocumentArea";
import {
  findPlanBlock,
  findPlanBlockRegionBlocks,
} from "../plan/plan-block-structure";
import { PlanImageNode } from "../plan/PlanImageNode";
import { PlanBlockNode, PlanBlockDataProvider } from "./PlanBlockNode";
import { buildPlanSlashCommands } from "./planSlashCommands";
import { usePlanUndoStack, type PlanUndoStack } from "./usePlanUndoStack";

const TAB_ID = generateTabId();

function planLegacyBlockSelfEdits(blockType: string): boolean {
  return blockType === "image";
}

const WRAPPER_CLASS = "plan-document-editor";
const NESTED_WRAPPER_CLASS = "plan-nested-document-editor";
const MAX_COLUMNS = 4;
const PlanSideDropContext = createContext<
  DragHandleOptions["handleDrop"] | null
>(null);

function isEditorFocused(): boolean {
  if (typeof document === "undefined") return false;
  const active = document.activeElement;
  if (!active) return false;
  return !!active.closest(".plan-document-editor-surface");
}

function isElementFocused(element: HTMLElement | null): boolean {
  if (typeof document === "undefined" || !element) return false;
  const active = document.activeElement;
  return !!active && element.contains(active);
}

function getMountedEditorView(editor: Editor): EditorView | null {
  try {
    const view = editor.view;
    void view.dom;
    return view;
  } catch {
    return null;
  }
}

function scheduleEditorViewCapture(callback: () => void): void {
  if (
    typeof window !== "undefined" &&
    typeof window.requestAnimationFrame === "function"
  ) {
    window.requestAnimationFrame(callback);
    return;
  }
  setTimeout(callback, 0);
}

function isTransferredPlanBlock(value: unknown): value is PlanBlock {
  return (
    !!value &&
    typeof value === "object" &&
    "id" in value &&
    typeof (value as { id?: unknown }).id === "string" &&
    "type" in value &&
    typeof (value as { type?: unknown }).type === "string" &&
    "data" in value
  );
}

type SideDropSide = Extract<
  DragHandleDropContext["placement"],
  "left" | "right"
>;

type NestedRegionInfo = {
  containerBlockId: string;
  regionId: string;
};

type ColumnSideDropRequest = {
  sourceBlock: PlanBlock;
  targetBlockId: string;
  side: SideDropSide;
  containerBlockId?: string;
  regionId?: string;
};

type NestedPlanRegions = {
  key: "tabs" | "columns";
  data: Record<string, unknown>;
  regions: unknown[];
};

function nestedPlanRegions(block: PlanBlock): NestedPlanRegions | null {
  if (block.type !== "tabs" && block.type !== "columns") return null;
  const data: unknown = block.data;
  if (!data || typeof data !== "object") return null;
  const record = data as Record<string, unknown>;
  const key = block.type === "tabs" ? "tabs" : "columns";
  return Array.isArray(record[key])
    ? { key, data: record, regions: record[key] as unknown[] }
    : null;
}

function withNestedPlanRegions(
  block: PlanBlock,
  nested: NestedPlanRegions,
  regions: unknown[],
): PlanBlock {
  return {
    ...block,
    data: { ...nested.data, [nested.key]: regions },
  } as PlanBlock;
}

function isNestedPlanRegion(
  value: unknown,
): value is Record<string, unknown> & { blocks: unknown[] } {
  return (
    value !== null &&
    typeof value === "object" &&
    "blocks" in value &&
    Array.isArray((value as { blocks?: unknown }).blocks)
  );
}

function clonePlanBlock(block: PlanBlock): PlanBlock {
  if (typeof structuredClone === "function") {
    return structuredClone(block) as PlanBlock;
  }
  return JSON.parse(JSON.stringify(block)) as PlanBlock;
}

function planBlockFromPmNode(
  node: ProseMirrorNode,
  previousBlocks: PlanBlock[],
): PlanBlock | null {
  const attrs = node.attrs as { blockId?: unknown } | undefined;
  const blockId = attrs?.blockId;
  if (typeof blockId === "string") {
    const existing = findBlockInTree(previousBlocks, blockId);
    if (existing) return existing;
  }

  const parsed = proseJSONToBlocks(
    { type: "doc", content: [node.toJSON()] },
    previousBlocks,
  );
  return parsed[0] ?? null;
}

function planBlockForPmPosition(
  doc: ProseMirrorNode,
  pos: number,
  node: ProseMirrorNode,
  blocks: PlanBlock[],
): PlanBlock | null {
  const blockId = (node.attrs as { blockId?: unknown } | undefined)?.blockId;
  if (typeof blockId === "string") {
    const existing = findBlockInTree(blocks, blockId);
    if (existing) return existing;
  }

  let runAtPos: string | undefined;
  let currentRunId: string | undefined;
  doc.forEach((child, offset) => {
    const childBlockId = (child.attrs as { blockId?: unknown } | undefined)
      ?.blockId;
    if (typeof childBlockId === "string") {
      currentRunId = undefined;
    } else {
      const childRunId = (child.attrs as { runId?: unknown } | undefined)
        ?.runId;
      if (typeof childRunId === "string") currentRunId = childRunId;
    }
    if (offset === pos) runAtPos = currentRunId;
  });
  if (typeof runAtPos === "string") {
    const existing = findBlockInTree(blocks, runAtPos);
    if (existing) return existing;
  }

  return planBlockFromPmNode(node, blocks);
}

function nestedRegionInfoForView(view: EditorView): NestedRegionInfo | null {
  const region = view.dom.closest<HTMLElement>(
    ".plan-nested-document-editor-region",
  );
  const containerBlockId = region?.dataset.containerBlockId;
  const regionId = region?.dataset.regionId;
  if (!containerBlockId || !regionId) return null;
  return { containerBlockId, regionId };
}

function findBlockInTree(
  blocks: PlanBlock[],
  blockId: string,
): PlanBlock | undefined {
  return findPlanBlock(blocks, blockId) ?? undefined;
}

function regionBlocksForInfo(
  blocks: PlanBlock[],
  info: NestedRegionInfo,
): PlanBlock[] | null {
  const container = findBlockInTree(blocks, info.containerBlockId);
  return findPlanBlockRegionBlocks(container, info.regionId);
}

function blocksForEditorView(
  blocks: PlanBlock[],
  view: EditorView,
): PlanBlock[] {
  const regionInfo = nestedRegionInfoForView(view);
  return regionInfo ? (regionBlocksForInfo(blocks, regionInfo) ?? []) : blocks;
}

function replaceEditorViewBlocks(
  view: EditorView,
  blocks: PlanBlock[],
  options: { addToHistory?: boolean } = {},
): void {
  try {
    const doc = view.state.schema.nodeFromJSON(blocksToProseJSON(blocks));
    const tr = view.state.tr.replaceWith(
      0,
      view.state.doc.content.size,
      doc.content,
    );
    if (!options.addToHistory) tr.setMeta("addToHistory", false);
    tr.setMeta(RICH_MARKDOWN_PROGRAMMATIC_TRANSACTION, true);
    view.dispatch(tr);
  } catch {
    // A stale editor view can disappear while React remounts nested regions.
  }
}

function removeBlockFromTree(
  blocks: PlanBlock[],
  blockId: string,
): { blocks: PlanBlock[]; removed: boolean } {
  let removed = false;
  const nextBlocks: PlanBlock[] = [];

  for (const value of blocks as unknown[]) {
    if (!isTransferredPlanBlock(value)) {
      nextBlocks.push(value as PlanBlock);
      continue;
    }
    const block = value;
    if (block.id === blockId) {
      removed = true;
      continue;
    }

    const nested = nestedPlanRegions(block);
    if (!nested) {
      nextBlocks.push(block);
      continue;
    }

    if (nested.key === "tabs") {
      let regionsChanged = false;
      const regions = nested.regions.map((region) => {
        if (!isNestedPlanRegion(region)) return region;
        const result = removeBlockFromTree(
          region.blocks as PlanBlock[],
          blockId,
        );
        if (result.removed) {
          removed = true;
          regionsChanged = true;
          return { ...region, blocks: result.blocks };
        }
        return region;
      });
      nextBlocks.push(
        regionsChanged ? withNestedPlanRegions(block, nested, regions) : block,
      );
      continue;
    }

    if (nested.key === "columns") {
      let regionsChanged = false;
      const regions = nested.regions.flatMap((region) => {
        if (!isNestedPlanRegion(region)) return [region];
        const result = removeBlockFromTree(
          region.blocks as PlanBlock[],
          blockId,
        );
        if (!result.removed) return [region];
        removed = true;
        regionsChanged = true;
        return result.blocks.length > 0
          ? [{ ...region, blocks: result.blocks }]
          : [];
      });

      if (!regionsChanged) {
        nextBlocks.push(block);
      } else if (regions.length > 0) {
        nextBlocks.push(withNestedPlanRegions(block, nested, regions));
      }
      continue;
    }
  }

  return { blocks: nextBlocks, removed };
}

function insertColumnInContainer(
  blocks: PlanBlock[],
  request: Required<
    Pick<ColumnSideDropRequest, "containerBlockId" | "regionId">
  > &
    ColumnSideDropRequest,
): { blocks: PlanBlock[]; changed: boolean } {
  let changed = false;

  const nextBlocks = blocks.map((value) => {
    if (!isTransferredPlanBlock(value)) return value as PlanBlock;
    const block = value;
    const nested = nestedPlanRegions(block);

    if (nested?.key === "columns" && block.id === request.containerBlockId) {
      if (nested.regions.length >= MAX_COLUMNS) return block;
      const regionIndex = nested.regions.findIndex(
        (region) =>
          region !== null &&
          typeof region === "object" &&
          "id" in region &&
          (region as { id?: unknown }).id === request.regionId,
      );
      if (regionIndex < 0) return block;
      const targetColumn = nested.regions[regionIndex];
      if (
        !isNestedPlanRegion(targetColumn) ||
        !targetColumn.blocks.some(
          (child) =>
            isTransferredPlanBlock(child) && child.id === request.targetBlockId,
        )
      ) {
        return block;
      }
      const insertIndex =
        request.side === "left" ? regionIndex : regionIndex + 1;
      const nextColumn = {
        id: createPlanBlockId("column"),
        blocks: [clonePlanBlock(request.sourceBlock)],
      };
      changed = true;
      const columns = [...nested.regions];
      columns.splice(insertIndex, 0, nextColumn);
      return withNestedPlanRegions(block, nested, columns);
    }

    if (!nested) return block;
    let childChanged = false;
    const regions = nested.regions.map((region) => {
      if (!isNestedPlanRegion(region)) return region;
      const result = insertColumnInContainer(
        region.blocks as PlanBlock[],
        request,
      );
      if (!result.changed) return region;
      changed = true;
      childChanged = true;
      return { ...region, blocks: result.blocks };
    });
    return childChanged ? withNestedPlanRegions(block, nested, regions) : block;
  });

  return { blocks: nextBlocks, changed };
}

function wrapTopLevelTargetInColumns(
  blocks: PlanBlock[],
  request: ColumnSideDropRequest,
): PlanBlock[] | null {
  if (request.sourceBlock.type === "columns") return null;
  const targetIndex = blocks.findIndex(
    (block) =>
      isTransferredPlanBlock(block) && block.id === request.targetBlockId,
  );
  const targetBlock = blocks[targetIndex];
  if (
    !targetBlock ||
    !isTransferredPlanBlock(targetBlock) ||
    targetBlock.type === "columns"
  ) {
    return null;
  }

  const sourceColumn = {
    id: createPlanBlockId("column"),
    blocks: [clonePlanBlock(request.sourceBlock)],
  };
  const targetColumn = {
    id: createPlanBlockId("column"),
    blocks: [targetBlock],
  };
  const columns =
    request.side === "left"
      ? [sourceColumn, targetColumn]
      : [targetColumn, sourceColumn];
  const columnsBlock = {
    id: createPlanBlockId("columns"),
    type: "columns",
    data: { columns },
  } as PlanBlock;

  return [
    ...blocks.slice(0, targetIndex),
    columnsBlock,
    ...blocks.slice(targetIndex + 1),
  ];
}

function applyColumnSideDrop(
  blocks: PlanBlock[],
  request: ColumnSideDropRequest,
): PlanBlock[] | null {
  if (request.sourceBlock.id === request.targetBlockId) return null;

  const removal = removeBlockFromTree(blocks, request.sourceBlock.id);
  if (!removal.removed) return null;

  if (request.containerBlockId && request.regionId) {
    const insertion = insertColumnInContainer(removal.blocks, {
      ...request,
      containerBlockId: request.containerBlockId,
      regionId: request.regionId,
    });
    return insertion.changed ? insertion.blocks : null;
  }

  return wrapTopLevelTargetInColumns(removal.blocks, request);
}

function insertBlockBeside(
  blocks: PlanBlock[],
  targetBlockId: string,
  sourceBlock: PlanBlock,
  placement: "before" | "after",
): { blocks: PlanBlock[]; inserted: boolean } {
  let inserted = false;
  const out: PlanBlock[] = [];
  for (const value of blocks as unknown[]) {
    if (!isTransferredPlanBlock(value)) {
      out.push(value as PlanBlock);
      continue;
    }
    const block = value;
    if (!inserted && block.id === targetBlockId) {
      const clone = clonePlanBlock(sourceBlock);
      if (placement === "before") out.push(clone, block);
      else out.push(block, clone);
      inserted = true;
      continue;
    }
    const nested = nestedPlanRegions(block);
    if (!inserted && nested) {
      let changed = false;
      const regions = nested.regions.map((region) => {
        if (inserted || !isNestedPlanRegion(region)) return region;
        const result = insertBlockBeside(
          region.blocks as PlanBlock[],
          targetBlockId,
          sourceBlock,
          placement,
        );
        if (!result.inserted) return region;
        inserted = true;
        changed = true;
        return { ...region, blocks: result.blocks };
      });
      out.push(changed ? withNestedPlanRegions(block, nested, regions) : block);
      continue;
    }
    out.push(block);
  }
  return { blocks: out, inserted };
}

function normalizeColumnBlocks(blocks: PlanBlock[]): PlanBlock[] {
  return blocks.flatMap((value) => {
    if (!isTransferredPlanBlock(value)) return [value as PlanBlock];
    const block = value;
    const nested = nestedPlanRegions(block);
    if (!nested) return [block];

    if (nested.key === "tabs") {
      const regions = nested.regions.map((region) =>
        isNestedPlanRegion(region)
          ? {
              ...region,
              blocks: normalizeColumnBlocks(region.blocks as PlanBlock[]),
            }
          : region,
      );
      return [withNestedPlanRegions(block, nested, regions)];
    }

    const regions = nested.regions.flatMap((region) => {
      if (!isNestedPlanRegion(region)) return [region];
      const nextBlocks = normalizeColumnBlocks(region.blocks as PlanBlock[]);
      return nextBlocks.length > 0 ? [{ ...region, blocks: nextBlocks }] : [];
    });
    if (regions.length === 0) return [];
    const validRegions = regions.filter(isNestedPlanRegion);
    if (regions.length === 1 && validRegions.length === 1) {
      return validRegions[0].blocks as PlanBlock[];
    }
    return [withNestedPlanRegions(block, nested, regions)];
  });
}

function applyVerticalMove(
  blocks: PlanBlock[],
  request: {
    sourceBlock: PlanBlock;
    targetBlockId: string;
    placement: "before" | "after";
  },
): PlanBlock[] | null {
  if (request.sourceBlock.id === request.targetBlockId) return null;
  const removal = removeBlockFromTree(blocks, request.sourceBlock.id);
  if (!removal.removed) return null;
  const result = insertBlockBeside(
    removal.blocks,
    request.targetBlockId,
    request.sourceBlock,
    request.placement,
  );
  return result.inserted ? result.blocks : null;
}

function findScrollableAncestor(
  element: HTMLElement | null,
): HTMLElement | null {
  if (typeof document === "undefined") return null;
  let node = element?.parentElement ?? null;
  while (node && node !== document.body) {
    const overflowY = getComputedStyle(node).overflowY;
    if (
      (overflowY === "auto" || overflowY === "scroll") &&
      node.scrollHeight > node.clientHeight + 1
    ) {
      return node;
    }
    node = node.parentElement;
  }
  return null;
}

function repaintDropViews(
  context: DragHandleDropContext,
  nextBlocks: PlanBlock[],
  rootView?: EditorView | null,
): void {
  const views = new Set([context.sourceView, context.view]);

  const scroller = findScrollableAncestor(
    ((rootView ?? context.view).dom as HTMLElement) ?? null,
  );
  const savedScrollTop = scroller?.scrollTop ?? null;
  const restoreScroll = () => {
    if (!scroller || savedScrollTop == null) return;
    if (scroller.scrollTop !== savedScrollTop)
      scroller.scrollTop = savedScrollTop;
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => {
        if (scroller.scrollTop !== savedScrollTop) {
          scroller.scrollTop = savedScrollTop;
        }
      });
    }
  };

  if (rootView) {
    for (const view of views) {
      const info = nestedRegionInfoForView(view);
      if (info && regionBlocksForInfo(nextBlocks, info) === null) {
        replaceEditorViewBlocks(rootView, nextBlocks, { addToHistory: false });
        restoreScroll();
        return;
      }
    }
  }
  const singleEditor = views.size === 1;
  for (const view of views) {
    const regionInfo = nestedRegionInfoForView(view);
    if (regionInfo) {
      const regionBlocks = regionBlocksForInfo(nextBlocks, regionInfo);
      if (regionBlocks)
        replaceEditorViewBlocks(view, regionBlocks, {
          addToHistory: singleEditor,
        });
      continue;
    }
    replaceEditorViewBlocks(view, nextBlocks, { addToHistory: singleEditor });
  }
  if (singleEditor && !context.view.hasFocus()) {
    try {
      context.view.focus();
    } catch {
      // View may have been torn down mid-remount; focus is best-effort.
    }
  }
  restoreScroll();
}

const REMOTE_SAVE_SETTLE_MS = 1500;

function applyBlocksSurgically(editor: Editor, blocks: PlanBlock[]): boolean {
  try {
    const doc = editor.schema.nodeFromJSON(blocksToProseJSON(blocks));
    const result = applyDocSurgically(editor, doc);
    return result === "applied" || result === "noop";
  } catch {
    // A schema mismatch, an invalid parse, or a torn-down view: fall back to the
    // whole-document `setContent` path.
    return false;
  }
}

function resolveBlockDataChange(
  registry: BlockRegistry | null,
  block: PlanBlock | undefined,
  nextData: unknown,
  meta?: BlockDataChangeMeta,
): unknown {
  if (!block || !meta?.containerRegion) return nextData;
  const spec = registry?.get(block.type);
  if (!spec?.container) return nextData;

  return spec.container.updateRegion(
    (block as { data: unknown }).data,
    meta.containerRegion.regionId,
    meta.containerRegion.blocks,
  );
}

export function PlanDocumentEditor({
  content: contentAsGiven,
  contentUpdatedAt,
  planId,
  collabUser,
  editable,
  onBlocksChange,
  onVisualQuestionsSubmit,
  sharedCollabDoc,
  readingView,
  blocksReaderRef,
  documentWriterRef,
}: {
  content: PlanContent;
  contentUpdatedAt?: string | null;
  planId?: string | null;
  collabUser?: RichMarkdownCollabUser | null;
  editable: boolean;
  onBlocksChange: (
    blocks: PlanBlock[],
    base: SavedPlanBlocks | null,
  ) => void | Promise<void>;
  onVisualQuestionsSubmit?: (summary: string) => void;
  /**
   * Filled, while mounted, with a reader that returns `pending` with its prose
   * replaced by what the live document holds now.
   */
  blocksReaderRef?: MutableRefObject<
    ((pending: PlanBlock[]) => PlanBlock[] | null) | null
  >;
  /**
   * Filled, while mounted, with a writer that puts a chosen version into the live
   * document in place of what a save read from it, keeping anything the document
   * gained since. Returns false, writing nothing, if that overlaps with the choice.
   */
  documentWriterRef?: MutableRefObject<
    | ((
        documentAtSave: PlanBlock[],
        chosen: PlanBlock[],
        savedCopy: PlanBlock[],
      ) => boolean)
    | null
  >;
  sharedCollabDoc?: Pick<
    UseCollaborativeDocResult,
    "ydoc" | "awareness" | "isSynced" | "initialization" | "requestSync"
  >;
  /** Stays on screen until the live document has its content. */
  readingView?: ReactNode;
}) {
  const t = useT();
  const { uploadImage, storagePrompt } = usePlanImageUpload(planId);
  const registryValue = useOptionalBlockRegistry();
  const registry = registryValue?.registry ?? null;

  // Only a new revision is news to the document. An optimistic copy of this tab's
  // edit keeps the revision it was made on, and so does the saved copy when a
  // refetch brings it back over that one. Taken in, it reads as someone else
  // undoing the edit, and the data of a block only the document has is lost.
  const savedContentRef = useRef({
    revision: contentUpdatedAt,
    content: contentAsGiven,
  });
  if (
    !contentUpdatedAt ||
    contentUpdatedAt !== savedContentRef.current.revision
  ) {
    savedContentRef.current = {
      revision: contentUpdatedAt,
      content: contentAsGiven,
    };
  }
  const content = savedContentRef.current.content;

  const [blocks, setBlocks] = useState<PlanBlock[]>(content.blocks);
  const blocksRef = useRef(blocks);
  blocksRef.current = blocks;
  const pendingTransferredBlocksRef = useRef(new Map<string, PlanBlock>());
  // Blocks this document has taken out, with their data. Undo puts a block back
  // into the document by its id and type only, and once the removal is saved no
  // other copy here still has its data.
  const removedBlocksRef = useRef(new Map<string, PlanBlock>());
  const rememberRemoved = (next: PlanBlock[]) => {
    const kept = new Set(next.map((block) => block.id));
    for (const block of blocksRef.current) {
      if (!kept.has(block.id)) removedBlocksRef.current.set(block.id, block);
    }
  };
  const rootViewRef = useRef<EditorView | null>(null);
  const editorRef = useRef<Editor | null>(null);
  const wrapperRef = useRef<HTMLElement | null>(null);
  const handleEditorReady = useCallback((editor: Editor) => {
    editorRef.current = editor;

    const captureMountedView = () => {
      if (editor.isDestroyed) return;
      const view = getMountedEditorView(editor);
      if (!view) {
        scheduleEditorViewCapture(captureMountedView);
        return;
      }
      rootViewRef.current = view;
      wrapperRef.current =
        (view.dom.closest(`.${WRAPPER_CLASS}`) as HTMLElement | null) ?? null;
    };

    captureMountedView();
  }, []);

  const undoRef = useRef<PlanUndoStack | null>(null);
  const isRestoringRef = useRef(false);

  const lastEmittedRef = useRef<string>(JSON.stringify(content.blocks));
  const recentEmittedRef = useRef<string[]>([JSON.stringify(content.blocks)]);
  const rememberEmitted = useCallback((serialized: string) => {
    const ring = recentEmittedRef.current;
    const dupe = ring.indexOf(serialized);
    if (dupe !== -1) ring.splice(dupe, 1);
    ring.push(serialized);
    if (ring.length > 24) ring.shift();
    lastEmittedRef.current = serialized;
  }, []);
  // The saved blocks the live document is known to include. A snapshot another
  // writer saved is merged into the document against them instead of replacing
  // it: the document holds what collaborators typed that the snapshot predates.
  const docBaseRef = useRef<PlanBlock[]>(content.blocks);
  const commitRef = useRef<(next: PlanBlock[]) => void>(() => {});
  const collabEnabledRef = useRef(false);
  const savedBlocksRef = useRef<PlanBlock[]>(content.blocks);
  const remoteSaveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const incoming = JSON.stringify(content.blocks);
    if (
      recentEmittedRef.current.includes(incoming) &&
      incoming === JSON.stringify(blocksRef.current)
    ) {
      lastEmittedRef.current = incoming;
      docBaseRef.current = content.blocks;
      return;
    }
    rememberEmitted(incoming);
    // Keep the ref in step with the state: a save that reads it before the
    // re-render must not see the old blocks next to the newer adopted revision.
    blocksRef.current = content.blocks;
    setBlocks(content.blocks);
    // A genuine external/agent edit changed the baseline. We intentionally do
    // NOT wipe the user's undo/redo history here: the undo stack validates each
    // entry at apply time, skipping any whose target blocks no longer exist
    // (so cmd+z can't resurrect pre-agent structure) while keeping entries that
    // still target live blocks undoable. Blowing away the whole stack on every
    // agent patch used to strand the user's own in-progress edits.
  }, [content.blocks, rememberEmitted]);

  // The saved revision this document's blocks were last brought up to. A save
  // is a three-way merge against it, so it must follow what the document
  // adopted, not whatever the query cache has fetched since.
  const adoptedRevisionRef = useRef<SavedPlanBlocks | null>(
    contentUpdatedAt
      ? { revision: contentUpdatedAt, value: content.blocks }
      : null,
  );
  const latestContentRef = useRef({ blocks: content.blocks, contentUpdatedAt });
  latestContentRef.current = { blocks: content.blocks, contentUpdatedAt };
  const hasSeededRef = useRef(false);
  useEffect(() => {
    if (!contentUpdatedAt) return;
    if (adoptedRevisionRef.current?.revision === contentUpdatedAt) return;
    // Until the document holds this version, a save starting from it would write
    // over it. `setContent` moves this on once it has been merged in.
    const editor = editorRef.current;
    if (editor && !editor.isDestroyed) {
      const live = proseJSONToBlocks(editor.getJSON(), blocksRef.current);
      const hydrated = live.length > 0 || hasSeededRef.current;
      if (hydrated && documentIsAheadOfSaved(live, content.blocks)) return;
    }
    adoptedRevisionRef.current = {
      revision: contentUpdatedAt,
      value: content.blocks,
    };
  }, [contentUpdatedAt, content.blocks]);

  const commit = (next: PlanBlock[]) => {
    if (!collabEnabled && !isRestoringRef.current) {
      undoRef.current?.record(blocksRef.current, next);
    }
    rememberEmitted(JSON.stringify(next));
    rememberRemoved(next);
    // Later reads (`blocksFromSerialized`) must see this commit before the
    // re-render reassigns the ref from state.
    blocksRef.current = next;
    setBlocks(next);
    void onBlocksChange(next, adoptedRevisionRef.current);
  };

  const docUser =
    collabUser && collabUser.email
      ? {
          name: collabUser.name,
          email: collabUser.email,
          color: collabUser.color,
        }
      : undefined;
  const SINGLE_DOC_COLLAB_ENABLED = true;
  const collabEnabled =
    SINGLE_DOC_COLLAB_ENABLED && editable && !!planId && !!docUser;
  const ownDocId = sharedCollabDoc
    ? null
    : collabEnabled
      ? `plan:${planId}`
      : null;
  const ownCollabDoc = useCollaborativeDoc({
    docId: ownDocId,
    activityResource: planId
      ? { resourceType: "plan", resourceId: planId }
      : undefined,
    requestSource: TAB_ID,
    user: docUser,
  });
  const {
    ydoc,
    awareness,
    isSynced: collabSyncedRaw,
    initialization: collabInitialization,
    requestSync: requestCollabSync,
  } = collabEnabled && sharedCollabDoc ? sharedCollabDoc : ownCollabDoc;
  const collabSynced = collabEnabled ? collabSyncedRaw : true;
  collabEnabledRef.current = collabEnabled;
  commitRef.current = commit;
  savedBlocksRef.current = content.blocks;
  const editorEditable =
    editable && (!collabEnabled || collabInitialization.status === "ready");

  const getDragTransferData = useMemo<DragHandleOptions["getDragTransferData"]>(
    () =>
      ({ view, node, pos }) => {
        return (
          planBlockForPmPosition(
            view.state.doc,
            pos,
            node,
            blocksRef.current,
          ) ?? undefined
        );
      },
    [],
  );

  const receiveDragTransferData = useMemo<
    DragHandleOptions["receiveDragTransferData"]
  >(
    () => (data: unknown) => {
      if (!isTransferredPlanBlock(data)) return;
      pendingTransferredBlocksRef.current.set(data.id, data);
    },
    [],
  );

  const handleDrop = useMemo<DragHandleOptions["handleDrop"]>(
    () => (data: unknown, context: DragHandleDropContext) => {
      const placement = context.placement;
      const isSide = placement === "left" || placement === "right";
      const isVertical = placement === "before" || placement === "after";
      if (!isSide && !isVertical) return false;

      if (isVertical && context.sourceView === context.view) return false;

      const currentBlocks = blocksRef.current;
      const sourceBlocks = blocksForEditorView(
        currentBlocks,
        context.sourceView,
      );
      const targetBlocks = blocksForEditorView(currentBlocks, context.view);
      const sourceBlock =
        (isTransferredPlanBlock(data) ? data : null) ??
        planBlockForPmPosition(
          context.sourceView.state.doc,
          context.sourcePos,
          context.sourceNode,
          sourceBlocks,
        );
      const targetBlock = planBlockForPmPosition(
        context.view.state.doc,
        context.targetPos,
        context.targetNode,
        targetBlocks,
      );
      if (!sourceBlock || !targetBlock) return false;

      let nextBlocks: PlanBlock[] | null;
      if (isVertical) {
        nextBlocks = applyVerticalMove(currentBlocks, {
          sourceBlock,
          targetBlockId: targetBlock.id,
          placement: placement as "before" | "after",
        });
      } else {
        const targetRegion = nestedRegionInfoForView(context.view);
        if (targetRegion) {
          const container = findBlockInTree(
            currentBlocks,
            targetRegion.containerBlockId,
          );
          if (container?.type !== "columns") return false;
        }
        nextBlocks = applyColumnSideDrop(currentBlocks, {
          sourceBlock,
          targetBlockId: targetBlock.id,
          side: placement as SideDropSide,
          containerBlockId: targetRegion?.containerBlockId,
          regionId: targetRegion?.regionId,
        });
      }
      if (!nextBlocks) return false;

      const normalized = normalizeColumnBlocks(nextBlocks);
      commit(normalized);
      repaintDropViews(context, normalized, rootViewRef.current);
      return true;
    },
    [],
  );

  const extraExtensions = useMemo(
    () => [
      RunId,
      PlanBlockNode,
      PlanImageNode.configure({
        onImageUpload: editable ? uploadImage : null,
      }),
      DragHandle.configure({
        wrapperSelector: `.${WRAPPER_CLASS}`,
        getDragTransferData,
        receiveDragTransferData,
        handleDrop,
      }),
    ],
    [
      getDragTransferData,
      receiveDragTransferData,
      handleDrop,
      uploadImage,
      editable,
    ],
  );

  const notionCompatibleOnly = Boolean(
    (content as { notionSync?: boolean }).notionSync,
  );
  const slashItems = useMemo(
    () =>
      registry
        ? buildPlanSlashCommands(registry, { notionCompatibleOnly, t })
        : undefined,
    [registry, notionCompatibleOnly, t],
  );

  const value = useMemo(() => JSON.stringify(content.blocks), [content.blocks]);

  // Two people opening a plan together would each seed the empty live document
  // from its saved blocks, and the two copies merge into duplicated text. The
  // server seeds it once and every editor adopts that copy.
  const requestInitialSeed = useCallback(
    async (seedEditor: Editor, serialized: string): Promise<Uint8Array> => {
      if (!planId) throw new Error("A plan ID is required to seed the editor.");
      const seedDoc = prosemirrorToYDoc(
        seedEditor.schema.nodeFromJSON(
          blocksToProseJSON(JSON.parse(serialized) as PlanBlock[]),
        ),
        "default",
      );
      try {
        const update = encodeStateAsUpdate(seedDoc);
        let binary = "";
        for (const byte of update) binary += String.fromCharCode(byte);
        const result = await callAction<{ stateBase64: string }>(
          "seed-plan-collab",
          { planId, seedUpdateBase64: btoa(binary) },
        );
        return Uint8Array.from(atob(result.stateBase64), (char) =>
          char.charCodeAt(0),
        );
      } finally {
        seedDoc.destroy();
      }
    },
    [planId],
  );
  const hasBlocksToSeed = content.blocks.length > 0;
  const shouldSeed = useCallback(
    ({ fragmentLength }: { fragmentLength: number }) =>
      fragmentLength === 0 && hasBlocksToSeed,
    [hasBlocksToSeed],
  );
  const seedErrorShownRef = useRef(false);
  const onInitialSeedError = useCallback(
    (error: unknown) => {
      console.error("Failed to open the plan for live editing:", error);
      if (seedErrorShownRef.current) return;
      seedErrorShownRef.current = true;
      toast.error(t("raw.content.openFailed"));
    },
    [t],
  );

  const getMarkdown = useMemo(
    () => (editor: Editor) =>
      JSON.stringify(proseJSONToBlocks(editor.getJSON(), blocksRef.current)),
    [],
  );

  const setContent = useMemo(
    () =>
      (
        editor: Editor,
        nextValue: string,
        options: { emitUpdate?: boolean; addToHistory?: boolean },
      ) => {
        let snapshot: PlanBlock[];
        try {
          snapshot = JSON.parse(nextValue) as PlanBlock[];
        } catch {
          return;
        }
        let parsed = snapshot;
        let keptLiveEdits = false;
        let overlapped = false;
        if (collabEnabledRef.current) {
          const live = proseJSONToBlocks(editor.getJSON(), blocksRef.current);
          // An editor still waiting for its first content is empty, which is
          // not someone deleting every block.
          const hydrated = live.length > 0 || hasSeededRef.current;
          ({
            target: parsed,
            keptLiveEdits,
            overlapped,
          } = adoptSnapshot(
            docBaseRef.current,
            hydrated ? live : null,
            snapshot,
          ));
        }
        // After an overlap the document still lacks this snapshot, and adopting
        // it again must not read as there being nothing new in it.
        if (!overlapped) {
          docBaseRef.current = snapshot;
          const latest = latestContentRef.current;
          if (
            latest.contentUpdatedAt &&
            latest.contentUpdatedAt !== adoptedRevisionRef.current?.revision &&
            nextValue === JSON.stringify(latest.blocks)
          ) {
            adoptedRevisionRef.current = {
              revision: latest.contentUpdatedAt,
              value: snapshot,
            };
          }
        }
        // The merged document holds more than the saved copy, which nobody
        // else will save: the collaborators' editors did not change it.
        if (keptLiveEdits) commitRef.current(parsed);
        if (applyBlocksSurgically(editor, parsed)) {
          if (parsed.length > 0) hasSeededRef.current = true;
          return;
        }
        const nextDoc = blocksToProseJSON(parsed);
        if (options.addToHistory === false) {
          editor
            .chain()
            .command(({ tr }) => {
              tr.setMeta("addToHistory", false);
              return true;
            })
            .setContent(nextDoc, { emitUpdate: options.emitUpdate ?? false })
            .run();
        } else {
          editor.commands.setContent(nextDoc, {
            emitUpdate: options.emitUpdate ?? false,
          });
        }
        if (parsed.length > 0) hasSeededRef.current = true;
      },
    [],
  );

  const normalizeValue = normalizeBlocksValue;

  const restore = useCallback(
    (restored: PlanBlock[]) => {
      isRestoringRef.current = true;
      try {
        blocksRef.current = restored;
        const editor = editorRef.current;
        if (editor && !editor.isDestroyed) {
          setContent(editor, JSON.stringify(restored), {
            emitUpdate: false,
            addToHistory: false,
          });
        }
        rememberEmitted(JSON.stringify(restored));
        setBlocks(restored);
        void onBlocksChange(restored, adoptedRevisionRef.current);
        try {
          rootViewRef.current?.focus();
        } catch {
          // View may be torn down mid-remount; focus is best-effort.
        }
      } finally {
        isRestoringRef.current = false;
      }
    },
    [setContent, onBlocksChange, rememberEmitted],
  );

  const undoStack = usePlanUndoStack({
    restore,
    getCurrentBlocks: () => blocksRef.current,
  });
  undoRef.current = undoStack;

  const undoResetPlanIdRef = useRef(planId);
  useEffect(() => {
    if (undoResetPlanIdRef.current === planId) return;
    undoResetPlanIdRef.current = planId;
    undoRef.current?.reset();
  }, [planId]);

  useEffect(() => {
    if (collabEnabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key;
      if (key !== "z" && key !== "Z" && key !== "y" && key !== "Y") return;
      if (!(event.metaKey || event.ctrlKey)) return;
      const wrapper = wrapperRef.current;
      const target = event.target;
      if (!wrapper || !(target instanceof Node)) return;
      const onPageBody =
        target === document.body || target === document.documentElement;
      if (!wrapper.contains(target) && !onPageBody) {
        return;
      }
      if (
        target instanceof HTMLElement &&
        target.closest("input, textarea, select")
      ) {
        return;
      }
      const stack = undoRef.current;
      if (!stack) return;
      const isRedo =
        key === "y" ||
        key === "Y" ||
        ((key === "z" || key === "Z") && event.shiftKey);
      event.preventDefault();
      event.stopPropagation();
      if (isRedo) stack.redo();
      else stack.undo();
    };
    document.addEventListener("keydown", onKeyDown, { capture: true });
    return () =>
      document.removeEventListener("keydown", onKeyDown, { capture: true });
  }, [collabEnabled]);

  const blocksFromSerialized = (
    serialized: string,
    held: PlanBlock[] = blocksRef.current,
  ): PlanBlock[] | null => {
    let next: PlanBlock[];
    try {
      next = JSON.parse(serialized) as PlanBlock[];
    } catch (error) {
      console.error("The plan editor produced unreadable blocks:", error);
      return null;
    }
    // Structured block data lives in `blocks`, not the document. `serialized`
    // was built from the blocks as they were when the document last changed, and
    // this runs later: a collaborator's edit adopted since then must not be
    // written back over.
    const currentById = knownBlocksById(held);
    next = next.map((block) => {
      const current = currentById.get(block.id);
      return current &&
        current.type === block.type &&
        block.type !== "rich-text"
        ? ({ ...block, data: (current as { data: unknown }).data } as PlanBlock)
        : block;
    });
    // Hard data-loss guard: the editor mounts EMPTY (custom `setContent` seeds it
    // from `content.blocks` a tick later), so it can serialize an empty doc both
    // before the seed AND in a transient post-seed normalization/extension
    // transaction. Either empty must never wipe existing blocks unless the user
    // genuinely cleared the document. A real clear (select-all + delete) keeps the
    // prose surface focused; the seed-race empty fires with nothing focused. So an
    // empty serialization is honored as an intentional clear ONLY when the editor
    // is currently focused — otherwise it is the mount/seed echo and is ignored.
    // (`hasSeededRef` alone is insufficient: the seed sets it true, then the
    // transient empty arrives "seeded" and slipped through, wiping the plan.)
    const prevCount = blocksRef.current.length;
    if (next.length === 0 && prevCount > 0 && !isEditorFocused()) return null;
    if (
      !hasSeededRef.current &&
      prevCount >= 3 &&
      next.length < prevCount * 0.2
    ) {
      return null;
    }
    if (next.length > 0) hasSeededRef.current = true;
    next = next.map((block) => {
      if (block.type === "rich-text" || currentById.has(block.id)) return block;
      const data = (block as { data?: unknown }).data;
      if (
        data &&
        typeof data === "object" &&
        !Array.isArray(data) &&
        Object.keys(data).length > 0
      ) {
        return block;
      }
      const transferred = pendingTransferredBlocksRef.current.get(block.id);
      if (transferred && transferred.type === block.type) {
        pendingTransferredBlocksRef.current.delete(block.id);
        return transferred;
      }
      const removed = removedBlocksRef.current.get(block.id);
      if (removed && removed.type === block.type) return removed;
      const spec = registry?.get(block.type);
      const seeded = spec?.empty?.();
      return seeded ? ({ ...block, data: seeded } as PlanBlock) : block;
    });
    // Where the registry registers a type, empty data is a new block's real
    // data; for a type it cannot vouch for, empty data is data we lack.
    const unknown = next.filter(
      (block) =>
        hasUnknownStructuredData(block, currentById) &&
        !registry?.get(block.type),
    );
    if (unknown.length > 0) {
      throw new PlanBlockDataUnknownError(unknown.map((block) => block.id));
    }
    return next;
  };

  const handleChange = (serialized: string) => {
    let next: PlanBlock[] | null;
    try {
      next = blocksFromSerialized(serialized);
    } catch (error) {
      if (!(error instanceof PlanBlockDataUnknownError)) throw error;
      // The edit stays in the document, and the next save reads the document.
      console.error("Not committing the plan document yet:", error);
      return;
    }
    if (next) commit(next);
  };

  // Collaborators' typing reaches this document through Yjs and is saved by
  // them, but a save made before it arrived can be the last one to land and
  // leave SQL without it. Once the document has settled, save whatever it holds
  // that the latest saved copy does not.
  const handleRemoteDocChange = () => {
    if (remoteSaveTimerRef.current !== null) {
      window.clearTimeout(remoteSaveTimerRef.current);
    }
    remoteSaveTimerRef.current = window.setTimeout(() => {
      remoteSaveTimerRef.current = null;
      const editor = editorRef.current;
      if (!editor || editor.isDestroyed || !collabEnabledRef.current) return;
      if (!isReconcileLeadClient(awareness, ydoc?.clientID)) return;
      const live = readCurrentBlocks(blocksRef.current);
      if (!live) return;
      if (documentIsAheadOfSaved(live, savedBlocksRef.current)) commit(live);
    }, REMOTE_SAVE_SETTLE_MS);
  };
  useEffect(
    () => () => {
      if (remoteSaveTimerRef.current !== null) {
        window.clearTimeout(remoteSaveTimerRef.current);
      }
    },
    [],
  );

  // A collaborator's text reaches this document through Yjs without going
  // through `handleChange`, so blocks captured at the last local keystroke can
  // be older than the document. Saving reads the document itself.
  const readCurrentBlocks = (pending: PlanBlock[]): PlanBlock[] | null => {
    const editor = editorRef.current;
    if (!editor || editor.isDestroyed || !getMountedEditorView(editor)) {
      return null;
    }
    // `pending` is only what the last local edit captured. Structured data is
    // not in the document, so a block `pending` lacks (it is empty after a
    // snapshot reached an unfilled editor; a collaborator added the block) takes
    // its data from the blocks the editor holds or last saved.
    const known = [
      ...knownBlocksById(
        blocksRef.current,
        savedBlocksRef.current,
        pending,
      ).values(),
    ];
    const next = blocksFromSerialized(
      JSON.stringify(proseJSONToBlocks(editor.getJSON(), known)),
      known,
    );
    if (!next) return null;
    rememberEmitted(JSON.stringify(next));
    rememberRemoved(next);
    blocksRef.current = next;
    setBlocks(next);
    return next;
  };
  if (blocksReaderRef) blocksReaderRef.current = readCurrentBlocks;
  useEffect(
    () => () => {
      if (blocksReaderRef) blocksReaderRef.current = null;
    },
    [blocksReaderRef],
  );

  const writeChosenVersion = (
    documentAtSave: PlanBlock[],
    chosen: PlanBlock[],
    savedCopy: PlanBlock[],
  ) => {
    const editor = editorRef.current;
    if (!editor || editor.isDestroyed) return false;
    const live = proseJSONToBlocks(editor.getJSON(), blocksRef.current);
    if (adoptSnapshot(documentAtSave, live, chosen).overlapped) return false;
    // Merging against what the save read makes the chosen version replace it.
    docBaseRef.current = documentAtSave;
    rememberEmitted(JSON.stringify(chosen));
    blocksRef.current = chosen;
    setBlocks(chosen);
    setContent(editor, JSON.stringify(chosen), {
      emitUpdate: false,
      addToHistory: false,
    });
    // The saved copy this choice answers can still be on its way here. Measured
    // against anything else, it reads as a new change and replaces the choice.
    docBaseRef.current = savedCopy;
    return true;
  };
  if (documentWriterRef) documentWriterRef.current = writeChosenVersion;
  useEffect(
    () => () => {
      if (documentWriterRef) documentWriterRef.current = null;
    },
    [documentWriterRef],
  );

  const legacyCtxRef = useRef({ contentUpdatedAt, planId, collabUser });
  legacyCtxRef.current = { contentUpdatedAt, planId, collabUser };
  const onVisualQuestionsSubmitRef = useRef(onVisualQuestionsSubmit);
  onVisualQuestionsSubmitRef.current = onVisualQuestionsSubmit;

  const dataValue = useMemo(
    () => ({
      editable,
      notionSync: notionCompatibleOnly,
      isNotionIncompatibleType: (blockType: string) =>
        !isNotionCompatibleBlockType(blockType),
      getBlock: (blockId: string) =>
        blocksRef.current.find((block) => block.id === blockId),
      onBlockDataChange: (
        blockId: string,
        nextData: unknown,
        meta?: BlockDataChangeMeta,
      ) => {
        const current = blocksRef.current.find((block) => block.id === blockId);
        const resolvedData = resolveBlockDataChange(
          registry,
          current,
          nextData,
          meta,
        );
        const next = blocksRef.current.map((block) =>
          block.id === blockId
            ? ({ ...block, data: resolvedData } as PlanBlock)
            : block,
        );
        commit(next);
      },
      legacyBlockSelfEdits: planLegacyBlockSelfEdits,
      renderLegacyBlock: (
        block: PlanBlock,
        { editing }: { editing: boolean },
      ) => (
        <PlanBlockView
          block={block}
          onChange={
            editing
              ? (nextBlock) => {
                  const next = blocksRef.current.map((current) =>
                    current.id === block.id
                      ? (nextBlock as PlanBlock)
                      : current,
                  );
                  commit(next);
                }
              : undefined
          }
          onRichTextChange={(blockId, markdown) => {
            const next = blocksRef.current.map((current) =>
              current.id === blockId && current.type === "rich-text"
                ? ({
                    ...current,
                    data: { ...current.data, markdown },
                  } as PlanBlock)
                : current,
            );
            commit(next);
          }}
          onVisualQuestionsSubmit={(summary) =>
            onVisualQuestionsSubmitRef.current?.(summary)
          }
          editingDisabled={!editing}
          contentUpdatedAt={legacyCtxRef.current.contentUpdatedAt}
          planId={legacyCtxRef.current.planId}
          collabUser={legacyCtxRef.current.collabUser}
        />
      ),
    }),
    [editable, notionCompatibleOnly], // eslint-disable-line react-hooks/exhaustive-deps
  );

  return (
    <PlanSideDropContext.Provider value={handleDrop}>
      <PlanBlockDataProvider value={dataValue}>
        {storagePrompt}
        <SharedRichEditor
          value={value}
          onChange={handleChange}
          contentUpdatedAt={contentUpdatedAt}
          editable={editorEditable}
          dialect="gfm"
          features={{ image: false }}
          extraExtensions={extraExtensions}
          slashItems={slashItems}
          ydoc={ydoc}
          collabSynced={collabSynced}
          awareness={awareness}
          user={collabUser}
          disableHistory={!collabEnabled}
          getMarkdown={getMarkdown}
          setContent={setContent}
          parseValue={false}
          normalizeValue={normalizeValue}
          shouldSeed={shouldSeed}
          requestInitialSeed={
            ydoc && editable && planId ? requestInitialSeed : undefined
          }
          requestCollabSync={ydoc ? requestCollabSync : undefined}
          onRemoteSnapshotChange={handleRemoteDocChange}
          onInitialSeedError={onInitialSeedError}
          seedFallback={readingView}
          initialAppliedUpdatedAt={null}
          wrapperClassName={WRAPPER_CLASS}
          className="plan-document-editor-surface"
          onEditorReady={handleEditorReady}
        />
      </PlanBlockDataProvider>
    </PlanSideDropContext.Provider>
  );
}

export function NestedPlanBlocksEditor({
  blocks: sourceBlocks,
  contentUpdatedAt,
  planId,
  collabUser,
  editable,
  onBlocksChange,
  onVisualQuestionsSubmit,
  notionCompatibleOnly = false,
  containerBlockId,
  regionId,
  regionLabel,
  compactVisuals,
}: {
  blocks: PlanBlock[];
  contentUpdatedAt?: string | null;
  planId?: string | null;
  collabUser?: RichMarkdownCollabUser | null;
  editable: boolean;
  onBlocksChange: (blocks: PlanBlock[]) => void | Promise<void>;
  onVisualQuestionsSubmit?: (summary: string) => void;
  notionCompatibleOnly?: boolean;
  containerBlockId: string;
  regionId: string;
  regionLabel?: string;
  compactVisuals?: boolean;
}) {
  const t = useT();
  const { uploadImage, storagePrompt } = usePlanImageUpload(planId);
  const registryValue = useOptionalBlockRegistry();
  const registry = registryValue?.registry ?? null;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const parentHandleDrop = useContext(PlanSideDropContext);

  const [blocks, setBlocks] = useState<PlanBlock[]>(sourceBlocks);
  const blocksRef = useRef(blocks);
  blocksRef.current = blocks;
  const pendingTransferredBlocksRef = useRef(new Map<string, PlanBlock>());
  // Blocks this region has taken out, with their data, for Undo to put back.
  const removedBlocksRef = useRef(new Map<string, PlanBlock>());

  const lastEmittedRef = useRef<string>(JSON.stringify(sourceBlocks));
  useEffect(() => {
    const incoming = JSON.stringify(sourceBlocks);
    if (incoming === lastEmittedRef.current) return;
    lastEmittedRef.current = incoming;
    setBlocks(sourceBlocks);
  }, [sourceBlocks]);

  const hasSeededRef = useRef(sourceBlocks.length > 0);

  const getDragTransferData = useMemo<DragHandleOptions["getDragTransferData"]>(
    () =>
      ({ view, node, pos }) => {
        return (
          planBlockForPmPosition(
            view.state.doc,
            pos,
            node,
            blocksRef.current,
          ) ?? undefined
        );
      },
    [],
  );

  const receiveDragTransferData = useMemo<
    DragHandleOptions["receiveDragTransferData"]
  >(
    () => (data: unknown) => {
      if (!isTransferredPlanBlock(data)) return;
      pendingTransferredBlocksRef.current.set(data.id, data);
    },
    [],
  );

  const extraExtensions = useMemo(
    () => [
      RunId,
      PlanBlockNode,
      PlanImageNode.configure({
        onImageUpload: editable ? uploadImage : null,
      }),
      DragHandle.configure({
        wrapperSelector: `.${NESTED_WRAPPER_CLASS}`,
        getDragTransferData,
        receiveDragTransferData,
        handleDrop: parentHandleDrop ?? undefined,
      }),
    ],
    [
      getDragTransferData,
      receiveDragTransferData,
      parentHandleDrop,
      uploadImage,
      editable,
    ],
  );

  const slashItems = useMemo(
    () =>
      registry
        ? buildPlanSlashCommands(registry, { notionCompatibleOnly, t })
        : undefined,
    [registry, notionCompatibleOnly, t],
  );

  const value = useMemo(() => JSON.stringify(sourceBlocks), [sourceBlocks]);

  const getMarkdown = useMemo(
    () => (editor: Editor) =>
      JSON.stringify(proseJSONToBlocks(editor.getJSON(), blocksRef.current)),
    [],
  );

  const setContent = useMemo(
    () =>
      (
        editor: Editor,
        nextValue: string,
        options: { emitUpdate?: boolean; addToHistory?: boolean },
      ) => {
        let parsed: PlanBlock[];
        try {
          parsed = JSON.parse(nextValue) as PlanBlock[];
        } catch {
          return;
        }
        if (applyBlocksSurgically(editor, parsed)) {
          if (parsed.length > 0) hasSeededRef.current = true;
          return;
        }
        const nextDoc = blocksToProseJSON(parsed);
        if (options.addToHistory === false) {
          editor
            .chain()
            .command(({ tr }) => {
              tr.setMeta("addToHistory", false);
              return true;
            })
            .setContent(nextDoc, { emitUpdate: options.emitUpdate ?? false })
            .run();
        } else {
          editor.commands.setContent(nextDoc, {
            emitUpdate: options.emitUpdate ?? false,
          });
        }
        if (parsed.length > 0) hasSeededRef.current = true;
      },
    [],
  );

  const normalizeValue = useMemo(
    () => (input: string) => {
      try {
        const parsed = JSON.parse(input) as PlanBlock[];
        return JSON.stringify(
          proseJSONToBlocks(blocksToProseJSON(parsed), parsed),
        );
      } catch {
        return input;
      }
    },
    [],
  );

  const commit = (next: PlanBlock[]) => {
    lastEmittedRef.current = JSON.stringify(next);
    const kept = new Set(next.map((block) => block.id));
    for (const block of blocksRef.current) {
      if (!kept.has(block.id)) removedBlocksRef.current.set(block.id, block);
    }
    setBlocks(next);
    void onBlocksChange(next);
  };

  const handleChange = (serialized: string) => {
    let next: PlanBlock[];
    try {
      next = JSON.parse(serialized) as PlanBlock[];
    } catch {
      return;
    }
    const prevCount = blocksRef.current.length;
    if (
      next.length === 0 &&
      prevCount > 0 &&
      !isElementFocused(rootRef.current)
    )
      return;
    if (
      !hasSeededRef.current &&
      prevCount >= 3 &&
      next.length < prevCount * 0.2
    ) {
      return;
    }
    if (next.length > 0) hasSeededRef.current = true;

    const prevIds = new Set(blocksRef.current.map((block) => block.id));
    next = next.map((block) => {
      if (block.type === "rich-text" || prevIds.has(block.id)) return block;
      const data = (block as { data?: unknown }).data;
      if (
        data &&
        typeof data === "object" &&
        !Array.isArray(data) &&
        Object.keys(data).length > 0
      ) {
        return block;
      }
      const transferred = pendingTransferredBlocksRef.current.get(block.id);
      if (transferred && transferred.type === block.type) {
        pendingTransferredBlocksRef.current.delete(block.id);
        return transferred;
      }
      const removed = removedBlocksRef.current.get(block.id);
      if (removed && removed.type === block.type) return removed;
      const spec = registry?.get(block.type);
      const seeded = spec?.empty?.();
      return seeded ? ({ ...block, data: seeded } as PlanBlock) : block;
    });
    commit(next);
  };

  const legacyCtxRef = useRef({ contentUpdatedAt, planId, collabUser });
  legacyCtxRef.current = { contentUpdatedAt, planId, collabUser };
  const onVisualQuestionsSubmitRef = useRef(onVisualQuestionsSubmit);
  onVisualQuestionsSubmitRef.current = onVisualQuestionsSubmit;

  const dataValue = useMemo(
    () => ({
      editable,
      notionSync: notionCompatibleOnly,
      isNotionIncompatibleType: (blockType: string) =>
        !isNotionCompatibleBlockType(blockType),
      getBlock: (blockId: string) =>
        blocksRef.current.find((block) => block.id === blockId),
      onBlockDataChange: (
        blockId: string,
        nextData: unknown,
        meta?: BlockDataChangeMeta,
      ) => {
        const current = blocksRef.current.find((block) => block.id === blockId);
        const resolvedData = resolveBlockDataChange(
          registry,
          current,
          nextData,
          meta,
        );
        const next = blocksRef.current.map((block) =>
          block.id === blockId
            ? ({ ...block, data: resolvedData } as PlanBlock)
            : block,
        );
        commit(next);
      },
      legacyBlockSelfEdits: planLegacyBlockSelfEdits,
      renderLegacyBlock: (
        block: PlanBlock,
        { editing }: { editing: boolean },
      ) => (
        <PlanBlockView
          block={block}
          onChange={
            editing
              ? (nextBlock) => {
                  const next = blocksRef.current.map((current) =>
                    current.id === block.id
                      ? (nextBlock as PlanBlock)
                      : current,
                  );
                  commit(next);
                }
              : undefined
          }
          onRichTextChange={(blockId, markdown) => {
            const next = blocksRef.current.map((current) =>
              current.id === blockId && current.type === "rich-text"
                ? ({
                    ...current,
                    data: { ...current.data, markdown },
                  } as PlanBlock)
                : current,
            );
            commit(next);
          }}
          onVisualQuestionsSubmit={(summary) =>
            onVisualQuestionsSubmitRef.current?.(summary)
          }
          compactVisuals={compactVisuals}
          editingDisabled={!editing}
          contentUpdatedAt={legacyCtxRef.current.contentUpdatedAt}
          planId={legacyCtxRef.current.planId}
          collabUser={legacyCtxRef.current.collabUser}
        />
      ),
    }),
    [editable, notionCompatibleOnly], // eslint-disable-line react-hooks/exhaustive-deps
  );

  return (
    <div
      ref={rootRef}
      className="plan-nested-document-editor-region"
      data-container-block-id={containerBlockId}
      data-region-id={regionId}
      data-region-label={regionLabel}
    >
      {storagePrompt}
      <PlanBlockDataProvider value={dataValue}>
        <SharedRichEditor
          value={value}
          onChange={handleChange}
          contentUpdatedAt={contentUpdatedAt}
          editable={editable}
          dialect="gfm"
          features={{ image: false }}
          extraExtensions={extraExtensions}
          slashItems={slashItems}
          getMarkdown={getMarkdown}
          setContent={setContent}
          parseValue={false}
          normalizeValue={normalizeValue}
          initialAppliedUpdatedAt={null}
          wrapperClassName={NESTED_WRAPPER_CLASS}
          className="plan-nested-document-editor-surface"
          editorClassName="plan-nested-document-editor-prose"
        />
      </PlanBlockDataProvider>
    </div>
  );
}
