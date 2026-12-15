import { loadAwarenessRows } from "@agent-native/core/collab";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";

import { getDb, schema } from "../server/db/index.js";

export const DEFAULT_SPOTLIGHT_COUNTDOWN_SECONDS = 3;
export const MAX_SPOTLIGHT_COUNTDOWN_SECONDS = 10;
export const SPOTLIGHT_MAX_DURATION_MS = 30 * 60 * 1000;
export const SPOTLIGHT_TAKEOVER_TTL_MS = 10_000;

const AGENT_EMAIL = "agent@system";
const MAX_FILES = 200;

export const spotlightResponseSchema = z.enum([
  "pending",
  "accepted",
  "denied",
]);
export type SpotlightResponse = z.infer<typeof spotlightResponseSchema>;

export const spotlightSchema = z.object({
  designId: z.string(),
  spotlighterEmail: z.string(),
  spotlighterName: z.string(),
  startedAt: z.string(),
  countdownSeconds: z.number(),
  expiresAt: z.string(),
  phase: z.enum(["countdown", "live"]),
  secondsRemaining: z.number(),
  isMine: z.boolean(),
  myResponse: spotlightResponseSchema,
  progress: z.object({ accepted: z.number(), total: z.number() }).nullable(),
  takeover: z
    .object({
      requesterEmail: z.string(),
      requesterName: z.string(),
      secondsRemaining: z.number(),
    })
    .nullable(),
  takeoverRequestedByMe: z.boolean(),
});
export type SpotlightView = z.infer<typeof spotlightSchema>;

export interface SpotlightRow {
  designId: string;
  spotlighterEmail: string;
  spotlighterName: string;
  startedAt: string;
  countdownSeconds: number;
  expiresAt: string;
}

export interface TakeoverRow {
  designId: string;
  requesterEmail: string;
  requesterName: string;
  requestedAt: string;
}

export interface SpotlightContext {
  responses: ReadonlyMap<string, "accepted" | "denied">;
  presentEmails: readonly string[] | null;
  takeovers: readonly TakeoverRow[];
}

export function firstOf<T>(items: readonly T[]): T | undefined {
  return items[0];
}

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export function spotlightExpiry(startedAt: Date): string {
  return new Date(
    startedAt.getTime() + SPOTLIGHT_MAX_DURATION_MS,
  ).toISOString();
}

export function liveTakeovers(
  takeovers: readonly TakeoverRow[],
  now: Date,
): TakeoverRow[] {
  return takeovers
    .filter(
      (row) =>
        Date.parse(row.requestedAt) + SPOTLIGHT_TAKEOVER_TTL_MS > now.getTime(),
    )
    .sort((a, b) => Date.parse(a.requestedAt) - Date.parse(b.requestedAt));
}

export function describeSpotlight(
  row: SpotlightRow,
  viewerEmail: string,
  now: Date,
  context: SpotlightContext,
): SpotlightView | null {
  const nowMs = now.getTime();
  if (Date.parse(row.expiresAt) <= nowMs) return null;
  const me = normalizeEmail(viewerEmail);
  const spotlighter = normalizeEmail(row.spotlighterEmail);
  const isMine = me === spotlighter;
  const remainingMs =
    Date.parse(row.startedAt) + row.countdownSeconds * 1000 - nowMs;

  let progress: SpotlightView["progress"] = null;
  if (isMine && context.presentEmails) {
    const everyone = new Set(context.presentEmails.map(normalizeEmail));
    for (const email of context.responses.keys()) everyone.add(email);
    everyone.delete(spotlighter);
    progress = {
      accepted: [...everyone].filter(
        (email) => context.responses.get(email) === "accepted",
      ).length,
      total: everyone.size,
    };
  }

  const waiting = liveTakeovers(context.takeovers, now);
  const first = firstOf(waiting);
  const mine = waiting.some((row) => normalizeEmail(row.requesterEmail) === me);
  return {
    designId: row.designId,
    spotlighterEmail: row.spotlighterEmail,
    spotlighterName: row.spotlighterName,
    startedAt: row.startedAt,
    countdownSeconds: row.countdownSeconds,
    expiresAt: row.expiresAt,
    phase: remainingMs > 0 ? "countdown" : "live",
    secondsRemaining: Math.max(0, Math.ceil(remainingMs / 1000)),
    isMine,
    myResponse: isMine ? "accepted" : (context.responses.get(me) ?? "pending"),
    progress,
    takeover:
      isMine && first
        ? {
            requesterEmail: first.requesterEmail,
            requesterName: first.requesterName,
            secondsRemaining: Math.max(
              0,
              Math.ceil(
                (Date.parse(first.requestedAt) +
                  SPOTLIGHT_TAKEOVER_TTL_MS -
                  nowMs) /
                  1000,
              ),
            ),
          }
        : null,
    takeoverRequestedByMe: mine,
  };
}

