import { useActionQuery, useSession } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { isMcpAppWidgetEmbed } from "@agent-native/core/client/mcp-app-host";
import { recordingEmbedProvider } from "@shared/embed-provider";
import { isImageRecording } from "@shared/recording-kind";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router";

import { ScreenshotStage } from "@/components/player/screenshot-stage";
import {
  VideoPlayer,
  type VideoPlayerHandle,
} from "@/components/player/video-player";
import { Skeleton } from "@/components/ui/skeleton";
import { useViewTracking } from "@/hooks/use-view-tracking";
import { withMediaVersion } from "@/lib/media-url";
import { parsePlaybackSpeed } from "@/lib/playback-speed";
import { primeRecordingPlayerDataFromBootstrap } from "@/lib/recording-player-bootstrap";
import { parseTimeParam, resolveStartMs } from "@/lib/time-param";

import { clipsSharePageTitle } from "../../shared/share-meta";

const PROCESSING_POLL_MS = 2000;

export default function PlayerPieceRoute() {
  const t = useT();
  const { recordingId } = useParams<{ recordingId: string }>();
  const [searchParams] = useSearchParams();
  const { search } = useLocation();
  const navigate = useNavigate();
  const playerRef = useRef<VideoPlayerHandle | null>(null);
  const queryClient = useQueryClient();
  const { isLoading: sessionLoading } = useSession();
  const startMs = useMemo(
    () => parseTimeParam(searchParams.get("t")),
    [searchParams],
  );

  useEffect(() => {
    if (!recordingId || isMcpAppWidgetEmbed()) return;
    void navigate(`/r/${encodeURIComponent(recordingId)}${search}`, {
      replace: true,
    });
  }, [navigate, recordingId, search]);

  primeRecordingPlayerDataFromBootstrap(queryClient, recordingId);

  const playerDataQ = useActionQuery(
    "get-recording-player-data",
    { recordingId: recordingId ?? "" },
    {
      enabled: !!recordingId,
      priority: "high",
      retry: false,
      refetchInterval: (q) => {
        const rec = q.state.data?.recording;
        if (!rec) return false;
        const recHasMedia = isImageRecording(rec)
          ? Boolean(rec.imageUrl || rec.thumbnailUrl)
          : Boolean(rec.videoUrl);
        return rec.status !== "ready" || !recHasMedia
          ? PROCESSING_POLL_MS
          : false;
      },
    },
  );

  const recording = playerDataQ.data?.recording;
  const role = playerDataQ.data?.role as string | undefined;
  const embedProvider = recordingEmbedProvider(recording);

  const recordingTitle = recording?.title;
  useEffect(() => {
    if (recordingTitle === undefined) return;
    const nextTitle = clipsSharePageTitle(recordingTitle);
    const previousTitle = document.title;
    document.title = nextTitle;
    return () => {
      if (document.title === nextTitle) document.title = previousTitle;
    };
  }, [recordingTitle]);

  const [trackedVideoEl, setTrackedVideoEl] = useState<HTMLVideoElement | null>(
    null,
  );
  const tracking = useViewTracking({
    recordingId: recordingId ?? "",
    videoEl: trackedVideoEl,
    durationMs: recording?.durationMs ?? 0,
    disabled: role === "owner",
    trackOpenWithoutVideo: embedProvider !== null,
  });

  if (!recording && (sessionLoading || playerDataQ.isLoading)) {
    return (
      // guard:allow-raw-color — the chat player uses the black media backdrop
      <div className="fixed inset-0 h-dvh w-dvw overflow-hidden bg-black">
        <div aria-busy="true" className="h-full w-full">
          <Skeleton className="h-full w-full" />
        </div>
      </div>
    );
  }

  if (!recording) {
    return (
      // guard:allow-raw-color — the chat player uses the black media backdrop
      <div className="fixed inset-0 flex h-dvh w-dvw items-center justify-center overflow-hidden bg-black text-white">
        <p className="text-sm">{t("embedRoute.unavailable")}</p>
      </div>
    );
  }

  if (isImageRecording(recording)) {
    return (
      // guard:allow-raw-color — the chat player matches the black player backdrop
      <div className="fixed inset-0 flex h-dvh w-dvw items-center justify-center overflow-hidden bg-black">
        <ScreenshotStage
          src={withMediaVersion(
            recording.imageUrl ?? recording.thumbnailUrl ?? "",
            recording.mediaUpdatedAt ?? null,
          )}
          alt={recording.title}
          width={recording.width}
          height={recording.height}
          className="max-h-full w-full"
        />
      </div>
    );
  }

  const ctas = playerDataQ.data?.ctas ?? [];

  return (
    // guard:allow-raw-color — the chat player uses the black media backdrop
    <div className="fixed inset-0 h-dvh w-dvw overflow-hidden bg-black">
      <VideoPlayer
        ref={playerRef}
        onVideoElementChange={setTrackedVideoEl}
        recordingId={recording.id}
        videoUrl={recording.videoUrl}
        mediaVersion={
          recording.mediaUpdatedAt ?? recording.videoSizeBytes ?? null
        }
        videoFormat={recording.videoFormat}
        embedProvider={embedProvider}
        durationMs={recording.durationMs}
        persistPlaybackPosition={false}
        editsJson={recording.editsJson}
        thumbnailUrl={recording.thumbnailUrl}
        defaultSpeed={parsePlaybackSpeed(recording.defaultSpeed) ?? 1.2}
        startMs={resolveStartMs(startMs, recording.durationMs)}
        comments={playerDataQ.data?.comments ?? []}
        chapters={playerDataQ.data?.chapters ?? []}
        transcriptSegments={playerDataQ.data?.transcript?.segments ?? []}
        cta={ctas[0] ?? null}
        onCtaClick={() => tracking.reportCtaClick()}
        alwaysShowControls={false}
        className="h-full w-full rounded-none"
      />
    </div>
  );
}
