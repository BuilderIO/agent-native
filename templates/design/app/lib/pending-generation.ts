import { parseAgentChatReferences } from "@agent-native/core/shared";
import { type PromptComposerSubmitOptions } from "@agent-native/toolkit/app/chat/composer/index";
import { isBoardFile } from "@shared/board-file";
import { normalizedDesignFileType } from "@shared/design-files";
import type { DesignHarnessOptions } from "@shared/design-harness/options";
import { readGenerationAttemptMarker } from "@shared/generation-attempt-marker";
import { sourceContentHash } from "@shared/source-workspace";

import type { UploadedFile } from "@/components/editor/PromptDialog";
import { MissingVisualImagePayloadError } from "@/lib/chat-image-attachments";

export const PENDING_GENERATION_STALE_MS = 30 * 60_000;

export interface PendingGeneration {
  designOptions?: DesignHarnessOptions;
  prompt?: string;
  files?: UploadedFile[];
  title?: string;
  source?: string;
  templateId?: string;
  model?: PromptComposerSubmitOptions["model"];
  engine?: PromptComposerSubmitOptions["engine"];
  effort?: PromptComposerSubmitOptions["effort"];
  contextItems?: PromptComposerSubmitOptions["contextItems"];
  references?: PromptComposerSubmitOptions["references"];
  autoGenerate?: boolean;
  skipQuestions?: boolean;
  attempt?: number;
  createdAt?: number;
  startedAt?: number;
  runTabId?: string;
  previousRunId?: string;
  previousRunBaselineVerified?: boolean;
  currentRunId?: string;
  currentTurnId?: string;
  outputBaselineFiles?: Array<{ id: string; contentHash: string }>;
  templateBaselineFiles?: Array<{ id: string; contentHash: string }>;
  /**
   * The design's generation attempt marker when this run was submitted: `null`
   * for none, absent when it could not be read.
   */
  generationAttemptBaseline?: string | null;
}

/** The marker to persist as a baseline, or `undefined` when `data` is unreadable. */
export function generationAttemptBaselineFromDesignData(
  data: unknown,
): string | null | undefined {
  const marker = readGenerationAttemptMarker(data);
  return marker.status === "readable" ? marker.attemptId : undefined;
}

export interface PreviousRunBaseline {
  runId: string | null;
  verified: boolean;
  turnId?: string;
}

export function resolvePendingGenerationOutputBaseline(
  persisted: PendingGeneration["outputBaselineFiles"],
  live: PendingGeneration["outputBaselineFiles"],
): PendingGeneration["outputBaselineFiles"] {
  return persisted ?? live;
}

export function resolvePreviousRunBaseline(
  baseline: PreviousRunBaseline | null | undefined,
  pending: Pick<
    PendingGeneration,
    | "currentRunId"
    | "currentTurnId"
    | "previousRunId"
    | "previousRunBaselineVerified"
  > | null,
): PreviousRunBaseline {
  if (baseline && (baseline.verified || baseline.runId)) {
    const turnId =
      baseline.runId &&
      (baseline.turnId ||
        (baseline.runId === pending?.currentRunId
          ? pending.currentTurnId
          : undefined));
    return {
      runId: baseline.runId,
      verified: baseline.verified || Boolean(baseline.runId),
      ...(turnId ? { turnId } : {}),
    };
  }

  const runId = pending?.currentRunId ?? pending?.previousRunId ?? null;
  return {
    runId,
    verified: Boolean(runId) || pending?.previousRunBaselineVerified === true,
    ...(pending?.currentRunId && pending.currentTurnId
      ? { turnId: pending.currentTurnId }
      : {}),
  };
}

function isGenerationOutputFile(file: {
  filename?: string;
  fileType?: string;
}): boolean {
  if (file.filename && isBoardFile(file.filename)) return false;
  return normalizedDesignFileType(file.fileType ?? "html") === "html";
}

export function generationOutputFiles<
  T extends { filename?: string; fileType?: string } = {
    filename?: string;
    fileType?: string;
  },
>(files: readonly T[]): T[] {
  return files.filter(isGenerationOutputFile);
}

