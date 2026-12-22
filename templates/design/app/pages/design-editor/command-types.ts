import type { PromptComposerSubmitOptions } from "@agent-native/toolkit/app/chat/composer/index";
import type { CodeLayerNode, CodeLayerTreeNode } from "@shared/code-layer";
import type { DesignHarnessOptions } from "@shared/design-harness/options";

import type {
  ElementInfo,
  PortableStyleSnapshot,
} from "@/components/design/types";
import type { UploadedFile } from "@/components/editor/PromptDialog";
import type { DesignClipboardManagedStyleSnapshot } from "@/lib/design-clipboard-managed-styles";
import type {
  DesignClipboardCanvasRect,
  RelativePositionOffset,
} from "@/lib/design-import";

import type { PendingLiveStructureEdit } from "./pending-edits";

export type DesignCanvasEmbeddedFrame = {
  viewportWidth: number;
  viewportHeight: number;
  displayWidth: number;
  displayHeight: number;
  fluid?: boolean;
  contentOffsetX?: number;
  contentOffsetY?: number;
};

export type TextCommitStatus = "accepted" | "refused";

export interface LocalhostSourceRevision {
  designId: string;
  connectionId: string;
  path: string;
  versionHash: string;
}

export interface LiveScreenSnapshot {
  sourceRevision?: LocalhostSourceRevision;
  sourceReadError?: string;
  url: string;
  html: string;
  status?: number;
  contentType?: string;
}

export interface RuntimeLayerSnapshot {
  html: string;
  nodeCount: number;
  documentId?: string;
  reservationToken?: string;
}

export type PendingStructureVerificationStatus =
  | "idle"
  | "checking-source"
  | "awaiting-source"
  | "awaiting-runtime"
  | "conflict";

export interface PendingStructureVerificationSource {
  connectionId: string;
  path: string;
  baselineVersionHash: string;
}

export interface PendingStructureVerificationSession {
  requestId: number;
  cancelled: boolean;
  abortController: AbortController;
  edits: PendingLiveStructureEdit[];
  sources: PendingStructureVerificationSource[];
}

export type PostAuthDesignIntent = "save" | "share";

export type ShareExportFormat = "html" | "png" | "svg" | "zip";

export interface CodingHandoffResult {
  clipboardText?: string;
  prompt?: string;
  rawUrl?: string;
  zipUrl?: string;
  fileCount?: number;
}

export interface CanvasLayerClipboardEntry {
  html: string;
  rootNodeId?: string;
  sourceParentNodeId?: string;
  sourceFileId: string;
  sourceRelativeOffset?: RelativePositionOffset | null;
  /**
   * The original's canvas-space box when it was copied. Absent means unknown
   * (no authored position, a live screen, or an older payload), never 0,0.
   */
  sourceCanvasRect?: DesignClipboardCanvasRect;
  portableStyleSnapshot?: PortableStyleSnapshot;
  styleSnapshotCaptureFailed?: boolean;
  managedStyleSnapshot?: DesignClipboardManagedStyleSnapshot;
}

export interface SelectedCanvasLayerSnapshot extends CanvasLayerClipboardEntry {
  node: CodeLayerNode;
  repeat?: ElementInfo["repeat"];
  styleSnapshotReadOnDemand?: boolean;
  sourceIndex: number;
  tree: CodeLayerTreeNode[];
}

export type PatchProofStatus =
  | "runtime"
  | "queued"
  | "applied"
  | "failed"
  | "rolledBack";

export interface PatchProofState {
  id: string;
  fileId: string;
  filename: string;
  selector: string;
  sourceId?: string;
  property: string;
  previousValue?: string;
  nextValue: string;
  previousContent?: string;
  capability: string;
  confidence?: number;
  status: PatchProofStatus;
  error?: string;
  createdAt: number;
}

export interface RetryablePrompt {
  designOptions?: DesignHarnessOptions;
  prompt: string;
  files: UploadedFile[];
  model?: PromptComposerSubmitOptions["model"] | undefined;
  engine?: PromptComposerSubmitOptions["engine"] | undefined;
  effort?: PromptComposerSubmitOptions["effort"] | undefined;
  contextItems?: PromptComposerSubmitOptions["contextItems"] | undefined;
  references?: PromptComposerSubmitOptions["references"] | undefined;
  attempt?: number | undefined;
  autoRetry?: boolean | undefined;
  source?: string | undefined;
  templateId?: string | undefined;
  outputBaselineFiles?: Array<{ id: string; contentHash: string }> | undefined;
  templateBaselineFiles?:
    | Array<{ id: string; contentHash: string }>
    | undefined;
}
