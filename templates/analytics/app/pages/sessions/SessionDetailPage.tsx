import { trackEvent } from "@agent-native/core/client/analytics";
import { appApiPath } from "@agent-native/core/client/api-path";
import {
  callAction,
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { useLab } from "@agent-native/core/client/labs";
import { ATTACHMENT_ONLY_MESSAGE } from "@agent-native/core/shared";
import { preparePromptComposerAgentHandoff } from "@agent-native/toolkit/app/chat";
import {
  AgentToggleButton,
  useSendToAgentChat,
  useSendToAgentChat as useCoreSendToAgentChat,
} from "@agent-native/toolkit/app/chat";
import {
  PromptComposer,
  type PromptComposerSubmitOptions,
  type Reference,
} from "@agent-native/toolkit/app/chat/composer/index";
import {
  SESSION_REPLAY_AGENT_ACCESS_PARAM,
  SESSION_REPLAY_AT_MS_PARAM,
} from "@shared/session-replay-agent-access";
import {
  MAX_SESSION_REPLAY_CAPTURE_OFFSET_MS,
  MAX_SESSION_REPLAY_CAPTURE_BYTES,
  MAX_SESSION_REPLAY_CAPTURE_CHUNK_BYTES,
  MAX_SESSION_REPLAY_CAPTURE_CHUNKS,
  MAX_SESSION_REPLAY_CAPTURE_EVENTS,
  MAX_SESSION_REPLAY_CAPTURE_MANIFEST_BYTES,
} from "@shared/session-replay-capture";
import {
  isFailedSessionReplayNetworkStatus,
  replayActionName,
  SESSION_REPLAY_CONSOLE_EVENT_TAG,
  SESSION_REPLAY_NETWORK_EVENT_TAG,
} from "@shared/session-replay-diagnostics";
import {
  IconArrowLeft,
  IconBolt,
  IconCheck,
  IconChevronRight,
  IconCopy,
  IconDownload,
  IconExclamationCircle,
  IconKeyboard,
  IconMessageCircle,
  IconMouse,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlayerSkipBack,
  IconPlayerSkipForward,
  IconPlayerTrackNext,
  IconRoute,
  IconRouteOff,
  IconSearch,
  IconTerminal2,
  IconTimelineEvent,
} from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import {
  type CSSProperties,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { toast } from "sonner";

import { useAnalyticsComposerMenuItems } from "@/components/AnalyticsComposerContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { getIdToken } from "@/lib/auth";
import { cn } from "@/lib/utils";

import { ANALYTICS_SESSIONS_TRIAGE_LAB } from "../../../shared/labs";
import {
  buildReplayViewportTimeline,
  INCREMENTAL_SOURCE,
  normalizeReplayEvents,
  replayAvailabilityErrorKey,
  replayInitialViewportDimensions,
  resolveReplayOffsetFromRecordingStart,
  replayStartedAt,
  replayViewportDimensionsAtTime,
  REPLAY_OVERLAY_STYLE_RULES,
  RRWEB_EVENT_TYPE,
  type AnyReplayEvent,
  type ReplayViewportDimensions,
} from "../../../shared/replay-playback.js";
import {
  SESSION_REPLAY_ANALYTICS_EVENT_TAG,
  SESSION_REPLAY_NAVIGATION_EVENT_TAG,
} from "../../../shared/session-events";
import type { SessionRecordingFriction } from "../../../shared/session-friction";
import {
  formatPerformanceValue,
  rateWebVital,
  SESSION_REPLAY_SLOW_REQUEST_EVENT_TAG,
  SESSION_REPLAY_VITALS_EVENT_TAG,
} from "../../../shared/session-performance";
import {
  isSlowRequest,
  isWaitedActionResponse,
} from "../../../shared/slow-request";
import { extractReplayDiagnostics } from "./session-replay-devtools";
import type { ReplayDevToolsDiagnostics } from "./session-replay-devtools";
import {
  captureReplayScreenshot,
  completeReplayScreenshotCapture,
  downloadReplayScreenshotBlob,
  ReplayScreenshotAssetError,
} from "./session-replay-screenshot";
import {
  type SessionIssueMatch,
  SessionDevToolsPanel,
} from "./SessionDevToolsPanel";
import { SessionFrictionPanel } from "./SessionFriction";
import { SessionOutputsButton } from "./SessionOutputs";
import { SessionReportsButton } from "./SessionReports";
import { SessionStartTime } from "./SessionStartTime";

export {
  buildReplayViewportTimeline,
  INCREMENTAL_SOURCE,
  normalizeReplayDimensions,
  normalizeReplayEvents,
  replayAvailabilityErrorKey,
  replayInitialViewportDimensions,
  replayRouteAtOffset,
  replayViewportDimensions,
  replayViewportDimensionsAtTime,
  REPLAY_OVERLAY_STYLE_RULES,
  RRWEB_EVENT_TYPE,
} from "../../../shared/replay-playback.js";

type SessionRecordingSummary = {
  id: string;
  clientRecordingId: string;
  sessionId: string;
  userId: string | null;
  anonymousId: string | null;
  userKey: string | null;
  startedAt: string;
  endedAt: string | null;
  durationMs: number | null;
  chunkCount: number;
  eventCount: number;
  totalBytes: number;
  pageCount: number;
  errorCount: number;
  rageClickCount: number;
  privacyMode: string;
  firstUrl: string | null;
  lastUrl: string | null;
  path: string | null;
  hostname: string | null;
  referrer: string | null;
  app: string | null;
  template: string | null;
  status: "active" | "completed";
  createdAt: string;
  updatedAt: string;
  lastIngestedAt: string | null;
};

type ReplayChunkEvents = {
  seq: number;
  checksum: string;
  byteLength: number;
  eventCount: number;
  events: unknown[];
  unavailable?: boolean;
};

type SessionReplayManifestResponse = {
  recording: SessionRecordingSummary;
  chunks: Array<{
    seq: number;
    checksum: string;
    byteLength: number;
    eventCount: number;
    startedAt: string | null;
    endedAt: string | null;
    bytesPath: string;
  }>;
};

type SessionReplayPlaybackResponse = {
  recording: SessionRecordingSummary;
  chunks: ReplayChunkEvents[];
  eventCount: number;
  truncated: boolean;
  unavailableChunks: number;
  loadedChunks: number;
  totalChunks: number;
  loadedBytes: number;
  totalBytes: number;
  isComplete: boolean;
  streamable: boolean;
};

type AnyRecord = Record<string, any>;

type ReplayPlayerStatus = "idle" | "loading" | "ready" | "error";

type ReplayMarker = {
  id: string;
  offsetMs: number;
  timestamp: number;
  kind: "navigation" | "input" | "click" | "console" | "custom" | "event";
  label: string;
  detail?: string;
  severity?: "info" | "warn" | "error";
  fields?: Array<{ label: string; value: string }>;
  /** Navigation markers merged into this one when page changes collapse. */
  collapsedCount?: number;
};

export type ReplayMarkerOptions = {
  /** Show tracked app events and failed actions (Sessions triage Lab). */
  appEvents?: boolean;
  /** Mark page-view Web Vitals and slow requests (Sessions triage Lab). */
  performance?: { pageVitals: string; slowRequest: string };
};

type SkipRange = {
  startMs: number;
  endMs: number;
};

const DEFAULT_PLAYER_WIDTH = 1024;
const DEFAULT_PLAYER_HEIGHT = 640;
const DEFAULT_SPEED = 2;
const SPEED_OPTIONS = [0.5, 1, 2, 4, 8];
const SKIP_STEP_MS = 5000;
const MIN_IDLE_SKIP_MS = 8000;
const IDLE_EDGE_PAD_MS = 1200;
const REPLAY_CHUNK_BATCH_MAX_CHUNKS = 20;
const REPLAY_CHUNK_BATCH_MAX_DECLARED_BYTES = 4 * 1024 * 1024;
const REPLAY_CHUNK_BATCH_FETCH_CONCURRENCY = 3;
const REPLAY_CHUNK_UNAVAILABLE_MESSAGE = "Session replay chunk is unavailable";
const SCROLL_MARKER_BURST_MS = 1_000;
const DEFAULT_DEVTOOLS_HEIGHT = 220;
const MIN_STAGE_HEIGHT_PX = 240;
const SCRUBBER_MARKER_LIMIT = 500;
const TIMELINE_MARKER_LIMIT = 300;
const TIMELINE_FOLLOW_PAUSE_MS = 4000;
const REPLAY_CLOCK_UPDATE_INTERVAL_MS = 100;
type ReplayConsoleDiagnostics = ReturnType<
  typeof extractReplayDiagnostics
>["console"];

type ConsoleErrorSignaturePayload = {
  key: string;
  source: string;
  message: string;
  stack?: string;
};

function buildConsoleErrorSignatures(
  entries: ReplayConsoleDiagnostics,
): ConsoleErrorSignaturePayload[] {
  const signatures: ConsoleErrorSignaturePayload[] = [];
  for (const entry of entries) {
    if (entry.level !== "error" || !entry.message) continue;
    signatures.push({
      key: entry.id,
      source: entry.source,
      message: entry.message,
      ...(entry.stack ? { stack: entry.stack } : {}),
    });
    if (signatures.length >= 100) break;
  }
  return signatures;
}

const MOUSE_INTERACTION = {
  MouseUp: 0,
  MouseDown: 1,
  Click: 2,
  ContextMenu: 3,
  DblClick: 4,
  Focus: 5,
  TouchStart: 7,
  TouchEnd: 9,
} as const;

export default function SessionDetailPage() {
  const t = useT();
  const { recordingId = "" } = useParams();
  const [searchParams] = useSearchParams();
  const { codeRequiredDialog } = useSendToAgentChat();
  const { data, isLoading, error } = useSessionReplayPlayback(recordingId);
  const recording = data?.recording;
  const initialRecordingOffsetMs = useMemo(() => {
    const raw = searchParams.get(SESSION_REPLAY_AT_MS_PARAM);
    if (raw === null || !/^\d+$/.test(raw)) return null;
    const offsetMs = Number(raw);
    return Number.isSafeInteger(offsetMs) ? offsetMs : null;
  }, [searchParams]);

  return (
    <div className="analytics-session-detail-page flex h-full min-h-0 w-full flex-col gap-3 overflow-hidden">
      {codeRequiredDialog}
      <div className="analytics-session-detail-header flex shrink-0 flex-col gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Button variant="ghost" size="sm" asChild className="shrink-0">
            <Link to="/sessions">
              <IconArrowLeft className="h-4 w-4" />
              {t("sessions.backToSessions")}
            </Link>
          </Button>
          {recording ? (
            <div className="min-w-0 border-l pl-3 text-xs text-muted-foreground">
              <span className="block truncate">
                {recording.app ||
                  recording.template ||
                  t("sessions.unknownApp")}{" "}
                ·{" "}
                <SessionStartTime
                  startedAt={recording.startedAt}
                  showTimeZone
                />{" "}
                · {formatDuration(recording.durationMs)} ·{" "}
                {t("sessions.eventCountCompact", {
                  count: formatNumber(recording.eventCount),
                })}{" "}
                · {visitorLabel(recording, t)}
              </span>
            </div>
          ) : null}
        </div>
        {recording ? (
          <TooltipProvider>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <SessionOutputsButton recordingId={recording.id} />
              <SessionReportsButton
                recordingId={recording.id}
                fromMs={initialRecordingOffsetMs}
              />
              <CopySessionForAgentButton recordingId={recording.id} />
              <AskSessionPopover recording={recording} />
              <AgentToggleButton />
            </div>
          </TooltipProvider>
        ) : null}
      </div>

      {error ? (
        <Card>
          <CardContent className="flex items-center gap-3 p-6 text-sm text-destructive">
            <IconExclamationCircle className="h-5 w-5" />
            {t("sessions.loadFailed", {
              message: error instanceof Error ? error.message : String(error),
            })}
          </CardContent>
        </Card>
      ) : isLoading ? (
        <DetailSkeleton />
      ) : data && recording ? (
        <div className="min-h-0 flex-1">
          <ReplayWorkbench
            response={data}
            initialRecordingOffsetMs={initialRecordingOffsetMs}
          />
        </div>
      ) : null}
    </div>
  );
}

function CopySessionForAgentButton({ recordingId }: { recordingId: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const createLink = useActionMutation(
    "create-session-replay-agent-link" as any,
  );

  async function handleCopy() {
    if (createLink.isPending) return;
    const result = (await createLink.mutateAsync({
      recordingId,
    })) as { url?: string };
    if (!result?.url) return;
    try {
      await navigator.clipboard.writeText(result.url);
    } catch {
      setCopied(false);
      return;
    }
    trackEvent("share_link_copied", {
      resource_type: "recording",
      resource_id: recordingId,
      link_type: "agent_context",
    });
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="outline"
          onClick={() => void handleCopy()}
          disabled={createLink.isPending}
        >
          {copied ? (
            <IconCheck className="h-4 w-4" />
          ) : (
            <IconCopy className="h-4 w-4" />
          )}
          {copied ? t("sessions.copiedForAgent") : t("sessions.copyForAgent")}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{t("sessions.copyForAgentTooltip")}</TooltipContent>
    </Tooltip>
  );
}

function AskSessionPopover({
  recording,
}: {
  recording: SessionRecordingSummary;
}) {
  const t = useT();
  const contextMenuItems = useAnalyticsComposerMenuItems();
  const [open, setOpen] = useState(false);
  const { send, isGenerating } = useCoreSendToAgentChat();

  async function handleSubmit(
    text: string,
    files: File[],
    references: Reference[],
    options: PromptComposerSubmitOptions,
  ) {
    const trimmed = text.trim();
    const message =
      trimmed || (files.length > 0 ? ATTACHMENT_ONLY_MESSAGE : "");
    if (!message || isGenerating) return;
    const handoff = await preparePromptComposerAgentHandoff(
      files,
      options,
      t("composerSources.uploadFailed"),
    );
    send({
      ...handoff,
      references,
      model: options.model,
      engine: options.engine,
      effort: options.effort,
      message,
      context:
        `The user is looking at session replay recording ${recording.id} on /sessions/${recording.id}. ` +
        `Use get-session-replay-summary first, and only use bounded get-session-replay-events if the user asks about timeline details. ` +
        `Keep raw rrweb JSON out of the answer; summarize the session, friction, errors, rage clicks, navigation, and next investigative steps.`,
      submit: true,
    });
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" disabled={isGenerating}>
              <IconMessageCircle className="h-4 w-4" />
              {t("sessions.askAgent")}
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>{t("sessions.askAgentTooltip")}</TooltipContent>
      </Tooltip>
      <PopoverContent
        className="relative w-[calc(100vw-2rem)] p-3 sm:w-[460px]"
        align="end"
      >
        <div className="px-1 pb-2">
          <p className="text-sm font-semibold text-foreground">
            {t("sessions.askSessionTitle")}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("sessions.askSessionDescription")}
          </p>
        </div>
        <PromptComposer
          contextMenuItems={contextMenuItems}
          inlineTextAttachments={false}
          autoFocus
          requireAgentEngine
          disabled={isGenerating}
          placeholder={t("sessions.askSessionPlaceholder")}
          draftScope={`analytics:session-replay:${recording.id}`}
          onSubmit={handleSubmit}
        />
      </PopoverContent>
    </Popover>
  );
}

function ReplayWorkbench({
  response,
  initialRecordingOffsetMs,
}: {
  response: SessionReplayPlaybackResponse;
  initialRecordingOffsetMs: number | null;
}) {
  const t = useT();
  const events = useReplayEvents(response);
  const offsetResolution = useMemo(
    () =>
      initialRecordingOffsetMs === null
        ? null
        : resolveReplayOffsetFromRecordingStart(
            events,
            Date.parse(response.recording.startedAt),
            initialRecordingOffsetMs,
          ),
    [events, initialRecordingOffsetMs, response.recording.startedAt],
  );
  const initialSeekMs =
    initialRecordingOffsetMs === null
      ? null
      : response.streamable && !response.isComplete
        ? Math.max(
            0,
            initialRecordingOffsetMs +
              Date.parse(response.recording.startedAt) -
              replayStartedAt(events),
          )
        : (offsetResolution?.playheadOffsetMs ?? 0);
  const requestedOffsetStatus =
    response.isComplete && offsetResolution && !offsetResolution.exact
      ? {
          requestedOffsetMs: offsetResolution.requestedOffsetMs,
          availableOffsetMs: offsetResolution.availableOffsetMs,
        }
      : null;
  const appEvents = useLab(ANALYTICS_SESSIONS_TRIAGE_LAB);
  const [pageChangesCollapsed, setPageChangesCollapsed] = useState(false);
  const [savingScreenshot, setSavingScreenshot] = useState(false);
  const pageVitalsLabel = t("sessions.markerPageVitals");
  const slowRequestLabel = t("sessions.markerSlowRequest");
  const allMarkers = useMemo(
    () =>
      buildReplayMarkers(events, {
        appEvents,
        performance: appEvents
          ? { pageVitals: pageVitalsLabel, slowRequest: slowRequestLabel }
          : undefined,
      }),
    [events, appEvents, pageVitalsLabel, slowRequestLabel],
  );
  const markers = useMemo(
    () =>
      appEvents && pageChangesCollapsed
        ? collapsePageChangeMarkers(allMarkers)
        : allMarkers,
    [allMarkers, appEvents, pageChangesCollapsed],
  );
  const [currentTime, setCurrentTime] = useState(0);
  const [activeMarkerId, setActiveMarkerId] = useState<string | null>(null);
  const seekRef = useRef<(ms: number, autoplay?: boolean) => void>(() => {});
  const registerSeek = useCallback(
    (seek: (ms: number, autoplay?: boolean) => void) => {
      seekRef.current = seek;
    },
    [],
  );

  useEffect(() => {
    let active: ReplayMarker | null = null;
    for (const marker of markers) {
      if (marker.offsetMs <= currentTime + 250) active = marker;
      else break;
    }
    setActiveMarkerId(active?.id ?? null);
  }, [currentTime, markers]);

  return (
    <div className="analytics-session-detail-workbench grid h-full min-h-0 gap-3">
      <ReplayPlayer
        events={events}
        markers={markers}
        response={response}
        initialSeekMs={initialSeekMs}
        requestedOffsetStatus={requestedOffsetStatus}
        onTimeUpdate={setCurrentTime}
        registerSeek={registerSeek}
        frictionLab={appEvents}
        savingScreenshot={savingScreenshot}
        setSavingScreenshot={setSavingScreenshot}
      />
      <ReplayTimeline
        markers={markers}
        isLoading={!response.isComplete}
        activeMarkerId={activeMarkerId}
        disabled={savingScreenshot}
        onSeek={(ms) => seekRef.current(ms, true)}
        pageChanges={
          appEvents
            ? {
                collapsed: pageChangesCollapsed,
                onCollapsedChange: setPageChangesCollapsed,
              }
            : undefined
        }
      />
    </div>
  );
}

function ReplayPlayer({
  events,
  markers,
  response,
  initialSeekMs,
  requestedOffsetStatus,
  onTimeUpdate,
  registerSeek,
  frictionLab,
  savingScreenshot,
  setSavingScreenshot,
}: {
  events: AnyReplayEvent[];
  markers: ReplayMarker[];
  response: SessionReplayPlaybackResponse;
  initialSeekMs: number | null;
  requestedOffsetStatus: {
    requestedOffsetMs: number;
    availableOffsetMs: number;
  } | null;
  onTimeUpdate: (ms: number) => void;
  registerSeek: (seek: (ms: number, autoplay?: boolean) => void) => void;
  frictionLab: boolean;
  savingScreenshot: boolean;
  setSavingScreenshot: (saving: boolean) => void;
}) {
  const t = useT();
  const stageAreaRef = useRef<HTMLDivElement>(null);
  const stageRootRef = useRef<HTMLDivElement>(null);
  const replayerRef = useRef<any>(null);
  const screenshotCaptureRef = useRef<AbortController | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastClockUpdateAtRef = useRef<number | null>(null);
  const [status, setStatus] = useState<ReplayPlayerStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalTime, setTotalTime] = useState(0);
  const [speed, setSpeed] = useState(DEFAULT_SPEED);
  const [screenshotAction, setScreenshotAction] = useState<
    "copy" | "save" | null
  >(null);
  const [skipInactive, setSkipInactive] = useState(true);
  const [devToolsOpen, setDevToolsOpen] = useState(false);
  const [devToolsHeight, setDevToolsHeight] = useState(DEFAULT_DEVTOOLS_HEIGHT);
  const [maxDevToolsHeight, setMaxDevToolsHeight] = useState(420);
  const playerShellRef = useRef<HTMLDivElement>(null);
  const [streamedDims, setStreamedDims] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [fitScale, setFitScale] = useState(1);
  const initialDims = useMemo(
    () => replayInitialViewportDimensions(events),
    [events],
  );
  const viewportTimeline = useMemo(
    () => buildReplayViewportTimeline(events),
    [events],
  );
  const eventsRef = useLiveRef(events);
  const viewportTimelineRef = useLiveRef(viewportTimeline);
  const streamedDimsRef = useLiveRef(streamedDims);
  const eventsIdentity = useMemo(
    () =>
      `${events.length}:${Number(events[0]?.timestamp ?? 0)}:${Number(
        events[events.length - 1]?.timestamp ?? 0,
      )}`,
    [events],
  );
  const scrubbingRef = useRef(false);
  const scrubResumePlayingRef = useRef(false);
  const streamableRef = useLiveRef(response.streamable);
  const completeRef = useLiveRef(response.isComplete);
  const initialSeekRef = useLiveRef(initialSeekMs);
  const totalTimeRef = useLiveRef(totalTime);
  const loadedEndMsRef = useRef(0);
  const appendedEventCountRef = useRef(0);
  const streamingPlayerRef = useRef(false);
  const pendingSeekRef = useRef<{
    targetMs: number;
    autoplay: boolean;
  } | null>(null);
  const replayResumeTimeRef = useRef<number | null>(null);

  const displayDims = resolveReplayDisplayDimensions(
    streamedDims ?? initialDims,
  );
  const playerWidth = displayDims.width;
  const playerHeight = displayDims.height;
  const skipRanges = useMemo(() => buildIdleSkipRanges(events), [events]);
  const skipRangesRef = useLiveRef(skipRanges);
  const skipInactiveRef = useLiveRef(skipInactive);
  const currentTimeRef = useLiveRef(currentTime);
  const playingRef = useLiveRef(playing);
  const speedRef = useLiveRef(speed);
  const savingScreenshotRef = useLiveRef(savingScreenshot);

  const currentUrl = useMemo(
    () => currentUrlAt(events, currentTime),
    [events, currentTime],
  );
  const diagnostics = useMemo(() => extractReplayDiagnostics(events), [events]);
  const devToolsIssueCount = replayDevToolsIssueCount(
    diagnostics,
    response.isComplete,
  );

  const errorSignatures = useMemo(
    () => buildConsoleErrorSignatures(diagnostics.console),
    [diagnostics.console],
  );
  const errorSignaturesKey = useMemo(
    () => JSON.stringify(errorSignatures),
    [errorSignatures],
  );
  const recordingId = response.recording.id;
  const recordingApp = response.recording.app;
  const issueMatchQuery = useQuery({
    queryKey: ["match-error-issues", recordingId, errorSignaturesKey],
    queryFn: () =>
      callAction<Record<string, SessionIssueMatch>>(
        "match-error-issues",
        {
          signatures: errorSignatures,
          ...(recordingApp ? { app: recordingApp } : {}),
        },
        { method: "POST" },
      ),
    enabled: devToolsOpen && errorSignatures.length > 0,
    staleTime: 60_000,
  });
  const frictionQuery = useActionQuery<SessionRecordingFriction>(
    "list-session-friction",
    { recordingIds: [recordingId] },
    { enabled: frictionLab && devToolsOpen, staleTime: 30_000 },
  );
  const friction = frictionQuery.data?.friction[recordingId];
  const issueMatches = useMemo(() => {
    const map = new Map<string, SessionIssueMatch>();
    const data = issueMatchQuery.data;
    if (data) {
      for (const [key, value] of Object.entries(data)) map.set(key, value);
    }
    return map;
  }, [issueMatchQuery.data]);
  const loadingPercent =
    response.totalChunks > 0
      ? clamp(response.loadedChunks / response.totalChunks, 0, 1)
      : response.isComplete
        ? 1
        : 0;

  useEffect(() => {
    const el = stageAreaRef.current;
    if (!el) return;
    const update = () => {
      const next = Math.min(
        1,
        el.clientWidth / playerWidth,
        el.clientHeight / playerHeight,
      );
      setFitScale(Number.isFinite(next) && next > 0 ? next : 1);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [playerHeight, playerWidth]);

  useEffect(() => {
    const el = playerShellRef.current;
    if (!el) return;
    const update = () => {
      const chromeBudget = 140;
      const available = Math.max(
        160,
        el.clientHeight - MIN_STAGE_HEIGHT_PX - chromeBudget,
      );
      setMaxDevToolsHeight(available);
      setDevToolsHeight((current) => Math.min(current, available));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [devToolsOpen]);

  const updateTime = useCallback(
    (next: number) => {
      if (!Number.isFinite(next) || next === currentTimeRef.current) return;
      currentTimeRef.current = next;
      setCurrentTime(next);
      onTimeUpdate(next);
    },
    [currentTimeRef, onTimeUpdate],
  );

  const seek = useCallback(
    (ms: number, autoplay = playingRef.current) => {
      const replayer = replayerRef.current;
      if (!replayer || status !== "ready" || savingScreenshotRef.current) {
        return;
      }
      const clamped = clamp(ms, 0, Math.max(totalTime, 0));
      if (
        streamingPlayerRef.current &&
        !completeRef.current &&
        clamped > loadedEndMsRef.current
      ) {
        const current = Number(
          replayer.getCurrentTime?.() ?? currentTimeRef.current,
        );
        try {
          replayer.pause(current);
        } catch (seekError) {
          console.warn("[session-replay] buffering seek failed", seekError);
          return;
        }
        pendingSeekRef.current = { targetMs: clamped, autoplay };
        replayResumeTimeRef.current = null;
        setBuffering(true);
        setPlaying(autoplay);
        updateTime(clamped);
        return;
      }
      const atFinalTimestamp = completeRef.current && clamped === totalTime;
      pendingSeekRef.current = null;
      setBuffering(false);
      replayResumeTimeRef.current =
        !autoplay && !atFinalTimestamp ? clamped : null;
      try {
        const seekOffset =
          atFinalTimestamp || !autoplay
            ? replayOffsetAfterTimestamp(clamped)
            : clamped;
        if (autoplay) {
          replayer.play(seekOffset);
          setPlaying(true);
        } else {
          replayer.pause(seekOffset);
          setPlaying(false);
        }
      } catch (seekError) {
        console.warn("[session-replay] seek failed", seekError);
        return;
      }
      const seekDims = replayViewportDimensionsAtTime(
        viewportTimelineRef.current,
        clamped,
      );
      if (seekDims) {
        const currentDims = streamedDimsRef.current;
        if (
          currentDims?.width !== seekDims.width ||
          currentDims?.height !== seekDims.height
        ) {
          replayer.handleResize?.(seekDims);
          setStreamedDims(seekDims);
        }
      }
      updateTime(clamped);
    },
    [
      playingRef,
      savingScreenshotRef,
      completeRef,
      status,
      streamedDimsRef,
      totalTime,
      updateTime,
      viewportTimelineRef,
    ],
  );

  useReplaySeekOnOffsetChange(initialSeekMs, seek);

  const beginScrub = useCallback(
    (ms: number) => {
      if (savingScreenshotRef.current) return;
      if (!scrubbingRef.current) {
        scrubResumePlayingRef.current = playingRef.current;
      }
      scrubbingRef.current = true;
      seek(ms, false);
    },
    [playingRef, savingScreenshotRef, seek],
  );

  const endScrub = useCallback(
    (ms: number) => {
      if (savingScreenshotRef.current) return;
      const resume = scrubResumePlayingRef.current;
      scrubbingRef.current = false;
      scrubResumePlayingRef.current = false;
      seek(ms, resume);
    },
    [savingScreenshotRef, seek],
  );

  useEffect(() => {
    registerSeek(seek);
  }, [registerSeek, seek]);

  const canInitializePlayer =
    response.isComplete ||
    (response.streamable && replayAvailabilityErrorKey(events) === null);

  useEffect(() => {
    if (!stageRootRef.current) return;
    let cancelled = false;
    let localReplayer: any = null;
    let stopCursorVisibilityObserver = () => {};

    async function loadReplay() {
      if (!canInitializePlayer) {
        setStatus("loading");
        setError(null);
        setPlaying(false);
        setBuffering(false);
        return;
      }
      const replayEvents = eventsRef.current;
      const replayErrorKey = replayAvailabilityErrorKey(replayEvents);
      if (replayErrorKey) {
        throw new Error(
          replayErrorKey === "noReplayEvents"
            ? t("sessions.noReplayEvents")
            : t("sessions.replayUnavailableDescription"),
        );
      }
      setStatus("loading");
      setError(null);
      setBuffering(false);
      await import("@rrweb/replay/dist/style.css");
      const { Replayer } = await import("@rrweb/replay");
      if (cancelled || !stageRootRef.current) return;

      const currentEvents = eventsRef.current;
      const livePlayer = streamableRef.current && !completeRef.current;

      stageRootRef.current.innerHTML = "";
      setStreamedDims(replayInitialViewportDimensions(currentEvents));
      localReplayer = new Replayer(currentEvents as any[], {
        root: stageRootRef.current,
        speed: speedRef.current,
        skipInactive: false,
        showWarning: false,
        showDebug: false,
        mouseTail: false,
        triggerFocus: true,
        insertStyleRules: REPLAY_OVERLAY_STYLE_RULES,
        // Keep rrweb's normal play/pause state machine for scrubbing.
        ...(livePlayer ? { liveMode: true } : {}),
      });
      localReplayer.iframe?.setAttribute?.("referrerpolicy", "no-referrer");
      stopCursorVisibilityObserver =
        hideReplayCursorUntilPosition(localReplayer);
      replayerRef.current = localReplayer;
      streamingPlayerRef.current = livePlayer;
      appendedEventCountRef.current = currentEvents.length;
      loadedEndMsRef.current = replayDuration(currentEvents);
      const meta = localReplayer.getMetaData?.();
      const total = livePlayer
        ? replayRecordingDuration(response.recording, currentEvents)
        : Number(meta?.totalTime ?? replayDuration(currentEvents));
      setTotalTime(Number.isFinite(total) ? total : 0);
      const startAt = clamp(
        initialSeekRef.current ?? currentTimeRef.current,
        0,
        Number.isFinite(total) ? total : 0,
      );
      const mustWaitForInitialSeek =
        livePlayer && startAt > loadedEndMsRef.current;
      localReplayer.on?.("finish", () => {
        setPlaying(false);
        const finalTime = Number(localReplayer.getCurrentTime?.() ?? total);
        updateTime(Number.isFinite(finalTime) ? finalTime : total);
      });
      localReplayer.on?.("resize", (payload: unknown) => {
        const dims = payload as { width?: unknown; height?: unknown };
        if (
          typeof dims.width === "number" &&
          typeof dims.height === "number" &&
          Number.isFinite(dims.width) &&
          Number.isFinite(dims.height) &&
          dims.width > 0 &&
          dims.height > 0
        ) {
          const rawDims = {
            width: Math.round(dims.width),
            height: Math.round(dims.height),
          };
          const currentDims = streamedDimsRef.current;
          if (
            currentDims?.width === rawDims.width &&
            currentDims?.height === rawDims.height
          ) {
            return;
          }
          setStreamedDims(rawDims);
        }
      });
      setStatus("ready");
      try {
        if (mustWaitForInitialSeek) {
          localReplayer.pause?.(0);
          pendingSeekRef.current = { targetMs: startAt, autoplay: true };
          setBuffering(true);
          updateTime(startAt);
          setPlaying(true);
        } else {
          pendingSeekRef.current = null;
          setBuffering(false);
          localReplayer.play?.(startAt);
          updateTime(startAt);
          setPlaying(true);
        }
      } catch (autoplayError) {
        console.warn("[session-replay] autoplay failed", autoplayError);
        try {
          localReplayer.pause?.(startAt);
        } catch {
          // Some rrweb versions only render after play; the first click still works.
        }
        setPlaying(false);
        setBuffering(false);
      }
    }

    void loadReplay().catch((loadError: any) => {
      if (cancelled) return;
      setError(loadError?.message || String(loadError));
      setStatus("error");
      setPlaying(false);
      setBuffering(false);
    });

    return () => {
      cancelled = true;
      screenshotCaptureRef.current?.abort();
      screenshotCaptureRef.current = null;
      savingScreenshotRef.current = false;
      setSavingScreenshot(false);
      stopCursorVisibilityObserver();
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      try {
        localReplayer?.pause?.();
        localReplayer?.destroy?.();
        replayerRef.current?.pause?.();
        replayerRef.current?.destroy?.();
      } catch {
        // rrweb cleanup is best-effort across versions.
      }
      replayerRef.current = null;
      streamingPlayerRef.current = false;
      appendedEventCountRef.current = 0;
      loadedEndMsRef.current = 0;
      pendingSeekRef.current = null;
      replayResumeTimeRef.current = null;
      if (stageRootRef.current) stageRootRef.current.innerHTML = "";
    };
  }, [
    canInitializePlayer,
    completeRef,
    currentTimeRef,
    eventsRef,
    response.recording,
    response.streamable,
    streamableRef,
    speedRef,
    t,
    updateTime,
  ]);

  useEffect(() => {
    const replayer = replayerRef.current;
    if (!replayer || !streamingPlayerRef.current) return;
    const nextEvents = eventsRef.current;
    const nextIndex = appendedEventCountRef.current;
    if (nextEvents.length > nextIndex) {
      const appended = nextEvents.slice(nextIndex);
      for (const event of appended) replayer.addEvent(event);
      appendedEventCountRef.current = nextEvents.length;
      loadedEndMsRef.current = replayDuration(nextEvents);
    }
    if (completeRef.current) {
      const finalTotal = replayDuration(nextEvents);
      const nextTotal = Number.isFinite(finalTotal) ? finalTotal : 0;
      totalTimeRef.current = nextTotal;
      setTotalTime(nextTotal);
    }

    void Promise.resolve().then(() => {
      if (replayerRef.current !== replayer) return;
      const pending = pendingSeekRef.current;
      if (
        pending &&
        (pending.targetMs <= loadedEndMsRef.current || completeRef.current)
      ) {
        const target = completeRef.current
          ? clamp(pending.targetMs, 0, totalTimeRef.current)
          : pending.targetMs;
        const atFinalTimestamp =
          completeRef.current && target === totalTimeRef.current;
        const replayTarget =
          atFinalTimestamp || !pending.autoplay
            ? replayOffsetAfterTimestamp(target)
            : target;
        pendingSeekRef.current = null;
        replayResumeTimeRef.current =
          !pending.autoplay && !atFinalTimestamp ? target : null;
        setBuffering(false);
        try {
          if (pending.autoplay) {
            replayer.play(replayTarget);
            setPlaying(true);
          } else {
            replayer.pause(replayTarget);
            setPlaying(false);
          }
          updateTime(target);
        } catch (seekError) {
          console.warn("[session-replay] buffered seek failed", seekError);
          setPlaying(false);
        }
        return;
      }
      const resumeAt = replayResumeTimeRef.current;
      if (resumeAt !== null && playingRef.current) {
        replayResumeTimeRef.current = null;
        setBuffering(false);
        try {
          replayer.play(replayOffsetAfterTimestamp(resumeAt));
        } catch (resumeError) {
          console.warn("[session-replay] playback resume failed", resumeError);
          setPlaying(false);
        }
      } else if (resumeAt !== null) {
        setBuffering(false);
      } else if (completeRef.current) {
        setBuffering(false);
      }
    });
  }, [
    completeRef,
    eventsIdentity,
    eventsRef,
    playingRef,
    response.isComplete,
    totalTimeRef,
    updateTime,
  ]);

  useEffect(() => {
    if (!playing || status !== "ready") {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      lastClockUpdateAtRef.current = null;
      return;
    }

    const tick = (frameTime: number) => {
      const replayer = replayerRef.current;
      if (replayer && !scrubbingRef.current) {
        const pendingSeek = pendingSeekRef.current;
        let nextTime = pendingSeek
          ? currentTimeRef.current
          : Number(replayer.getCurrentTime?.() ?? currentTimeRef.current);
        if (
          !pendingSeek &&
          streamingPlayerRef.current &&
          !completeRef.current &&
          nextTime >= loadedEndMsRef.current - 40
        ) {
          const frontier = loadedEndMsRef.current;
          if (replayResumeTimeRef.current === null) {
            replayResumeTimeRef.current = frontier;
            try {
              replayer.pause(replayOffsetAfterTimestamp(frontier));
            } catch (bufferError) {
              console.warn(
                "[session-replay] playback buffer failed",
                bufferError,
              );
            }
            setBuffering(true);
          }
          nextTime = frontier;
        } else if (
          !pendingSeek &&
          completeRef.current &&
          nextTime >= totalTimeRef.current - 40
        ) {
          nextTime = totalTimeRef.current;
          try {
            replayer.pause(replayOffsetAfterTimestamp(nextTime));
          } catch (finalFramePauseError) {
            console.warn(
              "[session-replay] final frame pause failed",
              finalFramePauseError,
            );
          }
          setPlaying(false);
          setBuffering(false);
        }
        if (
          !pendingSeek &&
          skipInactiveRef.current &&
          (!streamingPlayerRef.current ||
            completeRef.current ||
            replayResumeTimeRef.current === null)
        ) {
          const range = skipRangesRef.current.find(
            (candidate) =>
              nextTime >= candidate.startMs &&
              nextTime < candidate.endMs - 50 &&
              (!streamingPlayerRef.current ||
                completeRef.current ||
                candidate.endMs <= loadedEndMsRef.current),
          );
          if (range) {
            try {
              replayer.play(range.endMs);
              nextTime = range.endMs;
            } catch (skipError) {
              console.warn(
                "[session-replay] skip inactivity failed",
                skipError,
              );
            }
          }
        }
        if (
          shouldPublishReplayClockUpdate(
            lastClockUpdateAtRef.current,
            frameTime,
            currentTimeRef.current,
            nextTime,
          )
        ) {
          lastClockUpdateAtRef.current = frameTime;
          updateTime(nextTime);
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      lastClockUpdateAtRef.current = null;
    };
  }, [
    completeRef,
    currentTimeRef,
    playing,
    skipInactiveRef,
    skipRangesRef,
    status,
    updateTime,
  ]);

  function togglePlay() {
    if (savingScreenshotRef.current) return;
    if (status !== "ready") return;
    const replayer = replayerRef.current;
    if (!replayer) return;
    if (playing) {
      if (pendingSeekRef.current) {
        pendingSeekRef.current = {
          ...pendingSeekRef.current,
          autoplay: false,
        };
      }
      try {
        replayer.pause();
      } catch {
        // Ignore transient rrweb pause errors.
      }
      setPlaying(false);
      return;
    }
    const pendingSeek = pendingSeekRef.current;
    if (pendingSeek) {
      pendingSeekRef.current = { ...pendingSeek, autoplay: true };
      setPlaying(true);
      return;
    }
    const resumeAt = replayResumeTimeRef.current;
    if (resumeAt !== null) {
      replayResumeTimeRef.current = null;
      setBuffering(false);
      try {
        replayer.play(replayOffsetAfterTimestamp(resumeAt));
        updateTime(resumeAt);
        setPlaying(true);
      } catch (playError) {
        setError(
          playError instanceof Error ? playError.message : String(playError),
        );
        setStatus("error");
      }
      return;
    }
    const restart = totalTime > 0 && currentTime >= totalTime - 50;
    const startAt = restart ? 0 : currentTime;
    try {
      replayer.play(startAt);
      updateTime(startAt);
      setPlaying(true);
    } catch (playError) {
      setError(
        playError instanceof Error ? playError.message : String(playError),
      );
      setStatus("error");
    }
  }

  function updateSpeed(next: number) {
    setSpeed(next);
    try {
      replayerRef.current?.setConfig?.({ speed: next });
    } catch {
      // Older rrweb builds may not expose setConfig; new sessions still use it.
    }
  }

  function runScreenshotAction(
    action: "copy" | "save",
    operation: (
      screenshot: Promise<Blob>,
      filename: string,
      onClipboardWriteFailure: () => void,
    ) => Promise<void>,
    onSuccess: () => void,
    onFailure: (error: unknown) => void,
  ) {
    const replayer = replayerRef.current;
    const iframe = replayer?.iframe as HTMLIFrameElement | undefined;
    const stage = stageAreaRef.current;
    const stageRoot = stageRootRef.current;
    if (savingScreenshotRef.current) return;
    if (!replayer || !iframe || !stage || !stageRoot) {
      onFailure(new Error("Replay screenshot is unavailable"));
      return;
    }

    const wasPlaying = playingRef.current;
    const captureAt = Number(
      replayer.getCurrentTime?.() ?? currentTimeRef.current,
    );
    const capture = new AbortController();
    let clipboardWriteFailed = false;
    const onClipboardWriteFailure = () => {
      if (screenshotCaptureRef.current !== capture) return;
      clipboardWriteFailed = true;
      capture.abort();
    };
    screenshotCaptureRef.current = capture;
    savingScreenshotRef.current = true;
    setSavingScreenshot(true);
    setScreenshotAction(action);

    const filename = `session-replay-${Math.floor(captureAt / 1000)
      .toString()
      .padStart(4, "0")}.png`;
    let actionPromise: Promise<void>;
    try {
      replayer.pause(captureAt);
      setPlaying(false);
      updateTime(captureAt);
      const screenshot = captureReplayScreenshot(
        stage,
        stageRoot,
        iframe,
        capture.signal,
      );
      // Clipboard writes need this click's activation, so start the operation before awaiting capture.
      actionPromise = operation(screenshot, filename, onClipboardWriteFailure);
    } catch (error) {
      actionPromise = Promise.reject(error);
    }

    void actionPromise
      .then(onSuccess, (error: unknown) => {
        if (
          !capture.signal.aborted ||
          (clipboardWriteFailed && screenshotCaptureRef.current === capture)
        ) {
          capture.abort();
          onFailure(error);
        }
      })
      .finally(() => {
        const captureStillCurrent = completeReplayScreenshotCapture(
          screenshotCaptureRef,
          capture,
          () => {
            savingScreenshotRef.current = false;
            setSavingScreenshot(false);
          },
        );
        if (captureStillCurrent) setScreenshotAction(null);
        if (
          captureStillCurrent &&
          wasPlaying &&
          replayerRef.current === replayer
        ) {
          try {
            replayer.play(captureAt);
            setPlaying(true);
          } catch {
            setPlaying(false);
          }
        }
      });
  }

  function saveScreenshot() {
    runScreenshotAction(
      "save",
      (screenshot, filename) =>
        screenshot.then((blob) => downloadReplayScreenshotBlob(blob, filename)),
      () => toast.success(t("sessions.screenshotDownloaded")),
      (error) =>
        toast.error(
          t(
            error instanceof ReplayScreenshotAssetError
              ? "sessions.screenshotUnsupportedAssets"
              : "sessions.screenshotSaveFailed",
          ),
        ),
    );
  }

  const disabled = status !== "ready" || savingScreenshot;

  return (
    <TooltipProvider>
      <div
        ref={playerShellRef}
        className="flex min-h-0 min-w-0 flex-1 flex-col"
      >
        <Card className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
          <CardContent className="flex min-h-0 min-w-0 flex-1 flex-col p-0">
            <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-muted/20 p-2">
              {status === "ready" && requestedOffsetStatus ? (
                <p
                  className="mb-2 rounded-md border bg-background px-3 py-2 text-xs text-muted-foreground"
                  role="status"
                >
                  {t("sessions.replayTargetFallback", {
                    requested: formatClock(
                      requestedOffsetStatus.requestedOffsetMs,
                    ),
                    available: formatClock(
                      requestedOffsetStatus.availableOffsetMs,
                    ),
                  })}
                </p>
              ) : null}
              {currentUrl ? (
                <div
                  className="flex h-8 shrink-0 items-center rounded-t-md border border-b-0 bg-background px-3 font-mono text-xs text-muted-foreground"
                  title={currentUrl}
                >
                  <span className="truncate">{currentUrl}</span>
                </div>
              ) : null}
              <div
                ref={stageAreaRef}
                className={cn(
                  "relative min-h-[200px] flex-1 overflow-hidden border bg-white dark:bg-zinc-950",
                  currentUrl ? "rounded-b-md" : "rounded-md",
                  !devToolsOpen && "min-h-[320px]",
                )}
              >
                <div
                  ref={stageRootRef}
                  className="an-replay-stage-root absolute left-1/2 top-1/2"
                  style={
                    {
                      width: playerWidth,
                      height: playerHeight,
                      "--an-replay-cursor-scale": String(1 / fitScale),
                      transform: `translate(-50%, -50%) scale(${fitScale})`,
                      transformOrigin: "center center",
                    } as CSSProperties
                  }
                />
                <button
                  type="button"
                  className={cn(
                    "absolute inset-0 z-20 rounded-[inherit] border-0 bg-transparent p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-default",
                    "cursor-pointer",
                  )}
                  disabled={disabled}
                  aria-label={
                    playing ? t("sessions.pause") : t("sessions.play")
                  }
                  onClick={togglePlay}
                />
                {status === "loading" ? (
                  <div className="absolute inset-0 z-30 grid place-items-center bg-background/70 p-6 text-center text-sm text-muted-foreground">
                    <div className="w-full max-w-sm">
                      <p>{t("sessions.replayLoading")}</p>
                      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary transition-[width]"
                          style={{
                            width: `${Math.round(loadingPercent * 100)}%`,
                          }}
                        />
                      </div>
                      {response.totalChunks > 0 ? (
                        <p className="mt-2 font-mono text-[11px]">
                          {t("sessions.replayLoadingProgress", {
                            loaded: String(response.loadedChunks),
                            total: String(response.totalChunks),
                          })}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ) : null}
                {buffering && status === "ready" ? (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex justify-center bg-background/80 px-3 py-2 text-xs text-muted-foreground">
                    <div className="w-full max-w-sm">
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary transition-[width]"
                          style={{
                            width: `${Math.round(loadingPercent * 100)}%`,
                          }}
                        />
                      </div>
                      <p className="mt-1 text-center font-mono text-[11px]">
                        {t("sessions.replayLoadingProgress", {
                          loaded: String(response.loadedChunks),
                          total: String(response.totalChunks),
                        })}
                      </p>
                    </div>
                  </div>
                ) : null}
                {status === "error" && error ? (
                  <div className="absolute inset-0 z-30 grid place-items-center bg-background/85 p-6 text-center text-sm text-destructive">
                    {t("sessions.loadFailed", { message: error })}
                  </div>
                ) : null}
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2 border-t px-3 py-2">
              <ReplayIconButton
                label={t("sessions.skipBack")}
                disabled={disabled}
                onClick={() => seek(currentTime - SKIP_STEP_MS)}
              >
                <IconPlayerSkipBack className="h-4 w-4" />
              </ReplayIconButton>
              <Button
                type="button"
                size="icon-sm"
                disabled={disabled}
                onClick={togglePlay}
                aria-label={playing ? t("sessions.pause") : t("sessions.play")}
              >
                {playing ? (
                  <IconPlayerPause className="h-4 w-4" />
                ) : (
                  <IconPlayerPlay className="h-4 w-4" />
                )}
              </Button>
              <ReplayIconButton
                label={t("sessions.skipForward")}
                disabled={disabled}
                onClick={() => seek(currentTime + SKIP_STEP_MS)}
              >
                <IconPlayerSkipForward className="h-4 w-4" />
              </ReplayIconButton>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={disabled || buffering}
                onClick={() => void saveScreenshot()}
              >
                <IconDownload className="me-1.5 h-4 w-4" />
                {t(
                  savingScreenshot && screenshotAction === "save"
                    ? "sessions.savingScreenshot"
                    : "sessions.saveScreenshot",
                )}
              </Button>
              <span className="w-12 text-center font-mono text-xs text-muted-foreground">
                {formatClock(currentTime)}
              </span>
              <ReplayScrubber
                currentTime={currentTime}
                totalTime={totalTime}
                markers={markers}
                skipRanges={skipRanges}
                skipInactive={skipInactive}
                disabled={disabled}
                onScrub={beginScrub}
                onScrubEnd={endScrub}
                onMarkerSeek={(ms) => seek(ms, true)}
              />
              <span className="w-12 text-center font-mono text-xs text-muted-foreground">
                {formatClock(totalTime)}
              </span>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    disabled={disabled}
                    aria-label={`${speed}x`}
                    className="inline-flex h-8 min-w-11 items-center justify-center rounded-md border px-2 text-xs font-medium tabular-nums transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
                  >
                    {speed}x
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="center" side="top">
                  <DropdownMenuRadioGroup
                    value={String(speed)}
                    onValueChange={(value) => updateSpeed(Number(value))}
                  >
                    {SPEED_OPTIONS.map((option) => (
                      <DropdownMenuRadioItem
                        key={option}
                        value={String(option)}
                        disabled={disabled}
                        className="tabular-nums"
                      >
                        {option}x
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>

              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    className={cn(
                      "inline-flex h-8 items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors hover:bg-muted",
                      skipInactive &&
                        "border-primary/40 bg-primary/10 text-primary",
                    )}
                    disabled={disabled}
                    onClick={() => setSkipInactive((value) => !value)}
                    aria-pressed={skipInactive}
                  >
                    <IconPlayerTrackNext className="h-4 w-4" />
                    {t("sessions.skipInactive")}
                  </button>
                </TooltipTrigger>
                <TooltipContent>
                  {skipInactive
                    ? t("sessions.skipInactiveOn")
                    : t("sessions.skipInactiveOff")}
                </TooltipContent>
              </Tooltip>

              <button
                type="button"
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors hover:bg-muted",
                  devToolsOpen &&
                    "border-primary/40 bg-primary/10 text-primary",
                  !response.isComplete && "cursor-not-allowed opacity-50",
                )}
                onClick={() => setDevToolsOpen((value) => !value)}
                disabled={!response.isComplete || savingScreenshot}
                aria-pressed={devToolsOpen}
                aria-expanded={devToolsOpen}
              >
                <IconTerminal2 className="h-4 w-4" />
                {t("sessions.devtools")}
                {devToolsIssueCount > 0 ? (
                  <span
                    className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 font-mono text-[10px] font-semibold leading-none text-white"
                    aria-label={t("sessions.devtoolsIssueCount", {
                      count: String(devToolsIssueCount),
                    })}
                  >
                    {devToolsIssueCount > 99 ? "99+" : devToolsIssueCount}
                  </span>
                ) : null}
              </button>

              {response.isComplete ? (
                <span className="ms-auto hidden text-xs text-muted-foreground lg:inline">
                  {t("sessions.replayEventCount", {
                    events: String(response.eventCount),
                  })}
                  {response.truncated ? ` ${t("sessions.truncated")}` : ""}
                </span>
              ) : null}
            </div>

            {devToolsOpen ? (
              <SessionDevToolsPanel
                diagnostics={diagnostics}
                currentTime={currentTime}
                height={Math.min(devToolsHeight, maxDevToolsHeight)}
                maxHeight={maxDevToolsHeight}
                onHeightChange={setDevToolsHeight}
                jumpDisabled={savingScreenshot}
                onSeek={(ms) => {
                  if (!savingScreenshot) seek(ms, true);
                }}
                issueMatches={issueMatches}
                issueMatching={issueMatchQuery.isFetching}
                friction={
                  frictionLab ? (
                    <SessionFrictionPanel
                      friction={friction}
                      failed={
                        frictionQuery.isError ||
                        (frictionQuery.data !== undefined && !friction)
                      }
                      fetching={frictionQuery.isFetching}
                      onRetry={() => void frictionQuery.refetch()}
                    />
                  ) : undefined
                }
              />
            ) : null}

            {response.unavailableChunks > 0 ? (
              <div className="border-t px-4 py-2 text-xs text-muted-foreground">
                {t("sessions.unavailableChunks", {
                  count: String(response.unavailableChunks),
                })}
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </TooltipProvider>
  );
}

function ReplayScrubber({
  currentTime,
  totalTime,
  markers,
  skipRanges,
  skipInactive,
  disabled,
  onScrub,
  onScrubEnd,
  onMarkerSeek,
}: {
  currentTime: number;
  totalTime: number;
  markers: ReplayMarker[];
  skipRanges: SkipRange[];
  skipInactive: boolean;
  disabled: boolean;
  onScrub: (ms: number) => void;
  onScrubEnd: (ms: number) => void;
  onMarkerSeek: (ms: number) => void;
}) {
  const t = useT();
  const scrubberMarkers = useMemo(
    () => visibleScrubberMarkers(markers, totalTime),
    [markers, totalTime],
  );

  function handleScrub(event: FormEvent<HTMLInputElement>) {
    onScrub(Number(event.currentTarget.value));
  }

  return (
    <div className="relative min-h-8 min-w-[180px] flex-1">
      <input
        type="range"
        className="an-replay-scrub absolute left-0 top-1/2 z-20 w-full -translate-y-1/2"
        min={0}
        max={Math.max(0, totalTime)}
        step={50}
        value={Math.min(currentTime, Math.max(totalTime, 0))}
        disabled={disabled}
        onInput={handleScrub}
        onChange={handleScrub}
        onPointerUp={(event) =>
          onScrubEnd(Number((event.target as HTMLInputElement).value))
        }
        onKeyUp={(event) =>
          onScrubEnd(Number((event.target as HTMLInputElement).value))
        }
        aria-label={t("sessions.replayTimeline")}
      />
      <div className="pointer-events-none absolute inset-x-0 top-1/2 z-10 h-2 -translate-y-1/2 overflow-hidden rounded-full">
        {skipRanges.map((range) => {
          const left = totalTime > 0 ? (range.startMs / totalTime) * 100 : 0;
          const width =
            totalTime > 0
              ? ((range.endMs - range.startMs) / totalTime) * 100
              : 0;
          return (
            <span
              key={`${range.startMs}-${range.endMs}`}
              className={cn(
                "absolute top-0 h-full rounded-full bg-amber-400 transition-opacity",
                skipInactive ? "opacity-50" : "opacity-20",
              )}
              style={{ left: `${left}%`, width: `${width}%` }}
            />
          );
        })}
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-1/2 z-30 h-5 -translate-y-1/2">
        {scrubberMarkers.map((marker) => {
          const left = totalTime > 0 ? (marker.offsetMs / totalTime) * 100 : 0;
          if (marker.kind === "event") {
            // App events are clickable seek targets; the timeline list is the
            // keyboard path to the same markers.
            return (
              <button
                key={marker.id}
                type="button"
                tabIndex={-1}
                disabled={disabled}
                title={`${marker.label} ${formatClock(marker.offsetMs)}`}
                aria-label={`${marker.label} ${formatClock(marker.offsetMs)}`}
                className={cn(
                  "pointer-events-auto absolute top-1/2 h-3 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-sm ring-1 ring-background/80 transition-transform hover:scale-y-125",
                  marker.severity === "error"
                    ? "bg-destructive"
                    : "bg-indigo-500",
                )}
                style={{ left: `${left}%` }}
                onClick={() => onMarkerSeek(marker.offsetMs)}
              />
            );
          }
          return (
            <span
              key={marker.id}
              className={cn(
                "absolute top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-90 ring-1 ring-background/80",
                marker.kind === "navigation"
                  ? "bg-amber-500"
                  : marker.kind === "input"
                    ? "bg-emerald-500"
                    : marker.kind === "click"
                      ? "bg-sky-500"
                      : marker.kind === "console"
                        ? marker.severity === "error"
                          ? "bg-red-500"
                          : marker.severity === "warn"
                            ? "bg-amber-500"
                            : "bg-slate-400"
                        : "bg-violet-500",
              )}
              style={{ left: `${left}%` }}
            />
          );
        })}
      </div>
    </div>
  );
}

function ReplayIconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label={label}
          disabled={disabled}
          onClick={onClick}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

function ReplayTimeline({
  markers,
  isLoading,
  activeMarkerId,
  disabled,
  onSeek,
  pageChanges,
}: {
  markers: ReplayMarker[];
  isLoading: boolean;
  activeMarkerId: string | null;
  disabled: boolean;
  onSeek: (ms: number) => void;
  pageChanges?: {
    collapsed: boolean;
    onCollapsedChange: (collapsed: boolean) => void;
  };
}) {
  const t = useT();
  const [expandedMarkerId, setExpandedMarkerId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const lastManualScrollAtRef = useRef(0);
  const activeRowRef = useRef<HTMLDivElement | null>(null);

  const filteredMarkers = useMemo(
    () => filterReplayMarkers(markers, query).slice(0, TIMELINE_MARKER_LIMIT),
    [markers, query],
  );

  useEffect(() => {
    if (!activeMarkerId) return;
    if (Date.now() - lastManualScrollAtRef.current < TIMELINE_FOLLOW_PAUSE_MS) {
      return;
    }
    const row = activeRowRef.current;
    const list = listRef.current;
    if (!row || !list) return;
    const rowTop = row.offsetTop;
    const rowBottom = rowTop + row.offsetHeight;
    if (
      rowTop >= list.scrollTop &&
      rowBottom <= list.scrollTop + list.clientHeight
    ) {
      return;
    }
    list.scrollTo({
      top: Math.max(0, rowTop - list.clientHeight / 3),
      behavior: "smooth",
    });
  }, [activeMarkerId, filteredMarkers]);

  return (
    <Card className="analytics-session-detail-timeline min-h-0 min-w-0 overflow-hidden">
      <CardContent className="flex min-h-0 min-w-0 flex-1 flex-col p-0">
        <div className="min-w-0 shrink-0 space-y-2 border-b px-3 py-2">
          <div className="flex min-w-0 items-center justify-between gap-2">
            <div className="truncate text-sm font-semibold">
              {t("sessions.timeline")}
            </div>
            {pageChanges ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant={pageChanges.collapsed ? "secondary" : "ghost"}
                    size="icon-sm"
                    disabled={disabled}
                    aria-pressed={pageChanges.collapsed}
                    aria-label={t("sessions.collapsePageChanges")}
                    onClick={() =>
                      pageChanges.onCollapsedChange(!pageChanges.collapsed)
                    }
                  >
                    {pageChanges.collapsed ? (
                      <IconRouteOff className="h-4 w-4" />
                    ) : (
                      <IconRoute className="h-4 w-4" />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  {t("sessions.collapsePageChanges")}
                </TooltipContent>
              </Tooltip>
            ) : null}
          </div>
          {!isLoading || markers.length ? (
            <div className="relative">
              <IconSearch className="pointer-events-none absolute start-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                className="h-7 ps-7 text-xs"
                value={query}
                placeholder={t("sessions.timelineSearch")}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
          ) : null}
        </div>
        <div
          ref={listRef}
          className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden"
          onWheel={() => {
            lastManualScrollAtRef.current = Date.now();
          }}
          onPointerDown={() => {
            lastManualScrollAtRef.current = Date.now();
          }}
        >
          {filteredMarkers.length ? (
            <div className="min-w-0 divide-y">
              {filteredMarkers.map((marker) => {
                const expanded = marker.id === expandedMarkerId;
                const active = marker.id === activeMarkerId;
                return (
                  <div
                    key={marker.id}
                    ref={active ? activeRowRef : undefined}
                    className={cn(
                      "transition-colors duration-300",
                      active && "bg-primary/[0.06] dark:bg-primary/[0.09]",
                    )}
                  >
                    <button
                      type="button"
                      className="flex w-full min-w-0 gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-muted/50"
                      disabled={disabled}
                      aria-expanded={expanded}
                      aria-current={active ? "true" : undefined}
                      onClick={() => {
                        onSeek(marker.offsetMs);
                        setExpandedMarkerId((current) =>
                          current === marker.id ? null : marker.id,
                        );
                      }}
                    >
                      <span
                        className={cn(
                          "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border",
                          marker.kind === "navigation" &&
                            "border-amber-500/35 bg-amber-500/10 text-amber-500",
                          marker.kind === "input" &&
                            "border-emerald-500/35 bg-emerald-500/10 text-emerald-500",
                          marker.kind === "click" &&
                            "border-sky-500/35 bg-sky-500/10 text-sky-500",
                          marker.kind === "console" &&
                            marker.severity !== "error" &&
                            "border-slate-500/35 bg-slate-500/10 text-slate-400",
                          marker.kind === "console" &&
                            marker.severity === "error" &&
                            "border-red-500/35 bg-red-500/10 text-red-500",
                          marker.kind === "custom" &&
                            "border-violet-500/35 bg-violet-500/10 text-violet-500",
                          marker.kind === "event" &&
                            marker.severity !== "error" &&
                            "border-indigo-500/35 bg-indigo-500/10 text-indigo-500",
                          marker.kind === "event" &&
                            marker.severity === "error" &&
                            "border-destructive/35 bg-destructive/10 text-destructive",
                        )}
                      >
                        <MarkerIcon kind={marker.kind} />
                      </span>
                      <span className="min-w-0 flex-1 overflow-hidden">
                        <span className="flex min-w-0 items-center justify-between gap-3">
                          <span
                            className={cn(
                              "truncate text-sm font-medium",
                              marker.kind === "event" &&
                                marker.severity !== "error" &&
                                "font-mono",
                            )}
                          >
                            {marker.collapsedCount
                              ? t("sessions.pageChangesCollapsed", {
                                  count: String(marker.collapsedCount),
                                })
                              : marker.label}
                          </span>
                          <span className="shrink-0 font-mono text-xs text-muted-foreground">
                            {formatClock(marker.offsetMs)}
                          </span>
                        </span>
                        {marker.detail ? (
                          <span className="mt-1 block truncate text-xs text-muted-foreground">
                            {marker.detail}
                          </span>
                        ) : null}
                      </span>
                      <IconChevronRight
                        className={cn(
                          "mt-1 h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform rtl:-scale-x-100",
                          expanded && "rotate-90 rtl:scale-x-100",
                        )}
                      />
                    </button>
                    {expanded ? <MarkerDetail marker={marker} /> : null}
                  </div>
                );
              })}
            </div>
          ) : isLoading ? null : (
            <div className="p-4 text-sm text-muted-foreground">
              {query.trim()
                ? t("sessions.timelineNoMatches")
                : t("sessions.noTimelineEvents")}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function MarkerIcon({ kind }: { kind: ReplayMarker["kind"] }) {
  if (kind === "navigation") return <IconRoute className="h-4 w-4" />;
  if (kind === "input") return <IconKeyboard className="h-4 w-4" />;
  if (kind === "click") return <IconMouse className="h-4 w-4" />;
  if (kind === "console") return <IconTerminal2 className="h-4 w-4" />;
  if (kind === "event") return <IconBolt className="h-4 w-4" />;
  return <IconTimelineEvent className="h-4 w-4" />;
}

function MarkerDetail({ marker }: { marker: ReplayMarker }) {
  return (
    <div className="space-y-2 border-t bg-muted/25 px-3 py-2 ps-12">
      {marker.detail ? (
        <p className="break-words text-xs text-muted-foreground">
          {marker.detail}
        </p>
      ) : null}
      {marker.fields?.length ? (
        <dl className="grid gap-2 text-xs">
          {marker.fields.map((field) => (
            <div key={`${marker.id}-${field.label}`} className="min-w-0">
              <dt className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                {field.label}
              </dt>
              <dd className="mt-0.5 break-all font-mono text-[11px] text-foreground/80">
                {field.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="analytics-session-detail-workbench grid min-h-0 flex-1 gap-3">
      <Skeleton className="h-full min-h-[420px] w-full" />
      <Skeleton className="analytics-session-detail-timeline h-full min-h-[420px] w-full" />
    </div>
  );
}

function useSessionReplayPlayback(recordingId: string) {
  const agentAccessToken = currentSessionReplayAgentAccessToken();
  const [state, setState] = useState<{
    data: SessionReplayPlaybackResponse | null;
    isLoading: boolean;
    error: Error | null;
  }>({
    data: null,
    isLoading: Boolean(recordingId),
    error: null,
  });

  useEffect(() => {
    if (!recordingId) {
      setState({ data: null, isLoading: false, error: null });
      return;
    }

    let cancelled = false;
    setState({ data: null, isLoading: true, error: null });

    async function loadProgressively() {
      try {
        const manifest = await fetchReplayManifest(recordingId, {
          agentAccessToken,
        });
        if (cancelled) return;

        const loadedChunks = new Array<ReplayChunkEvents | undefined>(
          manifest.chunks.length,
        );
        let loadedCount = 0;
        let loadedBytes = 0;
        let unavailableChunks = 0;
        let streamable = replayManifestSupportsStreaming(manifest.chunks);
        const chunkIndexBySeq = new Map(
          manifest.chunks.map((chunk, index) => [chunk.seq, index]),
        );

        const publish = () => {
          const complete = loadedCount >= manifest.chunks.length;
          const prefix = contiguousReplayChunkPrefix(loadedChunks);
          const chunks = complete || streamable ? prefix : [];
          setState({
            data: playbackResponseFromChunks(manifest, chunks, {
              isComplete: complete,
              loadedChunks: loadedCount,
              loadedBytes,
              unavailableChunks,
              streamable: streamable && (complete || chunks.length > 0),
            }),
            isLoading: false,
            error: null,
          });
        };

        publish();

        await fetchReplayChunks(
          manifest.chunks,
          { agentAccessToken },
          (batch) => {
            for (const chunk of batch) {
              const index = chunkIndexBySeq.get(chunk.seq);
              if (index === undefined || loadedChunks[index]) continue;
              loadedChunks[index] = chunk;
              loadedCount += 1;
              loadedBytes += manifest.chunks[index].byteLength;
              if (chunk.unavailable) unavailableChunks += 1;
              if (
                streamable &&
                !replayChunkMatchesManifestRange(chunk, manifest.chunks[index])
              ) {
                streamable = false;
              }
            }
            if (!cancelled) publish();
          },
          { prioritizeFirstChunk: true },
        );
        if (!cancelled) publish();
      } catch (loadError) {
        if (cancelled) return;
        cancelled = true;
        setState({
          data: null,
          isLoading: false,
          error:
            loadError instanceof Error
              ? loadError
              : new Error(String(loadError)),
        });
      }
    }

    void loadProgressively();
    return () => {
      cancelled = true;
    };
  }, [agentAccessToken, recordingId]);

  return state;
}

interface FetchSessionReplayPlaybackOptions {
  agentAccessToken?: string;
  captureThroughOffsetMs?: number;
}

export async function fetchSessionReplayPlayback(
  recordingId: string,
  options: FetchSessionReplayPlaybackOptions = {},
): Promise<SessionReplayPlaybackResponse> {
  const manifest = await fetchReplayManifest(recordingId, options);
  if (options.captureThroughOffsetMs !== undefined) {
    if (
      !isRecord(manifest) ||
      !isRecord(manifest.recording) ||
      manifest.recording.id !== recordingId
    ) {
      throw new Error("replay_capture_manifest_invalid");
    }
    const chunks = await fetchBoundedReplayCaptureChunks(
      manifest,
      options,
      recordingId,
      options.captureThroughOffsetMs,
    );
    const unavailableChunks = chunks.filter(
      (chunk) => chunk.unavailable,
    ).length;
    const loadedBytes = chunks.reduce(
      (sum, chunk) => sum + chunk.byteLength,
      0,
    );
    return playbackResponseFromChunks(manifest, chunks, {
      isComplete: chunks.length === manifest.chunks.length,
      loadedChunks: chunks.length,
      loadedBytes,
      unavailableChunks,
      streamable: false,
    });
  }
  const chunks = await fetchReplayChunks(manifest.chunks, options);
  const unavailableChunks = chunks.filter((chunk) => chunk.unavailable).length;
  const loadedBytes = manifest.chunks.reduce(
    (sum, chunk) => sum + chunk.byteLength,
    0,
  );
  return playbackResponseFromChunks(manifest, chunks, {
    isComplete: true,
    loadedChunks: chunks.length,
    loadedBytes,
    unavailableChunks,
    streamable:
      replayManifestSupportsStreaming(manifest.chunks) &&
      chunks.every((chunk, index) =>
        replayChunkMatchesManifestRange(chunk, manifest.chunks[index]),
      ),
  });
}

function playbackResponseFromChunks(
  manifest: SessionReplayManifestResponse,
  chunks: ReplayChunkEvents[],
  progress: {
    isComplete: boolean;
    loadedChunks: number;
    loadedBytes: number;
    unavailableChunks: number;
    streamable: boolean;
  },
): SessionReplayPlaybackResponse {
  const eventCount = chunks.reduce(
    (sum, chunk) => sum + chunk.events.length,
    0,
  );
  const totalBytes = manifest.chunks.reduce(
    (sum, chunk) => sum + chunk.byteLength,
    0,
  );
  return {
    recording: manifest.recording,
    chunks,
    eventCount,
    truncated: !progress.isComplete,
    unavailableChunks: progress.unavailableChunks,
    loadedChunks: progress.loadedChunks,
    totalChunks: manifest.chunks.length,
    loadedBytes: progress.loadedBytes,
    totalBytes,
    isComplete: progress.isComplete,
    streamable: progress.streamable,
  };
}

export function replayManifestSupportsStreaming(
  chunks: SessionReplayManifestResponse["chunks"],
): boolean {
  if (chunks.length === 0) return false;
  let previousSequence = -1;
  let previousEnd = Number.NEGATIVE_INFINITY;
  for (const [index, chunk] of chunks.entries()) {
    if (chunk.seq !== index || chunk.seq <= previousSequence) return false;
    previousSequence = chunk.seq;
    if (chunk.eventCount === 0) continue;
    const startedAt = Date.parse(chunk.startedAt ?? "");
    const endedAt = Date.parse(chunk.endedAt ?? "");
    if (!Number.isFinite(startedAt) || !Number.isFinite(endedAt)) return false;
    if (startedAt > endedAt) return false;
    if (startedAt < previousEnd) return false;
    previousEnd = endedAt;
  }
  return true;
}

export function replayChunkMatchesManifestRange(
  chunk: ReplayChunkEvents,
  manifestChunk: SessionReplayManifestResponse["chunks"][number],
): boolean {
  if (chunk.unavailable) return false;
  if (
    chunk.events.length !== chunk.eventCount ||
    chunk.eventCount !== manifestChunk.eventCount
  ) {
    return false;
  }
  if (chunk.events.length === 0) return manifestChunk.eventCount === 0;
  const startedAt = Date.parse(manifestChunk.startedAt ?? "");
  const endedAt = Date.parse(manifestChunk.endedAt ?? "");
  if (!Number.isFinite(startedAt) || !Number.isFinite(endedAt)) return false;
  return chunk.events.every((event) => {
    if (!isRecord(event) || typeof event.timestamp !== "number") return false;
    const timestamp = event.timestamp;
    return (
      Number.isFinite(timestamp) &&
      timestamp >= startedAt &&
      timestamp <= endedAt
    );
  });
}

export function contiguousReplayChunkPrefix(
  chunks: Array<ReplayChunkEvents | undefined>,
): ReplayChunkEvents[] {
  const prefix: ReplayChunkEvents[] = [];
  for (const chunk of chunks) {
    if (!chunk) break;
    prefix.push(chunk);
  }
  return prefix;
}

async function fetchReplayManifest(
  recordingId: string,
  options: FetchSessionReplayPlaybackOptions,
): Promise<SessionReplayManifestResponse> {
  const response = await fetchReplayApi(
    `/api/session-replay/recordings/${encodeURIComponent(
      recordingId,
    )}/manifest`,
    options.agentAccessToken,
  );
  if (!response.ok) throw await replayFetchError(response);
  const payload =
    options.captureThroughOffsetMs === undefined
      ? await response.json()
      : (
          await readReplayJsonBounded(
            response,
            MAX_SESSION_REPLAY_CAPTURE_MANIFEST_BYTES,
            "replay_capture_manifest_too_large",
          )
        ).value;
  return payload as SessionReplayManifestResponse;
}

async function readReplayJsonBounded(
  response: Response,
  maxBytes: number,
  limitError: string,
): Promise<{
  value: unknown;
  byteLength: number;
  bytes: Uint8Array<ArrayBuffer>;
}> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("replay_response_body_unavailable");
  const parts: Uint8Array[] = [];
  let byteLength = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      byteLength += value.byteLength;
      if (byteLength > maxBytes) {
        await reader.cancel();
        throw new Error(limitError);
      }
      parts.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(byteLength);
  let offset = 0;
  for (const part of parts) {
    bytes.set(part, offset);
    offset += part.byteLength;
  }
  try {
    return {
      value: JSON.parse(new TextDecoder().decode(bytes)),
      byteLength,
      bytes,
    };
  } catch {
    throw new Error("replay_response_invalid");
  }
}

async function fetchBoundedReplayCaptureChunks(
  manifest: SessionReplayManifestResponse,
  options: FetchSessionReplayPlaybackOptions,
  recordingId: string,
  captureThroughOffsetMs: number,
): Promise<ReplayChunkEvents[]> {
  if (
    !isRecord(manifest) ||
    !isRecord(manifest.recording) ||
    !Array.isArray(manifest.chunks)
  ) {
    throw new Error("replay_capture_manifest_invalid");
  }
  const recording = manifest.recording as SessionRecordingSummary;
  const chunks = manifest.chunks as SessionReplayManifestResponse["chunks"];
  const recordingStartedAtMs = Date.parse(recording.startedAt);
  if (
    !recording ||
    !Number.isSafeInteger(recordingStartedAtMs) ||
    !Number.isSafeInteger(captureThroughOffsetMs) ||
    captureThroughOffsetMs < 0 ||
    captureThroughOffsetMs > MAX_SESSION_REPLAY_CAPTURE_OFFSET_MS ||
    !Array.isArray(chunks) ||
    chunks.length === 0 ||
    !Number.isSafeInteger(recording.chunkCount) ||
    recording.chunkCount !== chunks.length ||
    !Number.isSafeInteger(recording.eventCount) ||
    recording.eventCount < 0 ||
    !Number.isSafeInteger(recording.totalBytes) ||
    recording.totalBytes < 0
  ) {
    throw new Error("replay_capture_manifest_invalid");
  }
  const targetTimestamp = recordingStartedAtMs + captureThroughOffsetMs;
  if (!Number.isSafeInteger(targetTimestamp)) {
    throw new Error("replay_capture_offset_invalid");
  }

  let manifestBytes = 0;
  let manifestEvents = 0;
  for (const [index, chunk] of chunks.entries()) {
    if (
      !isRecord(chunk) ||
      chunk.seq !== index ||
      !Number.isSafeInteger(chunk.byteLength) ||
      chunk.byteLength <= 0 ||
      chunk.byteLength > MAX_SESSION_REPLAY_CAPTURE_CHUNK_BYTES ||
      !Number.isSafeInteger(chunk.eventCount) ||
      chunk.eventCount < 0 ||
      typeof chunk.checksum !== "string" ||
      !/^[\da-f]{64}$/i.test(chunk.checksum) ||
      typeof chunk.bytesPath !== "string" ||
      !isReplayCaptureChunkPath(
        chunk.bytesPath,
        recordingId,
        chunk.seq,
        options.agentAccessToken,
      )
    ) {
      throw new Error("replay_capture_manifest_invalid");
    }
    manifestBytes += chunk.byteLength;
    manifestEvents += chunk.eventCount;
    if (
      !Number.isSafeInteger(manifestBytes) ||
      !Number.isSafeInteger(manifestEvents)
    ) {
      throw new Error("replay_capture_manifest_invalid");
    }
  }
  if (
    manifestBytes !== recording.totalBytes ||
    manifestEvents !== recording.eventCount
  ) {
    throw new Error("replay_capture_manifest_incomplete");
  }

  const loaded: ReplayChunkEvents[] = [];
  let prefixDeclaredBytes = 0;
  let prefixDeclaredEvents = 0;
  let receivedBytes = 0;
  let previousTimestamp = Number.NEGATIVE_INFINITY;
  for (const chunk of chunks) {
    if (loaded.length >= MAX_SESSION_REPLAY_CAPTURE_CHUNKS) {
      throw new Error("replay_capture_chunk_limit_exceeded");
    }
    prefixDeclaredBytes += chunk.byteLength;
    prefixDeclaredEvents += chunk.eventCount;
    if (
      prefixDeclaredBytes > MAX_SESSION_REPLAY_CAPTURE_BYTES ||
      prefixDeclaredEvents > MAX_SESSION_REPLAY_CAPTURE_EVENTS ||
      !Number.isSafeInteger(prefixDeclaredBytes) ||
      !Number.isSafeInteger(prefixDeclaredEvents)
    ) {
      throw new Error("replay_capture_limit_exceeded");
    }

    const response = await fetchReplayApi(
      chunk.bytesPath,
      options.agentAccessToken,
    );
    if (!response.ok) {
      const error = await replayFetchError(response);
      if (isUnavailableReplayChunk(response, error)) {
        loaded.push(replayUnavailableChunk(chunk));
        break;
      }
      throw error;
    }
    const responseSequence = response.headers.get("x-session-replay-seq");
    const responseChecksum = response.headers.get("x-session-replay-checksum");
    if (
      responseSequence !== String(chunk.seq) ||
      responseChecksum?.toLowerCase() !== chunk.checksum.toLowerCase()
    ) {
      throw new Error("replay_capture_chunk_header_mismatch");
    }
    const {
      value: payload,
      byteLength: responseBytes,
      bytes: responseBody,
    } = await readReplayJsonBounded(
      response,
      MAX_SESSION_REPLAY_CAPTURE_CHUNK_BYTES,
      "replay_capture_chunk_too_large",
    );
    if (responseBytes !== chunk.byteLength) {
      throw new Error("replay_capture_chunk_size_mismatch");
    }
    if (
      (await replaySha256Hex(responseBody)) !== chunk.checksum.toLowerCase()
    ) {
      throw new Error("replay_capture_chunk_checksum_mismatch");
    }
    receivedBytes += responseBytes;
    if (receivedBytes > MAX_SESSION_REPLAY_CAPTURE_BYTES) {
      throw new Error("replay_capture_limit_exceeded");
    }
    const events = replayPayloadEvents(payload);
    if (events.length !== chunk.eventCount) {
      throw new Error("replay_capture_chunk_incomplete");
    }
    for (const event of events) {
      if (
        !isRecord(event) ||
        !Number.isInteger(event.type) ||
        event.type < 0 ||
        event.type > 6 ||
        typeof event.timestamp !== "number" ||
        !Number.isFinite(event.timestamp) ||
        event.timestamp < previousTimestamp
      ) {
        throw new Error("replay_capture_event_invalid");
      }
      previousTimestamp = event.timestamp;
    }
    loaded.push({
      seq: chunk.seq,
      checksum: chunk.checksum,
      byteLength: chunk.byteLength,
      eventCount: chunk.eventCount,
      events,
    });
    if (previousTimestamp > targetTimestamp) break;
  }
  return loaded;
}

async function replaySha256Hex(
  bytes: Uint8Array<ArrayBuffer>,
): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error("replay_capture_checksum_unavailable");
  }
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function isReplayCaptureChunkPath(
  bytesPath: string,
  recordingId: string,
  seq: number,
  agentAccessToken?: string,
): boolean {
  const origin =
    globalThis.window?.location?.origin ??
    globalThis.location?.origin ??
    "http://localhost";
  const url = new URL(bytesPath, origin);
  const queryIsScoped = agentAccessToken
    ? url.searchParams.size === 1 &&
      url.searchParams.get(SESSION_REPLAY_AGENT_ACCESS_PARAM) ===
        agentAccessToken
    : url.searchParams.size === 0;
  if (
    url.origin !== origin ||
    url.username ||
    url.password ||
    !queryIsScoped ||
    url.hash
  ) {
    return false;
  }
  const match =
    /^\/api\/session-replay\/recordings\/([^/]+)\/chunks\/(\d+)$/.exec(
      url.pathname,
    );
  if (!match || Number(match[2]) !== seq) return false;
  return decodeURIComponent(match[1]!) === recordingId;
}

export async function fetchReplayChunks(
  chunks: SessionReplayManifestResponse["chunks"],
  options: FetchSessionReplayPlaybackOptions,
  onBatch?: (chunks: ReplayChunkEvents[]) => void,
  behavior: { prioritizeFirstChunk?: boolean } = {},
): Promise<ReplayChunkEvents[]> {
  const results = new Array<ReplayChunkEvents>(chunks.length);
  const indexBySeq = new Map(chunks.map((chunk, index) => [chunk.seq, index]));
  const batches = partitionReplayChunkBatches(chunks, behavior);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < batches.length) {
      const index = nextIndex;
      nextIndex += 1;
      const loaded = await fetchReplayChunkBatch(batches[index], options);
      for (const chunk of loaded) {
        const resultIndex = indexBySeq.get(chunk.seq);
        if (resultIndex !== undefined) results[resultIndex] = chunk;
      }
      onBatch?.(loaded);
    }
  }

  await Promise.all(
    Array.from(
      {
        length: Math.min(REPLAY_CHUNK_BATCH_FETCH_CONCURRENCY, batches.length),
      },
      worker,
    ),
  );
  return results;
}

export function partitionReplayChunkBatches(
  chunks: SessionReplayManifestResponse["chunks"],
  options: { prioritizeFirstChunk?: boolean } = {},
): Array<SessionReplayManifestResponse["chunks"]> {
  if (options.prioritizeFirstChunk && chunks.length > 1) {
    return [
      chunks.slice(0, 1),
      ...partitionReplayChunkBatches(chunks.slice(1)),
    ];
  }
  const batches: Array<SessionReplayManifestResponse["chunks"]> = [];
  let batch: SessionReplayManifestResponse["chunks"] = [];
  let declaredBytes = 0;

  for (const chunk of chunks) {
    const exceedsChunkLimit = batch.length >= REPLAY_CHUNK_BATCH_MAX_CHUNKS;
    const exceedsByteLimit =
      batch.length > 0 &&
      declaredBytes + chunk.byteLength > REPLAY_CHUNK_BATCH_MAX_DECLARED_BYTES;
    if (exceedsChunkLimit || exceedsByteLimit) {
      batches.push(batch);
      batch = [];
      declaredBytes = 0;
    }
    batch.push(chunk);
    declaredBytes += chunk.byteLength;
  }
  if (batch.length) batches.push(batch);
  return batches;
}

async function fetchReplayChunkBatch(
  chunks: SessionReplayManifestResponse["chunks"],
  options: FetchSessionReplayPlaybackOptions,
): Promise<ReplayChunkEvents[]> {
  const recordingId = replayRecordingIdFromChunkPath(chunks[0]?.bytesPath);
  if (!recordingId) {
    return Promise.all(chunks.map((chunk) => fetchReplayChunk(chunk, options)));
  }
  const query = new URLSearchParams({
    seqs: chunks.map((chunk) => chunk.seq).join(","),
  });
  const response = await fetchReplayApi(
    `/api/session-replay/recordings/${encodeURIComponent(recordingId)}/chunks?${query}`,
    options.agentAccessToken,
  );
  if (!response.ok) {
    if (response.status === 404 || response.status === 405) {
      return Promise.all(
        chunks.map((chunk) => fetchReplayChunk(chunk, options)),
      );
    }
    throw await replayFetchError(response);
  }

  const payload = (await response.json()) as { chunks?: unknown };
  const returnedChunks = Array.isArray(payload?.chunks)
    ? payload.chunks.filter(isReplayChunkEvents)
    : [];
  const returnedBySeq = new Map(
    returnedChunks.map((chunk) => [chunk.seq, chunk]),
  );

  return Promise.all(
    chunks.map(async (manifestChunk) => {
      const loaded = returnedBySeq.get(manifestChunk.seq);
      return loaded ?? fetchReplayChunk(manifestChunk, options);
    }),
  );
}

function replayRecordingIdFromChunkPath(path: string | undefined): string {
  if (!path) return "";
  const match = path.match(/\/recordings\/([^/]+)\/chunks\//);
  return match ? decodeURIComponent(match[1]) : "";
}

function isReplayChunkEvents(value: unknown): value is ReplayChunkEvents {
  return (
    isRecord(value) &&
    typeof value.seq === "number" &&
    typeof value.checksum === "string" &&
    typeof value.byteLength === "number" &&
    typeof value.eventCount === "number" &&
    Array.isArray(value.events)
  );
}

async function fetchReplayChunk(
  chunk: SessionReplayManifestResponse["chunks"][number],
  options: FetchSessionReplayPlaybackOptions,
): Promise<ReplayChunkEvents> {
  const response = await fetchReplayApi(
    chunk.bytesPath,
    options.agentAccessToken,
  );
  if (!response.ok) {
    const error = await replayFetchError(response);
    if (isUnavailableReplayChunk(response, error)) {
      return replayUnavailableChunk(chunk);
    }
    throw error;
  }
  const payload = await response.json();
  return {
    seq: chunk.seq,
    checksum: chunk.checksum,
    byteLength: chunk.byteLength,
    eventCount: chunk.eventCount,
    events: replayPayloadEvents(payload),
  };
}

function isUnavailableReplayChunk(response: Response, error: Error): boolean {
  return (
    response.status === 404 &&
    error.message === REPLAY_CHUNK_UNAVAILABLE_MESSAGE
  );
}

function replayUnavailableChunk(
  chunk: SessionReplayManifestResponse["chunks"][number],
): ReplayChunkEvents {
  return {
    seq: chunk.seq,
    checksum: chunk.checksum,
    byteLength: chunk.byteLength,
    eventCount: chunk.eventCount,
    events: [],
    unavailable: true,
  };
}

function currentSessionReplayAgentAccessToken(): string {
  const browserSearch =
    globalThis.window?.location?.search ?? globalThis.location?.search ?? "";
  return (
    new URLSearchParams(browserSearch).get(SESSION_REPLAY_AGENT_ACCESS_PARAM) ??
    ""
  );
}

async function fetchReplayApi(
  path: string,
  explicitAgentAccessToken?: string,
): Promise<Response> {
  const token = await getIdToken();
  const browserOrigin =
    globalThis.window?.location?.origin ??
    globalThis.location?.origin ??
    "http://localhost";
  const url = new URL(appApiPath(path), browserOrigin);
  const agentAccessToken =
    explicitAgentAccessToken ?? currentSessionReplayAgentAccessToken();
  if (agentAccessToken) {
    url.searchParams.set(SESSION_REPLAY_AGENT_ACCESS_PARAM, agentAccessToken);
  }
  return fetch(`${url.pathname}${url.search}${url.hash}`, {
    headers: {
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
}

async function replayFetchError(response: Response): Promise<Error> {
  try {
    const payload = await response.json();
    if (isRecord(payload) && typeof payload.error === "string") {
      return new Error(payload.error);
    }
  } catch {
    // Fall through to the status text.
  }
  return new Error(response.statusText || `HTTP ${response.status}`);
}

export function replayPayloadEvents(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (isRecord(payload) && Array.isArray(payload.events)) {
    return payload.events;
  }
  return payload ? [payload] : [];
}

function useReplayEvents(
  response: SessionReplayPlaybackResponse,
): AnyReplayEvent[] {
  return useMemo(() => {
    if (response.streamable) {
      return response.chunks.flatMap((chunk) =>
        normalizeReplayChunkEvents(chunk),
      );
    }
    return normalizeReplayEvents(
      response.chunks
        .flatMap((chunk) => chunk.events)
        .filter((event) => event && typeof event === "object"),
    );
  }, [response.chunks, response.streamable]);
}

const normalizedReplayChunkCache = new WeakMap<
  ReplayChunkEvents,
  AnyReplayEvent[]
>();

function normalizeReplayChunkEvents(
  chunk: ReplayChunkEvents,
): AnyReplayEvent[] {
  const cached = normalizedReplayChunkCache.get(chunk);
  if (cached) return cached;
  const normalized = normalizeReplayEvents(chunk.events);
  normalizedReplayChunkCache.set(chunk, normalized);
  return normalized;
}

export function buildReplayMarkers(
  events: AnyReplayEvent[],
  options: ReplayMarkerOptions = {},
): ReplayMarker[] {
  const startedAt = replayStartedAt(events);
  const markers: ReplayMarker[] = [];
  for (const event of events) {
    const timestamp = Number(event.timestamp ?? 0);
    if (!Number.isFinite(timestamp) || timestamp <= 0) continue;
    if (
      event.type === RRWEB_EVENT_TYPE.Meta &&
      typeof event.data?.href === "string"
    ) {
      const href = event.data.href;
      markers.push({
        id: `nav-${timestamp}-${markers.length}`,
        timestamp,
        offsetMs: Math.max(0, timestamp - startedAt),
        kind: "navigation",
        label: "Navigate",
        detail: href,
        fields: [{ label: "URL", value: href }],
      });
    } else if (
      event.type === RRWEB_EVENT_TYPE.IncrementalSnapshot &&
      event.data?.source === INCREMENTAL_SOURCE.Input
    ) {
      const inputValue = replayInputValue(event.data);
      markers.push({
        id: `input-${timestamp}-${markers.length}`,
        timestamp,
        offsetMs: Math.max(0, timestamp - startedAt),
        kind: "input",
        label: inputValue ? "Input changed" : "Input",
        detail: inputValue,
        fields: markerFields([
          ["Element id", event.data?.id],
          ["Value", inputValue],
        ]),
      });
    } else if (
      event.type === RRWEB_EVENT_TYPE.IncrementalSnapshot &&
      event.data?.source === INCREMENTAL_SOURCE.MouseInteraction &&
      (event.data?.type === MOUSE_INTERACTION.Click ||
        event.data?.type === MOUSE_INTERACTION.DblClick ||
        event.data?.type === MOUSE_INTERACTION.Focus)
    ) {
      markers.push({
        id: `click-${timestamp}-${markers.length}`,
        timestamp,
        offsetMs: Math.max(0, timestamp - startedAt),
        kind: "click",
        label: mouseInteractionLabel(event.data?.type),
        detail: pointerDetail(event.data),
        fields: markerFields([
          ["Element id", event.data?.id],
          ["X", event.data?.x],
          ["Y", event.data?.y],
        ]),
      });
    } else if (
      event.type === RRWEB_EVENT_TYPE.IncrementalSnapshot &&
      event.data?.source === INCREMENTAL_SOURCE.Scroll
    ) {
      markers.push({
        id: `scroll-${timestamp}-${markers.length}`,
        timestamp,
        offsetMs: Math.max(0, timestamp - startedAt),
        kind: "custom",
        label: "Scroll",
        detail: pointerDetail(event.data),
        fields: markerFields([
          ["Element id", event.data?.id],
          ["X", event.data?.x],
          ["Y", event.data?.y],
        ]),
      });
    } else if (event.type === RRWEB_EVENT_TYPE.Custom) {
      const marker = customReplayMarker(
        event,
        timestamp,
        startedAt,
        markers.length,
        options,
      );
      if (marker) markers.push(marker);
    }
  }
  return collapseScrollMarkerBursts(
    markers.sort((a, b) => a.offsetMs - b.offsetMs),
  );
}

function collapseScrollMarkerBursts(markers: ReplayMarker[]): ReplayMarker[] {
  const collapsed: ReplayMarker[] = [];
  const lastScrollByTarget = new Map<
    string,
    { index: number; timestamp: number }
  >();
  for (const marker of markers) {
    if (marker.label !== "Scroll") {
      collapsed.push(marker);
      continue;
    }
    const target =
      marker.fields?.find((field) => field.label === "Element id")?.value ??
      "viewport";
    const previous = lastScrollByTarget.get(target);
    if (
      previous &&
      marker.timestamp - previous.timestamp <= SCROLL_MARKER_BURST_MS
    ) {
      collapsed[previous.index] = {
        ...marker,
        id: collapsed[previous.index].id,
        timestamp: collapsed[previous.index].timestamp,
        offsetMs: collapsed[previous.index].offsetMs,
      };
      previous.timestamp = marker.timestamp;
      continue;
    }
    const index = collapsed.push(marker) - 1;
    lastScrollByTarget.set(target, { index, timestamp: marker.timestamp });
  }
  return collapsed;
}

export function replayDevToolsIssueCount(
  diagnostics: ReplayDevToolsDiagnostics,
  isComplete: boolean,
): number {
  if (!isComplete) return 0;
  return diagnostics.consoleErrorCount + diagnostics.networkFailedCount;
}

function customReplayMarker(
  event: AnyReplayEvent,
  timestamp: number,
  startedAt: number,
  index: number,
  options: ReplayMarkerOptions,
): ReplayMarker | null {
  const tag = String(event.data?.tag ?? "Custom event");
  const payload = isRecord(event.data?.payload) ? event.data.payload : {};
  const offsetMs = Math.max(0, timestamp - startedAt);

  if (tag === SESSION_REPLAY_ANALYTICS_EVENT_TAG) {
    const name = typeof payload.name === "string" ? payload.name.trim() : "";
    if (!options.appEvents || !name) return null;
    return {
      id: `event-${timestamp}-${index}`,
      timestamp,
      offsetMs,
      kind: "event",
      label: name,
      severity: "info",
      fields: markerFields([["Event", name]]),
    };
  }

  if (tag === SESSION_REPLAY_NAVIGATION_EVENT_TAG) {
    const path = typeof payload.path === "string" ? payload.path : "";
    if (!options.appEvents || !path) return null;
    return {
      id: `nav-${timestamp}-${index}`,
      timestamp,
      offsetMs,
      kind: "navigation",
      label: "Navigate",
      detail: path,
      fields: [{ label: "URL", value: path }],
    };
  }

  if (tag === SESSION_REPLAY_VITALS_EVENT_TAG) {
    if (!options.performance) return null;
    return vitalsReplayMarker(
      payload,
      timestamp,
      offsetMs,
      index,
      options.performance.pageVitals,
    );
  }

  if (tag === SESSION_REPLAY_CONSOLE_EVENT_TAG) {
    const level = typeof payload.level === "string" ? payload.level : "log";
    if (level !== "error" && level !== "warn") return null;
    const message =
      typeof payload.message === "string" ? payload.message : undefined;
    return {
      id: `console-${timestamp}-${index}`,
      timestamp,
      offsetMs,
      kind: "console",
      label: level === "error" ? "Console error" : `Console ${level}`,
      detail: message,
      severity:
        level === "error" ? "error" : level === "warn" ? "warn" : "info",
      fields: markerFields([
        ["Level", level],
        ["Source", payload.source],
        ["Message", message],
        ["URL", payload.url],
        ["Stack", payload.stack],
      ]),
    };
  }

  if (tag === SESSION_REPLAY_SLOW_REQUEST_EVENT_TAG) {
    const durationMs = Number(payload.duration_ms);
    // Mark exactly what the row's slow-request count counts: the same
    // action.response timing, under the same rule.
    if (
      !options.performance ||
      !isWaitedActionResponse(payload) ||
      !isSlowRequest(durationMs)
    ) {
      return null;
    }
    const action =
      typeof payload.action === "string" ? payload.action : undefined;
    const status = Number(payload.status_code);
    return {
      id: `slow-${timestamp}-${index}`,
      timestamp,
      offsetMs,
      kind: "event",
      label: options.performance.slowRequest,
      detail: [action, formatPerformanceValue("request", durationMs)]
        .filter(Boolean)
        .join(" · "),
      severity: "warn",
      fields: markerFields([
        ["Action", action],
        ["Method", payload.method],
        ["Status", Number.isFinite(status) && status ? status : undefined],
        ["Duration", formatPerformanceValue("request", durationMs)],
      ]),
    };
  }

  if (tag === SESSION_REPLAY_NETWORK_EVENT_TAG) {
    const status = Number(payload.status ?? 0);
    const method =
      typeof payload.method === "string" ? payload.method : undefined;
    const url = typeof payload.url === "string" ? payload.url : undefined;
    if (
      payload.ok !== false &&
      (!Number.isFinite(status) || !isFailedSessionReplayNetworkStatus(status))
    ) {
      return null;
    }
    const error = typeof payload.error === "string" ? payload.error : undefined;
    const actionName = options.appEvents ? replayActionName(url) : null;
    if (actionName) {
      return {
        id: `action-${timestamp}-${index}`,
        timestamp,
        offsetMs,
        kind: "event",
        label: "Action failed", // i18n-ignore: timeline protocol label.
        detail: [actionName, Number.isFinite(status) && status ? status : null]
          .filter(Boolean)
          .join(" · "),
        severity: "error",
        fields: markerFields([
          ["Action", actionName],
          ["Method", method],
          ["Status", Number.isFinite(status) ? status : undefined],
          ["Error", error],
          ["Duration", payload.durationMs],
        ]),
      };
    }
    return {
      id: `network-${timestamp}-${index}`,
      timestamp,
      offsetMs,
      kind: "custom",
      label: "Network error", // i18n-ignore: timeline protocol label.
      detail: [method, url].filter(Boolean).join(" ") || error,
      severity: "error",
      fields: markerFields([
        ["Method", method],
        ["URL", url],
        ["Status", Number.isFinite(status) ? status : undefined],
        ["Error", error],
        ["Duration", payload.durationMs],
      ]),
    };
  }

  return {
    id: `custom-${timestamp}-${index}`,
    timestamp,
    offsetMs,
    kind: "custom",
    label: tag,
    detail: typeof payload.message === "string" ? payload.message : undefined,
  };
}

/**
 * Merge each run of page changes into one marker. App events, errors, and
 * input end a run; clicks and scrolls, which usually cause the navigation,
 * do not.
 */
export function collapsePageChangeMarkers(
  markers: ReplayMarker[],
): ReplayMarker[] {
  const collapsed: ReplayMarker[] = [];
  let runIndex: number | null = null;
  for (const marker of markers) {
    if (marker.kind === "navigation") {
      if (runIndex === null) {
        runIndex = collapsed.push({ ...marker }) - 1;
        continue;
      }
      const run = collapsed[runIndex];
      collapsed[runIndex] = {
        ...run,
        collapsedCount: (run.collapsedCount ?? 1) + 1,
        detail: marker.detail,
        fields: marker.fields,
      };
      continue;
    }
    const passive =
      marker.kind === "click" ||
      (marker.kind === "custom" && marker.label === "Scroll");
    if (!passive) runIndex = null;
    collapsed.push(marker);
  }
  return collapsed;
}

export function buildIdleSkipRanges(events: AnyReplayEvent[]): SkipRange[] {
  const startedAt = replayStartedAt(events);
  const interactions: number[] = [];
  let lastTimestamp = startedAt;
  for (const event of events) {
    const timestamp = Number(event.timestamp ?? 0);
    if (!Number.isFinite(timestamp) || timestamp <= 0) continue;
    lastTimestamp = Math.max(lastTimestamp, timestamp);
    interactions.push(...replayActivityTimestamps(event, timestamp));
  }
  interactions.sort((a, b) => a - b);
  const ranges: SkipRange[] = [];
  for (let index = 1; index < interactions.length; index += 1) {
    pushIdleRange(
      ranges,
      interactions[index - 1],
      interactions[index],
      startedAt,
    );
  }
  if (interactions.length) {
    pushIdleRange(
      ranges,
      interactions[interactions.length - 1],
      lastTimestamp,
      startedAt,
    );
  }
  return ranges;
}

function replayActivityTimestamps(
  event: AnyReplayEvent,
  timestamp: number,
): number[] {
  if (event.type === RRWEB_EVENT_TYPE.Meta) return [timestamp];
  if (event.type !== RRWEB_EVENT_TYPE.IncrementalSnapshot) return [];

  const source = event.data?.source;
  if (
    source === INCREMENTAL_SOURCE.MouseMove ||
    source === INCREMENTAL_SOURCE.TouchMove ||
    source === INCREMENTAL_SOURCE.Drag
  ) {
    const positions = Array.isArray(event.data?.positions)
      ? event.data.positions
      : [];
    return positions.flatMap((position: unknown) => {
      if (!isRecord(position)) return [];
      const timeOffset = Number(position.timeOffset ?? 0);
      return [timestamp + (Number.isFinite(timeOffset) ? timeOffset : 0)];
    });
  }
  if (
    source === INCREMENTAL_SOURCE.Input ||
    source === INCREMENTAL_SOURCE.Scroll
  ) {
    return [timestamp];
  }
  if (source !== INCREMENTAL_SOURCE.MouseInteraction) return [];

  const interactionType = event.data?.type;
  return [
    interactionType === MOUSE_INTERACTION.MouseUp ||
    interactionType === MOUSE_INTERACTION.MouseDown ||
    interactionType === MOUSE_INTERACTION.Click ||
    interactionType === MOUSE_INTERACTION.ContextMenu ||
    interactionType === MOUSE_INTERACTION.DblClick ||
    interactionType === MOUSE_INTERACTION.Focus ||
    interactionType === MOUSE_INTERACTION.TouchStart ||
    interactionType === MOUSE_INTERACTION.TouchEnd
      ? timestamp
      : null,
  ].filter((value): value is number => value !== null);
}

function pushIdleRange(
  ranges: SkipRange[],
  fromTs: number,
  toTs: number,
  startedAt: number,
) {
  if (toTs - fromTs < MIN_IDLE_SKIP_MS) return;
  const startMs = Math.max(0, fromTs - startedAt + IDLE_EDGE_PAD_MS);
  const endMs = Math.max(0, toTs - startedAt - IDLE_EDGE_PAD_MS);
  if (endMs - startMs >= MIN_IDLE_SKIP_MS - IDLE_EDGE_PAD_MS * 2) {
    ranges.push({ startMs, endMs });
  }
}

function currentUrlAt(events: AnyReplayEvent[], currentTime: number): string {
  const startedAt = replayStartedAt(events);
  let current = "";
  for (const event of events) {
    if (event.type !== RRWEB_EVENT_TYPE.Meta) continue;
    if (typeof event.data?.href !== "string") continue;
    const offset = Number(event.timestamp ?? 0) - startedAt;
    if (offset <= currentTime + 50) current = event.data.href;
    else break;
  }
  return current;
}

function hideReplayCursorUntilPosition(replayer: any): () => void {
  const cursor = replayer?.mouse as HTMLElement | undefined;
  if (!cursor || typeof MutationObserver === "undefined") return () => {};

  let observer: MutationObserver | null = null;
  const revealWhenPositioned = () => {
    if (!cursor.style.left || !cursor.style.top) return;
    cursor.classList.add("has-position");
    observer?.disconnect();
    observer = null;
  };

  cursor.classList.remove("has-position");
  observer = new MutationObserver(revealWhenPositioned);
  observer.observe(cursor, {
    attributes: true,
    attributeFilter: ["style"],
  });
  revealWhenPositioned();

  return () => {
    observer?.disconnect();
    observer = null;
  };
}

export function resolveReplayDisplayDimensions(
  dims: ReplayViewportDimensions | null,
): ReplayViewportDimensions {
  if (
    dims &&
    Number.isFinite(dims.width) &&
    Number.isFinite(dims.height) &&
    dims.width > 0 &&
    dims.height > 0
  ) {
    return dims;
  }
  return { width: DEFAULT_PLAYER_WIDTH, height: DEFAULT_PLAYER_HEIGHT };
}

export function filterReplayMarkers(
  markers: ReplayMarker[],
  query: string,
): ReplayMarker[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return markers;
  return markers.filter((marker) => {
    const haystack = [
      marker.label,
      marker.detail,
      marker.kind,
      marker.severity,
      ...(marker.fields?.flatMap((field) => [field.label, field.value]) ?? []),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(needle);
  });
}

function replayDuration(events: AnyReplayEvent[]): number {
  const startedAt = replayStartedAt(events);
  let endedAt = startedAt;
  for (const event of events) {
    endedAt = Math.max(endedAt, Number(event.timestamp ?? 0));
  }
  return Math.max(0, endedAt - startedAt);
}

function replayRecordingDuration(
  recording: SessionRecordingSummary,
  events: AnyReplayEvent[],
): number {
  const endedAt = recording.endedAt
    ? Date.parse(recording.endedAt)
    : Number.NaN;
  const recordedEnd = Number.isFinite(endedAt)
    ? endedAt
    : Date.parse(recording.startedAt) + Math.max(0, recording.durationMs ?? 0);
  const eventStart = replayStartedAt(events);
  return Math.max(
    replayDuration(events),
    Number.isFinite(recordedEnd) ? Math.max(0, recordedEnd - eventStart) : 0,
  );
}

function replayInputValue(data: AnyRecord): string | undefined {
  if (typeof data.text === "string" && data.text) return data.text;
  if (typeof data.value === "string" && data.value) return data.value;
  if (typeof data.isChecked === "boolean") {
    return data.isChecked ? "Checked" : "Unchecked";
  }
  return undefined;
}

function mouseInteractionLabel(type: unknown): string {
  if (type === MOUSE_INTERACTION.DblClick) return "Double click";
  if (type === MOUSE_INTERACTION.Focus) return "Focus";
  return "Click";
}

function pointerDetail(data: AnyRecord): string | undefined {
  const x = Number(data.x);
  const y = Number(data.y);
  if (Number.isFinite(x) && Number.isFinite(y)) {
    return `x ${Math.round(x)}, y ${Math.round(y)}`;
  }
  return undefined;
}

const VITAL_MARKER_METRICS = [
  ["lcp", "lcpMs", "LCP"],
  ["inp", "inpMs", "INP"],
  ["cls", "cls", "CLS"],
  ["ttfb", "ttfbMs", "TTFB"],
] as const;

function vitalsReplayMarker(
  payload: AnyRecord,
  timestamp: number,
  offsetMs: number,
  index: number,
  label: string,
): ReplayMarker | null {
  const measured = VITAL_MARKER_METRICS.flatMap(([metric, key, name]) => {
    const value = payload[key];
    return typeof value === "number" && Number.isFinite(value) && value >= 0
      ? [{ metric, name, value }]
      : [];
  });
  if (!measured.length) return null;
  const poor = measured.some(
    ({ metric, value }) => rateWebVital(metric, value) === "poor",
  );
  const summary = measured.map(
    ({ metric, name, value }) =>
      `${name} ${formatPerformanceValue(metric, value)}`,
  );
  return {
    id: `vitals-${timestamp}-${index}`,
    timestamp,
    offsetMs,
    kind: "event",
    label,
    detail: summary.join(" · "),
    severity: poor ? "warn" : "info",
    fields: markerFields([
      ["Route", typeof payload.route === "string" ? payload.route : undefined],
      ...measured.map(({ metric, name, value }): [string, unknown] => [
        name,
        formatPerformanceValue(metric, value),
      ]),
    ]),
  };
}

function markerFields(
  entries: Array<[string, unknown]>,
): Array<{ label: string; value: string }> | undefined {
  const fields = entries.flatMap(([label, value]) => {
    if (value === undefined || value === null || value === "") return [];
    const text =
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean" ||
      typeof value === "bigint" ||
      typeof value === "symbol"
        ? String(value)
        : (JSON.stringify(value) ?? "");
    return text ? [{ label, value: text }] : [];
  });
  return fields.length ? fields : undefined;
}

function visibleScrubberMarkers(
  markers: ReplayMarker[],
  totalTime: number,
): ReplayMarker[] {
  if (markers.length <= SCRUBBER_MARKER_LIMIT || totalTime <= 0) return markers;
  const bucketMs = Math.max(1, totalTime / SCRUBBER_MARKER_LIMIT);
  const buckets = new Map<number, ReplayMarker>();

  for (const marker of markers) {
    const bucket = Math.floor(marker.offsetMs / bucketMs);
    const current = buckets.get(bucket);
    if (!current || markerPriority(marker) > markerPriority(current)) {
      buckets.set(bucket, marker);
    }
  }

  return Array.from(buckets.values()).sort((a, b) => a.offsetMs - b.offsetMs);
}

function markerPriority(marker: ReplayMarker): number {
  if (marker.severity === "error") return 6;
  if (marker.kind === "event") return 5.5;
  if (marker.kind === "navigation") return 5;
  if (marker.kind === "click") return 4;
  if (marker.severity === "warn") return 3;
  if (marker.kind === "input") return 2;
  return 1;
}

function visitorLabel(
  recording: SessionRecordingSummary,
  t: ReturnType<typeof useT>,
): string {
  const email = emailLike(recording.userId) || emailLike(recording.userKey);
  if (email) return email;
  if (recording.userId === null) return t("sessions.anonymous");
  return (
    recording.userId ||
    recording.userKey ||
    recording.anonymousId ||
    t("sessions.anonymous")
  );
}

function emailLike(value: string | null): string | null {
  if (!value?.includes("@")) return null;
  return value;
}

function formatDuration(ms: number | null): string {
  if (!ms || !Number.isFinite(ms) || ms <= 0) return "0s";
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  if (minutes < 60) return `${minutes}m ${remainingSeconds}s`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours}h ${remainingMinutes}m`;
}

function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, "0")}:${seconds
      .toString()
      .padStart(2, "0")}`;
  }
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat().format(value);
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function shouldPublishReplayClockUpdate(
  lastUpdateAt: number | null,
  frameTime: number,
  currentTime: number,
  nextTime: number,
): boolean {
  if (!Number.isFinite(frameTime) || !Number.isFinite(nextTime)) return false;
  if (nextTime === currentTime) return false;
  return (
    lastUpdateAt == null ||
    frameTime - lastUpdateAt >= REPLAY_CLOCK_UPDATE_INTERVAL_MS
  );
}

export function useReplaySeekOnOffsetChange(
  initialSeekMs: number | null,
  seek: (ms: number) => void,
) {
  const previousInitialSeekMsRef = useRef(initialSeekMs);
  const seekRef = useLiveRef(seek);

  useEffect(() => {
    if (previousInitialSeekMsRef.current === initialSeekMs) return;
    previousInitialSeekMsRef.current = initialSeekMs;
    seekRef.current(initialSeekMs ?? 0);
  }, [initialSeekMs, seekRef]);
}

// rrweb queues an event at the baseline, and a same-tick pause would clear it.
export function replayOffsetAfterTimestamp(timeMs: number): number {
  return timeMs + 1;
}

function isRecord(value: unknown): value is AnyRecord {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function useLiveRef<T>(value: T) {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  }, [value]);
  return ref;
}
