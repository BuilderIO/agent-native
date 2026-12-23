import { useStarterMod } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import {
  BuilderConnectPopover,
  useBuilderConnectFlow,
} from "@agent-native/toolkit/app/settings";
import { writeClipboardText } from "@agent-native/toolkit/clipboard";
import {
  BUILDER_CREDITS_UPGRADE_URL,
  isBuilderCreditsExhaustedMessage,
} from "@shared/builder-credits";
import type { TranscriptFailureCode } from "@shared/transcript-failure";
import {
  formatSrt,
  IMPORTED_TRANSCRIPT_SOURCE,
} from "@shared/transcript-import";
import {
  IconSearch,
  IconCopy,
  IconDownload,
  IconCheck,
  IconExternalLink,
  IconLoader2,
  IconBolt,
  IconRefresh,
  IconAlertTriangle,
} from "@tabler/icons-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { useAiSetupHref } from "@/components/settings/settings-links";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { isExcluded, parseEdits } from "@/lib/timestamp-mapping";
import { cn } from "@/lib/utils";

import { TranscriptSegmentRow } from "../transcript/transcript-segment-row";
import {
  TranscriptHistoryButton,
  type TranscriptVersion,
} from "./transcript-history-button";
import {
  TranscriptImportButton,
  type TranscriptImportRequest,
  type TranscriptReplacement,
} from "./transcript-import-button";
import { TranscriptLoop } from "./transcript-loop";
import type { VideoPlayerHandle } from "./video-player";

export interface TranscriptSegment {
  startMs: number;
  endMs: number;
  text: string;
  source?: "mic" | "system";
  speaker?: string | null;
}

export interface TranscriptPanelProps {
  playerRef?: React.RefObject<VideoPlayerHandle | null>;
  segments: TranscriptSegment[];
  fullText?: string | null;
  durationMs?: number | null;
  editsJson?: string | null;
  currentMs: number;
  onSeek: (ms: number) => void;
  status?: "pending" | "ready" | "failed";
  failureReason?: string | null;
  failureCode?: TranscriptFailureCode | null;
  /** Saved lines that can't be read, which isn't having no transcript. */
  unreadable?: boolean;
  recordingTitle?: string;
  audience?: "creator" | "viewer";
  onRetry?: () => void;
  onRegenerate?: () => void;
  isRegenerating?: boolean;
  transcriptSource?: string | null;
  transcriptImportId?: string | null;
  onImportTranscript?: (request: TranscriptImportRequest) => Promise<unknown>;
  isImporting?: boolean;
  /** Listed only to editors; absent for viewers. */
  transcriptVersions?: TranscriptVersion[];
  onRestoreTranscript?: (versionId: string) => Promise<boolean>;
  restoringVersionId?: string | null;
}

const DISPLAY_MAX_WORDS = 36;
const DISPLAY_MIN_WORDS_BEFORE_SENTENCE_BREAK = 18;
const DISPLAY_MAX_GAP_MS = 3_500;

export function mergeTranscriptSegmentsForDisplay(
  segments: TranscriptSegment[],
): TranscriptSegment[] {
  const merged: TranscriptSegment[] = [];
  let current: TranscriptSegment | null = null;

  for (const segment of segments) {
    if (!current) {
      current = { ...segment };
      continue;
    }

    const currentWords = countWords(current.text);
    const segmentWords = countWords(segment.text);
    const sameSpeaker =
      current.source === segment.source && current.speaker === segment.speaker;
    const shouldBreak =
      !sameSpeaker ||
      segment.startMs - current.endMs > DISPLAY_MAX_GAP_MS ||
      (currentWords >= DISPLAY_MIN_WORDS_BEFORE_SENTENCE_BREAK &&
        endsSentence(current.text)) ||
      currentWords + segmentWords > DISPLAY_MAX_WORDS;

    if (shouldBreak) {
      merged.push(current);
      current = { ...segment };
      continue;
    }

    current = {
      ...current,
      endMs: segment.endMs,
      text: `${current.text} ${segment.text}`,
    };
  }

  if (current) merged.push(current);
  return merged;
}

function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

