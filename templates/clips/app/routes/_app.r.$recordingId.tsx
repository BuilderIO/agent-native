import { trackEvent } from "@agent-native/core/client/analytics";
import {
  agentNativePath,
  appBasePath,
} from "@agent-native/core/client/api-path";
import {
  actionErrorMessage,
  useActionMutation,
  useActionQuery,
  useSession,
  getBrowserTabId,
  readClientAppState,
  writeClientAppState,
  useChangeVersions,
} from "@agent-native/core/client/hooks";
import { useHostChat } from "@agent-native/core/client/host-chat";
import { useT } from "@agent-native/core/client/i18n";
import { useLab } from "@agent-native/core/client/labs";
import {
  isHumanReadableDocumentTitle,
  normalizeDocumentTitle,
  AGENT_SIDEBAR_QUERY_PARAM,
  AGENT_SIDEBAR_QUERY_VALUE_OPEN,
} from "@agent-native/core/shared";
import { usePersistentSidebarCollapsed } from "@agent-native/toolkit/app-shell";
import { AgentPanel } from "@agent-native/toolkit/app/chat";
import type {
  ClipsAiRequestKind,
  ClipsAiRequestStatus,
} from "@shared/ai-request-status";
import {
  type AppActivityEvent,
  MAX_APP_ACTIVITY_EVENTS,
} from "@shared/app-activity";
import {
  BUILDER_CREDITS_UPGRADE_URL,
  type BuilderCreditsStatus,
} from "@shared/builder-credits";
import { canReadRecordingComments } from "@shared/comment-access";
import { recordingEmbedProvider } from "@shared/embed-provider";
import { isStoredButUnservableFinalizeError } from "@shared/finalize-recovery";
import { CLIPS_MEETINGS, CLIPS_VIDEO_EDITING } from "@shared/labs";
import { isLoomRecordingSource } from "@shared/loom";
import {
  isImageRecording,
  screenshotFileExtension,
} from "@shared/recording-kind";
import {
  buildShareContinuationQuery,
  CLIP_SHARE_REF,
} from "@shared/share-attribution";
import {
  isDefaultTitle,
  shouldPollGeneratedTitle,
  titleRegenerationSkipDisposition,
  type RegenerateTitleResult,
} from "@shared/title-source";
import { isTranscriptExistsError } from "@shared/transcript-import";
import {
  isWorkflowRequester,
  isRecentWorkflowGeneration,
  matchesWorkflowRequest,
  shouldScheduleWorkflowTimeoutFallback,
  type WorkflowKind,
  type WorkflowStopAttempt,
  workflowStopAttemptAfterFailure,
  workflowGenerationProgressAt,
  workflowGenerationStaleAt,
  workflowSessionTabId,
  WORKFLOW_GENERATION_PROGRESS_MS,
} from "@shared/workflow";
import {
  IconCalendar,
  IconAlertTriangle,
  IconEdit,
  IconBolt,
  IconExternalLink,
  IconLayoutSidebarRightCollapse,
  IconLayoutSidebarRightExpand,
  IconMoodSmile,
} from "@tabler/icons-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Link,
  useParams,
  useNavigate,
  NavLink,
  useSearchParams,
} from "react-router";
import { toast } from "sonner";

import { ClipsAvatar } from "@/components/clips-avatar";
import { ClipsComposerContextProvider } from "@/components/ClipsComposerContext";
import { EditableRecordingTitle } from "@/components/editable-recording-title";
import { EditorLayout } from "@/components/editor/editor-layout";
import { RecordingEditorBoundary } from "@/components/editor/recording-editor-boundary";
import {
  PageBreadcrumb,
  PageHeader,
  type PageBreadcrumbItem,
} from "@/components/library/page-header";
import { RecordingContextSection } from "@/components/lookback/recording-context-panel";
import {
  type AppActivityEventsState,
  BrowserDiagnosticsPanel,
  isFullBrowserDiagnostics,
} from "@/components/player/browser-diagnostics-panel";
import {
  VIEWER_PREVIEW_BROWSER_DIAGNOSTICS,
  VIEWER_PREVIEW_DIAGNOSTICS_DURATION_MS,
} from "@/components/player/browser-diagnostics.fixture";
import { ChapterList } from "@/components/player/chapter-list";
import { useClipAgentWebMcp } from "@/components/player/clip-agent-webmcp";
import { ClipsShareTrigger } from "@/components/player/clips-share-trigger";
import {
  CommentsPanel,
  type Comment as PlayerComment,
} from "@/components/player/comments-panel";
import { RecordingOptionsMenu } from "@/components/player/delete-recording-menu";
import {
  REACTION_EMOJIS,
  REACTION_NAMES,
} from "@/components/player/reaction-emojis";
import { RecordingSidePanel } from "@/components/player/recording-side-panel";
import { RecordingTagsBar } from "@/components/player/recording-tags-bar";
import { RecordingViewsBadge } from "@/components/player/recording-views-badge";
import { useRegenerateTranscript } from "@/components/player/regenerate-transcript";
import { ScreenshotEditor } from "@/components/player/screenshot-editor";
import { ScreenshotStage } from "@/components/player/screenshot-stage";
import { SettingsPanel } from "@/components/player/settings-panel";
import { ShareRecordingPopover } from "@/components/player/share-dialog";
import { TimestampedCommentBar } from "@/components/player/timestamped-comment-button";
import {
  isNoSpeechTranscriptFailure,
  TranscriptPanel,
} from "@/components/player/transcript-panel";
import {
  VideoPlayer,
  type VideoPlayerHandle,
} from "@/components/player/video-player";
import {
  ViewerIconButton,
  ViewerSwitch,
  ViewerTabsList,
  ViewerTabsTrigger,
} from "@/components/player/viewer-controls";
import { StorageSetupCard } from "@/components/recorder/storage-setup-card";
import { formatTranscriptTimestamp } from "@/components/transcript/transcript-segment-row";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { notifyAiRequestQueued } from "@/hooks/use-auto-title";
import { useCompletionAudioCue } from "@/hooks/use-completion-audio-cue";
import { useFolders, useSpaces } from "@/hooks/use-library";
import { usePlayerShortcuts } from "@/hooks/use-player-shortcuts";
import { useSonnerLifecycleToast } from "@/hooks/use-sonner-lifecycle-toast";
import { useUnviewedDebugEventCount } from "@/hooks/use-unviewed-debug-event-count";
import { useViewTracking } from "@/hooks/use-view-tracking";
import enMessages from "@/i18n/en-US";
import { transcriptRecoveryForError } from "@/lib/background-ai-error";
import { withMediaVersion } from "@/lib/media-url";
import { parsePlaybackSpeed } from "@/lib/playback-speed";
import { primeRecordingPlayerDataFromBootstrap } from "@/lib/recording-player-bootstrap";
import {
  isRecordingWaitingForStorage,
  recordingProcessingTransition,
  type RecordingProcessingSnapshot,
} from "@/lib/recording-processing-lifecycle";
import {
  setRecordingSection,
  type RecordingSection,
} from "@/lib/recording-section";
import { parseTimeParam, resolveStartMs } from "@/lib/time-param";
import { parseEdits } from "@/lib/timestamp-mapping";
import { cn } from "@/lib/utils";
import { parseRedactions } from "@/lib/video-redactions";

import { buildAgentApiUrls } from "../../shared/agent-context";
import {
  canAttemptTranscriptCleanup,
  STALE_PENDING_TRANSCRIPT_REASON,
} from "../../shared/transcript-status";

const UPLOAD_STUCK_TIMEOUT_MS = 5 * 60 * 1000;
const PROCESSING_STUCK_TIMEOUT_MS = 12 * 60 * 1000;
const READY_MEDIA_SETTLE_POLL_MS = 20 * 1000;
const READY_MEDIA_SETTLE_POLL_INTERVAL_MS = 1000;
const VIEWER_REDESIGN_PREVIEW_ID = "viewer-redesign-preview";

const VIEWER_PREVIEW_COMMENTS: PlayerComment[] = [
  {
    id: "preview-comment-1",
    threadId: "preview-thread-1",
    parentId: null,
    authorEmail: "maya@example.test",
    authorName: "Maya Chen",
    content: "The opening frame makes the product story immediately clear.",
    videoTimestampMs: 0,
    emojiReactionsJson:
      '{"👍":["alex@example.test"],"💡":["maya@example.test"]}',
    resolved: false,
    createdAt: "2026-09-01T15:20:00.000Z",
    updatedAt: "2026-09-01T15:20:00.000Z",
  },
  {
    id: "preview-comment-2",
    threadId: "preview-thread-2",
    parentId: null,
    authorEmail: "alex@example.test",
    authorName: "Alex Rivera",
    content:
      "Could we hold this dashboard view for another beat before moving to the next section?",
    videoTimestampMs: 420,
    emojiReactionsJson: '{"👍":["maya@example.test","jordan@example.test"]}',
    resolved: false,
    createdAt: "2026-09-01T15:08:00.000Z",
    updatedAt: "2026-09-01T15:08:00.000Z",
  },
  {
    id: "preview-comment-2-reply-1",
    threadId: "preview-thread-2",
    parentId: "preview-comment-2",
    authorEmail: "jordan@example.test",
    authorName: "Jordan Lee",
    content: "Agreed — the extra beat gives the labels time to land.",
    videoTimestampMs: 420,
    emojiReactionsJson: "{}",
    resolved: false,
    createdAt: "2026-09-01T15:11:00.000Z",
    updatedAt: "2026-09-01T15:11:00.000Z",
  },
  {
    id: "preview-comment-2-reply-2",
    threadId: "preview-thread-2",
    parentId: "preview-comment-2",
    authorEmail: "maya@example.test",
    authorName: "Maya Chen",
    content: "I’ll add that to the next cut.",
    videoTimestampMs: 420,
    emojiReactionsJson: "{}",
    resolved: true,
    createdAt: "2026-09-01T15:15:00.000Z",
    updatedAt: "2026-09-01T15:15:00.000Z",
  },
  {
    id: "preview-comment-3",
    threadId: "preview-thread-3",
    parentId: null,
    authorEmail: "sam@example.test",
    authorName: "Sam McClelland",
    content:
      "The contrast on the secondary labels is a little soft in the recording.",
    videoTimestampMs: 860,
    emojiReactionsJson: '{"👀":["alex@example.test"]}',
    resolved: false,
    createdAt: "2026-09-01T14:58:00.000Z",
    updatedAt: "2026-09-01T14:58:00.000Z",
  },
  {
    id: "preview-comment-4",
    threadId: "preview-thread-4",
    parentId: null,
    authorEmail: "jordan@example.test",
    authorName: "Jordan Lee",
    content:
      "This is the moment I would share with the team — it explains the why without extra setup.",
    videoTimestampMs: 1300,
    emojiReactionsJson: '{"❤️":["maya@example.test"]}',
    resolved: false,
    createdAt: "2026-09-01T14:42:00.000Z",
    updatedAt: "2026-09-01T14:42:00.000Z",
  },
  {
    id: "preview-comment-5",
    threadId: "preview-thread-5",
    parentId: null,
    authorEmail: "alex@example.test",
    authorName: "Alex Rivera",
    content:
      "Would a short chapter marker here make this easier to scan later?",
    videoTimestampMs: 1750,
    emojiReactionsJson: "{}",
    resolved: false,
    createdAt: "2026-09-01T14:36:00.000Z",
    updatedAt: "2026-09-01T14:36:00.000Z",
  },
  {
    id: "preview-comment-6",
    threadId: "preview-thread-6",
    parentId: null,
    authorEmail: "maya@example.test",
    authorName: "Maya Chen",
    content:
      "The relationship between the summary and transcript feels especially useful for agents.",
    videoTimestampMs: 2180,
    emojiReactionsJson: '{"🔥":["sam@example.test","jordan@example.test"]}',
    resolved: false,
    createdAt: "2026-09-01T14:24:00.000Z",
    updatedAt: "2026-09-01T14:24:00.000Z",
  },
  {
    id: "preview-comment-6-reply-1",
    threadId: "preview-thread-6",
    parentId: "preview-comment-6",
    authorEmail: "sam@example.test",
    authorName: "Sam McClelland",
    content: "Yes — that should be a first-class context affordance.",
    videoTimestampMs: 2180,
    emojiReactionsJson: "{}",
    resolved: false,
    createdAt: "2026-09-01T14:29:00.000Z",
    updatedAt: "2026-09-01T14:29:00.000Z",
  },
  {
    id: "preview-comment-7",
    threadId: "preview-thread-7",
    parentId: null,
    authorEmail: "jordan@example.test",
    authorName: "Jordan Lee",
    content:
      "I’d keep this control close to the timeline so it remains tied to the moment.",
    videoTimestampMs: 2620,
    emojiReactionsJson: "{}",
    resolved: true,
    createdAt: "2026-09-01T14:10:00.000Z",
    updatedAt: "2026-09-01T14:10:00.000Z",
  },
  {
    id: "preview-comment-8",
    threadId: "preview-thread-8",
    parentId: null,
    authorEmail: "sam@example.test",
    authorName: "Sam McClelland",
    content:
      "The final handoff should make the next action obvious: reply, share, or open the agent context.",
    videoTimestampMs: 3100,
    emojiReactionsJson: '{"👏":["alex@example.test"]}',
    resolved: false,
    createdAt: "2026-09-01T13:56:00.000Z",
    updatedAt: "2026-09-01T13:56:00.000Z",
  },
  {
    id: "preview-comment-9",
    threadId: "preview-thread-9",
    parentId: null,
    authorEmail: "alex@example.test",
    authorName: "Alex Rivera",
    content:
      "This would be a good place for a short response thread in a real review.",
    videoTimestampMs: 3620,
    emojiReactionsJson: "{}",
    resolved: false,
    createdAt: "2026-09-01T13:44:00.000Z",
    updatedAt: "2026-09-01T13:44:00.000Z",
  },
  {
    id: "preview-comment-10",
    threadId: "preview-thread-10",
    parentId: null,
    authorEmail: "maya@example.test",
    authorName: "Maya Chen",
    content:
      "The density feels right here: enough context to collaborate without turning the viewer into a dashboard.",
    videoTimestampMs: 4090,
    emojiReactionsJson: '{"👍":["jordan@example.test"]}',
    resolved: false,
    createdAt: "2026-09-01T13:31:00.000Z",
    updatedAt: "2026-09-01T13:31:00.000Z",
  },
  {
    id: "preview-comment-10-reply-1",
    threadId: "preview-thread-10",
    parentId: "preview-comment-10",
    authorEmail: "alex@example.test",
    authorName: "Alex Rivera",
    content: "Exactly. Progressive disclosure should do the rest.",
    videoTimestampMs: 4090,
    emojiReactionsJson: "{}",
    resolved: false,
    createdAt: "2026-09-01T13:35:00.000Z",
    updatedAt: "2026-09-01T13:35:00.000Z",
  },
  {
    id: "preview-comment-11",
    threadId: "preview-thread-11",
    parentId: null,
    authorEmail: "jordan@example.test",
    authorName: "Jordan Lee",
    content:
      "I’m adding one last note so we can validate the bottom-of-page scroll behavior.",
    videoTimestampMs: 4580,
    emojiReactionsJson: "{}",
    resolved: false,
    createdAt: "2026-09-01T13:18:00.000Z",
    updatedAt: "2026-09-01T13:18:00.000Z",
  },
];

type RecordingReaction = {
  id: string;
  emoji: string;
  videoTimestampMs: number;
};

type PendingRecordingReaction = RecordingReaction & {
  recordingId: string;
};

