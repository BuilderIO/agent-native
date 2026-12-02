import { useActionQuery } from "@agent-native/core/client/hooks";
import {
  diffFrameAgainstCapture,
  dismissPendingChange,
  type PendingChange,
} from "@shared/pending-changes";
import { useCallback, useMemo } from "react";

import type { DesignFile } from "./types";

const MAX_FRAMES = 50;

interface Baselines {
  baselines: Record<
    string,
    {
      html: string;
      elements: Parameters<typeof diffFrameAgainstCapture>[1]["elements"];
    }
  >;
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
}) {
  const frameIds = useMemo(
    () =>
      files
        .filter((file) => file.fileType === "html")
        .map((file) => file.id)
        .slice(0, MAX_FRAMES),
    [files],
  );
  const { data } = useActionQuery<Baselines>(
    "read-frame-baselines",
    { designId: designId ?? "", frameIds },
    { enabled: enabled && !!designId && frameIds.length > 0 },
  );
  const baselines = data?.baselines;

  const changes = useMemo(() => {
    if (!baselines) return [];
    return Object.entries(baselines).flatMap(([frameId, baseline]) =>
      diffFrameAgainstCapture(
        { id: frameId, html: getScreenContent(frameId) },
        baseline,
      ),
    );
  }, [baselines, files, activeContent, getScreenContent]);

  const dismiss = useCallback(
    (change: PendingChange) => {
      const html = dismissPendingChange(
        getScreenContent(change.frameId),
        change,
      );
      if (html !== null) applyFileContentUpdate(change.frameId, html);
      return html !== null;
    },
    [getScreenContent, applyFileContentUpdate],
  );

  return { changes, dismiss };
}