type AwarenessEmail =
  | { kind: "email"; email: string }
  | { kind: "none" }
  | { kind: "unreadable"; error: unknown };

function parseAwarenessEmail(state: string): AwarenessEmail {
  let parsed: { user?: { email?: unknown } };
  try {
    parsed = JSON.parse(state) as typeof parsed;
  } catch (error) {
    return { kind: "unreadable", error };
  }
  const email = parsed.user?.email;
  if (typeof email !== "string" || !email || email === AGENT_EMAIL) {
    return { kind: "none" };
  }
  return { kind: "email", email: normalizeEmail(email) };
}

export async function loadPresentEmails(designId: string): Promise<string[]> {
  const files = await getDb()
    .select({ id: schema.designFiles.id })
    .from(schema.designFiles)
    .where(eq(schema.designFiles.designId, designId))
    .limit(MAX_FILES);
  const rows = await Promise.all(files.map((f) => loadAwarenessRows(f.id)));
  const emails = new Set<string>();
  for (const fileRows of rows) {
    for (const row of fileRows) {
      if (row.cleared) continue;
      const parsed = parseAwarenessEmail(row.state);
      if (parsed.kind === "email") emails.add(parsed.email);
      else if (parsed.kind === "unreadable") {
        console.warn(
          "[design-spotlight] skipping unreadable awareness row",
          parsed.error,
        );
      }
    }
  }
  return [...emails];
}

export async function loadSpotlightRow(
  designId: string,
): Promise<SpotlightRow | null> {
  const rows = await getDb()
    .select()
    .from(schema.designSpotlights)
    .where(eq(schema.designSpotlights.designId, designId))
    .limit(1);
  return firstOf(rows) ?? null;
}

export async function readSpotlight(
  designId: string,
  viewerEmail: string,
  now: Date,
): Promise<SpotlightView | null> {
  const row = await loadSpotlightRow(designId);
  if (!row || Date.parse(row.expiresAt) <= now.getTime()) return null;
  const db = getDb();
  const isMine =
    normalizeEmail(row.spotlighterEmail) === normalizeEmail(viewerEmail);
  const [responseRows, takeovers, presentEmails] = await Promise.all([
    db
      .select()
      .from(schema.designSpotlightResponses)
      .where(
        and(
          eq(schema.designSpotlightResponses.designId, designId),
          eq(schema.designSpotlightResponses.spotlightStartedAt, row.startedAt),
        ),
      ),
    db
      .select()
      .from(schema.designSpotlightTakeovers)
      .where(eq(schema.designSpotlightTakeovers.designId, designId))
      .orderBy(asc(schema.designSpotlightTakeovers.requestedAt)),
    isMine ? loadPresentEmails(designId) : Promise.resolve(null),
  ]);
  const responses = new Map<string, "accepted" | "denied">();
  for (const r of responseRows) {
    if (r.response === "accepted" || r.response === "denied") {
      responses.set(normalizeEmail(r.viewerEmail), r.response);
    }
  }
  return describeSpotlight(row, viewerEmail, now, {
    responses,
    presentEmails,
    takeovers,
  });
}

export async function clearSpotlight(designId: string): Promise<void> {
  const db = getDb();
  await db
    .delete(schema.designSpotlightResponses)
    .where(eq(schema.designSpotlightResponses.designId, designId));
  await db
    .delete(schema.designSpotlightTakeovers)
    .where(eq(schema.designSpotlightTakeovers.designId, designId));
  await db
    .delete(schema.designSpotlights)
    .where(eq(schema.designSpotlights.designId, designId));
}

export const spotlightChangeResource = (designId: string) => ({
  resourceType: "design" as const,
  resourceId: designId,
});
