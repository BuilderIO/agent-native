import { useActionQuery } from "@agent-native/core/client/hooks";
import type { AppFrameCapture } from "@shared/app-frames";
import {
  diffFrameAgainstCapture,
  dismissPendingChange,
  setElementVariant,
  type PendingChange,
} from "@shared/pending-changes";
import { useCallback, useMemo, useRef } from "react";

import type { DesignFile } from "./types";

export const MAX_PENDING_FRAMES = 50;

interface Baseline {
  html: string;
  elements: AppFrameCapture["elements"];
}

export interface PendingChangesState {
  changes: readonly PendingChange[];
  countsByFrame: Readonly<Record<string, number>>;
  status: "loading" | "error" | "ready";
  truncated: boolean;
  dismiss: (change: PendingChange) => boolean;
  designSystemMarks: (
    frameId: string,
    nodeId: string,
  ) => { variant?: string; tokens?: Record<string, string> } | undefined;
  setVariant: (frameId: string, nodeId: string, variant: string) => boolean;
  dismissAll: () => boolean;
}

export function usePendingChanges({
  designId,
  enabled,
  files,
  activeContent,
  getScreenContent,
  applyFileContentUpdate,
}: {
  designId: string | undefined;
  enabled: boolean;
  files: readonly DesignFile[];
  activeContent: string;
  getScreenContent: (screenId: string) => string;
  applyFileContentUpdate: (fileId: string, content: string) => unknown;
}): PendingChangesState {
  const htmlFileIds = useMemo(
    () =>
      files.filter((file) => file.fileType === "html").map((file) => file.id),
    [files],
  );
  const frameIds = useMemo(
    () => htmlFileIds.slice(0, MAX_PENDING_FRAMES),
    [htmlFileIds],
  );
  const active = enabled && !!designId && frameIds.length > 0;
  const { data, isPending, isError } = useActionQuery<{
    baselines: Record<string, Baseline>;
  }>(
    "read-frame-baselines",
    { designId: designId ?? "", frameIds },
    { enabled: active },
  );
  const baselines = data?.baselines;

  const diffCache = useRef(
    new Map<
      string,
      { html: string; baseline: Baseline; changes: PendingChange[] }
    >(),
  );
  const changes = useMemo(() => {
    if (!baselines) return [];
    return Object.entries(baselines).flatMap(([frameId, baseline]) => {
      const html = getScreenContent(frameId);
      const cached = diffCache.current.get(frameId);
      if (cached?.html === html && cached.baseline === baseline) {
        return cached.changes;
      }
      const next = diffFrameAgainstCapture({ id: frameId, html }, baseline);
      diffCache.current.set(frameId, { html, baseline, changes: next });
      return next;
    });
  }, [baselines, files, activeContent, getScreenContent]);

  const countsByFrame = useMemo(() => {
    if (!baselines) return {};
    const counts: Record<string, number> = Object.fromEntries(
      Object.keys(baselines).map((frameId) => [frameId, 0]),
    );
    for (const change of changes) {
      counts[change.frameId] = (counts[change.frameId] ?? 0) + 1;
    }
    return counts;
  }, [baselines, changes]);

  const dismiss = useCallback(
    (change: PendingChange) => {
      const baseline = baselines?.[change.frameId];
      if (!baseline) return false;
      const html = dismissPendingChange(
        getScreenContent(change.frameId),
        change,
        baseline,
      );
      if (html === null) return false;
      applyFileContentUpdate(change.frameId, html);
      return true;
    },
    [baselines, getScreenContent, applyFileContentUpdate],
  );

  const designSystemMarks = useCallback(
    (frameId: string, nodeId: string) => {
      const element = baselines?.[frameId]?.elements[nodeId];
      if (!element || (!element.variant && !element.tokens)) return undefined;
      return {
        ...(element.variant ? { variant: element.variant } : {}),
        ...(element.tokens ? { tokens: element.tokens } : {}),
      };
    },
    [baselines],
  );

  const setVariant = useCallback(
    (frameId: string, nodeId: string, variant: string) => {
      const html = setElementVariant(
        getScreenContent(frameId),
        nodeId,
        variant,
      );
      if (html === null) return false;
      applyFileContentUpdate(frameId, html);
      return true;
    },
    [getScreenContent, applyFileContentUpdate],
  );
  const dismissAll = useCallback(() => {
    let allDismissed = true;
    for (const [frameId, baseline] of Object.entries(baselines ?? {})) {
      const original = getScreenContent(frameId);
      let html = original;
      for (const change of changes.filter((c) => c.frameId === frameId)) {
        const next = dismissPendingChange(html, change, baseline);
        if (next === null) allDismissed = false;
        else html = next;
      }
      if (html !== original) applyFileContentUpdate(frameId, html);
    }
    return allDismissed;
  }, [baselines, changes, getScreenContent, applyFileContentUpdate]);

  return {
    changes,
    countsByFrame,
    designSystemMarks,
    setVariant,
    dismissAll,
    status: !active
      ? "ready"
      : isError
        ? "error"
        : isPending
          ? "loading"
          : "ready",
    truncated: htmlFileIds.length > MAX_PENDING_FRAMES,
    dismiss,
  };
}