function endsSentence(text: string): boolean {
  return /[.!?]["')\]}]*$/.test(text.trim());
}

export function getTranscriptSeekMs(
  displaySegment: TranscriptSegment,
  query: string,
  segments: TranscriptSegment[],
): number {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery || segments.length === 0) return displaySegment.startMs;

  const displaySegments = segments.filter(
    (segment) =>
      segment.startMs >= displaySegment.startMs &&
      segment.endMs <= displaySegment.endMs,
  );
  const searchableText = displaySegments
    .map((segment) => segment.text)
    .join(" ")
    .toLowerCase();
  const matchIndex = searchableText.indexOf(normalizedQuery);
  if (matchIndex < 0) return displaySegment.startMs;

  let offset = 0;
  for (const segment of displaySegments) {
    if (matchIndex < offset + segment.text.length) return segment.startMs;
    offset += segment.text.length + 1;
  }

  return displaySegment.startMs;
}

export function TranscriptPanel(props: TranscriptPanelProps) {
  const t = useT();
  const loopEnabled = useStarterMod("clips-loop-selection");
  const passageRoot = useRef<HTMLDivElement>(null);
  const {
    segments,
    fullText,
    durationMs,
    editsJson,
    currentMs,
    onSeek,
    status,
    failureReason,
    failureCode,
    unreadable = false,
    recordingTitle,
    audience = "creator",
    onRetry,
    onRegenerate,
    isRegenerating = false,
    transcriptSource,
    transcriptImportId = null,
    onImportTranscript,
    isImporting = false,
    transcriptVersions = [],
    onRestoreTranscript,
    restoringVersionId = null,
  } = props;
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState(false);
  const [importReplacement, setImportReplacement] =
    useState<TranscriptReplacement | null>(null);
  const visibleSegments = useMemo(() => {
    const edits = parseEdits(editsJson);
    return segments.filter((segment) => !isExcluded(segment.startMs, edits));
  }, [editsJson, segments]);

  const displaySegments = useMemo<TranscriptSegment[]>(() => {
    if (segments.length > 0)
      return mergeTranscriptSegmentsForDisplay(visibleSegments);
    const text = fullText?.trim();
    if (!text) return [];
    return [
      {
        startMs: 0,
        endMs: Math.max(1000, Math.round(durationMs ?? 0)),
        text,
      },
    ];
  }, [durationMs, fullText, segments.length, visibleSegments]);

  const filtered = useMemo(() => {
    if (!query.trim()) return displaySegments;
    const q = query.toLowerCase();
    return displaySegments.filter((s) => s.text.toLowerCase().includes(q));
  }, [displaySegments, query]);

  const activeIndex = useMemo(
    () =>
      displaySegments.findIndex(
        (s) => currentMs >= s.startMs && currentMs <= s.endMs,
      ),
    [displaySegments, currentMs],
  );
  const segmentRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const activeStartMs =
    activeIndex >= 0 ? (displaySegments[activeIndex]?.startMs ?? null) : null;

  useEffect(() => {
    if (activeStartMs === null) return;
    segmentRefs.current[activeStartMs]?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  }, [activeStartMs]);

  async function copyAll() {
    const text = displaySegments.map((s) => s.text).join(" ");
    try {
      const copiedSuccessfully = await writeClipboardText(text);
      if (!copiedSuccessfully) {
        toast.error(t("shareMeeting.copyTranscriptFailed"));
        return;
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error(t("shareMeeting.copyTranscriptFailed"));
    }
  }

  function downloadSrt() {
    const srt = formatSrt(
      visibleSegments.length > 0 ? visibleSegments : displaySegments,
    );
    const blob = new Blob([srt], { type: "text/srt;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${sanitizeFilename(recordingTitle ?? "transcript")}.srt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const hasReadyTranscript =
    status === "ready" && (segments.length > 0 || Boolean(fullText?.trim()));
  const importButton = (variant: "icon" | "button") =>
    onImportTranscript ? (
      <TranscriptImportButton
        variant={variant}
        durationMs={durationMs}
        hasReadyTranscript={hasReadyTranscript}
        readyImportId={transcriptImportId}
        isImporting={isImporting}
        onImport={onImportTranscript}
        replacement={importReplacement}
        onReplacementChange={setImportReplacement}
      />
    ) : null;
  const historyButton = (variant: "icon" | "button") =>
    onRestoreTranscript && transcriptVersions.length > 0 ? (
      <TranscriptHistoryButton
        variant={variant}
        versions={transcriptVersions}
        restoringVersionId={restoringVersionId}
        onRestore={onRestoreTranscript}
      />
    ) : null;
  const withImport = (content: ReactNode) => {
    const importAction = importButton("button");
    const historyAction = historyButton("button");
    return importAction || historyAction ? (
      <div>
        {content}
        <div className="flex flex-wrap items-center gap-2 px-4 pb-4">
          {importAction}
          {historyAction}
        </div>
      </div>
    ) : (
      content
    );
  };

  const partialTranscript =
    status === "failed" &&
    (segments.some((segment) => segment.text.trim()) ||
      Boolean(fullText?.trim()));
  const noSpeechFailure = isNoSpeechTranscriptFailure(failureReason);
  const builderCreditsPaused = isBuilderCreditsExhaustedMessage(failureReason);
  const needsSetup =
    !noSpeechFailure &&
    !builderCreditsPaused &&
    isTranscriptionSetupNeeded(failureReason);

  if (status === "failed" && !partialTranscript && audience === "viewer") {
    return (
      <div className="p-4">
        <p className="text-sm text-muted-foreground">
          {t("transcriptPanel.noTranscriptCaptured")}
        </p>
      </div>
    );
  }

  if (status === "failed" && !partialTranscript && builderCreditsPaused) {
    return withImport(
      <div className="p-4">
        <BuilderCreditsPausedNotice onRetry={onRetry} />
      </div>,
    );
  }

  if (status === "failed" && !partialTranscript && needsSetup) {
    return withImport(
      <TranscriptSetupCard failureReason={failureReason} onRetry={onRetry} />,
    );
  }

  if (status === "pending") {
    return withImport(
      <div className="p-4 text-sm text-muted-foreground flex items-start gap-2">
        <IconLoader2 className="h-4 w-4 animate-spin mt-0.5 shrink-0" />
        <div>
          <p>{t("transcriptPanel.transcribing")}</p>
          <p className="text-xs mt-1">
            {t("transcriptPanel.pendingDescription")}
          </p>
        </div>
      </div>,
    );
  }

  if (status === "failed" && !partialTranscript && noSpeechFailure) {
    return withImport(
      <div className="p-4 space-y-3">
        <div>
          <p className="text-sm font-medium">
            {t("transcriptPanel.noSpeechDetected")}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("transcriptPanel.noSpeechDescription")}
          </p>
        </div>
        {onRetry ? (
          <Button
            size="sm"
            variant="outline"
            onClick={onRetry}
            disabled={isRegenerating}
          >
            {isRegenerating ? (
              <IconLoader2 className="size-4 animate-spin" />
            ) : null}
            {isRegenerating
              ? t("transcriptPanel.transcribing")
              : t("transcriptPanel.regenerate")}
          </Button>
        ) : null}
      </div>,
    );
  }

  if (status === "failed" && !partialTranscript) {
    return withImport(
      <div className="p-4 space-y-3">
        <div className="text-sm text-destructive">
          {t("transcriptPanel.transcriptUnavailable", {
            reason: friendlyTranscriptFailure(failureReason, t, failureCode),
          })}
        </div>
        <div className="flex items-center gap-2">
          {onRetry ? (
            <Button
              size="sm"
              variant="outline"
              onClick={onRetry}
              disabled={isRegenerating}
            >
              {isRegenerating ? (
                <IconLoader2 className="size-4 animate-spin" />
              ) : null}
              {isRegenerating
                ? t("transcriptPanel.transcribing")
                : t("transcriptPanel.regenerate")}
            </Button>
          ) : null}
        </div>
      </div>,
    );
  }

  // With no lines to show, search, copy and download have nothing to act on,
  // so this renders like the failed states above, without the toolbar.
  if (unreadable && displaySegments.length === 0 && audience === "viewer") {
    return (
      <div className="p-4">
        <p className="text-sm text-muted-foreground">
          {t("transcriptBubbles.unreadable")}
        </p>
      </div>
    );
  }

  if (unreadable && displaySegments.length === 0) {
    const importAction = importButton("button");
    const historyAction = historyButton("button");
    return (
      <div className="p-4 space-y-3">
        <div>
          <p className="text-sm font-medium">
            {t("transcriptBubbles.unreadable")}
          </p>
          {onRegenerate ? (
            <p className="mt-1 text-sm text-muted-foreground">
              {t("transcriptPanel.unreadableDescription")}
            </p>
          ) : null}
        </div>
        {onRegenerate || importAction || historyAction ? (
          <div className="flex flex-wrap items-center gap-2">
            {onRegenerate ? (
              <Button
                size="sm"
                onClick={onRegenerate}
                disabled={isRegenerating}
              >
                {isRegenerating ? (
                  <IconLoader2 className="size-4 animate-spin" />
                ) : null}
                {isRegenerating
                  ? t("transcriptPanel.transcribing")
                  : t("transcriptPanel.regenerate")}
              </Button>
            ) : null}
            {importAction}
            {historyAction}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 border-b border-border p-3">
        <div className="relative flex-1">
          <IconSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            size="sm"
            value={query}
            aria-label={t("transcriptPanel.searchPlaceholder")}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("transcriptPanel.searchPlaceholder")}
            className="pl-8 text-xs"
          />
        </div>
        {loopEnabled &&
          props.playerRef &&
          visibleSegments.length > 0 &&
          !query.trim() && (
            <TranscriptLoop
              key={editsJson}
              root={passageRoot}
              segments={visibleSegments}
              player={props.playerRef}
            />
          )}
        {transcriptSource === IMPORTED_TRANSCRIPT_SOURCE ? (
          <Badge variant="secondary" className="shrink-0 font-medium">
            {t("transcriptImport.imported")}
          </Badge>
        ) : null}
        <div className="flex items-center gap-0.5">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("transcriptPanel.copyTranscript")}
                onClick={() => void copyAll()}
              >
                {copied ? (
                  <IconCheck className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <IconCopy className="h-4 w-4" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {t("transcriptPanel.copyTranscript")}
            </TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("transcriptPanel.downloadSrt")}
                onClick={downloadSrt}
              >
                <IconDownload className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t("transcriptPanel.downloadSrt")}</TooltipContent>
          </Tooltip>
          {importButton("icon")}
          {historyButton("icon")}
          {onRegenerate ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={onRegenerate}
                  disabled={isRegenerating}
                  aria-label={t("transcriptPanel.regenerate")}
                >
                  <IconRefresh
                    className={cn("h-4 w-4", isRegenerating && "animate-spin")}
                  />
                </Button>
              </TooltipTrigger>
              <TooltipContent>{t("transcriptPanel.regenerate")}</TooltipContent>
            </Tooltip>
          ) : null}
        </div>
      </div>

      {partialTranscript && audience !== "viewer" && builderCreditsPaused ? (
        <div className="border-b border-border p-3">
          <BuilderCreditsPausedNotice {...(onRetry ? { onRetry } : {})} />
        </div>
      ) : null}
      {partialTranscript && audience !== "viewer" && needsSetup ? (
        <div className="border-b border-border">
          <TranscriptSetupCard
            {...(failureReason !== undefined ? { failureReason } : {})}
            {...(onRetry ? { onRetry } : {})}
          />
        </div>
      ) : null}
      {partialTranscript ? (
        <div className="flex items-center gap-2 border-b border-border px-3 py-2 text-xs text-muted-foreground">
          <IconAlertTriangle className="size-3.5 shrink-0" />
          <span className="min-w-0 flex-1">
            {t("transcriptPanel.partialTranscript")}
          </span>
          {onRetry ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={onRetry}
              disabled={isRegenerating}
            >
              {t("transcriptPanel.regenerate")}
            </Button>
          ) : null}
        </div>
      ) : null}
      <div ref={passageRoot} className="flex-1 overflow-y-auto px-3">
        {filtered.length === 0 ? (
          <Empty className="min-h-full gap-2 rounded-none p-4 md:p-6">
            <EmptyHeader>
              <EmptyTitle className="text-sm font-medium text-muted-foreground">
                {query
                  ? t("transcriptPanel.noMatches")
                  : t("transcriptPanel.noTranscript")}
              </EmptyTitle>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="py-1">
            {filtered.map((seg) => {
              const isActive = displaySegments[activeIndex] === seg;
              const hasActive = activeIndex >= 0;
              const seekMs = getTranscriptSeekMs(seg, query, visibleSegments);
              return (
                <li key={seg.startMs}>
                  <TranscriptSegmentRow
                    startMs={seg.startMs}
                    active={isActive}
                    gutter="panel"
                    segmentRef={(el) => {
                      segmentRefs.current[seg.startMs] = el;
                    }}
                    onClick={(event) => {
                      if (hasSelectionWithin(event.currentTarget)) return;
                      onSeek(seekMs);
                    }}
                    onKeyDown={(event) => {
                      if (event.key !== "Enter" && event.key !== " ") return;
                      event.preventDefault();
                      onSeek(seekMs);
                    }}
                  >
                    <span
                      className={cn(
                        "text-sm leading-normal transition-colors",
                        isActive
                          ? "text-foreground"
                          : hasActive
                            ? "text-foreground/50"
                            : "text-foreground/80",
                      )}
                      data-passage-start={loopEnabled ? seg.startMs : undefined}
                      dangerouslySetInnerHTML={{
                        __html: highlight(seg.text, query),
                      }}
                    />
                  </TranscriptSegmentRow>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function hasSelectionWithin(element: HTMLElement): boolean {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || !selection.toString().trim()) {
    return false;
  }
  const { anchorNode, focusNode } = selection;
  return Boolean(
    (anchorNode && element.contains(anchorNode)) ||
    (focusNode && element.contains(focusNode)),
  );
}

function highlight(text: string, q: string): string {
  const escaped = text.replace(/[&<>]/g, (c) =>
    c === "&" ? "&amp;" : c === "<" ? "&lt;" : "&gt;",
  );
  if (!q.trim()) return escaped;
  const safe = q.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&");
  return escaped.replace(
    new RegExp(safe, "gi"),
    (match) =>
      `<mark class="rounded bg-primary/15 px-0.5 text-foreground">${match}</mark>`,
  );
}

function sanitizeFilename(s: string): string {
  return s.replace(/[^a-z0-9-_]+/gi, "-").toLowerCase();
}

const BUILDER_CREDITS_FEATURE_LABELS = [
  "builderCredits.featureBackupTranscription",
  "builderCredits.featureSummaries",
  "builderCredits.featureTitles",
] as const;

function BuilderCreditsPausedNotice({
  onRetry,
  className,
}: {
  onRetry?: () => void;
  className?: string;
}) {
  const t = useT();
  const aiSetupHref = useAiSetupHref();
  return (
    <div
      className={cn(
        "rounded-md border border-border bg-muted/50 p-3 text-foreground shadow-sm",
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        <div className="mt-0.5 rounded-md bg-background p-1">
          <IconBolt className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div>
            <p className="text-sm font-semibold">
              {t("builderCredits.pausedTitle")}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {t("builderCredits.transcriptionDescription")}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {BUILDER_CREDITS_FEATURE_LABELS.map((key) => (
              <span
                key={key}
                className="rounded-full border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-foreground"
              >
                {t(key)}
              </span>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <Button asChild size="sm">
              <a
                href={BUILDER_CREDITS_UPGRADE_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                <IconExternalLink className="h-3.5 w-3.5" />
                {t("builderCredits.upgrade")}
              </a>
            </Button>
            {onRetry ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRetry}
              >
                {t("builderCredits.retryAfterUpgrade")}
              </Button>
            ) : null}
            <Button asChild variant="ghost" size="sm">
              <a href={aiSetupHref}>{t("builderCredits.openAiSetup")}</a>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function isTranscriptionSetupNeeded(
  reason: string | null | undefined,
): boolean {
  if (!reason) return false;
  const r = reason.toLowerCase();
  return (
    r.includes("openai_api_key") ||
    r.includes("api key") ||
    r.includes("not configured") ||
    r.includes("no transcription") ||
    r.includes("no backup transcription provider") ||
    r.includes("no fallback provider") ||
    r.includes("quota") ||
    r.includes("credits exhausted") ||
    r.includes("rate limit") ||
    r.includes("rejected the api key") ||
    r.includes("connect builder") ||
    r.includes("use builder")
  );
}

function isConnectedBuilderRetryable(
  reason: string | null | undefined,
): boolean {
  if (!reason) return false;
  const r = reason.toLowerCase();
  return (
    r.includes("no transcription provider configured") ||
    r.includes("connect builder") ||
    r.includes("use builder") ||
    r.includes("no transcription provider")
  );
}

function isNoSpeechTranscriptFailure(
  reason: string | null | undefined,
): boolean {
  if (!reason) return false;
  const normalized = reason.toLowerCase();
  return (
    normalized.includes("no speech") ||
    normalized.includes("no native transcript was captured") ||
    normalized.includes("no transcript was captured by native speech") ||
    normalized.includes("no audio track") ||
    normalized.includes("recording was saved without audio")
  );
}

function friendlyTranscriptFailure(
  reason: string | null | undefined,
  t: ReturnType<typeof useT>,
  failureCode?: TranscriptFailureCode | null,
): string {
  if (!reason) return t("transcriptPanel.noTranscriptCaptured");
  if (failureCode === "FFMPEG_UNAVAILABLE") {
    return t("transcriptPanel.ffmpegUnavailable");
  }
  const normalized = reason.toLowerCase();
  if (
    normalized.includes("builder transcription failed") ||
    normalized.includes("connecttimeout") ||
    normalized.includes("fetch failed") ||
    normalized.includes("backup transcription could not finish")
  ) {
    return t("transcriptPanel.backupFailed");
  }
  if (
    normalized.includes("api key") ||
    normalized.includes("not configured") ||
    normalized.includes("connect builder") ||
    normalized.includes("use builder")
  ) {
    return t("transcriptPanel.backupNotSetup");
  }
  return reason;
}

function TranscriptSetupCard({
  failureReason,
  onRetry,
}: {
  failureReason?: string | null;
  onRetry?: () => void;
}) {
  const t = useT();
  const builderConnect = useBuilderConnectFlow({
    provisionAccount: true,
    trackingSource: "clips_transcript_panel",
    trackingFlow: "transcription",
    onConnected: () => {
      if (isConnectedBuilderRetryable(failureReason)) onRetry?.();
    },
  });
  const builderConfigured = builderConnect.statusResolved
    ? builderConnect.configured
    : null;
  const connecting = builderConnect.connecting;
  const connectError = builderConnect.error;

  const isProviderError =
    !isBuilderCreditsExhaustedMessage(failureReason) &&
    (failureReason?.toLowerCase().includes("quota") ||
      failureReason?.toLowerCase().includes("credits exhausted") ||
      failureReason?.toLowerCase().includes("rate limit") ||
      failureReason?.toLowerCase().includes("rejected the api key"));
  const isConnectedFallbackError =
    builderConfigured === true && !isProviderError;

  return (
    <div className="p-4">
      <div className="rounded-md border border-border bg-accent/30 p-3 space-y-3">
        <div>
          <p className="text-sm font-medium">
            {isProviderError
              ? t("transcriptPanel.providerNeedsAttention")
              : isConnectedFallbackError
                ? t("transcriptPanel.transcriptUnavailableTitle")
                : t("transcriptPanel.enableTranscriptionTitle")}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {isProviderError
              ? t("transcriptPanel.providerNeedsAttentionDescription")
              : isConnectedFallbackError
                ? t("transcriptPanel.backupFailed")
                : t("transcriptPanel.enableTranscriptionDescription")}
          </p>
        </div>

        {/* Builder — primary recommended option */}
        <div
          className={cn(
            "rounded-md border p-3 transition-colors",
            builderConfigured
              ? "border-primary/30 bg-primary/5"
              : "border-border bg-background",
          )}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0">
              <IconBolt className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <p className="text-xs font-semibold">
                    {builderConfigured
                      ? t("settings.builderConnected")
                      : t("settings.connectBuilder")}
                  </p>
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {builderConfigured
                    ? t("transcriptPanel.enableTranscriptionDescription")
                    : t("settings.builderIncludes")}
                </p>
              </div>
            </div>
            {builderConfigured ? (
              <div className="flex items-center gap-1.5 shrink-0 mt-0.5">
                <span className="flex items-center gap-1 text-[10px] text-primary">
                  <IconCheck className="h-3 w-3" />
                  {t("common.connected")}
                </span>
                {onRetry ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onRetry()}
                    className="h-7 px-2 text-[11px]"
                  >
                    {t("transcriptPanel.retry")}
                  </Button>
                ) : null}
              </div>
            ) : (
              <BuilderConnectPopover flow={builderConnect}>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={connecting || builderConfigured === null}
                  className="h-7 shrink-0 gap-1 px-2 text-[11px]"
                >
                  {connecting ? (
                    <>
                      <IconLoader2 className="h-3 w-3 animate-spin" />
                      {t("transcriptPanel.waiting")}
                    </>
                  ) : (
                    <>
                      <IconExternalLink className="h-3 w-3" />
                      {t("settings.connectBuilder")}
                    </>
                  )}
                </Button>
              </BuilderConnectPopover>
            )}
          </div>
          {connectError && (
            <p className="text-[11px] text-destructive mt-2">{connectError}</p>
          )}
        </div>
      </div>
    </div>
  );
}
