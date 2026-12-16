import { and, eq, sql } from "drizzle-orm";

import type { InboxThreadItem } from "../../shared/inbox-threads.js";
import type { MailIdentityAlias } from "../../shared/mail-identity.js";
import {
  localThreadFromSync,
  MailSplitQueryError,
  routeThreadToLists,
} from "../../shared/mail-local-model.js";
import type {
  MailAutoLabelMapping,
  MailRoutingContext,
  MailSplitSettings,
  MailSyncThread,
} from "../../shared/mail-local-types.js";
import { isAiSplitDefinition } from "../../shared/mail-split-definition.js";
import { uniqueByThreadId } from "../../shared/mail-thread-order.js";
import { visibleSplitOrder } from "../../shared/mail-visible-split-order.js";
import { getDb } from "../db/index.js";
import { mailInboxThreads } from "../db/schema.js";
import { requireMail2GmailReadConnection } from "./gmail-connection.js";
import {
  discoverAutoLabelMappings,
  listGmailLabels,
  readCachedGmailLabels,
} from "./gmail-labels.js";
import { listGmailSendAsForConnection } from "./gmail-send-as.js";
import { withDurableThreadMetadata } from "./gmail-thread-metadata-cache.js";
import {
  encodePausedCursor,
  pausedLabelReferences,
  readPausedPage,
  readPausedProfile,
} from "./mail-paused-cache.js";
import {
  isProviderUnavailableError,
  mailReadBackoff,
  noteMailReadFailure,
} from "./mail-read-backoff.js";

/** The mirror's inbox slice is paged under this list id; split membership is decided locally. */
export const MIRROR_ROUTED_LIST_ID = "inbox";

const MIRROR_WALK_PAGE_SIZE = 100;
const MAX_MIRROR_PAGES_PER_READ = 20;
const TARGET_ROWS = 30;

export interface MirrorRoutedPage {
  items: InboxThreadItem[];
  nextCursor: string | null;
  settingsRevision: number;
  /** Set when the routing context fell back to cached data because Gmail refused. */
  contextFailureCode?: string;
}

type RoutingContext = {
  aliases: MailIdentityAlias[];
  labels: NonNullable<MailRoutingContext["labels"]>;
  discoveredAutoLabels?: readonly MailAutoLabelMapping[];
};

function discoverMappingsFromLabels(
  labels: ReadonlyArray<{
    id: string;
    name: string;
    type?: "system" | "user" | undefined;
  }>,
): MailAutoLabelMapping[] {
  return discoverAutoLabelMappings(labels, []).flatMap((entry) =>
    entry.id ? [{ id: entry.id, providerId: entry.providerId }] : [],
  );
}

function mergeAutoLabelMappings(
  explicit: readonly MailAutoLabelMapping[] | undefined,
  discovered: readonly MailAutoLabelMapping[] | undefined,
): readonly MailAutoLabelMapping[] | undefined {
  if (!discovered?.length) return explicit;
  if (!explicit?.length) return discovered;
  const seen = new Set(explicit.map((entry) => entry.id));
  const extras = discovered.filter((entry) => !seen.has(entry.id));
  return extras.length ? [...explicit, ...extras] : explicit;
}

// The last context a refreshing read loaded, per account. A read inside the
// freshness window routes with it and calls Gmail for nothing; a process that
// never loaded one falls back to what the settings and the mirror already hold.
const CONTEXT_MAX_AGE_MS = 15 * 60_000;
const loadedContexts = new Map<
  string,
  { at: number; context: RoutingContext }
>();

export function resetMirrorRoutingContextForTests(): void {
  loadedContexts.clear();
  splitCountCache.clear();
  splitCountInFlight.clear();
}

async function offlineContext(
  ownerEmail: string,
  accountEmail: string,
  settings: MailSplitSettings,
): Promise<RoutingContext> {
  const profile = await readPausedProfile(ownerEmail, accountEmail);
  const cachedLabels = profile?.connectionId
    ? await readCachedGmailLabels({
        connectionId: profile.connectionId,
        accountEmail: profile.accountEmail || accountEmail,
      })
    : null;
  if (cachedLabels && cachedLabels.length > 0) {
    const seenIds = new Set(cachedLabels.map((label) => label.id));
    const fallbackExtras = pausedLabelReferences(settings).filter(
      (label) => !seenIds.has(label.id),
    );
    const discoveredAutoLabels = discoverMappingsFromLabels(cachedLabels);
    return {
      aliases: profile?.aliases ?? [],
      labels: [...cachedLabels, ...fallbackExtras],
      ...(discoveredAutoLabels.length > 0 ? { discoveredAutoLabels } : {}),
    };
  }
  return {
    aliases: profile?.aliases ?? [],
    labels: pausedLabelReferences(settings),
  };
}

