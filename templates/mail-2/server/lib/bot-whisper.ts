import { fail } from "@agent-native/core/action";
import {
  getRequestRunContext,
  getRequestUserEmail,
} from "@agent-native/core/server";
import { readMods } from "@agent-native/toolkit/app/house/mods-server";
import { and, desc, eq, isNull } from "drizzle-orm";
import type { z } from "zod";

import {
  botWhisperScopeSchema,
  botWhisperThreadSchema,
  DEFAULT_WHISPER_BOTS,
} from "../../shared/bot-whisper.js";
import { getDb } from "../db/index.js";
import { mailBotWhispers } from "../db/schema.js";
import {
  BOT_WHISPER_SETTING,
  MAX_CUSTOM_WHISPER_BOTS,
  parseBotWhisperSettings,
  readBotWhisperSettings,
} from "./bot-whisper-settings.js";
import { ensureMail2Database } from "./mail2-database.js";

export {
  BOT_WHISPER_SETTING,
  MAX_CUSTOM_WHISPER_BOTS,
  parseBotWhisperSettings,
  readBotWhisperSettings,
};

export function whisperOwner() {
  const email = getRequestUserEmail()?.trim().toLowerCase();
  if (!email)
    fail("Sign in to use Private Bot Whisper.", {
      errorCode: "unauthenticated",
      statusCode: 401,
    });
  return email;
}

export function whisperNotFound(): never {
  fail("Private whisper unavailable.", {
    errorCode: "not_found",
    statusCode: 404,
  });
}

export async function requireBotWhisper() {
  const ownerEmail = whisperOwner();
  const settings = await readBotWhisperSettings(ownerEmail);
  if (!settings.enabled || !(await readMods("mail-2", ownerEmail)))
    whisperNotFound();
  return { ownerEmail, bots: [...DEFAULT_WHISPER_BOTS, ...settings.bots] };
}

type WhisperThread = z.infer<typeof botWhisperThreadSchema>;

function threadFilter(ownerEmail: string, thread: WhisperThread) {
  return and(
    eq(mailBotWhispers.ownerEmail, ownerEmail),
    eq(mailBotWhispers.accountEmail, thread.accountEmail),
    eq(mailBotWhispers.threadId, thread.threadId),
  );
}

function publicWhisper(row: typeof mailBotWhispers.$inferSelect) {
  return {
    id: row.id,
    bot: { name: row.botName, handle: row.botHandle },
    prompt: row.prompt,
    reply: row.reply,
  };
}

export async function listBotWhispers(
  ownerEmail: string,
  thread: WhisperThread,
) {
  await ensureMail2Database();
  const rows = await getDb()
    .select()
    .from(mailBotWhispers)
    .where(threadFilter(ownerEmail, thread))
    .orderBy(desc(mailBotWhispers.createdAt), desc(mailBotWhispers.id))
    .limit(100);
  return rows.reverse().map(publicWhisper);
}

export async function createBotWhisper(
  row: typeof mailBotWhispers.$inferInsert,
) {
  await ensureMail2Database();
  const [saved] = await getDb().insert(mailBotWhispers).values(row).returning();
  if (!saved)
    fail("Private whisper could not be saved.", {
      errorCode: "whisper_write_failed",
      statusCode: 500,
    });
  return publicWhisper(saved);
}

export async function dismissBotWhisper(
  ownerEmail: string,
  thread: WhisperThread,
  id: string,
) {
  await ensureMail2Database();
  const [deleted] = await getDb()
    .delete(mailBotWhispers)
    .where(and(threadFilter(ownerEmail, thread), eq(mailBotWhispers.id, id)))
    .returning({ id: mailBotWhispers.id });
  if (!deleted) whisperNotFound();
  return deleted;
}

export async function scopedBotWhisper() {
  const scope = botWhisperScopeSchema.safeParse(
    getRequestRunContext()?.actionScope,
  );
  if (!scope.success) whisperNotFound();
  const { ownerEmail } = await requireBotWhisper();
  await ensureMail2Database();
  const [row] = await getDb()
    .select()
    .from(mailBotWhispers)
    .where(
      and(
        eq(mailBotWhispers.id, scope.data.whisperId),
        eq(mailBotWhispers.ownerEmail, ownerEmail),
      ),
    )
    .limit(1);
  if (!row || row.reply !== null) whisperNotFound();
  return row;
}

export async function replyToBotWhisper(reply: string) {
  const whisper = await scopedBotWhisper();
  const [saved] = await getDb()
    .update(mailBotWhispers)
    .set({ reply })
    .where(
      and(
        threadFilter(whisper.ownerEmail, whisper),
        eq(mailBotWhispers.id, whisper.id),
        isNull(mailBotWhispers.reply),
      ),
    )
    .returning({ id: mailBotWhispers.id });
  if (!saved) whisperNotFound();
  return saved;
}
