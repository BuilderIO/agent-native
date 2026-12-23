import { appApiPath } from "@agent-native/core/client/api-path";
import {
  callAction,
  useActionMutation,
  useActionQuery,
  useSession,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { FileStorageSetupPopover } from "@agent-native/toolkit/app/chat/FileStorageSetupPopover";
import { needsPrivateStitch } from "@shared/stitch-visibility";
import {
  IconPuzzle,
  IconGripVertical,
  IconLoader2,
  IconX,
} from "@tabler/icons-react";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useVideoStorageStatus } from "@/hooks/use-video-storage-status";
import { MAX_UPLOAD_BYTES } from "@/lib/compress";
import { exportConcat } from "@/lib/ffmpeg-export";
import { copyFreshRecordingShareLink } from "@/lib/recording-link";
import { isStorageSetupFailureReason } from "@/lib/storage-failures";
import { formatMs, type CutRange } from "@/lib/timestamp-mapping";
import { postUploadAbort, uploadBlobInChunks } from "@/lib/upload-request";
import { cn } from "@/lib/utils";

export interface StitchManagerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  seedRecordingId?: string;
}

interface RecordingLite {
  id: string;
  title: string;
  durationMs: number;
  thumbnailUrl?: string | null;
  videoFormat?: "webm" | "mp4";
  videoUrl?: string | null;
  width: number;
  height: number;
  hasAudio?: boolean;
  hasCamera?: boolean;
  visibility?: string;
  hasPassword?: boolean;
  expiresAt?: string | null;
  pendingRedactions?: number;
  cuts?: CutRange[];
  mediaUpdatedAt?: string;
}

interface UploadTarget {
  id?: string;
  uploadChunkUrl?: string;
  abortUrl?: string;
}