async function loadRoutingContext(
  ownerEmail: string,
  accountEmail: string,
  settings: MailSplitSettings,
  live: boolean,
): Promise<{ context: RoutingContext; failureCode?: string }> {
  const key = `${ownerEmail.trim().toLowerCase()}\u0000${accountEmail.trim().toLowerCase()}`;
  if (!live) {
    const loaded = loadedContexts.get(key);
    if (loaded && Date.now() - loaded.at < CONTEXT_MAX_AGE_MS) {
      return { context: loaded.context };
    }
    return {
      context: await offlineContext(ownerEmail, accountEmail, settings),
    };
  }
  const backoff = await mailReadBackoff(accountEmail);
  const offline = async (failureCode: string) => ({
    context: await offlineContext(ownerEmail, accountEmail, settings),
    failureCode,
  });
  if (backoff) return offline(backoff.code);
  try {
    const connection = await requireMail2GmailReadConnection(
      ownerEmail,
      accountEmail,
    );
    const [labelList, aliases] = await Promise.all([
      listGmailLabels({ ownerEmail, accountEmail }),
      listGmailSendAsForConnection(connection),
    ]);
    const discoveredAutoLabels = discoverMappingsFromLabels(labelList.labels);
    const context: RoutingContext = {
      aliases,
      labels: labelList.labels,
      ...(discoveredAutoLabels.length > 0 ? { discoveredAutoLabels } : {}),
    };
    const labelFailure =
      "stale" in labelList && labelList.stale
        ? (labelList.stale as { code: string }).code
        : undefined;
    if (labelFailure) return { context, failureCode: labelFailure };
    loadedContexts.set(key, { at: Date.now(), context });
    return { context };
  } catch (error) {
    if (!isProviderUnavailableError(error)) throw error;
    await noteMailReadFailure(accountEmail, error);
    return offline(error.errorCode);
  }
}

function routingContextFor(
  accountEmail: string,
  loaded: RoutingContext,
  autoLabels: readonly MailAutoLabelMapping[] | undefined,
): MailRoutingContext {
  const effectiveAutoLabels = mergeAutoLabelMappings(
    autoLabels,
    loaded.discoveredAutoLabels,
  );
  return {
    accountEmail,
    aliases: loaded.aliases,
    labels: loaded.labels,
    ...(effectiveAutoLabels !== undefined
      ? { autoLabels: effectiveAutoLabels }
      : {}),
  };
}

/**
 * What the walk may do when it reaches the end of the mirror while the mirror
 * does not yet cover the mailbox. `extend` runs one continuing provider page
 * and says whether the mirror is still incomplete afterwards; it is null when
 * the account must not call Gmail (backoff), with `holdCode` naming why.
 */
export interface MirrorCoverage {
  incomplete: boolean;
  extend: (() => Promise<boolean>) | null;
  holdCode?: string;
}

/**
 * One page of a split, read from the SQL mirror and routed by the split rules.
 * Source routing needs the mirror rows, the label list and the send-as list;
 * the last two are time-cached or answered from settings under a pause, so a
 * read costs Gmail nothing beyond the mirror sync that refreshed the rows.
 * Reaching the end of an incomplete mirror never reads as the end of the
 * mailbox: the walk extends the mirror by one provider page, or keeps the list
 * open with a cursor and says why it could not. Null means the mirror has no
 * account row to page.
 */
