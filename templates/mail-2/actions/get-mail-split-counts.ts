import { defineAction, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";
import { z } from "zod";

import { readMailAutoLabelSettings } from "../server/lib/mail-auto-label-settings.js";
import { countMirrorRoutedSplits } from "../server/lib/mail-mirror-routed-page.js";
import {
  isMirrorComplete,
  readSyncedAccountRow,
} from "../server/lib/mail-paused-cache.js";
import {
  mailSplitAccountEmailSchema,
  readMailSplitSettings,
} from "../server/lib/mail-split-settings.js";
import { ensureMail2Database } from "../server/lib/mail2-database.js";

type CountResult = Awaited<ReturnType<typeof countMirrorRoutedSplits>>;

const COUNT_CACHE_TTL_MS = 60_000;
const COUNT_CACHE_MAX = 64;
const countCache = new Map<
  string,
  { at: number; result: Promise<CountResult> }
>();

function cachedCount(
  key: string,
  compute: () => Promise<CountResult>,
): Promise<CountResult> {
  const now = Date.now();
  const hit = countCache.get(key);
  if (hit && now - hit.at < COUNT_CACHE_TTL_MS) return hit.result;
  const result = compute();
  countCache.set(key, { at: now, result });
  if (countCache.size > COUNT_CACHE_MAX) {
    const oldest = countCache.keys().next().value;
    if (oldest !== undefined) countCache.delete(oldest);
  }
  result.then(
    (value) => {
      if (value === null && countCache.get(key)?.result === result)
        countCache.delete(key);
    },
    () => {
      if (countCache.get(key)?.result === result) countCache.delete(key);
    },
  );
  return result;
}

export function resetMailSplitCountCache(): void {
  countCache.clear();
}

export default defineAction({
  description:
    "Read the thread count of every configured custom split (GitHub, AI, label splits) from the synced mailbox, so a split tab shows a badge even when this browser has not cached its threads. `status: unavailable` means no count could be computed; it is never zero.",
  schema: z.object({ accountEmail: mailSplitAccountEmailSchema }).strict(),
  outputSchema: z.object({
    status: z.enum(["ok", "unavailable"]),
    splits: z.array(
      z.object({
        id: z.string(),
        total: z.number(),
        unread: z.number(),
        complete: z.boolean(),
        hasMore: z.boolean(),
        capped: z.boolean().optional(),
      }),
    ),
  }),
  http: { method: "GET" },
  readOnly: true,
  agentTool: false,
  mcpTool: false,
  uiOnly: true,
  persistInBrowser: false,
  persistInChatHistory: false,
  run: async ({ accountEmail }) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to read split counts.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    await ensureMail2Database();
    const normalized = accountEmail.trim().toLowerCase();
    const [settings, autoLabelSettings, row] = await Promise.all([
      readMailSplitSettings(ownerEmail, normalized),
      readMailAutoLabelSettings(ownerEmail, normalized),
      readSyncedAccountRow(ownerEmail, normalized),
    ]);
    if (!row) return { status: "unavailable" as const, splits: [] };
    const autoLabels = autoLabelSettings.labels.flatMap((label) =>
      label.id ? [{ id: label.id, providerId: label.providerId }] : [],
    );
    const key = JSON.stringify([
      ownerEmail,
      normalized,
      settings.revision,
      row.lastSyncedAt,
      isMirrorComplete(row),
      autoLabels,
    ]);
    const counted = await cachedCount(key, () =>
      countMirrorRoutedSplits({
        ownerEmail,
        accountEmail: normalized,
        settings,
        mirrorIncomplete: !isMirrorComplete(row),
        autoLabels,
      }),
    );
    if (!counted) return { status: "unavailable" as const, splits: [] };
    return { status: "ok" as const, splits: counted.splits };
  },
});
