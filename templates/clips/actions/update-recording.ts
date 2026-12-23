import { randomUUID } from "node:crypto";

import {
  defineAction,
  fail,
  isOutsideAgentCall,
} from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import { assertAccess, resolveAccess } from "@agent-native/core/sharing";
import { and, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";
import { isRecordingExpiredForViewer } from "../server/lib/recording-page-access.js";
import { assertRecordingNotExpired } from "../server/lib/recording-read-access.js";
import { nanoid, stringifySpaceIds } from "../server/lib/recordings.js";
import { encryptSharePassword } from "../server/lib/share-password.js";
import {
  EXPECTED_CHAPTERS_REQUIRED,
  EXPECTED_MEDIA_VERSION_REQUIRED,
} from "../shared/stored-chapters.js";
import {
  ChapterInputSchema,
  StoredChapterSchema,
  nextUpdatedAt,
  parseList,
  saveChapters,
} from "./lib/save-chapters.js";
import { transcriptUnchanged } from "./lib/transcript-text.js";

const cliBoolean = z
  .union([z.boolean(), z.enum(["true", "false"])])
  .transform((value) => value === true || value === "true");

export default defineAction({
  description:
    "Partially update a recording's metadata and flags. All fields are optional — only the ones you pass get updated. Tags replace the existing tag set when provided. chaptersJson requires expectedChapters and expectedMediaUpdatedAt from get-recording-player-data.",
  schema: z.object({
    id: z.string().describe("Recording ID"),
    title: z.string().optional(),
    expectedTranscriptRevision: z
      .union([z.literal("absent"), z.string().regex(/^[a-f0-9]{32}$/)])
      .optional(),
    automaticMetadata: cliBoolean.optional(),
    description: z.string().optional(),
    folderId: z.string().nullish(),
    spaceIds: z.array(z.string()).optional(),
    tags: z.array(z.string()).optional(),
    enableComments: z.union([z.boolean(), cliBoolean]).optional(),
    enableReactions: z.union([z.boolean(), cliBoolean]).optional(),
    enableDownloads: z.union([z.boolean(), cliBoolean]).optional(),
    defaultSpeed: z.string().optional(),
    animatedThumbnailEnabled: z.union([z.boolean(), cliBoolean]).optional(),
    password: z
      .string()
      .nullish()
      .describe(
        "Share password for public recordings. Stored passwords are inactive for private and organization recordings and become active again if made public; pass null to remove.",
      ),
    expiresAt: z
      .union([z.literal(""), z.iso.datetime({ offset: true })])
      .transform((value) => (value ? new Date(value).toISOString() : null))
      .nullish(),
    chaptersJson: z
      .string()
      .optional()
      .describe(
        "JSON array of {startMs,title}. Needs expectedChapters; set-chapters is the usual way to change chapters.",
      ),
    expectedChapters: z
      .union([z.string(), z.array(StoredChapterSchema)])
      .optional()
      .describe(
        "Required with chaptersJson: the chapters this edit started from. If the stored chapters differ, nothing is written and the call fails with errorCode chapters_changed.",
      ),
    expectedMediaUpdatedAt: z
      .string()
      .optional()
      .describe(
        "Required with chaptersJson: mediaUpdatedAt from the get-recording-player-data response used to create these times.",
      ),
  }),
  needsApproval: async (args, ctx) => {
    if (!isOutsideAgentCall(ctx)) return false;
    if (args.spaceIds !== undefined) return true;
    if (args.password !== undefined && !args.password?.trim()) return true;
    if (args.expiresAt === null) return true;
    if (
      args.password === undefined &&
      args.expiresAt === undefined &&
      args.enableComments !== true &&
      args.enableDownloads !== true
    ) {
      return false;
    }
    const access = await resolveAccess("recording", args.id);
    if (!access) return false;
    const stored = access.resource;
    if (args.enableComments === true && !stored.enableComments) return true;
    if (args.enableDownloads === true && !stored.enableDownloads) return true;
    if (args.password !== undefined && stored.password) return true;
    return (
      typeof args.expiresAt === "string" &&
      Boolean(stored.expiresAt) &&
      Date.parse(args.expiresAt) > Date.parse(stored.expiresAt)
    );
  },
  mcpTool: "search",
  run: async (args) => {
    const access = assertRecordingNotExpired(
      await assertAccess("recording", args.id, "editor"),
    );

    const db = getDb();

    const [existing] = await db
      .select()
      .from(schema.recordings)
      .where(eq(schema.recordings.id, args.id));
    if (!existing) throw new Error(`Recording not found: ${args.id}`);
    const expected = args.expectedTranscriptRevision;
    if (args.automaticMetadata && !expected) {
      fail("Automatic metadata requires the original transcript revision.", {
        errorCode: "missing_transcript_revision",
        statusCode: 400,
      });
    }
    if (
      expected &&
      (args.chaptersJson !== undefined ||
        (args.title === undefined && args.description === undefined))
    ) {
      fail(
        "Apply generated titles and descriptions separately from chapters.",
        { errorCode: "invalid_metadata_update", statusCode: 400 },
      );
    }
    let revision = existing.updatedAt;

    // Chapters first: a refused chapter save writes nothing else either. If
    // a later write fails, a retry finds the chapters already saved.
    if (typeof args.chaptersJson === "string") {
      if (args.expectedChapters === undefined) {
        fail(
          "chaptersJson needs expectedChapters, the chapters this edit started from, so it can't replace chapters changed elsewhere.",
          { errorCode: EXPECTED_CHAPTERS_REQUIRED, statusCode: 400 },
        );
      }
      if (args.expectedMediaUpdatedAt === undefined) {
        fail(
          "chaptersJson needs expectedMediaUpdatedAt from get-recording-player-data so it cannot replace chapters based on an older media timeline.",
          { errorCode: EXPECTED_MEDIA_VERSION_REQUIRED, statusCode: 400 },
        );
      }
      const saved = await saveChapters({
        recordingId: args.id,
        chapters: parseList(
          args.chaptersJson,
          "chaptersJson",
          ChapterInputSchema,
          "invalid_chapters",
        ),
        expectedChapters: parseList(
          args.expectedChapters,
          "expectedChapters",
          StoredChapterSchema,
          "invalid_chapters",
        ),
        expectedVersion: null,
        expectedCuts: null,
        expectedMediaUpdatedAt: args.expectedMediaUpdatedAt,
      });
      revision = saved.updatedAt;
    }

    const patch: Record<string, unknown> = {
      updatedAt: nextUpdatedAt(revision),
    };

    if (typeof args.title === "string") {
      patch.title = args.title.trim();
      patch.titleSource = args.automaticMetadata ? "ai" : "manual";
    }
    if (typeof args.description === "string")
      patch.description = args.description;
    if (args.folderId !== undefined) patch.folderId = args.folderId ?? null;
    if (args.spaceIds) patch.spaceIds = stringifySpaceIds(args.spaceIds);
    if (typeof args.enableComments === "boolean")
      patch.enableComments = args.enableComments;
    if (typeof args.enableReactions === "boolean")
      patch.enableReactions = args.enableReactions;
    if (typeof args.enableDownloads === "boolean")
      patch.enableDownloads = args.enableDownloads;
    if (typeof args.defaultSpeed === "string")
      patch.defaultSpeed = args.defaultSpeed;
    if (typeof args.animatedThumbnailEnabled === "boolean")
      patch.animatedThumbnailEnabled = args.animatedThumbnailEnabled;
    if (args.password !== undefined) {
      patch.password = encryptSharePassword(args.password);
      patch.sharePasswordVersion = randomUUID();
    }
    if (args.expiresAt !== undefined) patch.expiresAt = args.expiresAt ?? null;

    const update = db.update(schema.recordings).set(patch);
    if (expected) {
      const rows = await update
        .where(
          and(
            eq(schema.recordings.id, args.id),
            transcriptUnchanged(
              args.id,
              expected === "absent" ? null : expected,
            ),
            args.automaticMetadata && args.title !== undefined
              ? ne(schema.recordings.titleSource, "manual")
              : undefined,
            args.automaticMetadata && args.description !== undefined
              ? sql`trim(${schema.recordings.description}) = ''`
              : undefined,
          ),
        )
        .returning({ id: schema.recordings.id });
      if (!rows.length) {
        fail(
          "The recording changed during generation. Read it again before retrying.",
          { errorCode: "recording_changed", statusCode: 409 },
        );
      }
    } else {
      await update.where(eq(schema.recordings.id, args.id));
    }

    if (args.tags) {
      await db
        .delete(schema.recordingTags)
        .where(eq(schema.recordingTags.recordingId, args.id));
      for (const tag of args.tags) {
        const clean = tag.trim();
        if (!clean) continue;
        await db.insert(schema.recordingTags).values({
          id: nanoid(),
          recordingId: args.id,
          organizationId: existing.organizationId,
          tag: clean,
        });
      }
    }

    await writeAppState("refresh-signal", { ts: Date.now() });

    const updatedRows = await db
      .select()
      .from(schema.recordings)
      .where(eq(schema.recordings.id, args.id));

    console.log(`Updated recording ${args.id}`);
    const updated = updatedRows.values().next().value;
    if (
      updated &&
      isRecordingExpiredForViewer({
        expiresAt: updated.expiresAt,
        viewerIsOwner: access.role === "owner",
      })
    ) {
      return { id: args.id, recording: null, reason: "unavailable" as const };
    }
    if (!updated) return { id: args.id, recording: updated };
    const { password, sharePasswordVersion, ...recording } = updated;
    return {
      id: args.id,
      recording: { ...recording, hasPassword: Boolean(password) },
    };
  },
});