export async function readMirrorRoutedPage(input: {
  ownerEmail: string;
  accountEmail: string;
  splitId: string;
  cursor?: string;
  settings: MailSplitSettings;
  /** True when this read already pays for a provider sync, so the routing context may refresh too. */
  live: boolean;
  coverage: MirrorCoverage;
  autoLabels?: readonly MailAutoLabelMapping[];
}): Promise<MirrorRoutedPage | null> {
  const loaded = await loadRoutingContext(
    input.ownerEmail,
    input.accountEmail,
    input.settings,
    input.live,
  );
  const context = routingContextFor(
    input.accountEmail,
    loaded.context,
    input.autoLabels,
  );
  // One authorization check for the whole walk; readPausedPage would repeat
  // it (a grant lookup, not a Gmail call) for every page.
  const connection = await requireMail2GmailReadConnection(
    input.ownerEmail,
    input.accountEmail,
  );
  const items: MailSyncThread["item"][] = [];
  let cursor = input.cursor;
  let nextCursor: string | null = null;
  let settingsRevision = input.settings.revision;
  let failureCode = loaded.failureCode;
  let extended = false;
  let incomplete = input.coverage.incomplete;
  for (let pageIndex = 0; pageIndex < MAX_MIRROR_PAGES_PER_READ; pageIndex++) {
    const page = await readPausedPage({
      ownerEmail: input.ownerEmail,
      accountEmail: input.accountEmail,
      listId: MIRROR_ROUTED_LIST_ID,
      settings: input.settings,
      pageSize: MIRROR_WALK_PAGE_SIZE,
      ...(connection.id ? { connectionId: connection.id } : {}),
      ...(cursor ? { pageToken: cursor } : {}),
    });
    if (!page) return null;
    settingsRevision = page.settingsRevision;
    const enrichedThreads = await withDurableThreadMetadata(
      input.ownerEmail,
      input.accountEmail,
      page.threads,
    );
    const matches = enrichedThreads.filter((thread) =>
      routeThreadToLists(
        localThreadFromSync(thread),
        input.settings,
        context,
      ).includes(input.splitId),
    );
    const room = TARGET_ROWS - items.length;
    const last = matches.length > room ? matches[room - 1] : undefined;
    if (last) {
      items.push(...matches.slice(0, room).map((thread) => thread.item));
      nextCursor = encodePausedCursor({
        listId: MIRROR_ROUTED_LIST_ID,
        latestDate: Date.parse(last.item.date),
        threadId: last.item.threadId,
      });
      break;
    }
    const pageItems = matches.map((thread) => thread.item);
    nextCursor = page.nextPageToken;
    if (!nextCursor && incomplete) {
      if (input.coverage.extend && !extended) {
        extended = true;
        try {
          incomplete = await input.coverage.extend();
          // The mirror grew below this page: read the same page again.
          pageIndex -= 1;
          continue;
        } catch (error) {
          if (!isProviderUnavailableError(error)) throw error;
          await noteMailReadFailure(input.accountEmail, error);
          failureCode = error.errorCode;
        }
      } else if (!input.coverage.extend) {
        failureCode = input.coverage.holdCode ?? "gmail_paused";
      }
      // The mirror ends here but the mailbox does not: hand back a cursor at
      // the last row so the list stays open and resumes past it.
      const last = page.threads[page.threads.length - 1];
      nextCursor = last
        ? encodePausedCursor({
            listId: MIRROR_ROUTED_LIST_ID,
            latestDate: Date.parse(last.item.date),
            threadId: last.item.threadId,
          })
        : (cursor ?? null);
      items.push(...pageItems);
      break;
    }
    items.push(...pageItems);
    if (!nextCursor || items.length >= TARGET_ROWS) break;
    cursor = nextCursor;
  }
  return {
    items: uniqueByThreadId(items, (item) => item.threadId),
    nextCursor,
    settingsRevision,
    ...(failureCode ? { contextFailureCode: failureCode } : {}),
  };
}

const SPLIT_COUNT_CEILING = 1_000;
const MAX_COUNT_PAGES = 20;
const COUNT_PAGE_SIZE = 100;
const SPLIT_COUNT_CACHE_MS = 10 * 60_000;
const SPLIT_COUNT_CACHE_LIMIT = 32;

export interface MirrorSplitCount {
  id: string;
  total: number;
  unread: number;
  complete: boolean;
  hasMore: boolean;
  capped?: true;
}

type MirrorSplitCountInput = {
  ownerEmail: string;
  accountEmail: string;
  settings: MailSplitSettings;
  mirrorIncomplete: boolean;
  autoLabels?: readonly MailAutoLabelMapping[];
};

type MirrorSplitCountResult = { splits: MirrorSplitCount[] };

const splitCountCache = new Map<
  string,
  { at: number; result: MirrorSplitCountResult }
>();
const splitCountInFlight = new Map<
  string,
  Promise<MirrorSplitCountResult | null>
>();

function pruneSplitCountCache(now: number): void {
  for (const [key, entry] of splitCountCache) {
    if (now - entry.at >= SPLIT_COUNT_CACHE_MS) splitCountCache.delete(key);
  }
  while (splitCountCache.size > SPLIT_COUNT_CACHE_LIMIT) {
    const oldest = splitCountCache.keys().next().value;
    if (oldest === undefined) break;
    splitCountCache.delete(oldest);
  }
}

