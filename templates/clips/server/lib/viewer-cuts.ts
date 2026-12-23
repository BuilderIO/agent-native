import { randomUUID } from "node:crypto";

import {
  originalToEdited,
  cutRangesOf,
  parseEdits,
  serializeEdits,
  type EditsJson,
} from "../../app/lib/timestamp-mapping.js";
import { readEditsRecord } from "./pending-redactions.js";

// Only an actual change to the cut list opts an older clip into rendering.
// Other edits, including a split marker, must preserve the current generation.
export function saveViewerCuts(
  previous: string | null | undefined,
  next: EditsJson,
) {
  if (viewerCuts(previous) === "invalid")
    throw new Error("Saved trims could not be read.");
  const before = JSON.stringify(cutRangesOf(parseEdits(previous)));
  const cuts = cutRangesOf(next);
  if (JSON.stringify(cuts) !== before) {
    if (cuts.length) next.viewerCopyId = randomUUID();
    else delete next.viewerCopyId;
  }
  return serializeEdits(next);
}

export function viewerCuts(raw: string | null | undefined) {
  const record = readEditsRecord(raw);
  if (
    !record ||
    (typeof raw === "string" && !raw.trim()) ||
    (record.version !== undefined && record.version !== 1) ||
    (record.trims !== undefined &&
      (!Array.isArray(record.trims) ||
        record.trims.some(
          (t) =>
            !t ||
            !Number.isFinite(t.startMs) ||
            t.startMs < 0 ||
            !Number.isFinite(t.endMs) ||
            t.endMs < t.startMs ||
            typeof t.excluded !== "boolean",
        )))
  )
    return "invalid";
  if (!record.viewerCopyId && record.viewerCopyId !== undefined)
    return "invalid";
  if (!record.viewerCopyId) {
    if (
      process.env.CLIPS_RENDER_EXISTING_TRIMS !== "1" ||
      !cutRangesOf(parseEdits(raw)).length
    )
      return "original";
    return "copy";
  }
  return typeof record.viewerCopyId === "string" &&
    cutRangesOf(parseEdits(raw)).length
    ? "copy"
    : "invalid";
}

export async function discardPreviousCopy(
  id: string,
  previous: string | null | undefined,
  next: string,
) {
  if (
    viewerCuts(previous) !== "copy" ||
    (viewerCuts(next) === "copy" &&
      readEditsRecord(previous)?.viewerCopyId ===
        readEditsRecord(next)?.viewerCopyId)
  )
    return;
  const { discardCopies } = await import("./viewer-copy.js");
  await discardCopies(id, previous);
}

export type ViewerCopy =
  | {
      state: "ready";
      video: string;
      poster: string;
      animation: string;
      revision: string;
    }
  | { state: "preparing" | "failed" };

export async function viewerCopyFor(
  id: string,
  raw: string | null | undefined,
  ownerEmail: string | null | undefined,
  retry = false,
): Promise<ViewerCopy | null> {
  const policy = viewerCuts(raw);
  if (policy === "original") return null;
  if (policy === "invalid") return { state: "failed" };
  try {
    const { resolveViewerCopy } = await import("./viewer-copy.js");
    return await resolveViewerCopy(id, raw, retry, ownerEmail);
  } catch {
    console.warn("[clips] Could not load viewer copy", id);
    return { state: "failed" };
  }
}

export function viewerMessage(state: "preparing" | "failed") {
  return state === "preparing"
    ? "Preparing this clip. It will play when it’s ready."
    : "This clip is unavailable. Its owner can try again.";
}

export async function playerCopy(
  id: string,
  raw: string | null | undefined,
  editor: boolean,
  ownerEmail: string | null | undefined,
) {
  const copy = await viewerCopyFor(id, raw, ownerEmail);
  const ready = !editor && copy?.state === "ready" ? copy : null;
  const edits = ready ? parseEdits(raw) : null;
  return {
    state: copy?.state,
    media: <T extends { id: string }>(rec: T) =>
      ready
        ? {
            ...rec,
            videoUrl: "/api/video/" + encodeURIComponent(rec.id),
            thumbnailUrl: ready.poster,
            animatedThumbnailUrl: ready.animation,
            mediaUpdatedAt: ready.revision,
            sourceAppName: null,
            sourceWindowTitle: null,
          }
        : rec,
    ready,
    blocked: !editor && !!copy && !ready,
    time: <T extends number | null>(ms: T) =>
      edits && ms !== null ? originalToEdited(ms, edits) : ms,
  };
}

// Keep the original metadata for caption and chapter mapping. Only frame
// extraction switches to the rendered file and its compact timeline.
export async function frameRecording(
  rec: import("./public-agent-context.js").PublicAgentRecording,
  owner: boolean,
) {
  if (owner) return rec;
  const copy = await playerCopy(rec.id, rec.editsJson, false, rec.ownerEmail);
  if (copy.blocked) return null;
  if (!copy.ready) return rec;
  return {
    ...rec,
    videoUrl: copy.ready.video,
    videoFormat: "mp4" as const,
    videoSizeBytes: 0,
    editsJson: "{}",
    durationMs: copy.time(rec.durationMs),
    updatedAt: copy.ready.revision,
    mediaUpdatedAt: copy.ready.revision,
    thumbnailUrl: copy.ready.poster,
    sourceAppName: null,
    sourceWindowTitle: null,
  };
}
