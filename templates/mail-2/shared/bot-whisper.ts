import { z } from "zod";

const botHandlePattern = /^[a-z][a-z0-9_-]{0,31}$/i;

export const botHandleSchema = z
  .string()
  .trim()
  .regex(botHandlePattern)
  .transform((handle) => handle.toLowerCase());

export const whisperBotSchema = z.object({
  name: z.string().trim().min(1).max(60),
  handle: botHandleSchema,
});

export type WhisperBot = z.infer<typeof whisperBotSchema>;

export const DEFAULT_WHISPER_BOTS: readonly WhisperBot[] = [
  { name: "Stevie", handle: "stevie" },
  { name: "Bot", handle: "bot" },
];

export function parseBotWhisper(text: string) {
  const match = /^@([^\s]+)\s+([\s\S]+)$/.exec(text.trim());
  if (!match) return null;
  const handle = botHandleSchema.safeParse(match[1]);
  const prompt = match[2]?.trim();
  return handle.success && prompt ? { handle: handle.data, prompt } : null;
}

export function parseBotEmailAlias(address: string): string | null {
  const match = /^[^\s@+]+\+([^\s@+]+)@[^\s@+]+\.[^\s@+.]+$/.exec(
    address.trim(),
  );
  if (!match) return null;
  const result = botHandleSchema.safeParse(match[1]);
  return result.success ? result.data : null;
}

export function insertWhisperDraft(current: string, reply: string): string {
  const draft = reply.replace(/\r\n?/g, "\n").trim();
  if (!draft) return current;
  return current.trimEnd() ? `${current.trimEnd()}\n\n${draft}` : draft;
}

export function whisperConversationId(threadId: string): string | null {
  if (threadId.startsWith("draft:new:")) return null;
  return threadId.replace(/^draft:thread:/, "");
}

export const botWhisperThreadSchema = z.object({
  accountEmail: z
    .string()
    .email()
    .transform((email) => email.toLowerCase()),
  threadId: z.string().min(1).max(256),
});

export const botWhisperScopeSchema = z
  .object({
    kind: z.literal("mail-bot-whisper"),
    whisperId: z.string().uuid(),
  })
  .strict();

export type BotWhisperScope = z.infer<typeof botWhisperScopeSchema>;

export const botWhisperSchema = z.object({
  id: z.string().uuid(),
  bot: whisperBotSchema,
  prompt: z.string(),
  reply: z.string().nullable(),
});

export type BotWhisper = z.infer<typeof botWhisperSchema>;