async function splitCountCacheKey(
  input: MirrorSplitCountInput,
): Promise<string | null> {
  const ownerEmail = input.ownerEmail.trim().toLowerCase();
  const accountEmail = input.accountEmail.trim().toLowerCase();
  try {
    const [watermark] = await getDb()
      .select({
        rows: sql<number>`count(*)::int`,
        writtenAt: sql<string>`coalesce(max(${mailInboxThreads.updatedAt}), 0)::text`,
      })
      .from(mailInboxThreads)
      .where(
        and(
          eq(mailInboxThreads.ownerEmail, ownerEmail),
          eq(mailInboxThreads.accountEmail, accountEmail),
          eq(mailInboxThreads.inInbox, true),
        ),
      );
    if (!watermark) return null;
    return JSON.stringify([
      ownerEmail,
      accountEmail,
      input.settings.revision,
      input.autoLabels ?? [],
      input.mirrorIncomplete,
      watermark.rows,
      watermark.writtenAt,
    ]);
  } catch {
    console.warn("[mail-split-counts] cache-key-read-failed");
    return null;
  }
}

async function walkMirrorSplitCounts(
  input: MirrorSplitCountInput,
): Promise<MirrorSplitCountResult | null> {
  const splitById = new Map(
    input.settings.splits.map((split) => [split.externalId, split]),
  );
  const countedIds = visibleSplitOrder(input.settings).filter((id) => {
    const split = splitById.get(id);
    return Boolean(split && !split.isDisabled && !isAiSplitDefinition(split));
  });
  const counts = new Map<string, { total: number; unread: number }>(
    [...countedIds, "inbox"].map((id) => [id, { total: 0, unread: 0 }]),
  );
  const loaded = await loadRoutingContext(
    input.ownerEmail,
    input.accountEmail,
    input.settings,
    false,
  );
  const context = routingContextFor(
    input.accountEmail,
    loaded.context,
    input.autoLabels,
  );
  const connection = await requireMail2GmailReadConnection(
    input.ownerEmail,
    input.accountEmail,
  );
  let cursor: string | undefined;
  let walkedToEnd = false;
  let mirrorIncomplete = input.mirrorIncomplete;
  for (let pageIndex = 0; pageIndex < MAX_COUNT_PAGES; pageIndex++) {
    const page = await readPausedPage({
      ownerEmail: input.ownerEmail,
      accountEmail: input.accountEmail,
      listId: MIRROR_ROUTED_LIST_ID,
      settings: input.settings,
      pageSize: COUNT_PAGE_SIZE,
      ...(connection.id ? { connectionId: connection.id } : {}),
      ...(cursor ? { pageToken: cursor } : {}),
    });
    if (!page) return null;
    if (page.mirrorComplete === false) mirrorIncomplete = true;
    const enrichedThreads = await withDurableThreadMetadata(
      input.ownerEmail,
      input.accountEmail,
      page.threads,
    );
    for (const thread of enrichedThreads) {
      let lists: string[];
      try {
        lists = routeThreadToLists(
          localThreadFromSync(thread),
          input.settings,
          context,
        );
      } catch (error) {
        if (error instanceof MailSplitQueryError) return null;
        throw error;
      }
      for (const id of lists) {
        const count = counts.get(id);
        if (!count) continue;
        count.total += 1;
        if (thread.item.isUnread) count.unread += 1;
      }
    }
    if (!page.nextPageToken) {
      walkedToEnd = true;
      break;
    }
    cursor = page.nextPageToken;
  }
  const complete = walkedToEnd && !mirrorIncomplete;
  return {
    splits: [...counts].map(([id, count]) => ({
      id,
      total: Math.min(SPLIT_COUNT_CEILING, count.total),
      unread: Math.min(SPLIT_COUNT_CEILING, count.unread),
      complete,
      hasMore: !walkedToEnd,
      ...(count.total > SPLIT_COUNT_CEILING ? { capped: true as const } : {}),
    })),
  };
}

export async function countMirrorRoutedSplits(
  input: MirrorSplitCountInput,
): Promise<MirrorSplitCountResult | null> {
  const cacheKey = await splitCountCacheKey(input);
  if (cacheKey) {
    const cached = splitCountCache.get(cacheKey);
    if (cached && Date.now() - cached.at < SPLIT_COUNT_CACHE_MS)
      return cached.result;
    const pending = splitCountInFlight.get(cacheKey);
    if (pending) return pending;
  }
  const run = async () => walkMirrorSplitCounts(input);
  if (!cacheKey) return run();
  const pending = run()
    .then((result) => {
      if (result) {
        const now = Date.now();
        splitCountCache.set(cacheKey, { at: now, result });
        pruneSplitCountCache(now);
      }
      return result;
    })
    .finally(() => {
      splitCountInFlight.delete(cacheKey);
    });
  splitCountInFlight.set(cacheKey, pending);
  return pending;
}