export function StitchManager({
  open,
  onOpenChange,
  seedRecordingId,
}: StitchManagerProps) {
  const t = useT();
  const { session } = useSession();
  const [queue, setQueue] = useState<RecordingLite[]>([]);
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<"combining" | "uploading">("combining");
  const [progress, setProgress] = useState<number | null>(0);
  const [title, setTitle] = useState(t("stitchManager.defaultTitle"));
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [storageSetupOpen, setStorageSetupOpen] = useState(false);
  const storageCheckInFlight = useRef(false);
  const storageStatus = useVideoStorageStatus(open);
  const storageConfigured =
    storageStatus.data?.configured === true && !storageStatus.isError;

  useEffect(() => {
    if (storageConfigured) setStorageSetupOpen(false);
  }, [storageConfigured]);

  const listQuery = useActionQuery("list-recordings", {
    includeMedia: true,
  });
  const stitch = useActionMutation("stitch-recordings");
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!open) {
      setQueue([]);
      setProgress(0);
      setBusy(false);
      setStorageSetupOpen(false);
    }
  }, [open]);

  useEffect(() => {
    if (storageConfigured) setStorageSetupOpen(false);
  }, [storageConfigured]);

  const available = useMemo(() => {
    const rows: RecordingLite[] = (listQuery.data?.recordings ??
      []) as RecordingLite[];
    return rows.filter((r) => !queue.some((q) => q.id === r.id));
  }, [listQuery.data, queue]);

  useEffect(() => {
    if (!open || !seedRecordingId) return;
    const rows: RecordingLite[] = (listQuery.data?.recordings ??
      []) as RecordingLite[];
    const seed = rows.find((r) => r.id === seedRecordingId);
    if (seed && !queue.some((q) => q.id === seed.id)) {
      setQueue([seed]);
    }
  }, [open, seedRecordingId, listQuery.data, queue]);

  const addToQueue = (r: RecordingLite) => setQueue((q) => [...q, r]);
  const removeFromQueue = (i: number) =>
    setQueue((q) => q.filter((_, j) => j !== i));

  const handleDragStart = (i: number) => setDragIndex(i);
  const handleDragOver = (i: number, e: React.DragEvent) => {
    e.preventDefault();
    if (dragIndex == null || dragIndex === i) return;
    setQueue((q) => {
      const next = [...q];
      const [m] = next.splice(dragIndex, 1);
      next.splice(i, 0, m);
      return next;
    });
    setDragIndex(i);
  };
  const handleDragEnd = () => setDragIndex(null);

  const handleCombine = async () => {
    if (busy || storageCheckInFlight.current) return;
    if (queue.length < 2) {
      toast.error(t("stitchManager.pickAtLeastTwo"));
      return;
    }
    if (queue.some((r) => !r.videoUrl)) {
      toast.error(t("stitchManager.videoUrlMissing"));
      return;
    }
    storageCheckInFlight.current = true;
    try {
      const storageCheck = await storageStatus.refetch();
      if (
        storageCheck.isError ||
        typeof storageCheck.data?.configured !== "boolean"
      ) {
        setStorageSetupOpen(true);
        return;
      }
      if (!storageCheck.data.configured) {
        setStorageSetupOpen(true);
        return;
      }
    } catch {
      setStorageSetupOpen(true);
      return;
    } finally {
      storageCheckInFlight.current = false;
    }
    setBusy(true);
    setPhase("combining");
    setProgress(0);
    let abortUrl: string | null = null;
    try {
      // The list the queue was picked from may be stale: cuts and redactions
      // are read again so the stitch matches what the recordings are now.
      const fresh = await listQuery.refetch();
      if (fresh.isError) throw fresh.error;
      const rows = (fresh.data?.recordings ?? []) as RecordingLite[];
      const sources = queue.map((queued) => {
        const row = rows.find((r) => r.id === queued.id);
        if (!row?.videoUrl || !row.mediaUpdatedAt || !Array.isArray(row.cuts)) {
          throw new Error(t("stitchManager.videoUrlMissing"));
        }
        if ((row.pendingRedactions ?? 0) > 0) {
          throw new Error(
            t("stitchManager.redactionsPending", { title: row.title }),
          );
        }
        return {
          ...row,
          videoUrl: row.videoUrl,
          mediaUpdatedAt: row.mediaUpdatedAt,
          cuts: row.cuts,
        };
      });

      const { blob, width, height, durationMs } = await exportConcat(
        sources.map((r) => ({
          url: r.videoUrl,
          format: r.videoFormat ?? "webm",
          width: r.width,
          height: r.height,
          hasAudio: r.hasAudio !== false,
          durationMs: r.durationMs,
          cuts: r.cuts,
        })),
        (p) => setProgress(p.progress),
      );
      if (blob.size > MAX_UPLOAD_BYTES) {
        throw new Error(t("recordRoute.videoTooLarge"));
      }

      setPhase("uploading");
      setProgress(0);
      const hasAudio = sources.every((r) => r.hasAudio !== false);
      const hasCamera = sources.some((r) => r.hasCamera === true);
      const created = await callAction<
        UploadTarget & { result?: UploadTarget },
        "create-recording"
      >("create-recording", {
        title,
        titleSource: "manual",
        ...(needsPrivateStitch(sources)
          ? { visibility: "private" as const }
          : {}),
        recordingPlatform: "web",
        recordingSource: "file_upload",
        hasAudio,
        hasCamera,
        width,
        height,
        mimeType: "video/mp4",
        sizeBytes: blob.size,
        requestStreaming: true,
      });
      const target = created.result ?? created;
      if (!target.id || !target.uploadChunkUrl) {
        throw new Error(t("recordRoute.uploadFailed"));
      }
      abortUrl = appApiPath(
        target.abortUrl ?? `/api/uploads/${target.id}/abort`,
      );

      // Provenance and the redaction/ownership checks happen before the
      // bytes are sent, so a refusal leaves nothing uploaded.
      await stitch.mutateAsync({
        recordingId: target.id,
        sourceRecordingIds: sources.map((r) => r.id),
        sourceSnapshots: sources.map((r) => ({
          recordingId: r.id,
          mediaUpdatedAt: r.mediaUpdatedAt,
          cuts: r.cuts,
        })),
      });
      await uploadBlobInChunks({
        blob,
        uploadChunkUrl: appApiPath(target.uploadChunkUrl),
        recordingId: target.id,
        mimeType: "video/mp4",
        finalize: { durationMs, width, height, hasAudio, hasCamera },
        onProgress: setProgress,
      });
      abortUrl = null;
      void queryClient.invalidateQueries({
        predicate: (query) =>
          query.queryKey[0] === "action" &&
          query.queryKey[1] === "list-recordings",
      });

      const newRecordingId = target.id;
      const copied = await copyFreshRecordingShareLink(newRecordingId, session);
      if (copied) {
        toast.success(t("stitchManager.created"), {
          description: t("recordRoute.linkCopied"),
        });
      } else {
        toast.success(t("stitchManager.created"), {
          action: {
            label: t("recordRoute.copyLinkAction"),
            onClick: () => {
              void copyFreshRecordingShareLink(newRecordingId, session);
            },
          },
        });
      }
      onOpenChange(false);
      return { id: newRecordingId };
    } catch (err: unknown) {
      console.error(err);
      const failure = err as {
        message?: string;
        name?: string;
        errorCode?: string;
      } | null;
      if (abortUrl) {
        void postUploadAbort(abortUrl, {
          reason: failure?.message ?? "Stitch upload failed",
          failureCode: "upload_failed",
        }).catch((abortError) => {
          console.warn("[clips] stitch upload cleanup failed", abortError);
        });
      }
      if (
        failure?.errorCode === "storage_setup_required" ||
        isStorageSetupFailureReason(failure?.message)
      ) {
        setStorageSetupOpen(true);
      } else {
        toast.error(
          failure?.name === "ExportTimeoutError"
            ? t("stitchManager.timeout")
            : (failure?.message ?? t("stitchManager.failed")),
        );
      }
    } finally {
      setBusy(false);
      setProgress(0);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(760px,calc(100vh-32px))] max-w-3xl flex-col gap-0">
        <DialogHeader className="shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <IconPuzzle className="w-4 h-4 text-primary" />
            {t("stitchManager.title")}
          </DialogTitle>
        </DialogHeader>

        <div className="grid min-h-[320px] flex-1 grid-cols-2 gap-3">
          <div className="flex min-h-0 min-w-0 flex-col rounded-md border">
            <div className="px-3 py-2 text-xs font-medium border-b">
              {t("navigation.library")}
            </div>
            <ScrollArea className="min-h-0 flex-1">
              {available.length === 0 ? (
                <div className="p-3 text-xs text-muted-foreground">
                  {t("stitchManager.noOtherRecordings")}
                </div>
              ) : (
                available.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => addToQueue(r)}
                    className="w-full text-left flex items-center gap-2 px-2 py-1.5 hover:bg-accent text-xs"
                  >
                    {r.thumbnailUrl ? (
                      <img
                        src={r.thumbnailUrl}
                        className="w-10 h-6 object-cover rounded bg-black"
                        alt=""
                      />
                    ) : (
                      <div className="w-10 h-6 rounded bg-black/40" />
                    )}
                    <div className="flex-1 truncate">{r.title}</div>
                    <div className="text-muted-foreground font-mono">
                      {formatMs(r.durationMs)}
                    </div>
                  </button>
                ))
              )}
            </ScrollArea>
          </div>

          <div className="flex min-h-0 min-w-0 flex-col rounded-md border">
            <div className="px-3 py-2 text-xs font-medium border-b flex items-center justify-between">
              <span>{t("stitchManager.combineOrder")}</span>
              <span className="text-muted-foreground">
                {queue.length} ·{" "}
                {formatMs(queue.reduce((s, r) => s + r.durationMs, 0))}
              </span>
            </div>
            <ScrollArea className="min-h-0 flex-1">
              {queue.length === 0 ? (
                <div className="p-3 text-xs text-muted-foreground">
                  {t("stitchManager.emptyQueue")}
                </div>
              ) : (
                queue.map((r, i) => (
                  <div
                    key={r.id}
                    draggable
                    onDragStart={() => handleDragStart(i)}
                    onDragOver={(e) => handleDragOver(i, e)}
                    onDragEnd={handleDragEnd}
                    className={cn(
                      "flex items-center gap-2 px-2 py-1.5 border-b border-border/60 text-xs",
                      dragIndex === i && "bg-accent",
                    )}
                  >
                    <IconGripVertical className="w-3.5 h-3.5 text-muted-foreground cursor-grab" />
                    <span className="w-5 text-[10px] text-muted-foreground">
                      {i + 1}
                    </span>
                    <div className="flex-1 truncate">{r.title}</div>
                    <div className="text-muted-foreground font-mono">
                      {formatMs(r.durationMs)}
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6 w-6 p-0"
                      onClick={() => removeFromQueue(i)}
                    >
                      <IconX className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ))
              )}
            </ScrollArea>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 pt-4">
          <label className="text-xs text-muted-foreground">
            {t("stitchManager.titleLabel")}
          </label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="flex-1 h-8 px-2 text-sm bg-transparent border rounded"
          />
        </div>

        {busy && (
          <div className="flex shrink-0 items-center gap-2 pt-3 text-xs text-muted-foreground">
            <IconLoader2 className="w-4 h-4 animate-spin" />
            {progress === null
              ? t("stitchManager.combiningWithoutProgress")
              : t(
                  phase === "combining"
                    ? "stitchManager.combining"
                    : "stitchManager.uploading",
                  { progress: Math.round(progress * 100) },
                )}
          </div>
        )}

        <DialogFooter className="shrink-0 pt-4">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button onClick={handleCombine} disabled={busy || queue.length < 2}>
            {busy ? (
              <IconLoader2 className="w-4 h-4 mr-1 animate-spin" />
            ) : (
              <IconPuzzle className="w-4 h-4 mr-1" />
            )}
            {t("stitchManager.combine")}
          </Button>
        </DialogFooter>
      </DialogContent>
      <FileStorageSetupPopover
        open={storageSetupOpen}
        onOpenChange={setStorageSetupOpen}
        onConnected={() => void storageStatus.refetch()}
        {...(!storageStatus.isSuccess || storageStatus.isError
          ? {
              status: "unavailable" as const,
              onRetry: () => void storageStatus.refetch(),
            }
          : { status: "missing" as const })}
      />
    </Dialog>
  );
}
