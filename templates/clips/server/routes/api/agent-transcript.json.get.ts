import { getForwardedRequestOrigin } from "@agent-native/core/server";
import {
  defineEventHandler,
  getQuery,
  setResponseStatus,
  type H3Event,
} from "h3";

import {
  buildAgentApiUrls,
  CLIPS_WEBMCP_DISCOVERY,
  CLIPS_WEBMCP_MAX_TRANSCRIPT_SEGMENTS,
  getAgentClipReadiness,
  nextAgentTranscriptStartMs,
} from "../../../shared/agent-context.js";
import { isEmbedBackedRecording } from "../../../shared/embed-provider.js";
import { buildAgentEditedTimeline } from "../../lib/agent-edited-timeline.js";
import {
  applyAgentJsonHeaders,
  CLIPS_AGENT_ACCESS_PARAM,
  describeAgentAccessFailure,
  getServerAppBasePath,
  loadAgentTranscript,
  loadPublicAgentAccess,
  queryString,
  transcriptStatusInstructions,
} from "../../lib/public-agent-context.js";
import { playerCopy } from "../../lib/viewer-cuts.js";

type AgentTranscriptWindow = {
  startMs?: number;
  endMs?: number;
  startIndex?: number;
  maxSegments: number;
};

type AgentTranscriptSegment = {
  startMs: number;
  endMs: number;
};

function parseAgentTranscriptWindow(
  query: Record<string, unknown>,
): AgentTranscriptWindow | null {
  const parseMs = (key: "startMs" | "endMs") => {
    const raw = queryString(query[key]);
    if (!raw) return undefined;
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0) {
      throw new Error(`Transcript query ${key} must be a non-negative number`);
    }
    return Math.round(value);
  };

  const startMs = parseMs("startMs");
  const endMs = parseMs("endMs");
  const rawStartIndex = queryString(query.startIndex);
  const startIndex = rawStartIndex ? Number(rawStartIndex) : undefined;
  if (
    startIndex !== undefined &&
    (!Number.isSafeInteger(startIndex) || startIndex < 0)
  ) {
    throw new Error(
      "Transcript query startIndex must be a non-negative integer",
    );
  }
  const rawMaxSegments = queryString(query.maxSegments);
  const maxSegments = rawMaxSegments ? Number(rawMaxSegments) : undefined;
  if (
    maxSegments !== undefined &&
    (!Number.isInteger(maxSegments) ||
      maxSegments < 1 ||
      maxSegments > CLIPS_WEBMCP_MAX_TRANSCRIPT_SEGMENTS)
  ) {
    throw new Error(
      `Transcript query maxSegments must be an integer from 1 to ${CLIPS_WEBMCP_MAX_TRANSCRIPT_SEGMENTS}`,
    );
  }
  if (startMs !== undefined && endMs !== undefined && endMs < startMs) {
    throw new Error("Transcript query endMs must be greater than startMs");
  }

  const hasWindow =
    startMs !== undefined ||
    endMs !== undefined ||
    startIndex !== undefined ||
    maxSegments !== undefined;
  if (!hasWindow) return null;
  return {
    ...(startMs !== undefined ? { startMs } : {}),
    ...(endMs !== undefined ? { endMs } : {}),
    ...(startIndex !== undefined ? { startIndex } : {}),
    maxSegments: maxSegments ?? CLIPS_WEBMCP_MAX_TRANSCRIPT_SEGMENTS,
  };
}

function pageAgentTranscriptSegments(
  segments: AgentTranscriptSegment[],
  window: AgentTranscriptWindow,
) {
  const matchingSegments = segments
    .map((segment, segmentIndex) => ({ ...segment, segmentIndex }))
    .filter(
      ({ segmentIndex, ...segment }) =>
        (window.startIndex === undefined ||
          segmentIndex >= window.startIndex) &&
        (window.startMs === undefined || segment.endMs >= window.startMs) &&
        (window.endMs === undefined || segment.startMs <= window.endMs),
    );
  const page = matchingSegments.slice(0, window.maxSegments);
  const truncated = matchingSegments.length > page.length;
  const lastSegment = page[page.length - 1];
  return {
    segments: page,
    truncated,
    ...(truncated && lastSegment
      ? {
          nextStartIndex: Math.min(
            Number.MAX_SAFE_INTEGER,
            lastSegment.segmentIndex + 1,
          ),
          nextStartMs: nextAgentTranscriptStartMs(lastSegment.endMs),
        }
      : {}),
  };
}

