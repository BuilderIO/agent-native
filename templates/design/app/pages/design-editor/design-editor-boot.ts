import { useEffect, useRef, useState } from "react";

import { useSourceDownloadFraction } from "@/lib/source-download-progress";

import type { SourceHydration } from "./source-hydration";

const LOADING_REVEAL_MS = 200;
const LOADING_MIN_VISIBLE_MS = 300;
const FIRST_FRAME_WAIT_MS = 5000;
const PROGRESS_BAR_MIN_BYTES = 256 * 1024;
const PROGRESS_BAR_AFTER_MS = 1500;

interface BootFile {
  id: string;
  filename: string;
  fileType: string;
  contentBytes?: number | null | undefined;
}

export function firstScreenSource(
  files: readonly BootFile[],
  activeFileId: string | null,
): BootFile | undefined {
  return (
    files.find((file) => file.id === activeFileId) ??
    files.find(
      (file) => file.fileType === "html" && file.filename !== "__board__.html",
    )
  );
}

export function designEditorLoading(input: {
  designLoading: boolean;
  canvasImagesReady: boolean;
  hasDesign: boolean;
  pendingGenerationActive: boolean;
  shellMode: boolean;
  designAccessStatusLoading: boolean;
  designAccessStatusSettled: boolean;
  sourceMetadata: readonly BootFile[];
  activeFileId: string | null;
  sourceLoader: SourceHydration | null;
}): boolean {
  if (input.pendingGenerationActive && !input.hasDesign) return false;
  if (input.designLoading || !input.canvasImagesReady) return true;
  if (!input.hasDesign) {
    return (
      input.shellMode ||
      input.designAccessStatusLoading ||
      !input.designAccessStatusSettled
    );
  }
  if (input.shellMode) return false;
  const target = firstScreenSource(input.sourceMetadata, input.activeFileId);
  if (!target) return false;
  const state = input.sourceLoader?.get(target.id);
  return !state || state.status === "unloaded" || state.status === "loading";
}

export function useDesignEditorProgress(input: {
  designLoading: boolean;
  canvasImagesReady: boolean;
  sourceMetadata: readonly BootFile[];
  activeFileId: string | null;
  sourceLoader: SourceHydration | null;
  loading: boolean;
  progressDue: boolean;
}): number | undefined {
  const target = firstScreenSource(input.sourceMetadata, input.activeFileId);
  const downloaded = useSourceDownloadFraction(
    target?.id,
    target?.contentBytes,
  );
  const sourceReady =
    target !== undefined &&
    input.sourceLoader?.get(target.id).status === "ready";
  const large = (target?.contentBytes ?? 0) >= PROGRESS_BAR_MIN_BYTES;
  if (!large && !input.progressDue) return undefined;
  let progress = 0;
  if (!input.designLoading) progress += 20;
  if (input.canvasImagesReady) progress += 5;
  if (sourceReady) progress += 55;
  else if (downloaded !== undefined) progress += 55 * downloaded;
  if (!input.loading) progress += 20;
  return Math.round(progress);
}

export function useDesignEditorBoot(
  input: Parameters<typeof designEditorLoading>[0],
): { loading: boolean; screenUp: boolean; progress: number | undefined } {
  const raw = designEditorLoading(input);
  const booted = useRef(false);
  if (!raw) booted.current = true;
  const loading = raw && !booted.current;
  const hold = useLoadingScreenHold(
    loading,
    firstScreenSource(input.sourceMetadata, input.activeFileId)?.fileType ===
      "html",
  );
  const progress = useDesignEditorProgress({
    designLoading: input.designLoading,
    canvasImagesReady: input.canvasImagesReady,
    sourceMetadata: input.sourceMetadata,
    activeFileId: input.activeFileId,
    sourceLoader: input.sourceLoader,
    loading,
    progressDue: hold.progressDue,
  });
  return { loading, screenUp: hold.up, progress };
}

export function useLoadingScreenHold(
  loading: boolean,
  expectFrame = true,
): {
  up: boolean;
  progressDue: boolean;
} {
  const startedAt = useRef<number | null>(null);
  const [phase, setPhase] = useState<"loading" | "holding" | "done">(
    loading ? "loading" : "done",
  );
  const [progressDue, setProgressDue] = useState(false);
  if (loading && startedAt.current === null) startedAt.current = Date.now();

  // One timer, never a ticker: this state lives in the editor root, so every
  // tick re-renders the whole editor. Beta loads have skipped this effect's
  // cleanup, and the ticker then ran for the life of the tab.
  useEffect(() => {
    if (!loading) return;
    const timer = window.setTimeout(
      () => setProgressDue(true),
      LOADING_REVEAL_MS + PROGRESS_BAR_AFTER_MS,
    );
    return () => window.clearTimeout(timer);
  }, [loading]);

  useEffect(() => {
    if (loading) {
      if (phase === "done") {
        startedAt.current = Date.now();
        setPhase("loading");
      }
      return;
    }
    if (phase !== "loading" || startedAt.current === null) return;
    const shown = Date.now() - startedAt.current - LOADING_REVEAL_MS;
    setPhase(shown <= 0 ? "done" : "holding");
  });

  useEffect(() => {
    if (phase !== "holding" || startedAt.current === null) return;
    const shown = Math.max(
      0,
      Date.now() - startedAt.current - LOADING_REVEAL_MS,
    );
    let minimumPassed = false;
    const framePainted = () =>
      !expectFrame ||
      (document.querySelector("[data-source-loading]") === null &&
        Array.from(
          document.querySelectorAll<HTMLIFrameElement>(
            "iframe[data-design-preview-iframe]",
          ),
        ).some(
          (frame) =>
            frame.dataset.designSourceType === "localhost" ||
            (frame.contentDocument?.querySelector("body")?.childElementCount ??
              0) > 0,
        ));
    const finish = () => {
      if (minimumPassed && framePainted()) setPhase("done");
    };
    const poll = window.setInterval(finish, 100);
    const minimum = window.setTimeout(
      () => {
        minimumPassed = true;
        finish();
      },
      Math.max(0, LOADING_MIN_VISIBLE_MS - shown),
    );
    const cap = window.setTimeout(() => setPhase("done"), FIRST_FRAME_WAIT_MS);
    return () => {
      window.clearInterval(poll);
      window.clearTimeout(minimum);
      window.clearTimeout(cap);
    };
  }, [phase]);

  return { up: loading || phase !== "done", progressDue };
}
