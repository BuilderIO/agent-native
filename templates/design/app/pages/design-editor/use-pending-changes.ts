import { useActionQuery } from "@agent-native/core/client/hooks";
import type { AppFrameCapture, SourceAnchor } from "@shared/app-frames";
import {
  ALREADY_BUILT_STATUSES,
  isAlreadyBuilt,
  type BuildRow,
} from "@shared/build-status";
import {
  changeKey,
  copiesOf,
  diffFrameAgainstCapture,
  dismissPendingChange,
  isAnchored,
  setElementVariant,
  setJustThisOne,
  type PendingChange,
} from "@shared/pending-changes";
import { sourceContentHash } from "@shared/source-workspace";
import { useCallback, useMemo, useRef } from "react";

import type { DesignFile } from "./types";

export const MAX_PENDING_FRAMES = 50;

interface Baseline {
  html: string;
  capturedAt: string;
  capturedAfterRunId: string | null;
  sourceScreenId?: string;
  location: AppFrameCapture["location"];
  elements: AppFrameCapture["elements"];
}

export interface PendingChangesState {
  changes: readonly PendingChange[];
  buildableChanges: readonly PendingChange[];
  countsByFrame: Readonly<Record<string, number>>;
  titleByFrame: Readonly<Record<string, string>>;
  status: "loading" | "error" | "ready";
  truncated: boolean;
  elementsByFrame: Readonly<Record<string, AppFrameCapture["elements"]>>;
  captureRunIdByFrame: Readonly<Record<string, string | null>>;
  capturedAtByFrame: Readonly<Record<string, string>>;
  captureByFrame: Readonly<
    Record<
      string,
      Pick<AppFrameCapture, "location"> & { sourceScreenId?: string }
    >
  >;
  dismiss: (change: PendingChange) => boolean;
  designSystemMarks: (
    frameId: string,
    nodeId: string,
  ) => { variant?: string; tokens?: Record<string, string> } | undefined;
  setVariant: (frameId: string, nodeId: string, variant: string) => boolean;
  copiesOf: (
    frameId: string,
    nodeId: string,
  ) => { count: number; justThisOne: boolean } | null;
  setJustThisOne: (frameId: string, nodeId: string, on: boolean) => boolean;
  dismissAll: () => boolean;
  anchorFileOf: (frameId: string, nodeId: string) => string | null;
  anchorOf: (frameId: string, nodeId: string) => SourceAnchor | null;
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
  const titleByFrame = useMemo(
    () =>
      Object.fromEntries(
        files
          .filter((file) => file.fileType === "html")
          .map((file) => [file.id, file.filename]),
      ),
    [files],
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
  const { data: listed } = useActionQuery<{
    changes: PendingChange[];
    statusByKey: Record<string, BuildRow["status"]>;
    savedHashByFrame: Record<string, string>;
  }>("list-frame-changes", { designId: designId ?? "" }, { enabled: active });
  const { data: builds } = useActionQuery<{
    running: boolean;
    statusByKey: Record<string, BuildRow["status"]>;
  }>("read-build-batch", { designId: designId ?? "" }, { enabled: active });
  // read-build-batch keeps statuses visible when list-frame-changes fails.
  const statusByKey = listed?.statusByKey ?? builds?.statusByKey;
  const running = builds?.running ?? false;

  const diffCache = useRef(
    new Map<
      string,
      { html: string; baseline: Baseline; changes: PendingChange[] }
    >(),
  );
  const diffed = useMemo(() => {
    if (!baselines) return [];
    const authorByNode = new Map(
      (listed?.changes ?? []).map((c) => [
        `${c.frameId}|${c.nodeId}`,
        c.author,
      ]),
    );
    return Object.entries(baselines).flatMap(([frameId, baseline]) => {
      const html = getScreenContent(frameId);
      // The server diff is authoritative; only unsaved local edits are diffed here.
      if (listed?.savedHashByFrame[frameId] === sourceContentHash(html)) {
        return listed.changes.filter((c) => c.frameId === frameId);
      }
      const cached = diffCache.current.get(frameId);
      if (cached?.html === html && cached.baseline === baseline) {
        return cached.changes;
      }
      const next = diffFrameAgainstCapture({ id: frameId, html }, baseline).map(
        (c) => ({
          ...c,
          author: authorByNode.get(`${frameId}|${c.nodeId}`) ?? {
            kind: "user" as const,
          },
        }),
      );
      diffCache.current.set(frameId, { html, baseline, changes: next });
      return next;
    });
  }, [baselines, listed, files, activeContent, getScreenContent]);
  const changes = useMemo(
    () =>
      diffed.filter((change) => {
        // Build never sends style-rule changes, so they cannot be built or discarded here.
        if (change.rule) return false;
        const status = statusByKey?.[changeKey(change)];
        return !status || !ALREADY_BUILT_STATUSES.includes(status);
      }),
    [diffed, statusByKey],
  );
  const buildableChanges = useMemo(
    () =>
      changes.filter((change) => {
        const status = statusByKey?.[changeKey(change)];
        return (
          isAnchored(change) && (!status || !isAlreadyBuilt(status, running))
        );
      }),
    [changes, statusByKey, running],
  );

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
      let html = dismissPendingChange(
        getScreenContent(change.frameId),
        change,
        baseline,
      );
      if (html === null) return false;
      const nodeHasOthers = changes.some(
        (other) =>
          other.frameId === change.frameId &&
          other.nodeId === change.nodeId &&
          other.property !== change.property,
      );
      if (!nodeHasOthers) {
        html = setJustThisOne(html, change.nodeId, false) ?? html;
      }
      applyFileContentUpdate(change.frameId, html);
      return true;
    },
    [baselines, changes, getScreenContent, applyFileContentUpdate],
  );

  const copiesCache = useRef(
    new Map<
      string,
      {
        html: string;
        baseline: Baseline;
        result: ReturnType<PendingChangesState["copiesOf"]>;
      }
    >(),
  );

  const copiesForNode = useCallback(
    (frameId: string, nodeId: string) => {
      const baseline = baselines?.[frameId];
      if (!baseline) return null;
      const html = getScreenContent(frameId);
      const key = `${frameId}\0${nodeId}`;
      const cached = copiesCache.current.get(key);
      if (cached?.html === html && cached.baseline === baseline) {
        return cached.result;
      }
      const result = copiesOf(baseline.elements, html, nodeId);
      copiesCache.current.set(key, { html, baseline, result });
      return result;
    },
    [baselines, getScreenContent],
  );

  const markJustThisOne = useCallback(
    (frameId: string, nodeId: string, on: boolean) => {
      const html = setJustThisOne(getScreenContent(frameId), nodeId, on);
      if (html === null) return false;
      applyFileContentUpdate(frameId, html);
      return true;
    },
    [getScreenContent, applyFileContentUpdate],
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
      const frameChanges = changes.filter((c) => c.frameId === frameId);
      let frameDismissed = true;
      for (const change of frameChanges) {
        const next = dismissPendingChange(html, change, baseline);
        if (next === null) {
          allDismissed = false;
          frameDismissed = false;
        } else html = next;
      }
      if (frameDismissed) {
        for (const nodeId of new Set(frameChanges.map((c) => c.nodeId))) {
          html = setJustThisOne(html, nodeId, false) ?? html;
        }
      }
      if (html !== original) applyFileContentUpdate(frameId, html);
    }
    return allDismissed;
  }, [baselines, changes, getScreenContent, applyFileContentUpdate]);

  const elementsByFrame = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(baselines ?? {}).map(([frameId, baseline]) => [
          frameId,
          baseline.elements,
        ]),
      ),
    [baselines],
  );

  const capturedAtByFrame = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(baselines ?? {}).map(([frameId, baseline]) => [
          frameId,
          baseline.capturedAt,
        ]),
      ),
    [baselines],
  );

  const captureByFrame = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(baselines ?? {}).map(([frameId, baseline]) => [
          frameId,
          {
            location: baseline.location,
            ...(baseline.sourceScreenId
              ? { sourceScreenId: baseline.sourceScreenId }
              : {}),
          },
        ]),
      ),
    [baselines],
  );

  const captureRunIdByFrame = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(baselines ?? {}).map(([frameId, baseline]) => [
          frameId,
          baseline.capturedAfterRunId,
        ]),
      ),
    [baselines],
  );

  return {
    changes,
    buildableChanges,
    countsByFrame,
    titleByFrame,
    designSystemMarks,
    setVariant,
    elementsByFrame,
    captureRunIdByFrame,
    capturedAtByFrame,
    captureByFrame,
    copiesOf: copiesForNode,
    setJustThisOne: markJustThisOne,
    anchorFileOf: (frameId: string, nodeId: string) =>
      new Map(Object.entries(baselines?.[frameId]?.elements ?? {})).get(nodeId)
        ?.anchor.file ?? null,
    anchorOf: (frameId: string, nodeId: string) =>
      new Map(Object.entries(baselines?.[frameId]?.elements ?? {})).get(nodeId)
        ?.anchor ?? null,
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