export default defineEventHandler(async (event: H3Event) => {
  applyAgentJsonHeaders(event);

  const query = getQuery(event);
  const id = queryString(query.id);
  const accessResult = await loadPublicAgentAccess(event, id, {
    password: queryString(query.password),
    token: queryString(query[CLIPS_AGENT_ACCESS_PARAM]),
  });

  if (!accessResult.ok) {
    const failure = describeAgentAccessFailure(accessResult.failure);
    setResponseStatus(event, failure.status);
    return failure.body;
  }

  let transcriptWindow: AgentTranscriptWindow | null;
  try {
    transcriptWindow = parseAgentTranscriptWindow(query);
  } catch (error) {
    setResponseStatus(event, 400);
    return {
      error: error instanceof Error ? error.message : String(error),
    };
  }

  const recording = accessResult.access.recording;
  if (
    !accessResult.access.viewerIsOwner &&
    (
      await playerCopy(
        recording.id,
        recording.editsJson,
        false,
        recording.ownerEmail,
      )
    ).blocked
  ) {
    setResponseStatus(event, 409);
    return { error: "This clip is unavailable." };
  }
  const { transcript, agentSegments: sourceSegments } =
    await loadAgentTranscript(
      recording.id,
      recording.durationMs,
      recording.editsJson,
    );
  const timeline = buildAgentEditedTimeline(
    recording.editsJson,
    recording.durationMs,
  );
  const agentSegments = timeline.mapSegments(sourceSegments);
  const fullText = timeline.hasCuts
    ? agentSegments.map((segment) => segment.text).join(" ")
    : (transcript?.fullText ?? "");
  const api = buildAgentApiUrls(recording.id, {
    origin: getForwardedRequestOrigin(event),
    basePath: getServerAppBasePath(),
    token: accessResult.access.apiToken,
  });
  const isEmbedBacked = isEmbedBackedRecording(recording);
  const agentReadiness = getAgentClipReadiness(recording.status);
  const clipIsReady = agentReadiness.state === "ready";
  const transcriptPage = transcriptWindow
    ? pageAgentTranscriptSegments(agentSegments, transcriptWindow)
    : null;

  return {
    type: "agent-native.clip.transcript",
    webmcp: CLIPS_WEBMCP_DISCOVERY,
    recording: {
      id: recording.id,
      title: recording.title,
      durationMs: timeline.durationMs,
      status: recording.status,
      agentReadiness,
    },
    apis: {
      context: { method: "GET", url: api.contextUrl },
      transcript: { method: "GET", url: api.transcriptUrl },
      ...(!clipIsReady || isEmbedBacked
        ? {}
        : {
            frame: {
              method: "GET",
              urlTemplate: api.frameUrlTemplate,
            },
          }),
    },
    transcript: {
      status: transcript?.status ?? "missing",
      language: transcript?.language ?? null,
      failureReason: transcript?.failureReason ?? null,
      retryAfterSeconds: transcript?.status === "pending" ? 15 : null,
      ...(transcriptWindow
        ? {
            segments: transcriptPage?.segments ?? [],
            segmentCount: agentSegments.length,
            returnedSegmentCount: transcriptPage?.segments.length ?? 0,
            truncated: transcriptPage?.truncated ?? false,
            ...(transcriptPage?.nextStartIndex !== undefined
              ? { nextStartIndex: transcriptPage.nextStartIndex }
              : {}),
            ...(transcriptPage?.nextStartMs !== undefined
              ? { nextStartMs: transcriptPage.nextStartMs }
              : {}),
          }
        : {
            fullText,
            segments: agentSegments,
            segmentCount: agentSegments.length,
          }),
    },
    instructions: [
      "Use this HTTP transcript endpoint directly; it works without a browser and is the complete transcript path. If this clip page is already open in a WebMCP-capable browser, its page-local tools provide bounded access only; a WebMCP transcript result may omit fullText or be truncated, so follow sourceUrl for the complete transcript.",
      ...(agentReadiness.instruction ? [agentReadiness.instruction] : []),
      ...transcriptStatusInstructions(transcript),
    ],
  };
});