export function mergeRecordingReactions(
  serverReactions: RecordingReaction[] | undefined,
  pendingReactions: PendingRecordingReaction[],
  recordingId: string | undefined,
) {
  const seen = new Set<string>();
  const merged: RecordingReaction[] = [];
  const visiblePendingReactions = recordingId
    ? pendingReactions.filter(
        (reaction) => reaction.recordingId === recordingId,
      )
    : [];

  for (const reaction of [
    ...(serverReactions ?? []),
    ...visiblePendingReactions,
  ]) {
    const key = `${reaction.id}:${reaction.emoji}:${reaction.videoTimestampMs}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(reaction);
  }

  return merged;
}

export function removePendingReaction(
  pendingReactions: PendingRecordingReaction[],
  pendingId: string,
) {
  return pendingReactions.filter((reaction) => reaction.id !== pendingId);
}

export function buildRecordingBreadcrumbItems({
  title,
  trashedAt,
  libraryLabel,
  home,
  trashLabel,
  spacesLabel,
  space,
  folder,
}: {
  title: string;
  trashedAt?: string | null;
  libraryLabel: string;
  /**
   * The first crumb, in place of Library, for a recording not in a space —
   * a loose screenshot starts from Screenshots.
   */
  home?: { label: string; to: string };
  trashLabel: string;
  spacesLabel: string;
  space?: { id: string; name: string };
  folder?: { id: string; name: string; spaceId?: string | null };
}): PageBreadcrumbItem[] {
  return [
    ...(trashedAt
      ? [{ label: trashLabel, to: "/trash" }]
      : space
        ? [
            { label: spacesLabel, to: "/spaces" },
            { label: space.name, to: `/spaces/${space.id}` },
          ]
        : home
          ? [home]
          : [{ label: libraryLabel, to: "/library" }]),
    ...(!trashedAt && folder
      ? [
          {
            label: folder.name,
            to: folder.spaceId
              ? `/spaces/${folder.spaceId}/folder/${folder.id}`
              : `/library/folder/${folder.id}`,
          },
        ]
      : []),
    { label: title },
  ];
}

/**
 * What the page shows for its player-data read. "share" hands the visitor to
 * RecordingShareRedirect, which paints only the skeleton until the share page
 * lands.
 */
export function recordingAccessView({
  isPending,
  accessStatus,
  signedIn,
  hasRecording = false,
}: {
  isPending: boolean;
  accessStatus: number | undefined;
  signedIn: boolean;
  hasRecording?: boolean;
}): "pending" | "share" | "retry" | "page" {
  if (isPending) return "pending";
  if (accessStatus === 403 || (accessStatus === 401 && !signedIn)) {
    return "share";
  }
  if (accessStatus === 401) return hasRecording ? "page" : "retry";
  return "page";
}

export function shouldShowRecordingErrorScreen({
  isError,
  accessStatus,
  hasRecording,
}: {
  isError: boolean;
  accessStatus: number | undefined;
  hasRecording: boolean;
}): "none" | "retry" | "not_found" {
  const permanentMissing = accessStatus === 404 || accessStatus === 410;
  if (hasRecording) {
    return isError && permanentMissing ? "not_found" : "none";
  }
  if (isError && !permanentMissing && accessStatus !== 400) {
    return "retry";
  }
  return "not_found";
}

export function meta() {
  return [{ title: enMessages.recordingRoute.pageTitle }];
}

type SidePanel = "transcript" | "comments" | "debug" | "settings" | "agent";

/** Search params after dropping the legacy agent-sidebar param, or null when
 * the URL needs no rewrite. The Desktop host has no local Agent panel, so it
 * never keeps or produces `panel=agent`. */
export function normalizeAgentPanelParams(
  params: URLSearchParams,
  desktopHostChat: boolean,
): URLSearchParams | null {
  const legacyAgentSidebar = params.get(AGENT_SIDEBAR_QUERY_PARAM);
  const hostAgentPanel = desktopHostChat && params.get("panel") === "agent";
  if (legacyAgentSidebar === null && !hostAgentPanel) return null;
  const next = new URLSearchParams(params);
  next.delete(AGENT_SIDEBAR_QUERY_PARAM);
  if (desktopHostChat) {
    if (hostAgentPanel) next.delete("panel");
  } else if (
    !next.has("panel") &&
    legacyAgentSidebar === AGENT_SIDEBAR_QUERY_VALUE_OPEN
  ) {
    next.set("panel", "agent");
  }
  return next;
}

/** Search params with edit mode turned off, or null when it is already off. */
export function paramsWithoutEditor(
  params: URLSearchParams,
): URLSearchParams | null {
  if (!params.has("edit")) return null;
  const next = new URLSearchParams(params);
  next.delete("edit");
  return next;
}

type ToolbarPanel = Exclude<SidePanel, "comments">;

const WORKFLOW_MENU_ITEMS: Array<{
  kind: WorkflowKind;
  labelKey: string;
  tooltipKey?: string;
}> = [
  { kind: "pr", labelKey: "recordingPage.generatePrSummary" },
  {
    kind: "sop",
    labelKey: "recordingPage.generateSop",
    tooltipKey: "recordingPage.generateSopTooltip",
  },
  { kind: "ticket", labelKey: "recordingPage.generateTicket" },
  { kind: "email", labelKey: "recordingPage.generateEmail" },
];

interface GeneratedWorkflowState {
  kind?: WorkflowKind;
  status?: "generating" | "ready" | "failed" | (string & {});
  content?: string;
  recordingId?: string;
  requestedAt?: string;
  requestedBy?: string;
  requestId?: string;
  failureReason?: "cancelled" | "timed_out" | "session-rejected";
  error?: string;
}

type WorkflowGenerationStopInput = {
  operation: "stop" | "settle";
  recordingId: string;
  requestedAt: string;
  requestId?: string;
  tabId: string;
  stopReason?: "cancelled" | "timed_out";
};

type WorkflowGenerationStopResult = { reconciled?: boolean };

function aiRequestProgressKey(kind: ClipsAiRequestKind): string {
  switch (kind) {
    case "generate-metadata":
    case "regenerate-title":
      return "recordingPage.titleGenerationQueued";
    case "regenerate-summary":
      return "recordingPage.descriptionQueued";
    case "regenerate-chapters":
      return "recordingPage.chapterQueued";
    case "remove-filler-words":
      return "recordingPage.fillerQueued";
    case "remove-silences":
      return "recordingPage.silenceWorking";
  }
}

function aiRequestCompletionKey(kind: ClipsAiRequestKind): string {
  switch (kind) {
    case "generate-metadata":
    case "regenerate-title":
      return "recordingPage.titleUpdated";
    case "regenerate-summary":
      return "recordingPage.descriptionUpdated";
    case "regenerate-chapters":
      return "recordingPage.chaptersGenerated";
    case "remove-filler-words":
      return "recordingPage.fillerCompleted";
    case "remove-silences":
      return "recordingPage.silenceCompleted";
  }
}

function useIsCompactRecordingLayout() {
  const [isCompact, setIsCompact] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 1023px)");
    const update = () => setIsCompact(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return isCompact;
}

function isNativeSaveFailureReason(reason: string | null | undefined): boolean {
  return /native recording upload|native fullscreen|screencapture|avconvert/i.test(
    reason ?? "",
  );
}

function failureDetail(reason: string | null | undefined): string | null {
  const trimmed = reason?.trim();
  if (!trimmed) return null;
  return trimmed.length > 1200 ? `${trimmed.slice(0, 1200)}...` : trimmed;
}

function nativeSaveFailureMessage(reason: string | null | undefined): string {
  const text = reason ?? "";
  if (
    /finalization callback failed|missing required metadata|missing playback metadata|corrupted or incomplete|missing moov/i.test(
      text,
    )
  ) {
    return "macOS could not finish writing this desktop recording. The local file is incomplete, so discard it from the Clips menu and record again.";
  }
  if (/too large|compression/i.test(text)) {
    return "Clips tried to compress this desktop recording, but it is still too large to upload. The original is saved locally and can be retried from the Clips menu.";
  }
  return "The desktop recorder finished and saved a local copy, but Clips could not upload it. You can retry from the Clips menu without recording again.";
}

interface CaptureMarker {
  id: string;
  label: string;
  kind: "action-intent" | "observed-endpoint" | "note";
  requestedAt: string;
  mediaTimeMs: number | null;
  uncertaintyMs: number | null;
}

function CaptureMarkerList({
  markers,
  onSeek,
}: {
  markers: CaptureMarker[];
  onSeek: (mediaTimeMs: number) => void;
}) {
  const t = useT();
  if (markers.length === 0) return null;

  const kindLabel = (kind: CaptureMarker["kind"]) => {
    if (kind === "action-intent") {
      return t("recordingPage.captureMarkerActionIntent");
    }
    if (kind === "observed-endpoint") {
      return t("recordingPage.captureMarkerObservedEndpoint");
    }
    return t("recordingPage.captureMarkerNote");
  };

  return (
    <section
      aria-labelledby="capture-markers-heading"
      className="max-h-52 shrink-0 overflow-y-auto border-b border-border px-4 py-3"
    >
      <div className="mb-2 flex items-center justify-between gap-3">
        <h3
          id="capture-markers-heading"
          className="text-xs font-semibold text-foreground"
        >
          {t("recordingPage.captureMarkers")}
        </h3>
        <span className="text-xs tabular-nums text-muted-foreground">
          {markers.length}
        </span>
      </div>
      <ul className="space-y-1">
        {markers.map((marker) => {
          const mappedTime =
            typeof marker.mediaTimeMs === "number" &&
            Number.isFinite(marker.mediaTimeMs) &&
            marker.mediaTimeMs >= 0
              ? marker.mediaTimeMs
              : null;
          const uncertainty =
            typeof marker.uncertaintyMs === "number" &&
            Number.isFinite(marker.uncertaintyMs) &&
            marker.uncertaintyMs >= 0
              ? marker.uncertaintyMs
              : null;
          const content = (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-foreground">
                  {marker.label}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {kindLabel(marker.kind)}
                </span>
              </span>
              <span className="shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                {mappedTime === null ? (
                  t("recordingPage.captureMarkerUnmapped")
                ) : (
                  <>
                    <span className="block font-medium text-foreground">
                      {formatTranscriptTimestamp(mappedTime)}
                    </span>
                    {uncertainty !== null ? (
                      <span className="block">
                        {t("recordingPage.captureMarkerUncertainty", {
                          milliseconds: Math.round(uncertainty),
                        })}
                      </span>
                    ) : null}
                  </>
                )}
              </span>
            </>
          );

          return (
            <li key={marker.id}>
              {mappedTime === null ? (
                <div className="flex items-center gap-3 rounded-md px-2 py-1.5">
                  {content}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onSeek(mappedTime)}
                  className="flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  aria-label={t("recordingPage.seekToCaptureMarker", {
                    label: marker.label,
                    timestamp: formatTranscriptTimestamp(mappedTime),
                  })}
                >
                  {content}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function RecordingPage() {
  const t = useT();
  const desktopChat = useHostChat() === "desktop";
  const { recordingId } = useParams<{ recordingId: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const startMs = parseTimeParam(
    searchParams.get("at") ?? searchParams.get("t"),
  );
  const routePlaybackParam = searchParams.get("at") ?? searchParams.get("t");
  const panelParam =
    searchParams.get("panel") ??
    (searchParams.get(AGENT_SIDEBAR_QUERY_PARAM) ===
    AGENT_SIDEBAR_QUERY_VALUE_OPEN
      ? "agent"
      : null);
  const legacyShareQuery = buildShareContinuationQuery(
    { ref: CLIP_SHARE_REF, via: undefined },
    routePlaybackParam,
    panelParam,
  );
  const { session, isLoading: sessionLoading } = useSession();
  const videoEditingLabEnabled = useLab(CLIPS_VIDEO_EDITING.key);
  const meetingsLabEnabled = useLab(CLIPS_MEETINGS.key);
  const playerRef = useRef<VideoPlayerHandle | null>(null);
  const commentsSectionRef = useRef<HTMLElement | null>(null);
  const agentPanelContentRef = useRef<HTMLDivElement | null>(null);
  const focusAgentComposerRef = useRef(false);
  const selectionHandoffRevisionRef = useRef(0);
  const cancelComposerFocusRef = useRef<(() => void) | null>(null);
  const focusAgentComposer = useCallback(() => {
    cancelComposerFocusRef.current?.();
    const focus = (attempt = 0) => {
      cancelComposerFocusRef.current = null;
      const composer = agentPanelContentRef.current?.querySelector<HTMLElement>(
        ".ProseMirror, textarea",
      );
      if (
        composer &&
        composer.getAttribute("contenteditable") !== "false" &&
        !composer.hasAttribute("disabled")
      ) {
        composer.focus();
        return;
      }
      if (attempt < 40) {
        const timer = window.setTimeout(() => focus(attempt + 1), 50);
        cancelComposerFocusRef.current = () => window.clearTimeout(timer);
      }
    };
    const frame = requestAnimationFrame(() => focus());
    cancelComposerFocusRef.current = () => cancelAnimationFrame(frame);
  }, []);

  const [panel, setPanel] = useState<SidePanel | null>("comments");
  const [pendingSelectionText, setPendingSelectionText] = useState<
    string | null
  >(null);
  useEffect(
    () => () => {
      selectionHandoffRevisionRef.current += 1;
      cancelComposerFocusRef.current?.();
    },
    [],
  );
  const { collapsed: sidePanelCollapsed, setCollapsed: setSidePanelCollapsed } =
    usePersistentSidebarCollapsed({
      storageKey: "clips:share-sidebar-collapsed",
    });
  const [theaterMode, setTheaterMode] = useState(false);
  // Lives in the URL so the editor can be linked to and survives a reload.
  const editing = searchParams.get("edit") === "1";
  const setEditing = useCallback(
    (next: boolean) => {
      const nextParams = new URLSearchParams(searchParams);
      if (next) nextParams.set("edit", "1");
      else nextParams.delete("edit");
      setSearchParams(nextParams, { replace: true });
    },
    [searchParams, setSearchParams],
  );
  const [chapterEditRequest, setChapterEditRequest] = useState(0);
  const [tagEditRequest, setTagEditRequest] = useState(0);
  const openingMetadataEditor = useRef(false);
  const recordingOptionsRef = useRef<HTMLButtonElement>(null);
  const [currentMs, setCurrentMs] = useState(startMs);
  const requestedPlaybackRef = useRef<{
    recordingId: string;
    startMs: number;
  } | null>(null);
  const [commentOpen, setCommentOpen] = useState(false);
  const [commentAtMs, setCommentAtMs] = useState(0);
  const [isPlayerFullscreen, setIsPlayerFullscreen] = useState(false);
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [reactionPickerOpen, setReactionPickerOpen] = useState(false);
  // Keyed to the recording: the page stays mounted across a move to another
  // one, and the editor keeps the picture it opened on, so an editor left
  // open would show one screenshot on another's page.
  const [redactingId, setRedactingId] = useState<string | null>(null);
  const redacting = redactingId !== null && redactingId === recordingId;
  const setRedacting = (open: boolean) =>
    setRedactingId(open ? (recordingId ?? null) : null);
  // Cleared, not just hidden, on the way out: coming back must not reopen an
  // editor whose unsaved marks went with the page.
  useEffect(() => {
    setRedactingId(null);
  }, [recordingId]);
  /** Redaction boxes open in the screenshot editor, saved or not. */
  const [editorRedactions, setEditorRedactions] = useState(0);
  const isCompactLayout = useIsCompactRecordingLayout();
  const openSidePanel = useCallback(
    (next: ToolbarPanel, options?: { leaveEditor?: boolean }) => {
      if (panel !== next) {
        trackEvent("clip_panel_opened", {
          app_name: "clips",
          template_name: "clips",
          surface: "recording_page",
          panel: next,
        });
      }
      setPanel(next);
      setSidePanelCollapsed(false);
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set("panel", next);
      // One write: a separate setEditing(false) would copy the same params
      // snapshot and this write would put `edit` back.
      if (options?.leaveEditor) nextParams.delete("edit");
      setSearchParams(nextParams, { replace: true });
      if (!isCompactLayout) return;
      requestAnimationFrame(() => {
        document
          .getElementById("clip-activity-panel")
          ?.scrollIntoView({ block: "start" });
      });
    },
    [
      isCompactLayout,
      panel,
      searchParams,
      setSearchParams,
      setSidePanelCollapsed,
    ],
  );
  const openCommentsPanel = useCallback(() => {
    if (panel !== "comments") {
      trackEvent("clip_panel_opened", {
        app_name: "clips",
        template_name: "clips",
        surface: "recording_page",
        panel: "comments",
      });
    }
    setPanel("comments");
    setSidePanelCollapsed(false);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("panel", "comments");
    setSearchParams(nextParams, { replace: true });
    if (isCompactLayout) {
      requestAnimationFrame(() => {
        commentsSectionRef.current?.scrollIntoView({
          block: "start",
          behavior: "smooth",
        });
      });
    }
  }, [
    isCompactLayout,
    panel,
    searchParams,
    setSearchParams,
    setSidePanelCollapsed,
  ]);
  const openAgentPanel = useCallback(
    (options?: { leaveEditor?: boolean }) => {
      if (desktopChat) {
        // The Agent panel is the host's, but leaving the editor still applies.
        const nextParams = options?.leaveEditor
          ? paramsWithoutEditor(searchParams)
          : null;
        if (nextParams) setSearchParams(nextParams, { replace: true });
        return;
      }
      if (recordingId) {
        trackEvent("builtin_agent_used", {
          app_name: "clips",
          template_name: "clips",
          output_id: recordingId,
          output_type: "clip",
          query_type: "clip",
          surface: "recording_page",
        });
      }
      openSidePanel("agent", options);
    },
    [desktopChat, openSidePanel, recordingId, searchParams, setSearchParams],
  );
  const transcriptKickedRef = useRef<string | null>(null);
  const [processingTimeout, setProcessingTimeout] = useState(false);
  const [retryingFinalize, setRetryingFinalize] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const browserTabId = useMemo(() => getBrowserTabId(), []);
  const queryClient = useQueryClient();
  const lastPlayerStateWriteRef = useRef(0);
  const readyMediaPollRef = useRef<{ key: string; until: number } | null>(null);
  const [metadataRefreshUntil, setMetadataRefreshUntil] = useState(0);
  const [pendingReactions, setPendingReactions] = useState<
    PendingRecordingReaction[]
  >([]);

  useEffect(() => {
    if (desktopChat) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        !(event.metaKey || event.ctrlKey) ||
        event.altKey ||
        event.key !== "i"
      ) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable ||
          target.closest?.("[contenteditable]"))
      ) {
        return;
      }

      event.preventDefault();
      selectionHandoffRevisionRef.current += 1;
      const selectionText = window.getSelection()?.toString().trim() ?? "";
      setPendingSelectionText(selectionText || null);

      focusAgentComposerRef.current = panel !== "agent";
      openAgentPanel();
      if (panel === "agent") focusAgentComposer();
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [browserTabId, desktopChat, focusAgentComposer, openAgentPanel, panel]);

  useEffect(() => {
    if (panel !== "agent") return;
    if (focusAgentComposerRef.current) {
      focusAgentComposerRef.current = false;
      focusAgentComposer();
    }
    if (!pendingSelectionText) return;

    const selectionRevision = selectionHandoffRevisionRef.current;
    setPendingSelectionText(null);
    const dispatchSelectionAttached = () => {
      if (selectionRevision !== selectionHandoffRevisionRef.current) return;
      window.dispatchEvent(
        new CustomEvent("agent-panel:selection-attached", {
          detail: {
            text: pendingSelectionText,
            length: pendingSelectionText.length,
          },
        }),
      );
    };
    void writeClientAppState(
      "pending-selection-context",
      { text: pendingSelectionText, capturedAt: Date.now() },
      { requestSource: browserTabId, keepalive: true },
    ).then(dispatchSelectionAttached, dispatchSelectionAttached);
  }, [browserTabId, focusAgentComposer, panel, pendingSelectionText]);

  primeRecordingPlayerDataFromBootstrap(queryClient, recordingId);

  const playerDataQ = useActionQuery<any>(
    "get-recording-player-data",
    {
      recordingId: recordingId ?? "",
    },
    {
      enabled: !!recordingId,
      priority: "high",
      refetchInterval: (q) => {
        const data = q.state.data as any;
        const rec = data?.recording;
        if (rec?.viewerCopy === "preparing") return 3000;
        if (rec?.viewerMessage) return false;
        if (!rec) return false;
        // Poll while the recording is still being assembled / transcoded so
        // the page auto-upgrades from "Processing" to the real player the
        // moment the server flips status to 'ready' and writes videoUrl.
        // A screenshot never gets a video file, so waiting for one would
        // poll forever; it is finished once it has its picture.
        const recHasMedia = isImageRecording(rec)
          ? Boolean(rec.imageUrl || rec.thumbnailUrl)
          : Boolean(rec.videoUrl);
        if (rec.status !== "ready" || !recHasMedia) {
          readyMediaPollRef.current = null;
          return 1000;
        }
        // Nothing else about a finished screenshot changes on its own; the
        // settle poll below is for a video's repaired file.
        if (isImageRecording(rec)) return false;
        if (rec.seekableRepairPending === true) {
          readyMediaPollRef.current = null;
          return READY_MEDIA_SETTLE_POLL_INTERVAL_MS;
        }
        const mediaKey = [
          rec.id,
          rec.durationMs ?? "",
          rec.videoSizeBytes ?? "",
          rec.videoFormat ?? "",
          rec.updatedAt ?? "",
        ].join(":");
        const now = Date.now();
        if (readyMediaPollRef.current?.key !== mediaKey) {
          readyMediaPollRef.current = {
            key: mediaKey,
            until: now + READY_MEDIA_SETTLE_POLL_MS,
          };
        }
        if (now < readyMediaPollRef.current.until) {
          return READY_MEDIA_SETTLE_POLL_INTERVAL_MS;
        }
        if (data?.transcript?.status === "pending") return 3000;
        if (shouldPollGeneratedTitle(rec, data?.transcript?.status))
          return 3000;
        if (Date.now() < metadataRefreshUntil) return 2000;
        return false;
      },
    },
  );

  const recording = playerDataQ.data?.recording;
  const playerDataAccessStatus = playerDataQ.isError
    ? (playerDataQ.error as { status?: number } | undefined)?.status
    : undefined;
  const accessView = recordingAccessView({
    isPending:
      playerDataQ.isPending ||
      (playerDataAccessStatus === 401 && sessionLoading),
    accessStatus: playerDataAccessStatus,
    signedIn: Boolean(session),
    hasRecording: Boolean(recording),
  });
  const hostedFailureCode = (recording as any)?.failureCode;
  const localizedHostedFailure =
    hostedFailureCode === "global_storage_cap"
      ? t("clipsFinalRaw.hostedStorageFull")
      : hostedFailureCode === "taken_down"
        ? t("clipsFinalRaw.hostedRecordingTakenDown")
        : null;
  // A screenshot: an image and no video file, so no finalize step, no
  // transcript, no timeline, and nothing to download as a clip.
  const isImage = isImageRecording(recording ?? null);
  const {
    dismiss: dismissProcessingToast,
    error: failProcessingToast,
    start: startProcessingToast,
    success: completeProcessingToast,
  } = useSonnerLifecycleToast();
  const {
    dismiss: dismissAiRequestToast,
    error: failAiRequestToast,
    info: stopAiRequestToast,
    start: startAiRequestToast,
    success: completeAiRequestToast,
  } = useSonnerLifecycleToast();
  const {
    dismiss: dismissTranscriptToast,
    error: failTranscriptToast,
    start: startTranscriptToast,
    success: completeTranscriptToast,
  } = useSonnerLifecycleToast();
  const {
    dismiss: dismissWorkflowToast,
    error: failWorkflowToast,
    start: startWorkflowToast,
    success: completeWorkflowToast,
  } = useSonnerLifecycleToast();
  const {
    cancel: cancelCompletionCue,
    play: playCompletionCue,
    prime: primeCompletionCue,
  } = useCompletionAudioCue();
  const lifecyclePhaseRef = useRef<RecordingProcessingSnapshot | null>(null);
  const activeAiRequestRef = useRef<{
    kind: ClipsAiRequestKind;
    requestedAt: string | null;
  } | null>(null);
  const retryAiRequestRef = useRef<((kind: ClipsAiRequestKind) => void) | null>(
    null,
  );
  const transcriptLifecycleActiveRef = useRef(false);
  const transcriptLifecycleRecordingIdRef = useRef<string | null>(null);
  const transcriptPendingObservedRef = useRef(false);
  const workflowLifecycleActiveRef = useRef(false);

  useEffect(() => {
    if (!recording) return;
    // "Ready but no video file" means a recording is still being assembled —
    // except for a screenshot, which has an image and no video file by
    // definition, and would otherwise sit under a progress toast forever.
    const hasMedia = isImageRecording(recording)
      ? Boolean(recording.imageUrl || recording.thumbnailUrl)
      : Boolean(recording.videoUrl);
    const rawFailureReason =
      ((recording as any).failureReason as string | null | undefined) ?? null;
    const waitingForStorage = isRecordingWaitingForStorage(
      recording,
      rawFailureReason,
    );
    const phase = waitingForStorage
      ? "waiting-storage"
      : recording.status === "ready"
        ? hasMedia
          ? "ready"
          : "processing"
        : recording.status;
    const current = { recordingId: recording.id, phase };
    const previous = lifecyclePhaseRef.current;
    if (previous && previous.recordingId !== recording.id) {
      dismissProcessingToast();
    }
    const transition = recordingProcessingTransition(previous, current);
    if (transition === "dismissed") {
      dismissProcessingToast();
    } else if (transition === "processing") {
      startProcessingToast(
        phase === "uploading"
          ? t("recordingPage.uploadingAssembling")
          : t("recordingPage.finishingClip"),
      );
    } else if (transition === "ready") {
      completeProcessingToast(t("recordRoute.recordingSaved"));
    } else if (transition === "failed") {
      failProcessingToast(t("recordingPage.savingWentWrong"));
    }
    lifecyclePhaseRef.current = current;
  }, [
    completeProcessingToast,
    dismissProcessingToast,
    failProcessingToast,
    recording?.id,
    recording?.failureReason,
    recording?.sourceAppName,
    recording?.status,
    recording?.videoUrl,
    startProcessingToast,
    t,
  ]);
  const hierarchyEnabled = Boolean(session && recording?.organizationId);
  const { data: hierarchyFolders } = useFolders(
    { organizationId: recording?.organizationId },
    { enabled: hierarchyEnabled },
  );
  const { data: hierarchySpaces } = useSpaces(recording?.organizationId, {
    enabled: hierarchyEnabled,
  });
  const recordingFolder = useMemo(
    () =>
      (hierarchyFolders?.folders ?? []).find(
        (folder: any) => folder.id === recording?.folderId,
      ),
    [hierarchyFolders?.folders, recording?.folderId],
  );
  const recordingSpace = useMemo(() => {
    const spaceId = recordingFolder?.spaceId ?? recording?.spaceIds?.[0];
    return (hierarchySpaces?.spaces ?? []).find(
      (space: any) => space.id === spaceId,
    );
  }, [hierarchySpaces?.spaces, recording?.spaceIds, recordingFolder?.spaceId]);
  const playbackMs = resolveStartMs(currentMs, recording?.durationMs);
  useEffect(() => {
    if (!recording?.id || routePlaybackParam === null) return;
    const requestedStartMs = resolveStartMs(startMs, recording.durationMs);
    const previous = requestedPlaybackRef.current;
    if (
      previous?.recordingId === recording.id &&
      previous?.startMs === requestedStartMs
    ) {
      return;
    }
    requestedPlaybackRef.current = {
      recordingId: recording.id,
      startMs: requestedStartMs,
    };
    playerRef.current?.seek(requestedStartMs);
    setCurrentMs(requestedStartMs);
  }, [recording?.durationMs, recording?.id, routePlaybackParam, startMs]);
  const resolvePlaybackMs = useCallback(() => {
    return playerRef.current?.getCurrentOriginalMs() ?? playbackMs;
  }, [playbackMs]);
  const verificationPending = recording?.verificationPending === true;
  const role = playerDataQ.data?.role as
    | "owner"
    | "admin"
    | "editor"
    | "commenter"
    | "viewer"
    | undefined;
  const clipViewFiredRef = useRef<string | null>(null);
  useEffect(() => {
    if (!recording?.id || role === undefined) return;
    if (clipViewFiredRef.current === recording.id) return;
    clipViewFiredRef.current = recording.id;
    trackEvent("clip_viewed", {
      app_name: "clips",
      template_name: "clips",
      output_id: recording.id,
      output_type: "clip",
      is_owner: role === "owner",
      view_type: "recording_page",
    });
  }, [recording?.id, role]);
  const directAgentContextUrl = useMemo(() => {
    if (
      typeof window === "undefined" ||
      !recording?.id ||
      (recording.visibility === "public" && recording.hasPassword !== false) ||
      (recording.visibility !== "public" && role !== "owner")
    ) {
      return null;
    }
    return buildAgentApiUrls(recording.id, {
      origin: window.location.origin,
      basePath: appBasePath(),
    }).contextUrl;
  }, [recording?.hasPassword, recording?.id, recording?.visibility, role]);
  useClipAgentWebMcp({
    recordingId: recording?.id ?? "",
    agentContextUrl: directAgentContextUrl,
    recordingStatus: recording?.status,
    frameAvailable: !recordingEmbedProvider(recording),
  });
  const comments = useMemo(() => {
    const loadedComments: PlayerComment[] = playerDataQ.data?.comments ?? [];
    return recordingId === VIEWER_REDESIGN_PREVIEW_ID
      ? VIEWER_PREVIEW_COMMENTS
      : loadedComments;
  }, [playerDataQ.data?.comments, recordingId]);
  const reactions = useMemo(
    () =>
      mergeRecordingReactions(
        playerDataQ.data?.reactions,
        pendingReactions,
        recordingId,
      ),
    [pendingReactions, playerDataQ.data?.reactions, recordingId],
  );
  const chapters = playerDataQ.data?.chapters ?? [];
  const transcriptSegments = playerDataQ.data?.transcript?.segments ?? [];
  const transcriptFullText = playerDataQ.data?.transcript?.fullText ?? null;
  const transcriptStatus = playerDataQ.data?.transcript?.status;
  const transcriptFailureReason = playerDataQ.data?.transcript?.failureReason;
  const transcriptUnreadable =
    playerDataQ.data?.transcript?.segmentsUnreadable === true;
  useEffect(() => {
    if (!recording?.id || !transcriptStatus) return;
    if (transcriptLifecycleRecordingIdRef.current !== recording.id) {
      transcriptLifecycleRecordingIdRef.current = recording.id;
      transcriptLifecycleActiveRef.current = false;
      transcriptPendingObservedRef.current = false;
      dismissTranscriptToast();
    }
    if (transcriptStatus === "pending") {
      transcriptLifecycleActiveRef.current = true;
      transcriptPendingObservedRef.current = true;
      startTranscriptToast(t("transcriptPanel.transcribing"));
      return;
    }
    if (
      !transcriptLifecycleActiveRef.current ||
      !transcriptPendingObservedRef.current
    ) {
      return;
    }
    if (transcriptStatus === "ready") {
      completeTranscriptToast(t("recordingPage.transcriptionCompleted"));
      playCompletionCue();
    } else if (transcriptStatus === "failed") {
      if (isNoSpeechTranscriptFailure(transcriptFailureReason)) {
        dismissTranscriptToast();
      } else {
        failTranscriptToast(t("transcriptPanel.transcriptUnavailableTitle"), {
          ...(transcriptFailureReason
            ? { description: transcriptFailureReason }
            : {}),
        });
      }
      cancelCompletionCue();
    } else {
      return;
    }
    transcriptLifecycleActiveRef.current = false;
    transcriptPendingObservedRef.current = false;
  }, [
    cancelCompletionCue,
    completeTranscriptToast,
    dismissTranscriptToast,
    failTranscriptToast,
    playCompletionCue,
    recording?.id,
    startTranscriptToast,
    t,
    transcriptFailureReason,
    transcriptStatus,
  ]);
  const ctas = playerDataQ.data?.ctas ?? [];
  const canEdit = role === "owner" || role === "admin" || role === "editor";
  const browserDiagnosticsCandidate =
    recordingId === VIEWER_REDESIGN_PREVIEW_ID
      ? VIEWER_PREVIEW_BROWSER_DIAGNOSTICS
      : playerDataQ.data?.browserDiagnostics;
  const browserDiagnostics =
    canEdit && isFullBrowserDiagnostics(browserDiagnosticsCandidate)
      ? browserDiagnosticsCandidate
      : null;
  const appActivityQ = useActionQuery<{ events: AppActivityEvent[] }>(
    "get-recording-app-activity",
    { recordingId: recordingId ?? "", maxEvents: MAX_APP_ACTIVITY_EVENTS },
    {
      enabled: Boolean(
        recordingId && browserDiagnostics?.appActivity && panel === "debug",
      ),
    },
  );
  const appActivityEvents: AppActivityEventsState = appActivityQ.data
    ? { status: "ready", events: appActivityQ.data.events }
    : appActivityQ.isError
      ? { status: "failed" }
      : { status: "loading" };
  const browserDiagnosticsDurationMs =
    recordingId === VIEWER_REDESIGN_PREVIEW_ID
      ? VIEWER_PREVIEW_DIAGNOSTICS_DURATION_MS
      : (recording?.durationMs ?? 0);
  const unviewedDebugEventCount = useUnviewedDebugEventCount(
    recordingId,
    browserDiagnostics?.summary ?? null,
    panel === "debug",
  );
  const canReadComments =
    Boolean(recording) &&
    canReadRecordingComments({
      enableComments: recording?.enableComments ?? false,
      viewerIsOwner: role === "owner",
    });
  // Reactions have their own setting; turning comments off must not gate them.
  const canReact = role != null && recordingId !== VIEWER_REDESIGN_PREVIEW_ID;
  const canComment = Boolean(recording?.enableComments) && canReact;
  // Turning comments off stops new discussion, not cleanup of saved history.
  const canDeleteOwnComments = canReact;
  // Where the panel lands when the requested tab does not apply. Transcript is
  // the video default; a screenshot has no transcript tab at all, so it falls
  // back to the conversation, or to settings when comments are off. A viewer
  // of a screenshot with comments off has no tab that applies; they stay on
  // comments rather than bounce between two tabs the guard below rejects.
  const defaultPanel: SidePanel = !isImage
    ? "transcript"
    : recording && !canReadComments && canEdit
      ? "settings"
      : "comments";
  useEffect(() => {
    if (
      (!canEdit && panel === "settings") ||
      (!browserDiagnostics && panel === "debug") ||
      (recording && !canReadComments && panel === "comments") ||
      (isImage && panel === "transcript") ||
      (desktopChat && panel === "agent")
    ) {
      setPanel(defaultPanel);
    }
  }, [
    browserDiagnostics,
    canEdit,
    canReadComments,
    defaultPanel,
    desktopChat,
    isImage,
    panel,
    recording,
  ]);

  useEffect(() => {
    const nextParams = normalizeAgentPanelParams(searchParams, desktopChat);
    if (nextParams) setSearchParams(nextParams, { replace: true });

    if (panelParam === "agent") {
      setPanel(desktopChat ? defaultPanel : "agent");
      return;
    }
    if (panelParam === "comments") {
      setPanel(recording && !canReadComments ? defaultPanel : "comments");
      if (isCompactLayout) {
        requestAnimationFrame(() => {
          commentsSectionRef.current?.scrollIntoView({ block: "start" });
        });
      }
      return;
    }
    if (
      (panelParam === "transcript" ||
        panelParam === "insights" ||
        panelParam === "debug" ||
        panelParam === "settings") &&
      (panelParam !== "settings" || canEdit) &&
      (panelParam !== "debug" || browserDiagnostics)
    ) {
      setPanel(panelParam === "insights" ? defaultPanel : panelParam);
    }
  }, [
    browserDiagnostics,
    canEdit,
    defaultPanel,
    desktopChat,
    isCompactLayout,
    panelParam,
    recording?.enableComments,
    canReadComments,
    searchParams,
    setSearchParams,
    setSidePanelCollapsed,
  ]);

  const builderCredits =
    (playerDataQ.data?.builderCredits as BuilderCreditsStatus | null) ?? null;
  const titleGenerationPaused = Boolean(
    canEdit &&
    builderCredits?.exhausted === true &&
    recording &&
    isDefaultTitle(recording.title),
  );
  const visibleTitle =
    recording && !isDefaultTitle(recording.title)
      ? (recording.title ?? "").trim()
      : t("editableTitle.untitled");
  // A loose screenshot belongs under Screenshots, not Library. Both are views
  // of the same list, but the sidebar gives stills their own entry and that is
  // where someone who just took one goes looking. Anything filed in a space or
  // a folder keeps that real home instead.
  const screenshotIsUnfiled = isImage && !recordingSpace && !recordingFolder;
  // The sidebar highlights the same section the breadcrumb starts with.
  const recordingSection: RecordingSection = recording?.trashedAt
    ? "trash"
    : recordingSpace
      ? "spaces"
      : screenshotIsUnfiled
        ? "screenshots"
        : "library";
  useEffect(() => {
    setRecordingSection(recordingSection);
    return () => setRecordingSection(null);
  }, [recordingSection]);
  const recordingBreadcrumbItems = buildRecordingBreadcrumbItems({
    title: visibleTitle,
    trashedAt: recording?.trashedAt,
    libraryLabel: t("navigation.library"),
    home: screenshotIsUnfiled
      ? { label: t("navigation.screenshots"), to: "/screenshots" }
      : undefined,
    trashLabel: t("trashRoute.title"),
    spacesLabel: t("navigation.spaces"),
    space: recordingSpace,
    folder: recordingFolder,
  });
  const recordingBreadcrumb = (
    <PageBreadcrumb items={recordingBreadcrumbItems} />
  );
  useEffect(() => {
    if (!recording?.id) return;
    const now = Date.now();
    if (now - lastPlayerStateWriteRef.current < 1000) return;
    lastPlayerStateWriteRef.current = now;
    void writeClientAppState(
      `player-state:${browserTabId}`,
      {
        view: "recording",
        recordingId: recording.id,
        currentMs: Math.round(playbackMs),
        durationMs: recording.durationMs,
        panel,
        updatedAt: new Date(now).toISOString(),
      },
      { requestSource: browserTabId },
    ).catch(() => {});
  }, [browserTabId, panel, playbackMs, recording?.durationMs, recording?.id]);
  const appStateVersion = useChangeVersions(["app-state", "action"]);
  const generatedWorkflowQ = useQuery<GeneratedWorkflowState | null>({
    queryKey: [
      "app-state",
      "clips-workflow",
      recording?.id ?? "",
      appStateVersion,
    ],
    enabled: Boolean(recording?.id),
    placeholderData: (previous) => previous,
    refetchInterval: (query) =>
      query.state.data?.status === "generating" ? 2000 : false,
    queryFn: async ({ signal }) => {
      if (!recording?.id) return null;
      return readClientAppState<GeneratedWorkflowState>(
        `clips-workflow-${recording.id}`,
        { signal },
      );
    },
  });
  const aiRequestStatusQ = useQuery<ClipsAiRequestStatus | null>({
    queryKey: [
      "app-state",
      "clips-ai-request-status",
      recording?.id ?? "",
      appStateVersion,
    ],
    enabled: Boolean(recording?.id),
    refetchInterval: (query) =>
      query.state.data?.status === "queued" ||
      query.state.data?.status === "working"
        ? 2000
        : false,
    queryFn: async ({ signal }) => {
      if (!recording?.id) return null;
      return readClientAppState<ClipsAiRequestStatus>(
        `clips-ai-request-status-${recording.id}`,
        { signal },
      );
    },
  });
  const generatedWorkflow =
    generatedWorkflowQ.data?.recordingId === recording?.id
      ? generatedWorkflowQ.data
      : null;
  const isGeneratedWorkflowRequester = isWorkflowRequester(
    generatedWorkflow?.requestedBy,
    session?.email,
  );
  const canStopWorkflow = canEdit && isGeneratedWorkflowRequester;
  const workflowGenerationExpiry = workflowGenerationStaleAt(generatedWorkflow);
  const [workflowStopAttempt, setWorkflowStopAttempt] =
    useState<WorkflowStopAttempt | null>(null);
  const workflowStopInFlightRef = useRef<string | null>(null);
  const reconcileWorkflowGeneration = useActionMutation<
    WorkflowGenerationStopResult,
    WorkflowGenerationStopInput
  >("reconcile-workflow-generation");
  const stopWorkflowGeneration = useCallback(
    async (
      workflow: GeneratedWorkflowState,
      stopReason: "cancelled" | "timed_out",
    ) => {
      const recordingId = workflow.recordingId ?? recording?.id;
      if (!recordingId || !workflow.requestedAt) return;
      const tabId = workflowSessionTabId(
        recordingId,
        workflow.requestedAt,
        workflow.requestId,
      );
      const result = await reconcileWorkflowGeneration.mutateAsync({
        operation: "stop",
        recordingId,
        requestedAt: workflow.requestedAt,
        ...(workflow.requestId ? { requestId: workflow.requestId } : {}),
        tabId,
        stopReason,
      });
      const refreshed = await generatedWorkflowQ.refetch();
      const sameRequestStillGenerating =
        refreshed.data?.status === "generating" &&
        matchesWorkflowRequest(refreshed.data, {
          requestedAt: workflow.requestedAt,
          requestId: workflow.requestId,
        });
      if (!result.reconciled && !sameRequestStillGenerating) return result;
      if (sameRequestStillGenerating) {
        throw new Error(t("recordingPage.tryAgainMoment"));
      }
      return result;
    },
    [
      generatedWorkflowQ.refetch,
      reconcileWorkflowGeneration.mutateAsync,
      recording?.id,
      t,
    ],
  );
  const cancelWorkflowGeneration = useCallback(
    (workflow: GeneratedWorkflowState) => {
      const recordingId = workflow.recordingId ?? recording?.id;
      const requestedAt = workflow.requestedAt;
      if (!canStopWorkflow || !recordingId || !requestedAt) return;
      const attemptKey = `${recordingId}:${requestedAt}:${workflow.requestId ?? ""}`;
      if (workflowStopInFlightRef.current === attemptKey) return;

      function requestStop() {
        if (workflowStopInFlightRef.current === attemptKey) return;
        const requestedAt = workflow.requestedAt;
        if (!requestedAt) return;
        setWorkflowStopAttempt({
          recordingId,
          requestedAt,
          ...(workflow.requestId ? { requestId: workflow.requestId } : {}),
          reason: "cancelled",
          failedAttempts: 0,
          exhausted: false,
          retryAt: null,
        });
        startWorkflowToast(t("recordingPage.workflowStillGenerating"), {
          action: { label: t("common.cancel"), onClick: requestStop },
        });
      }

      requestStop();
    },
    [canStopWorkflow, recording?.id, startWorkflowToast, t],
  );
  useEffect(() => {
    const recordingId = generatedWorkflow?.recordingId;
    const requestedAt = generatedWorkflow?.requestedAt;
    if (
      !canStopWorkflow ||
      generatedWorkflow?.status !== "generating" ||
      !requestedAt ||
      !recordingId
    ) {
      return;
    }
    if (workflowGenerationExpiry === null) return;
    if (
      !shouldScheduleWorkflowTimeoutFallback(
        workflowGenerationExpiry,
        workflowStopAttempt,
        generatedWorkflow,
      )
    ) {
      return;
    }
    const timer = window.setTimeout(
      () => {
        setWorkflowStopAttempt((current) =>
          current?.recordingId === recordingId &&
          matchesWorkflowRequest(generatedWorkflow, current)
            ? {
                ...current,
                reason: "timed_out",
                failedAttempts: 0,
                exhausted: false,
              }
            : {
                recordingId,
                requestedAt,
                ...(generatedWorkflow.requestId
                  ? { requestId: generatedWorkflow.requestId }
                  : {}),
                reason: "timed_out",
                failedAttempts: 0,
                exhausted: false,
                retryAt: null,
              },
        );
      },
      Math.max(0, workflowGenerationExpiry - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [
    canStopWorkflow,
    generatedWorkflow?.requestId,
    generatedWorkflow?.recordingId,
    generatedWorkflow?.requestedAt,
    generatedWorkflow?.status,
    workflowStopAttempt,
    workflowGenerationExpiry,
  ]);
  useEffect(() => {
    const workflow = generatedWorkflow;
    const recordingId = workflow?.recordingId ?? recording?.id;
    const requestedAt = workflow?.requestedAt;
    if (
      canStopWorkflow ||
      !isGeneratedWorkflowRequester ||
      workflow?.status !== "generating" ||
      !recordingId ||
      !requestedAt ||
      workflowGenerationExpiry === null
    ) {
      return;
    }

    const timer = window.setTimeout(
      () => {
        const tabId = workflowSessionTabId(
          recordingId,
          requestedAt,
          workflow.requestId,
        );
        void reconcileWorkflowGeneration
          .mutateAsync({
            operation: "settle",
            recordingId,
            requestedAt,
            ...(workflow.requestId ? { requestId: workflow.requestId } : {}),
            tabId,
          })
          .then(() => generatedWorkflowQ.refetch())
          .catch((error) => {
            console.warn("[clips] failed to expire an unclaimed workflow", {
              recordingId,
              requestedAt,
              error,
            });
          });
      },
      Math.max(0, workflowGenerationExpiry - Date.now()) + 1_000,
    );

    return () => window.clearTimeout(timer);
  }, [
    canStopWorkflow,
    isGeneratedWorkflowRequester,
    generatedWorkflow?.recordingId,
    generatedWorkflow?.requestId,
    generatedWorkflow?.requestedAt,
    generatedWorkflow?.status,
    generatedWorkflowQ.refetch,
    reconcileWorkflowGeneration.mutateAsync,
    recording?.id,
    workflowGenerationExpiry,
  ]);
  useEffect(() => {
    const workflow = generatedWorkflow;
    if (!workflowStopAttempt) return;
    if (
      !canStopWorkflow ||
      workflow?.status !== "generating" ||
      workflowStopAttempt.recordingId !== workflow.recordingId ||
      !matchesWorkflowRequest(workflow, workflowStopAttempt)
    ) {
      setWorkflowStopAttempt(null);
      return;
    }
    if (workflowStopAttempt.exhausted) return;

    if (
      workflowStopAttempt.retryAt !== null &&
      workflowStopAttempt.retryAt > Date.now()
    ) {
      const retryAt = workflowStopAttempt.retryAt;
      const timer = window.setTimeout(() => {
        setWorkflowStopAttempt((current) =>
          current?.recordingId === workflowStopAttempt.recordingId &&
          matchesWorkflowRequest(current, workflowStopAttempt) &&
          current.retryAt === retryAt
            ? { ...current, retryAt: null }
            : current,
        );
      }, retryAt - Date.now());
      return () => window.clearTimeout(timer);
    }

    const attemptKey = `${workflowStopAttempt.recordingId}:${workflowStopAttempt.requestedAt}:${workflowStopAttempt.requestId ?? ""}`;
    if (workflowStopInFlightRef.current === attemptKey) return;
    workflowStopInFlightRef.current = attemptKey;

    let active = true;
    const attemptStop = async () => {
      try {
        await stopWorkflowGeneration(workflow, workflowStopAttempt.reason);
        setWorkflowStopAttempt((current) =>
          current?.recordingId === workflowStopAttempt.recordingId &&
          matchesWorkflowRequest(current, workflowStopAttempt)
            ? null
            : current,
        );
      } catch (error) {
        if (active) {
          startWorkflowToast(t("recordingPage.workflowStillGenerating"), {
            description:
              actionErrorMessage(error) ?? t("recordingPage.tryAgainMoment"),
            action: {
              label: t("common.cancel"),
              onClick: () => cancelWorkflowGeneration(workflow),
            },
          });
        }
        setWorkflowStopAttempt((current) =>
          current?.recordingId === workflowStopAttempt.recordingId &&
          matchesWorkflowRequest(current, workflowStopAttempt)
            ? workflowStopAttemptAfterFailure(current, error)
            : current,
        );
      } finally {
        if (workflowStopInFlightRef.current === attemptKey) {
          workflowStopInFlightRef.current = null;
        }
      }
    };
    void attemptStop();

    return () => {
      active = false;
    };
  }, [
    canStopWorkflow,
    cancelWorkflowGeneration,
    generatedWorkflow?.recordingId,
    generatedWorkflow?.requestId,
    generatedWorkflow?.requestedAt,
    generatedWorkflow?.status,
    startWorkflowToast,
    stopWorkflowGeneration,
    t,
    workflowStopAttempt,
  ]);
  const aiRequestStatus = aiRequestStatusQ.data?.kind
    ? aiRequestStatusQ.data
    : null;

  useEffect(() => {
    activeAiRequestRef.current = null;
    workflowLifecycleActiveRef.current = false;
    dismissAiRequestToast();
    dismissWorkflowToast();
    cancelCompletionCue();
  }, [
    cancelCompletionCue,
    dismissAiRequestToast,
    dismissWorkflowToast,
    recording?.id,
  ]);

  useEffect(() => {
    const status = generatedWorkflow?.status;
    if (!status) return;
    if (status === "generating") {
      if (!generatedWorkflow.requestedAt) {
        workflowLifecycleActiveRef.current = false;
        failWorkflowToast(t("recordingPage.workflowFailed"), {
          description: t("recordingPage.tryAgainMoment"),
        });
        return;
      }
      workflowLifecycleActiveRef.current = true;
      startWorkflowToast(
        t("recordingPage.workflowQueued"),
        canStopWorkflow
          ? {
              action: {
                label: t("common.cancel"),
                onClick: () => cancelWorkflowGeneration(generatedWorkflow),
              },
            }
          : undefined,
      );
      return;
    }
    if (!workflowLifecycleActiveRef.current) return;

    if (status === "ready") {
      completeWorkflowToast(t("recordingPage.workflowReady"));
      playCompletionCue();
    } else if (status === "failed") {
      const failureMessage =
        generatedWorkflow.failureReason === "cancelled"
          ? t("recordingPage.workflowCancelled")
          : generatedWorkflow.failureReason === "timed_out"
            ? t("recordingPage.workflowTimedOut")
            : t("recordingPage.workflowFailed");
      failWorkflowToast(failureMessage, {
        ...(generatedWorkflow.error
          ? { description: generatedWorkflow.error }
          : generatedWorkflow.failureReason === "timed_out"
            ? { description: t("recordingPage.tryAgainMoment") }
            : {}),
      });
      cancelCompletionCue();
    } else {
      return;
    }
    workflowLifecycleActiveRef.current = false;
  }, [
    cancelCompletionCue,
    cancelWorkflowGeneration,
    canStopWorkflow,
    completeWorkflowToast,
    failWorkflowToast,
    generatedWorkflow?.error,
    generatedWorkflow?.failureReason,
    generatedWorkflow?.requestedAt,
    generatedWorkflow?.status,
    playCompletionCue,
    startWorkflowToast,
    t,
  ]);

  useEffect(() => {
    if (
      !generatedWorkflow ||
      generatedWorkflow.status !== "generating" ||
      !generatedWorkflow.recordingId ||
      !generatedWorkflow.requestedAt
    ) {
      return;
    }
    if (
      workflowStopAttempt?.recordingId === generatedWorkflow.recordingId &&
      matchesWorkflowRequest(generatedWorkflow, workflowStopAttempt)
    ) {
      return;
    }
    const requestedAt = Date.parse(generatedWorkflow.requestedAt);
    if (!Number.isFinite(requestedAt)) return;

    const action = canStopWorkflow
      ? {
          label: t("common.cancel"),
          onClick: () => cancelWorkflowGeneration(generatedWorkflow),
        }
      : undefined;
    const progressUpdates = [
      {
        stage: "still_generating" as const,
        afterMs: WORKFLOW_GENERATION_PROGRESS_MS.stillGenerating,
        message: t("recordingPage.workflowStillGenerating"),
      },
      {
        stage: "taking_longer" as const,
        afterMs: WORKFLOW_GENERATION_PROGRESS_MS.takingLonger,
        message: t("recordingPage.workflowTakingLonger"),
      },
    ];
    const timers = progressUpdates.map(({ stage, afterMs, message }) =>
      window.setTimeout(
        () => {
          if (
            workflowGenerationProgressAt({
              status: generatedWorkflow.status,
              requestedAt: generatedWorkflow.requestedAt,
            }) !== stage
          ) {
            return;
          }
          startWorkflowToast(message, action ? { action } : undefined);
        },
        Math.max(0, requestedAt + afterMs - Date.now()),
      ),
    );

    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [
    cancelWorkflowGeneration,
    canStopWorkflow,
    generatedWorkflow?.recordingId,
    generatedWorkflow?.requestId,
    generatedWorkflow?.requestedAt,
    generatedWorkflow?.status,
    startWorkflowToast,
    t,
    workflowStopAttempt,
  ]);

  useEffect(() => {
    const kind = aiRequestStatus?.kind;
    const status = aiRequestStatus?.status;
    if (!kind || !status) return;

    if (status === "queued" || status === "working") {
      activeAiRequestRef.current = {
        kind,
        requestedAt: aiRequestStatus.requestedAt ?? null,
      };
      startAiRequestToast(t(aiRequestProgressKey(kind)));
      return;
    }
    if (
      !aiRequestStatus.requestedAt ||
      activeAiRequestRef.current?.kind !== kind ||
      activeAiRequestRef.current.requestedAt !== aiRequestStatus.requestedAt
    ) {
      return;
    }
    if (status === "cancelled") {
      activeAiRequestRef.current = null;
      cancelCompletionCue();
      dismissAiRequestToast();
      return;
    }

    if (status === "completed") {
      completeAiRequestToast(t(aiRequestCompletionKey(kind)), {
        ...(aiRequestStatus.message
          ? { description: aiRequestStatus.message }
          : {}),
      });
      playCompletionCue();
    } else {
      failAiRequestToast(t("recordingPage.aiRequestFailed"), {
        ...(aiRequestStatus.message
          ? { description: aiRequestStatus.message }
          : {}),
        ...(kind === "remove-filler-words" || kind === "remove-silences"
          ? {
              action: {
                label: t("agentChat.common.retry"),
                onClick: () => retryAiRequestRef.current?.(kind),
              },
            }
          : {}),
      });
      cancelCompletionCue();
    }
    activeAiRequestRef.current = null;
  }, [
    aiRequestStatus?.kind,
    aiRequestStatus?.message,
    aiRequestStatus?.status,
    aiRequestStatus?.updatedAt,
    aiRequestStatus?.requestedAt,
    cancelCompletionCue,
    completeAiRequestToast,
    dismissAiRequestToast,
    failAiRequestToast,
    playCompletionCue,
    startAiRequestToast,
    t,
  ]);

  const embedProvider = recordingEmbedProvider(recording);
  const isEmbedBacked = embedProvider !== null;
  // A YouTube clip has no media to transcribe; its transcript is imported.
  const canTranscribe = canEdit && embedProvider !== "youtube";
  const isLoomRecording = isLoomRecordingSource(recording);
  // The editor is a timeline: trims, cuts, speed. None of it applies to a
  // still, whose editing story is markup over the image instead.
  const canUseNativeEditor =
    canEdit && videoEditingLabEnabled && !isEmbedBacked && !isImage;
  const canDelete = role === "owner";
  const canDownloadRecording = Boolean(
    recording?.enableDownloads &&
    (isImage
      ? recording.imageUrl || recording.thumbnailUrl
      : recording.videoUrl) &&
    !isEmbedBacked,
  );
  // Mirrors the /share/:shareId reshare restriction (same public/org scope):
  // a plain viewer of a public or org clip must not trigger
  // `list-resource-shares` (any read access is enough to call it, and its
  // response includes every individually-shared principal's email) or see a
  // raw video download/open action independent of `enableDownloads`.
  const viewerReshareOnly =
    (role === "viewer" || role === "commenter") &&
    (recording?.visibility === "public" || recording?.visibility === "org");
  const isPrivateRecipient =
    (role === "viewer" || role === "commenter") &&
    recording?.visibility === "private";
  const shareVideoUrl =
    canDownloadRecording || isEmbedBacked
      ? (recording?.videoUrl ?? null)
      : null;
  /**
   * Redactions drawn but not burned into the file. Sharing is held back while
   * there are any: the stored video still shows everything under them.
   */
  const savedPendingRedactions = parseRedactions(
    parseEdits(recording?.editsJson).overlays,
  ).length;
  // While the screenshot editor is open, a box drawn but not saved yet counts
  // too: it is about to be a redaction, and the link would hand out what it
  // covers just the same.
  const pendingRedactions = Math.max(
    savedPendingRedactions,
    redacting ? editorRedactions : 0,
  );

  const renderShareControl = () => (
    <ShareRecordingPopover
      recordingId={recording.id}
      pendingRedactions={pendingRedactions}
      recordingTitle={recording.title}
      initialVisibility={recording.visibility}
      initialRole={role}
      videoUrl={shareVideoUrl}
      thumbnailUrl={recording.thumbnailUrl}
      animatedThumbnailUrl={recording.animatedThumbnailUrl}
      isLoomRecording={isEmbedBacked}
      {...(recording.hasPassword !== undefined && {
        hasPassword: recording.hasPassword,
      })}
      expiresAt={recording.expiresAt}
      viewerReshareOnly={viewerReshareOnly}
    >
      <ClipsShareTrigger label={t("recordingPage.share")} />
    </ShareRecordingPopover>
  );
  const downloadRecording = useCallback(async () => {
    if (pendingRedactions > 0) {
      toast.warning(t("shareDialog.redactionsPendingTitle"), {
        description: t("shareDialog.redactionsPendingBody", {
          count: pendingRedactions,
        }),
      });
      return;
    }
    // A screenshot downloads its image; there is no video file to fetch.
    const downloadUrl = isImage
      ? (recording?.imageUrl ?? recording?.thumbnailUrl ?? null)
      : (recording?.videoUrl ?? null);
    if (!downloadUrl) return;
    setDownloading(true);
    const downloadToastId = toast.loading(t("sharePage.downloading"));
    try {
      const res = await fetch(downloadUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const extension = isImage
        ? screenshotFileExtension(blob.type)
        : blob.type.includes("webm") || recording?.videoFormat === "webm"
          ? "webm"
          : "mp4";
      a.download = `${sanitizeFilename(recording?.title || "clip")}.${extension}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      window.open(downloadUrl, "_blank", "noopener,noreferrer");
    } finally {
      setDownloading(false);
      toast.dismiss(downloadToastId);
    }
  }, [
    pendingRedactions,
    isImage,
    recording?.imageUrl,
    recording?.thumbnailUrl,
    recording?.title,
    recording?.videoFormat,
    recording?.videoUrl,
    t,
  ]);
  const retryFinalizeAfterStorage = useCallback(async () => {
    if (!recordingId) return;
    setRetryingFinalize(true);
    setProcessingTimeout(false);
    try {
      const isUrlImportRetry =
        isLoomRecording ||
        recording?.sourceAppName?.trim().toLowerCase() === "video link";
      const actionPath = isUrlImportRetry
        ? "/_agent-native/actions/import-loom-recording"
        : "/_agent-native/actions/finalize-recording";
      if (isUrlImportRetry && !recording?.sourceWindowTitle) {
        throw new Error(t("recordingPage.loomMissingUrl"));
      }
      const res = await fetch(agentNativePath(actionPath), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isUrlImportRetry
            ? {
                recordingId,
                url: recording?.sourceWindowTitle,
              }
            : {
                id: recordingId,
                uploadAttemptId: recording?.uploadAttemptId ?? null,
                uploadGenerationId: recording?.uploadGenerationId ?? null,
              },
        ),
      });
      const body = (await res.json()) as {
        error?: string;
        result?: { status?: string; storageSetupRequired?: boolean };
        status?: string;
        storageSetupRequired?: boolean;
      } | null;
      if (!res.ok) {
        throw new Error(
          body?.error ??
            t("recordingPage.finalizeFailed", { status: res.status }),
        );
      }
      const result = body?.result ?? body;
      if (
        result?.storageSetupRequired ||
        result?.status === "waiting_storage"
      ) {
        toast.message(t("recordingPage.storageStillDisconnected"), {
          description: t("recordingPage.finishBuilderOrS3"),
        });
        return;
      }
      if (isUrlImportRetry && result?.status === "processing") {
        toast.info(t("recordingPage.importingLoom"));
        return;
      }
      toast.success(
        isUrlImportRetry
          ? t("recordingPage.loomImportResumed")
          : t("recordingPage.clipUploadResumed"),
      );
      await playerDataQ.refetch();
    } catch (err) {
      toast.error(
        isLoomRecording
          ? t("recordingPage.couldNotRetryLoom")
          : t("recordingPage.couldNotResumeUpload"),
        {
          description:
            err instanceof Error
              ? err.message
              : t("recordingPage.tryAgainMoment"),
          duration: 12_000,
        },
      );
    } finally {
      setRetryingFinalize(false);
      void playerDataQ.refetch();
    }
  }, [isLoomRecording, playerDataQ, recording?.sourceWindowTitle, recordingId]);
  const firstCta = ctas[0] ?? null;
  const beginAiRequest = (kind: ClipsAiRequestKind) => {
    activeAiRequestRef.current = { kind, requestedAt: null };
    primeCompletionCue();
    startAiRequestToast(t(aiRequestProgressKey(kind)));
  };
  const handleBackgroundAiError = (err: Error) => {
    const retryKind = activeAiRequestRef.current?.kind;
    const errorCode = (err as Error & { errorCode?: unknown }).errorCode;
    activeAiRequestRef.current = null;
    cancelCompletionCue();
    const transcriptRecovery = transcriptRecoveryForError(
      retryKind,
      errorCode,
      recording?.id,
    );
    const silenceRecovery =
      transcriptRecovery === "regenerate" && retryKind === "remove-silences";
    const title =
      transcriptRecovery === "wait"
        ? t("recordingPage.transcriptNotReady")
        : silenceRecovery
          ? t("recordingPage.silenceTranscriptUnavailableTitle")
          : transcriptRecovery === "regenerate"
            ? t("transcriptPanel.transcriptUnavailableTitle")
            : t("recordingPage.aiRequestFailed");
    const description =
      transcriptRecovery === "wait"
        ? t("recordingPage.tryAfterTranscription")
        : silenceRecovery
          ? t("recordingPage.silenceTranscriptUnavailableDescription")
          : errorCode === "edits_unreadable"
            ? t("recordingPage.silenceEditsUnreadable")
            : (actionErrorMessage(err) ?? t("recordingPage.tryAgainMoment"));
    const action =
      transcriptRecovery === "regenerate" && recording?.id
        ? {
            label: t("transcriptPanel.regenerate"),
            onClick: () => regenerateTranscript(recording.id),
          }
        : transcriptRecovery !== "wait" &&
            (retryKind === "remove-filler-words" ||
              retryKind === "remove-silences")
          ? {
              label: t("agentChat.common.retry"),
              onClick: () => retryAiRequestRef.current?.(retryKind),
            }
          : undefined;
    failAiRequestToast(title, {
      description,
      ...(action ? { action } : {}),
    });
  };
  const requestTranscript = useActionMutation("request-transcript" as any, {
    onSuccess: (result: any) => {
      if (result?.queued) {
        transcriptLifecycleActiveRef.current = true;
        transcriptPendingObservedRef.current = true;
        startTranscriptToast(t("transcriptPanel.transcribing"));
      }
      void playerDataQ.refetch();
    },
    onError: (err: Error) => {
      transcriptLifecycleActiveRef.current = false;
      transcriptPendingObservedRef.current = false;
      cancelCompletionCue();
      failTranscriptToast(t("transcriptPanel.transcriptUnavailableTitle"), {
        description: t("recordingPage.retryFailed", {
          message: actionErrorMessage(err) ?? t("recordingPage.networkError"),
        }),
      });
    },
  });
  const requestTranscriptWithLifecycle = (args: {
    recordingId: string;
    force?: boolean;
    regenerate?: boolean;
    replaceImportId?: string | null;
  }) => {
    transcriptLifecycleRecordingIdRef.current = args.recordingId;
    transcriptLifecycleActiveRef.current = true;
    transcriptPendingObservedRef.current = false;
    primeCompletionCue();
    startTranscriptToast(t("transcriptPanel.transcribing"));
    requestTranscript.mutate(args as any);
  };
  const {
    regenerate: regenerateTranscript,
    dialog: regenerateTranscriptDialog,
  } = useRegenerateTranscript(
    playerDataQ.data?.transcript?.importId,
    ({ recordingId, replaceImportId }) =>
      requestTranscriptWithLifecycle({
        recordingId,
        force: true,
        regenerate: true,
        replaceImportId,
      }),
  );
  const restoreTranscriptMutation = useActionMutation(
    "restore-transcript-version" as any,
  );
  const [restoringVersionId, setRestoringVersionId] = useState<string | null>(
    null,
  );
  // Every replace and restore keeps the transcript it replaced, so its toast
  // can always offer to put that one back.
  const undoTranscriptChange = (
    recordingId: string,
    savedVersionId: string | null | undefined,
  ) =>
    savedVersionId
      ? {
          action: {
            label: t("transcriptHistory.undo"),
            onClick: () =>
              void restoreTranscriptVersion(recordingId, savedVersionId),
          },
          duration: 12_000,
        }
      : undefined;
  /** Resolves false when the restore failed, after reporting it. */
  const restoreTranscriptVersion = async (
    recordingId: string,
    versionId: string,
  ): Promise<boolean> => {
    setRestoringVersionId(versionId);
    try {
      const result: any = await restoreTranscriptMutation.mutateAsync({
        recordingId,
        versionId,
      } as any);
      void playerDataQ.refetch();
      toast.success(
        t("transcriptHistory.restored"),
        undoTranscriptChange(recordingId, result?.savedVersionId),
      );
      return true;
    } catch (err) {
      toast.error(t("transcriptHistory.restoreFailed"), {
        description:
          actionErrorMessage(err as Error) ?? t("recordingPage.networkError"),
      });
      return false;
    } finally {
      setRestoringVersionId(null);
    }
  };
  const importTranscript = useActionMutation("import-transcript" as any, {
    onSuccess: (result: any) => {
      toast.success(
        result?.replaced
          ? t("transcriptImport.replaced")
          : t("transcriptImport.added"),
        undoTranscriptChange(result?.recordingId, result?.savedVersionId),
      );
      void playerDataQ.refetch();
    },
    onError: (err: Error) => {
      // A transcript became ready since this page loaded; the panel asks
      // whether to replace it instead.
      if (isTranscriptExistsError(err)) {
        void playerDataQ.refetch();
        return;
      }
      toast.error(t("transcriptImport.failed"), {
        description: actionErrorMessage(err) ?? t("recordingPage.networkError"),
      });
    },
  });
  const setEmbedDuration = useActionMutation("set-embed-duration" as any, {
    errorNotification: "caller",
    onSuccess: () => void playerDataQ.refetch(),
    onError: (err: Error) => {
      console.warn("[clips] Could not save the YouTube clip's duration", err);
    },
  });
  // YouTube's metadata has no duration; its player reports one on first load.
  const recordEmbedDuration = useCallback(
    (durationMs: number) => {
      if (
        !recording ||
        !canEdit ||
        embedProvider !== "youtube" ||
        recording.durationMs > 0
      ) {
        return;
      }
      setEmbedDuration.mutate({
        recordingId: recording.id,
        durationMs,
      } as any);
    },
    [canEdit, embedProvider, recording, setEmbedDuration],
  );
  const regenerateTitle = useActionMutation<
    RegenerateTitleResult,
    { recordingId: string }
  >("regenerate-title", {
    onSuccess: (result) => {
      if (result?.queued === true && recording?.id) {
        notifyAiRequestQueued(recording.id);
        const kind: ClipsAiRequestKind =
          result?.kind === "generate-metadata"
            ? "generate-metadata"
            : "regenerate-title";
        activeAiRequestRef.current = {
          kind,
          requestedAt: result?.requestedAt ?? null,
        };
        startAiRequestToast(t(aiRequestProgressKey(kind)));
        void aiRequestStatusQ.refetch();
      }
      setMetadataRefreshUntil(Date.now() + 60_000);
      void playerDataQ.refetch();
      if (result?.updated && result?.queued !== true) {
        activeAiRequestRef.current = null;
        completeAiRequestToast(t("recordingPage.titleUpdated"));
        playCompletionCue();
      } else if (result?.skipped) {
        activeAiRequestRef.current = null;
        cancelCompletionCue();
        const disposition = titleRegenerationSkipDisposition(result.reason);
        if (disposition === "dismiss") {
          dismissAiRequestToast();
        } else if (disposition === "credits") {
          stopAiRequestToast(t("builderCredits.pausedTitle"), {
            description: t("builderCredits.titleDescription"),
          });
        } else if (disposition === "transcript") {
          stopAiRequestToast(t("recordingPage.transcriptNotReady"), {
            description: t("recordingPage.tryAfterTranscription"),
          });
        } else {
          stopAiRequestToast(t("recordingPage.aiRequestFailed"));
        }
      }
    },
    onError: handleBackgroundAiError,
  });
  const regenerateSummary = useActionMutation("regenerate-summary" as any, {
    onSuccess: (result: any) => {
      if (result?.queued === true && recording?.id) {
        notifyAiRequestQueued(recording.id);
        activeAiRequestRef.current = {
          kind: "regenerate-summary",
          requestedAt: result?.requestedAt ?? null,
        };
        startAiRequestToast(t(aiRequestProgressKey("regenerate-summary")));
        void aiRequestStatusQ.refetch();
      }
      setMetadataRefreshUntil(Date.now() + 60_000);
      void playerDataQ.refetch();
      if (result?.updated === true) {
        activeAiRequestRef.current = null;
        completeAiRequestToast(t("recordingPage.descriptionUpdated"));
        playCompletionCue();
      } else if (result?.skipped === true) {
        activeAiRequestRef.current = null;
        cancelCompletionCue();
        stopAiRequestToast(t("recordingPage.transcriptNotReady"), {
          description: t("recordingPage.tryAfterTranscription"),
        });
      }
    },
    onError: handleBackgroundAiError,
  });
  const regenerateChapters = useActionMutation("regenerate-chapters" as any, {
    onSuccess: (result: any) => {
      if (result?.queued === true && recording?.id) {
        notifyAiRequestQueued(recording.id);
        activeAiRequestRef.current = {
          kind: "regenerate-chapters",
          requestedAt: result?.requestedAt ?? null,
        };
        startAiRequestToast(t(aiRequestProgressKey("regenerate-chapters")));
        void aiRequestStatusQ.refetch();
      }
    },
    onError: handleBackgroundAiError,
  });
  const removeFillerWords = useActionMutation("remove-filler-words" as any, {
    onSuccess: (result: any) => {
      if (result?.queued === true && recording?.id) {
        notifyAiRequestQueued(recording.id);
        activeAiRequestRef.current = {
          kind: "remove-filler-words",
          requestedAt: result?.requestedAt ?? null,
        };
        startAiRequestToast(t(aiRequestProgressKey("remove-filler-words")));
        void aiRequestStatusQ.refetch();
      }
    },
    onError: handleBackgroundAiError,
  });
  const removeSilences = useActionMutation("remove-silences" as any, {
    onSuccess: (result: any) => {
      if (result?.queued === true && recording?.id) {
        notifyAiRequestQueued(recording.id);
        activeAiRequestRef.current = {
          kind: "remove-silences",
          requestedAt: result?.requestedAt ?? null,
        };
        startAiRequestToast(t(aiRequestProgressKey("remove-silences")));
        void aiRequestStatusQ.refetch();
      } else if (result?.status === "completed") {
        activeAiRequestRef.current = null;
        completeAiRequestToast(t("recordingPage.silenceCompleted"));
        playCompletionCue();
        void playerDataQ.refetch();
      }
    },
    onError: handleBackgroundAiError,
  });
  retryAiRequestRef.current = (kind) => {
    if (!recording?.id) return;
    beginAiRequest(kind);
    if (kind === "remove-filler-words") {
      removeFillerWords.mutate({ recordingId: recording.id } as any);
    } else if (kind === "remove-silences") {
      removeSilences.mutate({
        recordingId: recording.id,
        thresholdMs: 1200,
      } as any);
    }
  };
  const retryViewerCopy = useActionMutation<
    { state: string },
    { recordingId: string }
  >("retry-viewer-copy", {
    onSuccess: () => {
      void playerDataQ.refetch();
    },
    onError: handleBackgroundAiError,
  });
  const addReaction = useActionMutation("react-to-recording" as any);
  const aiRequestBusy =
    regenerateTitle.isPending ||
    regenerateSummary.isPending ||
    regenerateChapters.isPending ||
    removeFillerWords.isPending ||
    removeSilences.isPending ||
    aiRequestStatus?.status === "queued" ||
    aiRequestStatus?.status === "working";
  const generateWorkflow = useActionMutation("generate-workflow" as any, {
    onSuccess: (result: any) => {
      if (result?.queued === true && recording?.id) {
        notifyAiRequestQueued(recording.id);
        workflowLifecycleActiveRef.current = true;
        startWorkflowToast(t("recordingPage.workflowQueued"));
      }
      void generatedWorkflowQ.refetch();
    },
    onError: (err: Error) => {
      workflowLifecycleActiveRef.current = false;
      cancelCompletionCue();
      failWorkflowToast(t("recordingPage.workflowFailed"), {
        description:
          actionErrorMessage(err) ?? t("recordingPage.tryAgainMoment"),
      });
    },
  });
  const aiPrefsQ = useActionQuery<{ includeFullVideoInAi?: boolean }>(
    "get-clips-ai-prefs" as any,
    undefined,
    { retry: false, batchInitial: true },
  );
  const updateAiPrefs = useActionMutation("update-clips-ai-prefs" as any, {
    errorNotification: "shared",
    errorLabel: t("recordingPage.aiRequestFailed"),
  });
  const [includeFullVideoOverride, setIncludeFullVideoOverride] = useState<
    boolean | null
  >(null);
  const includeFullVideoInAi =
    includeFullVideoOverride ?? aiPrefsQ.data?.includeFullVideoInAi === true;
  function handleIncludeFullVideoChange(checked: boolean) {
    setIncludeFullVideoOverride(checked);
    updateAiPrefs.mutate({ includeFullVideoInAi: checked } as any, {
      onSuccess: () => {
        void aiPrefsQ.refetch().finally(() => {
          setIncludeFullVideoOverride(null);
        });
        toast.success(
          checked
            ? t("recordingPage.includeFullVideoOn")
            : t("recordingPage.includeFullVideoOff"),
        );
      },
      onError: () => {
        setIncludeFullVideoOverride(null);
      },
    });
  }
  function handleGenerateWorkflow(kind: WorkflowKind) {
    if (!recording) return;
    if (aiRequestBusy || isRecentWorkflowGeneration(generatedWorkflow)) return;
    openAgentPanel({ leaveEditor: true });
    workflowLifecycleActiveRef.current = true;
    primeCompletionCue();
    startWorkflowToast(t("recordingPage.workflowQueued"));
    generateWorkflow.mutate({
      recordingId: recording.id,
      kind,
      openInChat: true,
    } as any);
  }

  const workflowBusy =
    generateWorkflow.isPending || isRecentWorkflowGeneration(generatedWorkflow);
  const backgroundAiBusy = aiRequestBusy || workflowBusy;

  useEffect(() => {
    if (recording && panel === "settings" && !canEdit) setPanel(defaultPanel);
  }, [canEdit, panel, recording]);

  useEffect(() => {
    if (recording && !canUseNativeEditor && editing) setEditing(false);
  }, [canUseNativeEditor, editing, recording, setEditing]);

  useEffect(() => {
    if (!recording) return;
    if (
      isDefaultTitle(recording.title) ||
      !isHumanReadableDocumentTitle(recording.title)
    ) {
      document.title = t("recordingPage.pageTitle");
      return;
    }
    document.title = `${normalizeDocumentTitle(
      recording.title,
      t("recordingPage.pageTitle"),
    )} · Clips`;
  }, [recording?.title, t]);

  useEffect(() => {
    if (!recording) return;
    if (role !== "owner" && role !== "admin" && role !== "editor") return;
    if (recording.status !== "ready") return;
    const stalePending =
      transcriptStatus === "failed" &&
      transcriptFailureReason === STALE_PENDING_TRANSCRIPT_REASON;
    if (transcriptStatus !== "pending" && !stalePending) return;
    const recoveryKey = `${recording.id}:${stalePending ? "stale" : "pending"}`;
    if (transcriptKickedRef.current === recoveryKey) return;
    transcriptKickedRef.current = recoveryKey;
    fetch(agentNativePath("/_agent-native/actions/request-transcript"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        recordingId: recording.id,
        ...(stalePending ? { force: true } : {}),
      }),
    })
      .catch(() => {})
      .finally(() => playerDataQ.refetch());
  }, [
    recording?.id,
    recording?.status,
    transcriptStatus,
    transcriptFailureReason,
    role,
    playerDataQ,
  ]);

  useEffect(() => {
    if (!recording) {
      setProcessingTimeout(false);
      return;
    }
    // A screenshot has its media the moment it exists, so the stuck-upload
    // watchdog below must not start ticking on one.
    const hasMedia = isImageRecording(recording)
      ? Boolean(recording.imageUrl || recording.thumbnailUrl)
      : Boolean(recording.videoUrl);
    if (recording.status === "ready" && hasMedia) {
      setProcessingTimeout(false);
      return;
    }
    if (recording.status === "failed") {
      setProcessingTimeout(false);
      return;
    }
    if (verificationPending) {
      setProcessingTimeout(false);
      return;
    }
    const timeoutMs =
      recording.status === "processing"
        ? PROCESSING_STUCK_TIMEOUT_MS
        : UPLOAD_STUCK_TIMEOUT_MS;
    const handle = setTimeout(() => setProcessingTimeout(true), timeoutMs);
    return () => clearTimeout(handle);
  }, [
    recording?.status,
    recording?.videoUrl,
    recordingId,
    verificationPending,
  ]);

  usePlayerShortcuts({ playerRef, chapters });

  const [trackedVideoEl, setTrackedVideoEl] = useState<HTMLVideoElement | null>(
    null,
  );

  const tracking = useViewTracking({
    recordingId: recordingId ?? "",
    videoEl: trackedVideoEl,
    durationMs: recording?.durationMs ?? 0,
    disabled: role === "owner", // Skip tracking for the owner: they shouldn't inflate their own views.
    trackOpenWithoutVideo: isEmbedBacked,
  });
  const writeReaction = useCallback(
    async (
      emoji: string,
      videoTimestampMs: number,
      refresh: () => Promise<unknown>,
    ) => {
      if (!recording) return false;
      try {
        await addReaction.mutateAsync({
          recordingId: recording.id,
          emoji,
          videoTimestampMs,
        } as any);
        void refresh().catch((error) => {
          console.warn("[clips] reaction refresh failed", error);
        });
        return true;
      } catch (error) {
        toast.error(
          actionErrorMessage(error) ?? t("recordingPage.tryAgainMoment"),
        );
        return false;
      }
    },
    [addReaction, recording, t],
  );

  if (!recordingId) return null;

  if (accessView === "pending") return <RecordingWorkspaceSkeleton />;

  if (accessView === "share") {
    return (
      <RecordingShareRedirect
        to={`/share/${encodeURIComponent(recordingId)}?${legacyShareQuery}`}
      />
    );
  }

  const errorScreen = shouldShowRecordingErrorScreen({
    isError: playerDataQ.isError,
    accessStatus: playerDataAccessStatus,
    hasRecording: Boolean(recording),
  });
  const isUnreadableScreenshotEdits =
    (playerDataQ.error as Error | undefined)?.message ===
    "CLIPS_SCREENSHOT_EDITS_UNREADABLE";

  if (
    accessView === "retry" ||
    (errorScreen === "retry" && !isUnreadableScreenshotEdits)
  ) {
    return (
      <Empty className="min-h-[calc(100dvh-3.5rem)] rounded-none border-0">
        <EmptyHeader>
          <EmptyTitle>{t("sharePage.somethingWentWrong")}</EmptyTitle>
          <EmptyDescription>{t("sharePage.pleaseTryAgain")}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button
            type="button"
            variant="outline"
            onClick={() => playerDataQ.refetch()}
          >
            {t("libraryGrid.retry")}
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  if (recording?.viewerMessage) {
    const preparing = recording.viewerCopy === "preparing";
    return (
      <Empty className="min-h-[calc(100dvh-3.5rem)] rounded-none border-0">
        <EmptyHeader>
          <EmptyTitle>
            {t(preparing ? "sharePage.preparingCopy" : "sharePage.failedCopy")}
          </EmptyTitle>
          {preparing && (
            <EmptyDescription>
              {t("sharePage.preparingCopyMessage")}
            </EmptyDescription>
          )}
        </EmptyHeader>
      </Empty>
    );
  }

  if (errorScreen === "not_found" || (isUnreadableScreenshotEdits && !recording) || !recording) {
    return (
      <Empty className="min-h-[calc(100dvh-3.5rem)] rounded-none border-0">
        <EmptyHeader>
          <EmptyTitle>{t("recordingPage.recordingNotFound")}</EmptyTitle>
          <EmptyDescription>
            {isUnreadableScreenshotEdits
              ? t("screenshot.editsUnreadable")
              : ((playerDataQ.error as Error | undefined)?.message ??
                t("recordingPage.noAccess"))}
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild variant="outline">
            <Link to="/library" replace>
              {t("recordingPage.backToLibrary")}
            </Link>
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  // Desktop app opens this page the moment stop is pressed — finalize runs
  // in the background. Show a dedicated "still processing" state and let the
  // refetch-interval above upgrade it to the full player as soon as the
  // server writes videoUrl + flips status to 'ready'.
  if (
    recording.status !== "ready" ||
    (isImage
      ? !recording.imageUrl && !recording.thumbnailUrl
      : !recording.videoUrl)
  ) {
    const progress = Number(recording.uploadProgress ?? 0);
    const explicitFailure = recording.status === "failed";
    const rawFailureReason =
      ((recording as any).failureReason as string | null | undefined) ?? null;
    // An import that expired waiting for storage keeps its source URL, so it
    // can still be retried once storage connects.
    const waitingForStorage = isRecordingWaitingForStorage(
      recording,
      rawFailureReason,
    );
    const storedButUnservableFailure =
      isStoredButUnservableFinalizeError(rawFailureReason);
    const loomStorageSetupFailure = waitingForStorage && isLoomRecording;
    const nativeSaveFailed =
      searchParams.get("saveFailed") === "1" ||
      isNativeSaveFailureReason(rawFailureReason);
    const stuckFailure =
      !explicitFailure && !verificationPending && processingTimeout;
    const isFailure = explicitFailure || waitingForStorage || nativeSaveFailed;
    const showRecoveryState = isFailure || stuckFailure;
    const displayReason = explicitFailure
      ? storedButUnservableFailure
        ? t("recordingPage.clipDataPreserved")
        : (localizedHostedFailure ??
          rawFailureReason ??
          t("recordingPage.retryLibrary"))
      : nativeSaveFailed
        ? nativeSaveFailureMessage(rawFailureReason)
        : stuckFailure
          ? t("recordingPage.processingStuck", { status: recording.status })
          : t("recordingPage.uploadingAssembling");
    const storageSetupFailure = waitingForStorage;
    const canRetryFinalize = storageSetupFailure || storedButUnservableFailure;
    const label = storageSetupFailure
      ? loomStorageSetupFailure
        ? t("recordingPage.connectStorageImportLoom")
        : t("recordingPage.connectStorageFinishClip")
      : nativeSaveFailed
        ? t("recordingPage.uploadPausedSaved")
        : stuckFailure
          ? t("recordingPage.finishingClip")
          : isFailure
            ? t("recordingPage.savingWentWrong")
            : t("recordingPage.finishingClip");
    const failureReason = storageSetupFailure
      ? loomStorageSetupFailure
        ? t("recordingPage.loomSourcePreserved")
        : t("recordingPage.clipDataPreserved")
      : displayReason;
    const detail = localizedHostedFailure
      ? null
      : failureDetail(rawFailureReason);
    if (!showRecoveryState) {
      const processingView = (
        <div className="flex h-full min-h-0 w-full flex-col bg-background">
          <PageHeader>
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="min-w-0 flex-1">{recordingBreadcrumb}</div>
              {isPrivateRecipient ? (
                <span className="shrink-0 whitespace-nowrap text-sm font-medium text-muted-foreground">
                  {t("recordingPage.sharedWithYou")}
                </span>
              ) : null}
            </div>
          </PageHeader>

          <main className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col gap-5 overflow-y-auto p-4 sm:p-6">
            <div className="relative flex aspect-video w-full shrink-0 items-center justify-center overflow-hidden rounded-xl bg-foreground">
              <div className="flex flex-col items-center gap-3 text-center text-background">
                <Spinner className="size-8" />
                <p className="text-sm font-medium">
                  {t("recordingPage.finishingClip")}
                </p>
              </div>
            </div>

            <div className="mx-auto flex w-full max-w-2xl flex-col gap-3">
              <p className="text-center text-sm text-muted-foreground">
                {t("recordingPage.uploadingAssembling")}
              </p>
              {progress > 0 ? (
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-foreground transition-[width]"
                    style={{
                      width: `${Math.min(100, Math.max(0, progress))}%`,
                    }}
                  />
                </div>
              ) : null}
            </div>
          </main>
        </div>
      );

      return processingView;
    }
    return (
      <div className="flex h-full min-h-0 w-full flex-col bg-background">
        <PageHeader>{recordingBreadcrumb}</PageHeader>
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-6">
          {!isFailure ? (
            <Spinner className="h-8 w-8 mb-4" />
          ) : !storageSetupFailure ? (
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full border border-destructive/30 bg-destructive/10 text-destructive">
              <IconAlertTriangle className="h-5 w-5" />
            </div>
          ) : null}
          <h1 className="text-lg font-semibold mb-1">{label}</h1>
          <p className="text-sm text-muted-foreground mb-4 max-w-md text-center">
            {failureReason}
          </p>
          {isFailure && !storageSetupFailure && detail && role && canEdit ? (
            <div className="mb-4 w-full max-w-xl rounded-md border border-border bg-card p-4 text-start shadow-sm">
              <div className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("recordingPage.details")}
              </div>
              <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words text-xs leading-relaxed text-muted-foreground">
                {detail}
              </pre>
            </div>
          ) : null}
          {!isFailure && progress > 0 ? (
            <div className="w-64 h-1.5 rounded-full bg-muted overflow-hidden mb-4">
              <div
                className="h-full bg-foreground"
                style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
              />
            </div>
          ) : null}
          {storageSetupFailure ? (
            <div className="mb-4 w-full">
              {retryingFinalize ? (
                <div className="mx-auto flex w-full max-w-md flex-col items-center gap-3 rounded-2xl border border-border bg-card p-6 shadow-lg">
                  <Spinner className="h-8 w-8 text-muted-foreground" />
                  <div className="text-sm font-medium">
                    {loomStorageSetupFailure
                      ? t("recordingPage.importingLoom")
                      : t("recordingPage.uploadingSavedClip")}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {loomStorageSetupFailure
                      ? t("recordingPage.storageConnectedSavingLoom")
                      : t("recordingPage.storageConnectedFinishing")}
                  </p>
                </div>
              ) : (
                <StorageSetupCard
                  connectSource="clips_recording_page_storage_setup_card"
                  key={recordingId}
                  outputId={recordingId}
                  title={
                    loomStorageSetupFailure
                      ? t("recordingPage.connectStorageImportLoomTitle")
                      : t("recordingPage.connectStorageFinishSaving")
                  }
                  description={
                    loomStorageSetupFailure
                      ? t("recordingPage.chooseStorageRetryLoom")
                      : t("recordingPage.chooseStorageUpload")
                  }
                  connectedDescription={
                    loomStorageSetupFailure
                      ? t("recordingPage.storageConnectedImporting")
                      : t("recordingPage.storageConnectedUploading")
                  }
                  onConfigured={retryFinalizeAfterStorage}
                />
              )}
            </div>
          ) : null}
          <div className="flex items-center gap-2">
            <Button
              onClick={() => {
                if (canRetryFinalize) {
                  void retryFinalizeAfterStorage();
                  return;
                }
                setProcessingTimeout(false);
                void playerDataQ.refetch();
              }}
              variant="outline"
              size="sm"
              disabled={retryingFinalize}
            >
              {canRetryFinalize
                ? loomStorageSetupFailure
                  ? t("recordingPage.retryImport")
                  : t("recordingPage.retryUpload")
                : t("recordingPage.checkAgain")}
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link to="/library" replace>
                {t("recordingPage.backToLibrary")}
              </Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const renderPanelTabs = () => (
    <div
      className={cn(
        "flex min-w-0 items-center border-b border-border",
        sidePanelCollapsed && "lg:border-0",
      )}
    >
      <ViewerTabsList
        className={cn(
          "min-w-0 shrink-0 bg-background",
          sidePanelCollapsed && "lg:hidden",
        )}
      >
        {canReadComments ? (
          <ViewerTabsTrigger
            value="comments"
            className="px-0 data-[state=active]:after:inset-x-0"
          >
            {t("playerSettings.comments")}
          </ViewerTabsTrigger>
        ) : null}
        {isImage ? null : (
          <ViewerTabsTrigger value="transcript">
            {t("recordingPage.transcript")}
          </ViewerTabsTrigger>
        )}
        {desktopChat ? null : (
          <ViewerTabsTrigger value="agent">
            {t("sharePage.agent")}
          </ViewerTabsTrigger>
        )}
        {browserDiagnostics ? (
          <ViewerTabsTrigger value="debug">
            <span className="flex items-center justify-center gap-1.5">
              {t("browserDiagnostics.debug")}
              {unviewedDebugEventCount > 0 ? (
                <Badge
                  variant="secondary"
                  className="h-4 min-w-4 justify-center rounded-full px-1 py-0 text-[10px] leading-none"
                  aria-label={t("browserDiagnostics.unviewedCount", {
                    count: unviewedDebugEventCount,
                  })}
                >
                  {unviewedDebugEventCount}
                </Badge>
              ) : null}
            </span>
          </ViewerTabsTrigger>
        ) : null}
        {canEdit ? (
          <ViewerTabsTrigger value="settings">
            {t("recordingPage.settings")}
          </ViewerTabsTrigger>
        ) : null}
      </ViewerTabsList>
      <Tooltip>
        <TooltipTrigger asChild>
          <ViewerIconButton
            variant="ghost"
            className="ms-auto me-1 hidden size-8 shrink-0 border-0 shadow-none lg:inline-flex"
            aria-label={t(
              sidePanelCollapsed
                ? "navigation.expandSidebar"
                : "navigation.collapseSidebar",
            )}
            aria-controls="clip-recording-side-panel-content"
            aria-expanded={!sidePanelCollapsed}
            onClick={() => setSidePanelCollapsed((collapsed) => !collapsed)}
          >
            {sidePanelCollapsed ? (
              <IconLayoutSidebarRightExpand className="size-4" />
            ) : (
              <IconLayoutSidebarRightCollapse className="size-4" />
            )}
          </ViewerIconButton>
        </TooltipTrigger>
        <TooltipContent side="left">
          {t(
            sidePanelCollapsed
              ? "navigation.expandSidebar"
              : "navigation.collapseSidebar",
          )}
        </TooltipContent>
      </Tooltip>
    </div>
  );

  const renderCommentsSection = (compact = false) => (
    <section
      ref={commentsSectionRef}
      className={cn(
        "scroll-mt-14",
        compact
          ? "flex min-h-0 flex-1 flex-col overflow-hidden px-4 pb-5 pt-4"
          : "flex min-h-0 flex-1 flex-col overflow-hidden px-3 pb-3 pt-3",
      )}
    >
      <CommentsPanel
        recordingId={recording.id}
        comments={comments}
        currentMs={playbackMs}
        getCurrentMs={resolvePlaybackMs}
        orgId={session?.orgId}
        currentUserEmail={session?.email}
        currentUserName={session?.name}
        enableComments={recording.enableComments}
        canComment={canComment}
        canDeleteOwnComments={canDeleteOwnComments}
        canReopenAnyThread={canEdit}
        onSeek={(ms) => playerRef.current?.seek(ms)}
        queryKey={[
          "action",
          "get-recording-player-data",
          { recordingId: recordingId ?? "" },
        ]}
        presentation="inline"
      />
    </section>
  );

  const renderSidePanel = (compact = false) => {
    return (
      <>
        {canReadComments ? (
          <TabsContent
            forceMount
            value="comments"
            className="mt-0 flex min-h-0 flex-1 flex-col overflow-hidden data-[state=inactive]:hidden"
          >
            {renderCommentsSection(compact)}
          </TabsContent>
        ) : null}
        <TabsContent
          value="transcript"
          className="mt-0 flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden"
        >
          <RecordingContextSection
            canManage={role === "owner"}
            recordingId={
              recordingId === VIEWER_REDESIGN_PREVIEW_ID
                ? undefined
                : recording.id
            }
          />
          <div className="min-h-0 flex-1">
            <TranscriptPanel
              playerRef={playerRef}
              // A file picked on one clip must not be confirmed onto the
              // next one this page shows.
              key={recording.id}
              segments={transcriptSegments}
              fullText={transcriptFullText}
              durationMs={recording.durationMs}
              editsJson={recording.editsJson}
              currentMs={playbackMs}
              onSeek={(ms) => playerRef.current?.seek(ms)}
              status={
                requestTranscript.isPending && transcriptStatus === "failed"
                  ? "pending"
                  : transcriptStatus
              }
              failureReason={transcriptFailureReason}
              unreadable={transcriptUnreadable}
              recordingTitle={recording.title}
              onRetry={
                canTranscribe
                  ? () =>
                      requestTranscriptWithLifecycle({
                        recordingId: recording.id,
                        force: true,
                      })
                  : undefined
              }
              onRegenerate={
                canTranscribe && transcriptStatus === "ready"
                  ? () => regenerateTranscript(recording.id)
                  : undefined
              }
              isRegenerating={requestTranscript.isPending}
              transcriptSource={playerDataQ.data?.transcript?.source}
              transcriptImportId={playerDataQ.data?.transcript?.importId}
              onImportTranscript={
                canEdit
                  ? ({ text, replace, replaceImportId }) =>
                      importTranscript.mutateAsync({
                        recordingId: recording.id,
                        text,
                        replace,
                        replaceImportId,
                      } as any)
                  : undefined
              }
              isImporting={importTranscript.isPending}
              transcriptVersions={playerDataQ.data?.transcript?.versions}
              onRestoreTranscript={
                canEdit
                  ? (versionId) =>
                      restoreTranscriptVersion(recording.id, versionId)
                  : undefined
              }
              restoringVersionId={restoringVersionId}
            />
          </div>
        </TabsContent>
        {desktopChat ? null : (
          <TabsContent
            value="agent"
            className="mt-0 flex min-h-0 flex-1 flex-col overflow-y-auto"
            ref={agentPanelContentRef}
          >
            <CaptureMarkerList
              markers={playerDataQ.data?.captureMarkers ?? []}
              onSeek={(ms) => playerRef.current?.seek(ms)}
            />
            <AgentPanel
              composerContextProvider={ClipsComposerContextProvider}
              emptyStateText={t("recordingPage.askAboutClip")}
              dynamicSuggestions={false}
              scope={{ type: "recording", id: recording.id }}
              missingApiKeySetupLayout="sidebar"
              suggestions={[
                t("recordingPage.summarizeClip"),
                t("recordingPage.findKeyMoments"),
                t("recordingPage.listFollowUpActions"),
                t("recordingPage.draftQuestions"),
              ]}
              browserTabId={browserTabId}
              showHeader={false}
              showTabBar={false}
            />
          </TabsContent>
        )}
        {browserDiagnostics ? (
          <TabsContent
            value="debug"
            className="mt-0 flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden"
          >
            <BrowserDiagnosticsPanel
              diagnostics={browserDiagnostics}
              appActivityEvents={appActivityEvents}
              durationMs={browserDiagnosticsDurationMs}
              onSeek={(ms) => playerRef.current?.seek(ms)}
            />
          </TabsContent>
        ) : null}
        {canEdit ? (
          <TabsContent
            value="settings"
            className="mt-0 flex flex-1 min-h-0 flex-col data-[state=inactive]:hidden"
          >
            <SettingsPanel
              recording={recording}
              ctas={ctas}
              onClose={() => setPanel(defaultPanel)}
              onRefetch={() => playerDataQ.refetch()}
              showHeader={false}
            />
          </TabsContent>
        ) : null}
      </>
    );
  };

  const recordingActions = (
    <div className="flex shrink-0 items-center gap-2">
      {!editing ? (
        <RecordingViewsBadge
          recordingId={recording.id}
          viewCount={playerDataQ.data?.viewCount ?? 0}
          agentViewCount={playerDataQ.data?.agentViewCount ?? 0}
          reactionCount={reactions.length}
          defaultOpen={canEdit && panelParam === "insights"}
          canViewDetails={canEdit}
          className="shrink-0 border-0 shadow-none"
        />
      ) : null}

      <div className="flex items-center gap-2">
        {/* Reactions are pinned to a moment on the timeline, so they have
            nowhere to land on a still. */}
        {!editing && recording.enableReactions && !isImage ? (
          <Popover
            open={reactionPickerOpen}
            onOpenChange={setReactionPickerOpen}
          >
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={!canReact}
                className="gap-1.5 px-2 text-xs"
              >
                <IconMoodSmile className="size-4" />
                {t("recordingPage.react")}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="center" className="w-auto p-1.5">
              <div className="flex items-center gap-0.5">
                {REACTION_EMOJIS.map((emoji) => (
                  <Button
                    key={emoji}
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="rounded-full text-lg"
                    aria-label={`${t("recordingPage.react")} ${REACTION_NAMES[emoji]}`}
                    onClick={() => {
                      setReactionPickerOpen(false);
                      tracking.reportReaction(emoji);
                      const liveMs = resolvePlaybackMs();
                      const pendingReaction: PendingRecordingReaction = {
                        id: `pending-${Date.now()}-${Math.random()
                          .toString(36)
                          .slice(2)}`,
                        emoji,
                        videoTimestampMs: liveMs,
                        recordingId: recording.id,
                      };
                      setPendingReactions((current) => [
                        ...current,
                        pendingReaction,
                      ]);
                      void writeReaction(emoji, liveMs, () =>
                        Promise.all([
                          queryClient.invalidateQueries({
                            queryKey: ["action", "get-recording-player-data"],
                          }),
                          playerDataQ.refetch(),
                        ]),
                      ).finally(() => {
                        setPendingReactions((current) =>
                          removePendingReaction(current, pendingReaction.id),
                        );
                      });
                    }}
                  >
                    {emoji}
                  </Button>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        ) : null}

        {canEdit && !editing ? (
          <RecordingOptionsMenu
            recordingId={recording.id}
            triggerRef={recordingOptionsRef}
            onCloseAutoFocus={(event) => {
              if (openingMetadataEditor.current) {
                event.preventDefault();
                openingMetadataEditor.current = false;
              }
            }}
            canDelete={canDelete}
            canDownload={canDownloadRecording}
            downloadPending={downloading}
            onDownload={() => void downloadRecording()}
            onDeleted={() => navigate("/library", { replace: true })}
          >
            {canUseNativeEditor ? (
              <DropdownMenuItem onSelect={() => setEditing(true)}>
                {t("recordingPage.edit")}
              </DropdownMenuItem>
            ) : null}
            {isImage ? null : (
              <DropdownMenuItem
                onSelect={() => {
                  openingMetadataEditor.current = true;
                  setTimeout(() => setChapterEditRequest((n) => n + 1), 0);
                }}
              >
                {t("chapterList.add")}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              onSelect={() => {
                openingMetadataEditor.current = true;
                setTimeout(() => setTagEditRequest((n) => n + 1), 0);
              }}
            >
              {t("recordingPage.addTag")}
            </DropdownMenuItem>
            {/* Everything here reads the transcript or the timeline: asking
                the agent about the clip, cleanup, filler words, silences,
                chapters, an AI description, transcription. A screenshot has
                none of those, so those actions are hidden. */}
            {isImage ? null : (
              <>
                {desktopChat ? null : (
                  <>
                    <DropdownMenuItem onSelect={() => openAgentPanel()}>
                      {t("recordingPage.askAboutClip")}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                  </>
                )}
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    {t("recordingPage.enhanceRecording")}
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="w-56 max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-x-hidden overflow-y-auto">
                    {isEmbedBacked ? null : (
                      <>
                        <DropdownMenuItem
                          disabled={
                            backgroundAiBusy ||
                            !canAttemptTranscriptCleanup(transcriptStatus)
                          }
                          onSelect={() => {
                            beginAiRequest("remove-filler-words");
                            removeFillerWords.mutate({
                              recordingId: recording.id,
                            });
                          }}
                        >
                          {t("recordingPage.removeFillerWords")}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={
                            backgroundAiBusy ||
                            !canAttemptTranscriptCleanup(transcriptStatus)
                          }
                          onSelect={() => {
                            beginAiRequest("remove-silences");
                            removeSilences.mutate({
                              recordingId: recording.id,
                              thresholdMs: 1200,
                            });
                          }}
                        >
                          {t("recordingPage.removeSilences")}
                        </DropdownMenuItem>
                      </>
                    )}
                    <DropdownMenuItem
                      disabled={backgroundAiBusy}
                      onSelect={() => {
                        beginAiRequest("regenerate-chapters");
                        regenerateChapters.mutate({
                          recordingId: recording.id,
                          openInChat: true,
                        } as any);
                      }}
                    >
                      {t("recordingPage.autoChapters")}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={backgroundAiBusy}
                      onSelect={() => {
                        beginAiRequest("regenerate-summary");
                        regenerateSummary.mutate({
                          recordingId: recording.id,
                          openInChat: true,
                        } as any);
                      }}
                    >
                      {t("recordingPage.regenerateDescription")}
                    </DropdownMenuItem>
                    {canTranscribe ? (
                      <DropdownMenuItem
                        disabled={requestTranscript.isPending}
                        onSelect={() => regenerateTranscript(recording.id)}
                      >
                        {requestTranscript.isPending ? (
                          <Spinner className="size-4" />
                        ) : null}
                        {t("transcriptPanel.regenerate")}
                      </DropdownMenuItem>
                    ) : null}
                    <DropdownMenuItem
                      disabled={backgroundAiBusy}
                      onSelect={() => {
                        beginAiRequest("regenerate-title");
                        regenerateTitle.mutate({
                          recordingId: recording.id,
                        });
                      }}
                    >
                      {t("recordingPage.regenerateTitle")}
                    </DropdownMenuItem>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    {t("recordingPage.createFromClip")}
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="w-64 max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-x-hidden overflow-y-auto">
                    {WORKFLOW_MENU_ITEMS.map((item) => {
                      const menuItem = (
                        <DropdownMenuItem
                          key={item.kind}
                          disabled={backgroundAiBusy}
                          onSelect={() => handleGenerateWorkflow(item.kind)}
                        >
                          <span>{t(item.labelKey)}</span>
                        </DropdownMenuItem>
                      );

                      if (!item.tooltipKey) {
                        return menuItem;
                      }

                      return (
                        <Tooltip key={item.kind}>
                          <TooltipTrigger asChild>{menuItem}</TooltipTrigger>
                          <TooltipContent
                            side="left"
                            className="max-w-64 text-xs leading-5"
                          >
                            {t(item.tooltipKey)}
                          </TooltipContent>
                        </Tooltip>
                      );
                    })}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  disabled={aiPrefsQ.isLoading || updateAiPrefs.isPending}
                  onSelect={(event) => {
                    event.preventDefault();
                    handleIncludeFullVideoChange(!includeFullVideoInAi);
                  }}
                  title={t("recordingPage.includeFullVideoDescription")}
                  className="justify-between gap-3"
                >
                  <span>{t("recordingPage.includeFullVideo")}</span>
                  <ViewerSwitch
                    checked={includeFullVideoInAi}
                    disabled={aiPrefsQ.isLoading || updateAiPrefs.isPending}
                    tabIndex={-1}
                    aria-hidden="true"
                    className="pointer-events-none"
                  />
                </DropdownMenuItem>
              </>
            )}
          </RecordingOptionsMenu>
        ) : null}

        {!editing && !canEdit && (canDelete || canDownloadRecording) ? (
          <RecordingOptionsMenu
            recordingId={recording.id}
            canDelete={canDelete}
            canDownload={canDownloadRecording}
            downloadPending={downloading}
            onDownload={() => void downloadRecording()}
            onDeleted={() => navigate("/library", { replace: true })}
          />
        ) : null}
      </div>
    </div>
  );

  const ownerInitial = recording.ownerEmail.trim().charAt(0).toUpperCase();
  const recordedOn = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
  }).format(new Date(recording.createdAt));
  const captureMetadata = recording.captureMetadata as
    | {
        captureMode?: unknown;
        trackReportedFrameRate?: unknown;
        observedFrameRate?: unknown;
      }
    | undefined;
  const isRequestedMotionCapture = captureMetadata?.captureMode === "motion";
  const trackReportedFrameRate =
    typeof captureMetadata?.trackReportedFrameRate === "number" &&
    Number.isFinite(captureMetadata.trackReportedFrameRate) &&
    captureMetadata.trackReportedFrameRate > 0
      ? captureMetadata.trackReportedFrameRate
      : null;
  const observedFrameRate =
    typeof captureMetadata?.observedFrameRate === "number" &&
    Number.isFinite(captureMetadata.observedFrameRate) &&
    captureMetadata.observedFrameRate > 0
      ? captureMetadata.observedFrameRate
      : null;

  const viewer = (
    <>
      <PageHeader>
        {recordingBreadcrumb}
        {!editing ? (
          isPrivateRecipient ? (
            <span className="ms-auto shrink-0 whitespace-nowrap text-sm font-medium text-muted-foreground">
              {t("recordingPage.sharedWithYou")}
            </span>
          ) : (
            <div className="ms-auto flex shrink-0 items-center">
              {renderShareControl()}
            </div>
          )
        ) : null}
      </PageHeader>
      <Tabs
        value={panel ?? "comments"}
        onValueChange={(value) => {
          if (value === "comments") {
            openCommentsPanel();
            return;
          }
          openSidePanel(value as ToolbarPanel);
        }}
        className={cn(
          "clips-recording-view grid h-full min-h-0 w-full max-w-full grid-cols-1 overflow-x-hidden bg-background lg:grid-cols-[minmax(0,1fr)_auto] lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden",
          sidePanelCollapsed && "lg:grid-cols-[minmax(0,1fr)_40px]",
        )}
      >
        {/* Main video column */}
        <div className="contents">
          <div
            className={cn(
              "flex min-w-0 flex-col bg-background lg:col-start-1 lg:row-start-1",
              editing && canUseNativeEditor
                ? "min-h-0 flex-1 overflow-hidden"
                : "clips-recording-player-column gap-0 sm:gap-4 sm:px-5 sm:pb-5 sm:pt-4 lg:min-h-0 lg:flex-1 lg:overflow-hidden",
            )}
          >
            {editing && canUseNativeEditor ? (
              <RecordingEditorBoundary recordingId={recording.id}>
                <EditorLayout
                  recordingId={recording.id}
                  onBack={() => setEditing(false)}
                  className="flex-1"
                />
              </RecordingEditorBoundary>
            ) : (
              <div
                data-clips-scroll-content
                className="mx-auto flex min-h-0 w-full flex-1 flex-col gap-0 sm:gap-4 lg:max-w-[min(100%,1600px,calc(177.778dvh-35.556rem))]"
              >
                {canEdit &&
                  (recording.viewerCopy === "preparing" ||
                    recording.viewerCopy === "failed") && (
                    <div
                      role="status"
                      className="flex items-center gap-2 text-sm text-muted-foreground"
                    >
                      {recording.viewerCopy === "preparing" ? (
                        t("sharePage.preparingForViewers")
                      ) : (
                        <>
                          {t("sharePage.failedForViewers")}
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={retryViewerCopy.isPending}
                            onClick={() =>
                              retryViewerCopy.mutate({
                                recordingId: recording.id,
                              })
                            }
                          >
                            {t("agentChat.common.retry")}
                          </Button>
                        </>
                      )}
                    </div>
                  )}
                <div className="flex w-full shrink-0 justify-center">
                  {/* Let the viewer grow on wide displays without pushing the
                    discussion below the first scrollable viewport. The comments
                    list owns the desktop scroll so the player stays in context. */}
                  {isImage ? (
                    // A screenshot keeps its own shape rather than being
                    // letterboxed into the player's 16:9 frame, and carries no
                    // timestamped comment bar — there is no timeline to pin one
                    // to. Markup, when it arrives, joins the toolbar here.
                    <div className="flex w-full flex-col gap-3">
                      {redacting ? (
                        <ScreenshotEditor
                          key={recording.id}
                          recordingId={recording.id}
                          mediaRevision={recording.mediaUpdatedAt ?? ""}
                          // Edit from the un-marked base so existing boxes,
                          // arrows and text stay movable rather than being
                          // part of the picture.
                          baseImageUrl={withMediaVersion(
                            recording.baseImageUrl ??
                              recording.imageUrl ??
                              recording.thumbnailUrl ??
                              "",
                            recording.mediaUpdatedAt ?? null,
                          )}
                          initialAnnotations={
                            (recording.annotations ?? []) as never[]
                          }
                          pendingOverlays={
                            parseEdits(recording.editsJson).overlays
                          }
                          initialCrop={
                            (
                              parseEdits(recording.editsJson) as {
                                crop?: unknown;
                              }
                            ).crop
                          }
                          initialBackground={
                            (
                              parseEdits(recording.editsJson) as {
                                background?: unknown;
                              }
                            ).background
                          }
                          onPendingRedactionsChange={setEditorRedactions}
                          onCancel={() => setRedacting(false)}
                          onSaved={() => {
                            setRedacting(false);
                            void playerDataQ.refetch();
                          }}
                        />
                      ) : (
                        <>
                          {canEdit ? (
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setRedacting(true)}
                              >
                                <IconEdit className="size-4" />
                                {t("screenshot.edit")}
                              </Button>
                              {pendingRedactions > 0 ? (
                                // The picture here already shows the boxes,
                                // which reads as done. It is not.
                                <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                                  {t("screenshot.notYetBurned", {
                                    count: pendingRedactions,
                                  })}
                                </span>
                              ) : null}
                            </div>
                          ) : null}
                          <ScreenshotStage
                            // A screenshot edit replaces the stored file but
                            // not its URL, so the version has to change or the
                            // browser never re-fetches and the redaction looks
                            // like it did not save.
                            src={withMediaVersion(
                              recording.imageUrl ??
                                recording.thumbnailUrl ??
                                "",
                              recording.mediaUpdatedAt ?? null,
                            )}
                            alt={visibleTitle}
                            width={recording.width}
                            height={recording.height}
                            className="w-full bg-card shadow-sm ring-1 ring-border sm:rounded-2xl"
                          />
                        </>
                      )}
                    </div>
                  ) : (
                    <div
                      className={cn(
                        "relative w-full bg-card shadow-sm ring-1 ring-border sm:rounded-2xl",
                        // YouTube's controls sit below its player, outside the ratio.
                        embedProvider !== "youtube" && "aspect-video",
                      )}
                    >
                      <VideoPlayer
                        ref={playerRef}
                        onVideoElementChange={setTrackedVideoEl}
                        recordingId={recording.id}
                        videoUrl={recording.videoUrl}
                        mediaVersion={
                          recording.mediaUpdatedAt ??
                          recording.videoSizeBytes ??
                          null
                        }
                        videoFormat={recording.videoFormat}
                        embedProvider={embedProvider}
                        durationMs={recording.durationMs}
                        onDurationChange={recordEmbedDuration}
                        editsJson={recording.editsJson}
                        thumbnailUrl={recording.thumbnailUrl}
                        role={role}
                        defaultSpeed={
                          parsePlaybackSpeed(recording.defaultSpeed) ?? 1.2
                        }
                        alwaysShowControls
                        startMs={resolveStartMs(startMs, recording.durationMs)}
                        comments={comments}
                        chapters={chapters}
                        reactions={reactions}
                        transcriptSegments={transcriptSegments}
                        theaterMode={theaterMode}
                        onTheaterToggle={() => setTheaterMode((v) => !v)}
                        cta={firstCta}
                        onCtaClick={() => tracking.reportCtaClick()}
                        onTimeUpdate={(ms) => setCurrentMs(ms)}
                        onCommentClick={openCommentsPanel}
                        onFullscreenChange={setIsPlayerFullscreen}
                        enableComments={recording.enableComments}
                        onAddComment={() => {
                          // The inline conversation is outside the element the
                          // Fullscreen API paints, so keep the portal composer for
                          // fullscreen and move to the thread everywhere else.
                          const liveMs = resolvePlaybackMs();
                          setCurrentMs(liveMs);
                          if (!isPlayerFullscreen) {
                            openCommentsPanel();
                            return;
                          }
                          setCommentAtMs(liveMs);
                          setCommentOpen(true);
                        }}
                        enableReactions={recording.enableReactions && !isImage}
                        onReact={(emoji) => {
                          tracking.reportReaction(emoji);
                          const liveMs = resolvePlaybackMs();
                          return writeReaction(emoji, liveMs, () =>
                            playerDataQ.refetch(),
                          );
                        }}
                        className="h-full w-full rounded-none sm:rounded-2xl"
                      />
                      <TimestampedCommentBar
                        open={commentOpen && canComment}
                        recordingId={recording.id}
                        atMs={commentAtMs}
                        currentUserEmail={session?.email}
                        orgId={session?.orgId}
                        onClose={() => setCommentOpen(false)}
                        onAdded={() => {
                          if (isCompactLayout) setPanel("comments");
                          void playerDataQ.refetch();
                        }}
                        // The Fullscreen API only paints the player's own
                        // element, so the composer moves there instead of
                        // exiting fullscreen when it's open.
                        portalContainer={
                          isPlayerFullscreen
                            ? playerRef.current?.container
                            : undefined
                        }
                      />
                    </div>
                  )}
                </div>

                {/* Recording identity and engagement live with the recording,
                  rather than competing with workspace navigation. */}
                <div className="flex shrink-0 flex-col gap-3 px-4 pt-4 sm:px-1">
                  <div className="min-w-0 flex-1">
                    <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <EditableRecordingTitle
                          recordingId={recording.id}
                          title={recording.title}
                          canEdit={canEdit}
                          displayTitle={visibleTitle}
                          className="text-xl font-semibold leading-tight tracking-[-0.02em] sm:text-2xl"
                          inputClassName="h-9 text-xl font-semibold sm:text-2xl"
                        />
                        <div className="mt-2 flex min-w-0 items-center gap-2">
                          <ClipsAvatar
                            email={recording.ownerEmail}
                            alt={recording.ownerEmail}
                            fallback={ownerInitial}
                            className="size-7 shrink-0"
                            fallbackClassName="bg-muted text-[10px] font-semibold text-muted-foreground"
                          />
                          <p className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-muted-foreground">
                            <bdi className="min-w-0 max-w-full truncate font-medium text-foreground">
                              {recording.ownerEmail}
                            </bdi>
                            <span aria-hidden="true">·</span>
                            <span>{recordedOn}</span>
                            {recording.visibility !== "private" ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{capitalize(recording.visibility)}</span>
                              </>
                            ) : null}
                          </p>
                        </div>
                        {isRequestedMotionCapture ? (
                          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/40 px-2 py-1 font-medium text-foreground">
                              <IconBolt
                                className="size-3.5"
                                aria-hidden="true"
                              />
                              {t("recordingPage.motionCaptureRequested")}
                            </span>
                            <span>
                              {observedFrameRate !== null
                                ? t("recordingPage.captureRateMeasured", {
                                    fps: observedFrameRate.toFixed(1),
                                  })
                                : trackReportedFrameRate !== null
                                  ? t("recordingPage.captureTrackReported", {
                                      fps: trackReportedFrameRate.toFixed(1),
                                    })
                                  : t("recordingPage.captureRateUnverified")}
                            </span>
                          </div>
                        ) : null}
                        {titleGenerationPaused ? (
                          <BuilderCreditsTitleNotice className="mt-2" />
                        ) : null}
                      </div>
                      {recordingActions}
                    </div>
                    {/* G9 — "From meeting" badge surfaced when this recording is
                      attached to a meeting (server fix 6 attaches `meeting`). */}
                    {meetingsLabEnabled && playerDataQ.data?.meeting ? (
                      <NavLink
                        to={`/meetings/${playerDataQ.data.meeting.id}`}
                        className="mb-2 inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-accent/50 px-2 py-1 text-[11px] text-foreground transition-colors hover:bg-accent"
                      >
                        <IconCalendar className="h-3 w-3" />
                        <span className="text-muted-foreground">
                          {t("recordingPage.fromMeeting")}
                        </span>
                        <span className="font-medium truncate max-w-[240px]">
                          {playerDataQ.data.meeting.title ||
                            t("recordingPage.untitled")}
                        </span>
                      </NavLink>
                    ) : null}
                    {recording.description ? (
                      <div className="mt-2 rounded-lg bg-muted/50 px-3 py-2.5 text-sm leading-5">
                        <p
                          className={cn(
                            "max-w-4xl whitespace-pre-wrap break-words text-foreground/85",
                            !descriptionExpanded && "line-clamp-2",
                          )}
                        >
                          {recording.description}
                        </p>
                        {recording.description.length > 180 ? (
                          <Button
                            type="button"
                            variant="link"
                            size="sm"
                            className="mt-1 h-auto p-0 text-xs font-medium text-foreground"
                            onClick={() =>
                              setDescriptionExpanded((expanded) => !expanded)
                            }
                          >
                            {descriptionExpanded
                              ? t("settings.collapse")
                              : t("shareDialog.more")}
                          </Button>
                        ) : null}
                      </div>
                    ) : null}
                    {isImage ? null : (
                      <ChapterList
                        key={recording.id}
                        recordingId={recording.id}
                        chapters={chapters}
                        mediaUpdatedAt={recording.mediaUpdatedAt ?? ""}
                        updatedAt={recording.updatedAt ?? ""}
                        editsJson={recording.editsJson}
                        durationMs={recording.durationMs}
                        canEdit={canEdit}
                        editRequest={chapterEditRequest}
                        hideAddButton
                        onReturnFocus={() =>
                          recordingOptionsRef.current?.focus()
                        }
                        onSeek={(ms) => playerRef.current?.seek(ms)}
                      />
                    )}
                    <RecordingTagsBar
                      recordingId={recording.id}
                      tags={playerDataQ.data?.tags ?? []}
                      canEdit={canEdit}
                      editRequest={tagEditRequest}
                      onReturnFocus={() => recordingOptionsRef.current?.focus()}
                    />
                  </div>
                </div>

                {isCompactLayout ? (
                  <RecordingSidePanel
                    id="clip-activity-panel"
                    className="mt-2 lg:hidden"
                    tabs={renderPanelTabs()}
                  >
                    <div
                      id="clip-recording-side-panel-content"
                      className="contents"
                    >
                      {renderSidePanel(true)}
                    </div>
                  </RecordingSidePanel>
                ) : null}
              </div>
            )}
          </div>
        </div>

        {/* Side panel */}
        {!editing && !isCompactLayout && panel ? (
          <RecordingSidePanel
            className={cn(
              "hidden lg:col-start-2 lg:row-start-1 lg:flex lg:w-[360px] xl:w-[420px] 2xl:w-[440px]",
              sidePanelCollapsed &&
                "lg:me-0 lg:h-10 lg:w-10 lg:border-0 lg:bg-transparent lg:shadow-none xl:w-10 2xl:w-10",
            )}
            tabs={renderPanelTabs()}
          >
            <div
              id="clip-recording-side-panel-content"
              className={cn("contents", sidePanelCollapsed && "lg:hidden")}
            >
              {renderSidePanel()}
            </div>
          </RecordingSidePanel>
        ) : null}
      </Tabs>
      {regenerateTranscriptDialog}
    </>
  );

  return viewer;
}

// The redirect runs only from here so the page can't send the visitor to the
// share page while painting anything but the skeleton; a redirect and a
// skeleton read from different checks is how a signed-out private Clip
// flashed "Something went wrong".
export function RecordingShareRedirect({ to }: { to: string }) {
  const navigate = useNavigate();
  useEffect(() => {
    void navigate(to, { replace: true });
  }, [navigate, to]);
  return <RecordingWorkspaceSkeleton />;
}

function RecordingWorkspaceSkeleton() {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader>
        <Skeleton className="h-4 w-56 max-w-[60vw]" />
      </PageHeader>
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
          <Skeleton className="aspect-video w-full rounded-2xl" />
          <Skeleton className="h-7 w-72 max-w-full" />
          <Skeleton className="h-16 w-full rounded-lg" />
        </div>
        <Skeleton className="hidden min-h-0 rounded-xl lg:block" />
      </div>
    </div>
  );
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function sanitizeFilename(name: string): string {
  return (
    name
      .trim()
      .replace(/[^\w.-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "clip"
  );
}

function BuilderCreditsTitleNotice({ className }: { className?: string }) {
  const t = useT();
  return (
    <div
      className={cn(
        "inline-flex max-w-full items-center gap-2 rounded-md border border-amber-300/70 bg-amber-50/80 px-2 py-1 text-[11px] leading-4 text-amber-950 shadow-sm dark:border-amber-400/30 dark:bg-amber-950/25 dark:text-amber-100",
        className,
      )}
    >
      <IconBolt className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-200" />
      <span className="min-w-0 truncate">
        {t("builderCredits.titleDescription")}
      </span>
      <a
        href={BUILDER_CREDITS_UPGRADE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex shrink-0 items-center gap-1 font-medium underline-offset-2 hover:underline"
      >
        {t("builderCredits.upgrade")}
        <IconExternalLink className="h-3 w-3" />
      </a>
    </div>
  );
}
