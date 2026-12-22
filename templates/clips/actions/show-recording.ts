import { defineAction, embedApp } from "@agent-native/core";
import { buildDeepLink } from "@agent-native/core/server";
import { ForbiddenError, resolveAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import {
  isRecordingExpiredForViewer,
  isRecordingTrashedForViewer,
} from "../server/lib/recording-page-access.js";

function withStartTime(path: string, startMs: number | undefined): string {
  return startMs ? `${path}?t=${startMs / 1000}` : path;
}

export default defineAction({
  description:
    "Show the user one recording as a player in the chat, without the rest of Clips. Call it when they ask to see, watch or play a clip; get-recording-player-data, search-recordings and list-recordings only read and show nothing. Pass startMs to start at a moment, such as a transcript segment or comment timestamp.",
  schema: z.object({
    recordingId: z.string().describe("Recording ID"),
    startMs: z.coerce
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Where playback starts, in milliseconds"),
  }),
  outputSchema: z.object({
    recordingId: z.string(),
    title: z.string().nullable(),
    path: z.string(),
  }),
  readOnly: true,
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: true,
    destructiveHint: false,
    openWorldHint: false,
  },
  mcpApp: {
    compactCatalog: true,
    resource: embedApp({
      title: "Clip",
      description: "Play this recording in the chat.",
      iframeTitle: "Agent-Native Clips",
      openLabel: "Open clip",
      height: 480,
      display: "inline",
    }),
  },
  http: { method: "GET" },
  run: async (args) => {
    const access = await resolveAccess("recording", args.recordingId);
    if (!access) {
      throw new ForbiddenError(`No access to recording ${args.recordingId}`);
    }
    const rec = access.resource as {
      title?: string | null;
      trashedAt?: string | null;
      expiresAt?: string | null;
    };
    const viewerIsOwner = access.role === "owner";
    if (
      isRecordingTrashedForViewer({ trashedAt: rec.trashedAt, viewerIsOwner })
    ) {
      throw new ForbiddenError(`No access to recording ${args.recordingId}`);
    }
    if (
      isRecordingExpiredForViewer({ expiresAt: rec.expiresAt, viewerIsOwner })
    ) {
      throw new ForbiddenError("Recording has expired");
    }
    return {
      recordingId: args.recordingId,
      title: rec.title ?? null,
      path: withStartTime(
        `/player/${encodeURIComponent(args.recordingId)}`,
        args.startMs,
      ),
    };
  },
  link: ({ args }) => ({
    url: buildDeepLink({
      app: "clips",
      view: "recording",
      params: { recordingId: args.recordingId },
      to: withStartTime(
        `/r/${encodeURIComponent(args.recordingId)}`,
        args.startMs,
      ),
    }),
    label: "Open clip in Clips",
    view: "recording",
  }),
});
