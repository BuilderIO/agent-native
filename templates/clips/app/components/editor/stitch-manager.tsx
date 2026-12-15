import {
  useActionMutation,
  useActionQuery,
  useSession,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { FileStorageSetupPopover } from "@agent-native/toolkit/app/chat/FileStorageSetupPopover";
import {
  IconPuzzle,
  IconGripVertical,
  IconLoader2,
  IconX,
} from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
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
import { exportConcat } from "@/lib/ffmpeg-export";
import { copyFreshRecordingShareLink } from "@/lib/recording-link";
import { formatMs } from "@/lib/timestamp-mapping";
import { uploadFileClient } from "@/lib/upload-file-client";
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
}

export function StitchManager({
  open,
  onOpenChange,
  seedRecordingId,
}: StitchManagerProps) {
  const t = useT();
  const navigate = useNavigate();
  const { session } = useSession();
  const [queue, setQueue] = useState<RecordingLite[]>([]);
  const [busy, setBusy] = useState(false);
  /** Set while the browser fallback runs (servers without ffmpeg). */
  const [browserProgress, setBrowserProgress] = useState<number | null>(null);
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

  useEffect(() => {
    if (!open) {
      setQueue([]);
      setBusy(false);
      setBrowserProgress(null);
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
    try {
      // The server combines the videos in the
      // background. The new recording exists at once as "processing", so the
      // user can open it or close the tab.
      let result: unknown;
      let inBrowser = false;
      try {
        result = await stitch.mutateAsync({
          title,
          sourceRecordingIds: queue.map((r) => r.id),
        });
      } catch (err: unknown) {
        // Hosts without ffmpeg (or without long-running processes) cannot
        // stitch on the server: combine in the browser like before.
        if (!isServerStitchUnavailable(err)) throw err;
        inBrowser = true;
        result = await stitchInBrowser();
      }
      const newRecordingId = (result as { id?: string } | null)?.id;
      const copied = newRecordingId
        ? await copyFreshRecordingShareLink(newRecordingId, session)
        : false;
      toast.success(t("stitchManager.created"), {
        description: inBrowser
          ? copied
            ? t("recordRoute.linkCopied")
            : undefined
          : copied
            ? `${t("stitchManager.processingDescription")} ${t("recordRoute.linkCopied")}`
            : t("stitchManager.processingDescription"),
        duration: 8_000,
        ...(newRecordingId && !copied
          ? {
              action: {
                label: t("recordRoute.copyLinkAction"),
                onClick: () => {
                  void copyFreshRecordingShareLink(newRecordingId, session);
                },
              },
            }
          : {}),
      });
      onOpenChange(false);
      if (newRecordingId) {
        void navigate(`/r/${encodeURIComponent(newRecordingId)}`);
      }
      return result;
    } catch (err: any) {
      console.error(err);
      toast.error(
        err?.name === "ExportTimeoutError"
          ? t("stitchManager.timeout")
          : (err?.message ?? t("stitchManager.failed")),
      );
    } finally {
      setBusy(false);
      setBrowserProgress(null);
    }
  };

  const stitchInBrowser = async () => {
    setBrowserProgress(0);
    const { blob, width, height } = await exportConcat(
      queue.map((r) => ({
        url: r.videoUrl ?? "",
        format: r.videoFormat ?? "webm",
        width: r.width,
        height: r.height,
      })),
      (p) => setBrowserProgress(p.progress),
    );
    const destinationRecordingId = crypto.randomUUID();
    const upload = await uploadFileClient(
      blob,
      `${destinationRecordingId}.mp4`,
    );
    const videoUrl = upload?.url ?? null;
    if (!videoUrl) {
      throw new Error(t("stitchManager.connectStorage"));
    }
    return stitch.mutateAsync({
      recordingId: destinationRecordingId,
      title,
      sourceRecordingIds: queue.map((r) => r.id),
      videoUrl,
      durationMs: queue.reduce((sum, r) => sum + r.durationMs, 0),
      width,
      height,
    });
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
            {browserProgress === null
              ? t("stitchManager.starting")
              : t("stitchManager.combining", {
                  progress: Math.round(browserProgress * 100),
                })}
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

/** The stitch action's error when this server has no ffmpeg. */
function isServerStitchUnavailable(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err ?? "");
  return /not available on this server/i.test(message);
}