export function snapshotGenerationOutputBaseline(
  files: readonly {
    id: string;
    filename?: string;
    fileType?: string;
    content: string;
  }[],
): Array<{ id: string; contentHash: string }> {
  return generationOutputFiles(files).map((file) => ({
    id: file.id,
    contentHash: sourceContentHash(file.content),
  }));
}

export function shouldSkipPendingGenerationResume<
  T extends {
    id: string;
    filename?: string;
    fileType?: string;
    content: string;
    createdAt?: string | null;
    updatedAt?: string | null;
  },
>(pending: PendingGeneration, files: readonly T[]): boolean {
  if (pending.templateId) return false;

  if (
    pending.outputBaselineFiles === undefined &&
    generationOutputFiles(files).length > 0
  ) {
    return !isPendingGenerationStale(pending);
  }

  return hasPendingGenerationOutput(pending, files);
}

export function hasPendingGenerationOutput(
  _pending: PendingGeneration | null,
  _files: readonly {
    id: string;
    filename?: string;
    fileType?: string;
    content: string;
    createdAt?: string | null;
    updatedAt?: string | null;
  }[],
): boolean {
  // Design file changes carry no active run identity, so only run status can
  // confirm that changed or newly created files came from this generation.
  return false;
}

export function pendingGenerationKey(id: string): string {
  return `design.pending-generation.${id}`;
}

export function writePendingGeneration(
  id: string,
  pending: PendingGeneration,
): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      pendingGenerationKey(id),
      JSON.stringify({
        ...pending,
        createdAt: pending.createdAt ?? Date.now(),
      }),
    );
  } catch {
    // Storage may be unavailable; generation can still continue via chat.
  }
}

export function patchPendingGeneration(
  id: string | undefined,
  patch: Partial<PendingGeneration>,
): void {
  if (typeof window === "undefined" || !id) return;
  const current = readPendingGeneration(id, { allowUntimestamped: true });
  writePendingGeneration(id, { ...(current ?? {}), ...patch });
}

export function clearPendingGeneration(id: string | undefined): void {
  if (typeof window === "undefined" || !id) return;
  try {
    window.sessionStorage.removeItem(pendingGenerationKey(id));
  } catch {
    // Storage may be unavailable.
  }
}

export function failPendingGenerationForMissingImagePayload(
  id: string | undefined,
  error: unknown,
  message: string,
  setGenerationIssue: (message: string) => void,
  setHasPendingGeneration: (pending: boolean) => void,
): boolean {
  if (!(error instanceof MissingVisualImagePayloadError)) return false;
  clearPendingGeneration(id);
  setGenerationIssue(message);
  setHasPendingGeneration(false);
  return true;
}

function readStoredPendingGeneration(
  id: string | undefined,
  options: { consume?: boolean; allowUntimestamped?: boolean } = {},
): PendingGeneration | null {
  if (typeof window === "undefined" || !id) return null;
  const key = pendingGenerationKey(id);
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingGeneration;
    if (!parsed || typeof parsed !== "object") {
      window.sessionStorage.removeItem(key);
      return null;
    }
    const hasTimestamp =
      typeof parsed.createdAt === "number" ||
      typeof parsed.startedAt === "number";
    if (!hasTimestamp && !options.allowUntimestamped) return null;
    if (options.consume) {
      window.sessionStorage.removeItem(key);
    }
    return parsed;
  } catch {
    window.sessionStorage.removeItem(key);
    return null;
  }
}

export function readPendingGeneration(
  id: string | undefined,
  options: { consume?: boolean; allowUntimestamped?: boolean } = {},
): PendingGeneration | null {
  const pending = readStoredPendingGeneration(id, options);
  if (!pending || pending.references === undefined) return pending;
  return {
    ...pending,
    references: parseAgentChatReferences(pending.references),
  };
}

export function isPendingGenerationStale(
  pending: PendingGeneration | null,
  now = Date.now(),
): boolean {
  if (!pending) return false;
  const timestamp = pending.startedAt ?? pending.createdAt;
  return (
    typeof timestamp === "number" &&
    now - timestamp > PENDING_GENERATION_STALE_MS
  );
}

export function hasFreshPendingGeneration(id: string | undefined): boolean {
  const pending = readPendingGeneration(id);
  if (!pending) return false;
  if (isPendingGenerationStale(pending)) {
    clearPendingGeneration(id);
    return false;
  }
  return true;
}
