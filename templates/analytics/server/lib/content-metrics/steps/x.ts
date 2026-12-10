import {
  compareXIds,
  isXSpendingLimitError,
  listXUserPostsPage,
  lookupXPosts,
  lookupXUser,
  X_LOOKUP_BATCH_SIZE,
  X_POST_READ_USD,
  X_TIMELINE_PAGE_SIZE,
  X_USER_READ_USD,
  xBearerToken,
  xErrorBilled,
  type XPost,
  type XPostLink,
  type XTimelineEntry,
  type XUser,
} from "../../x-api.js";
import {
  X_HANDLE,
  X_MONTHLY_CAP_USD,
  xConfigFingerprint,
  type XAccount,
} from "../config.js";
import { ContentStepStop, type ContentStep } from "../step.js";
import {
  contentRunCostSince,
  listContentItemsWithRelevance,
  listRecentContentItems,
  reserveContentRunCost,
  saveContentRunProgress,
  settleContentRunCost,
  type ContentItemInput,
  type ContentRunOutcome,
  type ContentSnapshotInput,
  type RecentContentItem,
} from "../store.js";
import { utcDate } from "./daily-metrics.js";

export const X_METRICS = {
  views: "x_views",
  likes: "x_likes",
  reposts: "x_reposts",
  replies: "x_replies",
  quotes: "x_quotes",
  bookmarks: "x_bookmarks",
  ageHours: "x_age_hours",
} as const;

export const X_CHECKPOINT_DAYS = [1, 3, 7, 30] as const;
export const X_CHECKPOINT_WINDOW_HOURS = 30;
export const X_BACKFILL_DAYS = 30;
export const X_MAX_TIMELINE_PAGES = 40;
export const X_ACCOUNT_RELEVANCE = "account";
export const X_MONTH_END_MARGIN_MS = 2 * 60 * 1000;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const RECENT_DAYS = 32;
const MICROS = 1_000_000;
const POST_MICROS = Math.round(X_POST_READ_USD * MICROS);
const USER_MICROS = Math.round(X_USER_READ_USD * MICROS);
const CAP_MICROS = Math.round(X_MONTHLY_CAP_USD * MICROS);

export type XCountingRule = { links: string[]; terms: string[] };

function hostAndPath(href: string): { host: string; path: string } | null {
  try {
    const url = new URL(href);
    return {
      host: url.hostname.toLowerCase(),
      path: url.pathname.toLowerCase(),
    };
  } catch {
    // coercion-ok: an address that is not a URL cannot match a tracked link
    return null;
  }
}

function linkTarget(href: string, targets: string[]): string | null {
  const parsed = hostAndPath(href);
  if (!parsed) return null;
  for (const target of targets) {
    const slash = target.indexOf("/");
    const host = slash === -1 ? target : target.slice(0, slash);
    const path = slash === -1 ? "" : target.slice(slash).replace(/\/+$/, "");
    const hostMatches =
      parsed.host === host || parsed.host.endsWith(`.${host}`);
    const pathMatches =
      path === "" || parsed.path === path || parsed.path.startsWith(`${path}/`);
    if (hostMatches && pathMatches) return target;
  }
  return null;
}

function linksToProfile(post: XPost, handle: string): boolean {
  const profile = `/${handle.slice(1).toLowerCase()}`;
  const status = `${profile}/status/`;
  return post.links.some((link) =>
    [link.expandedUrl, link.unwoundUrl].some((href) => {
      const parsed = href ? hostAndPath(href) : null;
      if (!parsed) return false;
      const host = parsed.host.replace(/^(?:www|mobile)\./, "");
      const path = parsed.path.replace(/\/$/, "");
      return (
        (host === "x.com" || host === "twitter.com") &&
        (path === profile ||
          (path.startsWith(status) && /^\d+$/.test(path.slice(status.length))))
      );
    }),
  );
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function plainHyphens(text: string): string {
  return text.replace(/[\u2010\u2011]/g, "-");
}

export function xTermMatches(text: string, term: string): boolean {
  const anyCase = /[^\p{L}\s]/u.test(term);
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{M}\\p{N}_@])${escapeRegExp(plainHyphens(term))}(?![\\p{L}\\p{M}\\p{N}_])`,
    anyCase ? "iu" : "u",
  );
  return pattern.test(plainHyphens(text));
}

function replaceLinks(
  post: XPost,
  replacement: (link: XPostLink) => string,
): string {
  const hrefs = post.links
    .flatMap((link) =>
      [link.url, link.expandedUrl].flatMap((href) =>
        href ? [{ href, link }] : [],
      ),
    )
    .sort((a, b) => b.href.length - a.href.length);
  if (hrefs.length === 0) return post.text;
  const pattern = new RegExp(
    hrefs.map(({ href }) => escapeRegExp(href)).join("|"),
    "g",
  );
  return post.text.replace(pattern, (match) => {
    const hit = hrefs.find(({ href }) => href === match);
    return hit ? replacement(hit.link) : match;
  });
}

function textWithoutLinks(post: XPost): string {
  return replaceLinks(post, () => " ");
}

export function xCountedBy(
  post: XPost,
  account: XAccount,
  rule: XCountingRule,
): string | null {
  if (account.allPosts) return "account";
  for (const link of post.links) {
    for (const href of [link.expandedUrl, link.unwoundUrl]) {
      const target = href ? linkTarget(href, rule.links) : null;
      if (target) return `link:${target}`;
    }
  }
  const text = textWithoutLinks(post);
  for (const term of rule.terms) {
    if (
      xTermMatches(text, term) ||
      (X_HANDLE.test(term) && linksToProfile(post, term))
    ) {
      return `term:${term}`;
    }
  }
  return null;
}

export function xPostExcerpt(post: XPost): string | null {
  const text = replaceLinks(post, (link) => link.displayUrl ?? "");
  const flat = text.replace(/\s+/g, " ").trim();
  if (!flat) return null;
  return flat.length > 140 ? `${flat.slice(0, 139).trimEnd()}…` : flat;
}

function hoursBetween(from: string, to: Date): number {
  return (to.getTime() - Date.parse(from)) / HOUR_MS;
}

export function xCheckpointDue(
  publishedAt: string,
  lastReadAt: string,
  now: Date,
  checkpoints: readonly number[] = X_CHECKPOINT_DAYS,
): number | null {
  const lastAge = (Date.parse(lastReadAt) - Date.parse(publishedAt)) / HOUR_MS;
  const age = hoursBetween(publishedAt, now);
  for (const days of checkpoints) {
    const opens = days * 24;
    if (
      lastAge < opens &&
      opens <= age &&
      age < opens + X_CHECKPOINT_WINDOW_HOURS
    ) {
      return days;
    }
  }
  return null;
}

function monthBounds(now: Date): { start: Date; end: Date } {
  return {
    start: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)),
    end: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)),
  };
}

export type XProjectionInput = {
  now: Date;
  spentMicros: number;
  countedPosts: Array<{ publishedAt: string; lastReadAt: string }>;
  postsPerDay: number;
  countedPerDay: number;
  includeDay30: boolean;
};

export function projectXMonthSpend(input: XProjectionInput): number {
  const { end } = monthBounds(input.now);
  const checkpoints = X_CHECKPOINT_DAYS.filter(
    (days) => input.includeDay30 || days !== 30,
  );
  let reads = 0;
  for (const post of input.countedPosts) {
    const published = Date.parse(post.publishedAt);
    const lastAge = (Date.parse(post.lastReadAt) - published) / HOUR_MS;
    for (const days of checkpoints) {
      const opens = published + days * DAY_MS;
      const closes = opens + X_CHECKPOINT_WINDOW_HOURS * HOUR_MS;
      if (
        lastAge < days * 24 &&
        opens < end.getTime() &&
        closes > input.now.getTime()
      ) {
        reads += 1;
      }
    }
  }
  let future = 0;
  const tomorrow = Date.UTC(
    input.now.getUTCFullYear(),
    input.now.getUTCMonth(),
    input.now.getUTCDate() + 1,
  );
  for (let day = tomorrow; day < end.getTime(); day += DAY_MS) {
    const rereads = checkpoints.filter(
      (days) => day + 12 * HOUR_MS + days * DAY_MS < end.getTime(),
    ).length;
    future += (input.postsPerDay + input.countedPerDay * rereads) * POST_MICROS;
  }
  return Math.round(input.spentMicros + reads * POST_MICROS + future);
}

function dollars(micros: number): string {
  const usd = micros / MICROS;
  return `$${micros > 0 && micros < 10_000 ? usd.toFixed(5) : usd.toFixed(2)}`;
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

function textValue(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}

function day(iso: string): string {
  return iso.slice(0, 10);
}

type ReadPost = {
  post: XPost;
  user: XUser;
  countedBy: string | null;
};

function postSnapshots(
  post: XPost,
  readDate: string,
  now: Date,
): ContentSnapshotInput[] {
  const counts: Record<string, number> = {
    [X_METRICS.views]: post.metrics.views,
    [X_METRICS.likes]: post.metrics.likes,
    [X_METRICS.reposts]: post.metrics.reposts,
    [X_METRICS.replies]: post.metrics.replies,
    [X_METRICS.quotes]: post.metrics.quotes,
    [X_METRICS.bookmarks]: post.metrics.bookmarks,
    [X_METRICS.ageHours]: Math.max(
      0,
      Math.floor(hoursBetween(post.createdAt, now)),
    ),
  };
  return Object.entries(counts).map(([metric, value]) => ({
    itemSource: "x" as const,
    itemExternalId: post.id,
    metricDate: readDate,
    metric,
    value,
  }));
}

export function xPostItem(read: ReadPost, now: Date): ContentItemInput {
  const { post, user, countedBy } = read;
  return {
    source: "x",
    externalId: post.id,
    url: `https://x.com/${encodeURIComponent(user.username)}/status/${encodeURIComponent(post.id)}`,
    title: xPostExcerpt(post),
    author: `@${user.username}`,
    authors: [`@${user.username}`],
    publishedAt: post.createdAt,
    relevance: countedBy ? "counted" : "not_counted",
    metadata: {
      authorId: user.id,
      username: user.username,
      countedBy,
      ...(countedBy ? { lastReadAt: now.toISOString() } : {}),
    },
  };
}

type XCursor = {
  sinceId: string | null;
  sinceAt: string | null;
  startTime: string | null;
};

const NO_CURSOR: XCursor = {
  sinceId: null,
  sinceAt: null,
  startTime: null,
};

function readCursor(metadata: Record<string, unknown>): XCursor {
  return {
    sinceId: textValue(metadata.sinceId),
    sinceAt: textValue(metadata.sinceAt),
    startTime: textValue(metadata.startTime),
  };
}

type KnownAccount = {
  user: XUser;
  cursor: XCursor;
  coveredRunId: string | null;
};

function accountItem(account: KnownAccount): ContentItemInput {
  const { user, cursor, coveredRunId } = account;
  return {
    source: "x",
    externalId: `account:${user.id}`,
    url: `https://x.com/${encodeURIComponent(user.username)}`,
    title: `@${user.username}`,
    author: `@${user.username}`,
    authors: [`@${user.username}`],
    publishedAt: null,
    relevance: X_ACCOUNT_RELEVANCE,
    metadata: {
      authorId: user.id,
      username: user.username,
      ...cursor,
      coveredRunId,
    },
  };
}

class XSpend {
  postReads = 0;
  userReads = 0;
  runMicros = 0;
  readonly spentBeforeMicros: number;

  constructor(spentBeforeMicros: number) {
    this.spentBeforeMicros = spentBeforeMicros;
  }

  get monthMicros(): number {
    return this.spentBeforeMicros + this.runMicros;
  }

  get leftMicros(): number {
    return CAP_MICROS - this.monthMicros;
  }

  affords(micros: number): boolean {
    return micros <= this.leftMicros;
  }
}

class XCapReached extends Error {}

class XMonthEnded extends Error {}

function isoSeconds(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, "Z");
}

type StoredCountedPost = {
  item: RecentContentItem;
  publishedAt: string;
  lastReadAt: string;
};

function storedCountedPost(item: RecentContentItem): StoredCountedPost | null {
  const lastReadAt = textValue(item.metadata.lastReadAt);
  if (
    item.relevance !== "counted" ||
    !item.publishedAt ||
    !lastReadAt ||
    item.metadata.unavailableSince
  ) {
    return null;
  }
  return { item, publishedAt: item.publishedAt, lastReadAt };
}

export const xStep: ContentStep = {
  id: "x",
  async run({ collection, runId, now, clock, signal }) {
    const config = collection.config.x;
    if (config.accounts.length === 0) {
      throw new ContentStepStop({
        status: "not_configured",
        errorCode: "x_accounts_not_configured",
        errorMessage:
          "Name the X accounts to collect with configure-content-collection's xAccounts.",
      });
    }
    if (
      !config.accounts.some((account) => account.allPosts) &&
      config.links.length === 0 &&
      config.terms.length === 0
    ) {
      throw new ContentStepStop({
        status: "not_configured",
        errorCode: "x_counting_rule_not_configured",
        errorMessage:
          "No X post can count yet: mark an account allPosts or name xLinks or xTerms with configure-content-collection.",
      });
    }
    const token = await xBearerToken();
    const fingerprint = xConfigFingerprint(config);
    const month = monthBounds(now);
    const sendBefore = month.end.getTime() - X_MONTH_END_MARGIN_MS;
    const monthName = now.toLocaleString("en-US", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
    const spend = new XSpend(
      Math.round(
        (await contentRunCostSince(
          collection,
          "x",
          month.start.toISOString(),
        )) * MICROS,
      ),
    );
    const recent = await listRecentContentItems(
      collection,
      "x",
      new Date(now.getTime() - RECENT_DAYS * DAY_MS).toISOString(),
    );
    const accountItems = await listContentItemsWithRelevance(
      collection,
      "x",
      X_ACCOUNT_RELEVANCE,
    );
    const readDate = utcDate(now);
    const backfillStart = new Date(now.getTime() - X_BACKFILL_DAYS * DAY_MS);
    const rule = { links: config.links, terms: config.terms };
    const fresh: ReadPost[] = [];
    const seen = new Set<string>();
    const finished = new Set<string>();
    const notes: string[] = [];
    let rowCount = 0;
    let stopped: ContentRunOutcome["stopped"];
    let skippedDay30 = 0;
    let rereads = 0;
    let projection: number | null = null;

    const save = async (
      items: ContentItemInput[],
      snapshots: ContentSnapshotInput[],
    ) => {
      await saveContentRunProgress(collection, runId, "x", {
        items,
        snapshots,
        costUsd: spend.runMicros / MICROS,
        configFingerprint: fingerprint,
      });
      rowCount += snapshots.length;
    };

    const saveAccount = async (
      entry: KnownAccount,
      cursor: XCursor,
      items: ContentItemInput[],
      snapshots: ContentSnapshotInput[],
    ) => {
      entry.cursor = cursor;
      await save([...items, accountItem(entry)], snapshots);
    };

    const charge = (
      kind: "post" | "user",
      billed: number | null,
      worstMicros: number,
    ) => {
      const unit = kind === "post" ? POST_MICROS : USER_MICROS;
      spend.runMicros += billed === null ? worstMicros : billed * unit;
      if (kind === "post") spend.postReads += billed ?? 0;
      else spend.userReads += billed ?? 0;
    };

    const dispatch = async <T>(
      kind: "post" | "user",
      worst: number,
      request: () => Promise<T>,
      billedOf: (result: T) => number,
    ): Promise<T> => {
      const worstMicros = worst * (kind === "post" ? POST_MICROS : USER_MICROS);
      if (clock().getTime() >= sendBefore) throw new XMonthEnded();
      if (!spend.affords(worstMicros)) throw new XCapReached();
      const reserved = await reserveContentRunCost(collection, runId, "x", {
        costUsd: (spend.runMicros + worstMicros) / MICROS,
        since: month.start.toISOString(),
        capUsd: X_MONTHLY_CAP_USD,
        configFingerprint: fingerprint,
      });
      if (!reserved) throw new XCapReached();
      if (clock().getTime() >= sendBefore) throw new XMonthEnded();
      try {
        const result = await request();
        charge(kind, billedOf(result), worstMicros);
        return result;
      } catch (error) {
        charge(kind, xErrorBilled(error), worstMicros);
        throw error;
      }
    };

    const known = new Map<string, KnownAccount>();
    for (const item of accountItems) {
      const id = textValue(item.metadata.authorId);
      const username = textValue(item.metadata.username);
      if (id && username) {
        known.set(username.toLowerCase(), {
          user: { id, username },
          cursor: readCursor(item.metadata),
          coveredRunId: textValue(item.metadata.coveredRunId),
        });
      }
    }

    try {
      const unknown = config.accounts
        .map((account) => account.handle.slice(1))
        .filter((name) => !known.has(name.toLowerCase()));
      const missing: string[] = [];
      const unavailable: string[] = [];
      for (const name of unknown) {
        const lookup = await dispatch(
          "user",
          1,
          () => lookupXUser(token, name, signal),
          (result) => result.billed,
        );
        if (lookup.user) {
          known.set(lookup.user.username.toLowerCase(), {
            user: lookup.user,
            cursor: NO_CURSOR,
            coveredRunId: null,
          });
        } else if (lookup.missing) {
          missing.push(name);
        } else {
          unavailable.push(`@${name} (${lookup.reason})`);
        }
      }
      if (unavailable.length > 0) {
        notes.push(
          `TwitterAPI.io didn't return ${unavailable.join(", ")}, so they were skipped.`,
        );
      }
      const accounts = config.accounts.flatMap((account) => {
        const entry = known.get(account.handle.slice(1).toLowerCase());
        return entry ? [{ account, entry }] : [];
      });
      const usersById = new Map(
        accounts.map(({ entry }) => [entry.user.id, entry.user]),
      );
      await save(
        accounts.map(({ entry }) => accountItem(entry)),
        [],
      );
      if (missing.length > 0) {
        throw Object.assign(
          new Error(
            `X has no account ${missing.map((name) => `@${name}`).join(", ")}. Check the collection's X accounts.`,
          ),
          { errorCode: "x_account_not_found" },
        );
      }

      const storedIds = new Set(recent.map((item) => item.externalId));
      for (const { account, entry } of accounts) {
        const { user } = entry;
        let cursor = entry.cursor;
        if (
          cursor.sinceAt &&
          Date.parse(cursor.sinceAt) < backfillStart.getTime()
        ) {
          cursor = NO_CURSOR;
        }
        const bound: { sinceId: string } | { startTime: string } =
          cursor.sinceId
            ? { sinceId: cursor.sinceId }
            : {
                startTime:
                  cursor.startTime &&
                  Date.parse(cursor.startTime) > backfillStart.getTime()
                    ? cursor.startTime
                    : isoSeconds(backfillStart),
              };
        const isNew = (read: XTimelineEntry) =>
          "sinceId" in bound
            ? compareXIds(read.id, bound.sinceId) > 0
            : Date.parse(read.createdAt) >= Date.parse(bound.startTime);
        const held: XCursor = {
          sinceId: cursor.sinceId,
          sinceAt: cursor.sinceAt,
          startTime: "startTime" in bound ? bound.startTime : null,
        };
        let newest: XTimelineEntry | null = null;
        const advanced = (): XCursor =>
          newest
            ? { sinceId: newest.id, sinceAt: newest.createdAt, startTime: null }
            : { ...held, startTime: null };
        let oldestAt: string | null = null;
        let pageCursor = "";
        let pages = 0;
        try {
          for (;;) {
            if (pages === X_MAX_TIMELINE_PAGES) {
              notes.push(
                `@${user.username} has more new posts than a run reads (${X_MAX_TIMELINE_PAGES} pages), so posts before ${oldestAt ? day(oldestAt) : "the last page read"} weren't read.`,
              );
              await saveAccount(entry, advanced(), [], []);
              finished.add(user.id);
              break;
            }
            const page = await dispatch(
              "post",
              X_TIMELINE_PAGE_SIZE + 1,
              () => listXUserPostsPage(token, user.id, pageCursor, signal),
              (result) => result.billed,
            );
            pages += 1;
            const items: ContentItemInput[] = [];
            const snapshots: ContentSnapshotInput[] = [];
            let oldest: XTimelineEntry | null = null;
            for (const read of page.entries) {
              if (
                read.id !== page.pinnedId &&
                read.kind !== "retweet" &&
                (!oldest || compareXIds(read.id, oldest.id) < 0)
              ) {
                oldest = read;
              }
              if (!isNew(read)) continue;
              if (!newest || compareXIds(read.id, newest.id) > 0) {
                newest = read;
              }
              if (
                read.kind !== "post" ||
                seen.has(read.id) ||
                storedIds.has(read.id)
              ) {
                continue;
              }
              seen.add(read.id);
              const fresher = {
                post: read.post,
                user,
                countedBy: xCountedBy(read.post, account, rule),
              };
              fresh.push(fresher);
              items.push(xPostItem(fresher, now));
              if (fresher.countedBy) {
                snapshots.push(...postSnapshots(read.post, readDate, now));
              }
            }
            if (oldest) oldestAt = oldest.createdAt;
            if (!page.nextCursor || (oldest !== null && !isNew(oldest))) {
              await saveAccount(entry, advanced(), items, snapshots);
              finished.add(user.id);
              break;
            }
            await saveAccount(entry, held, items, snapshots);
            if (page.nextCursor === pageCursor) {
              notes.push(
                `TwitterAPI.io's next page of @${user.username}'s posts was the same page again, so the run stopped reading them; the next run reads them again from the newest.`,
              );
              break;
            }
            pageCursor = page.nextCursor;
          }
        } catch (error) {
          if (pages > 0) {
            notes.push(
              `@${user.username}'s new posts weren't all read before the run stopped; the next run reads them again from the newest.`,
            );
          }
          throw error;
        }
      }
      const freshIds = new Set(fresh.map(({ post }) => post.id));
      const stored = recent.flatMap((item) => {
        const counted = storedCountedPost(item);
        return counted &&
          usersById.has(String(item.metadata.authorId)) &&
          !freshIds.has(item.externalId)
          ? [counted]
          : [];
      });
      const lately = new Map<string, boolean>();
      for (const item of recent) {
        if (
          usersById.has(String(item.metadata.authorId)) &&
          item.publishedAt &&
          Date.parse(item.publishedAt) >= backfillStart.getTime()
        ) {
          lately.set(item.externalId, item.relevance === "counted");
        }
      }
      for (const { post, countedBy } of fresh) {
        if (Date.parse(post.createdAt) >= backfillStart.getTime()) {
          lately.set(post.id, countedBy !== null);
        }
      }
      const projectionInput = {
        now,
        spentMicros: spend.monthMicros,
        countedPosts: [
          ...stored.map(({ publishedAt, lastReadAt }) => ({
            publishedAt,
            lastReadAt,
          })),
          ...fresh
            .filter(({ countedBy }) => countedBy !== null)
            .map(({ post }) => ({
              publishedAt: post.createdAt,
              lastReadAt: now.toISOString(),
            })),
        ],
        postsPerDay:
          lately.size / X_BACKFILL_DAYS +
          accounts.length * X_TIMELINE_PAGE_SIZE,
        countedPerDay:
          [...lately.values()].filter(Boolean).length / X_BACKFILL_DAYS,
      };
      projection = projectXMonthSpend({
        ...projectionInput,
        includeDay30: true,
      });
      const includeDay30 = projection <= CAP_MICROS;
      if (!includeDay30) {
        projection = projectXMonthSpend({
          ...projectionInput,
          includeDay30: false,
        });
      }

      const due = stored
        .flatMap((post) => {
          const days = xCheckpointDue(post.publishedAt, post.lastReadAt, now);
          return days === null ? [] : [{ ...post, days }];
        })
        .sort((a, b) => a.days - b.days);
      const reading = due.filter(({ days }) => includeDay30 || days !== 30);
      skippedDay30 = due.length - reading.length;
      let held = 0;
      for (
        let start = 0;
        start < reading.length;
        start += X_LOOKUP_BATCH_SIZE
      ) {
        const batch = reading.slice(start, start + X_LOOKUP_BATCH_SIZE);
        const take = batch.slice(
          0,
          Math.max(0, Math.floor(spend.leftMicros / POST_MICROS)),
        );
        if (take.length === 0) throw new XCapReached();
        const result = await dispatch(
          "post",
          take.length,
          () =>
            lookupXPosts(
              token,
              take.map(({ item }) => item.externalId),
              signal,
            ),
          (lookup) => lookup.billed,
        );
        const byId = new Map(take.map(({ item }) => [item.externalId, item]));
        const items: ContentItemInput[] = [];
        const snapshots: ContentSnapshotInput[] = [];
        for (const post of result.posts) {
          const item = byId.get(post.id);
          const user = usersById.get(String(item?.metadata.authorId));
          if (!item || !user) continue;
          rereads += 1;
          items.push(
            xPostItem(
              {
                post,
                user,
                countedBy: textValue(item.metadata.countedBy) ?? "counted",
              },
              now,
            ),
          );
          snapshots.push(...postSnapshots(post, readDate, now));
        }
        held += result.unavailable.length;
        await save(items, snapshots);
        if (take.length < batch.length) throw new XCapReached();
      }
      if (held > 0) {
        notes.push(
          `TwitterAPI.io didn't return ${plural(held, "post", "posts")} due a re-read; ${held === 1 ? "it" : "they"} may have been deleted or made private. The next run tries again while the window is open.`,
        );
      }
    } catch (error) {
      await settleContentRunCost(runId, spend.runMicros / MICROS);
      if (error instanceof XCapReached) {
        stopped = {
          status: "cost_limited",
          errorCode: "x_monthly_cap",
          errorMessage: `Stopped before the ${dollars(CAP_MICROS)} monthly X cap: ${dollars(spend.monthMicros)} spent in ${monthName} (UTC), ${dollars(spend.runMicros)} of it in this run.`,
        };
      } else if (error instanceof XMonthEnded) {
        notes.push(
          `The UTC month was ending, so the run stopped to keep its reads in ${monthName}; the next run reads on.`,
        );
      } else if (isXSpendingLimitError(error)) {
        stopped = {
          status: "cost_limited",
          errorCode: "x_spending_limit_reached",
          errorMessage: error instanceof Error ? error.message : String(error),
        };
      } else {
        throw error;
      }
    }

    const newCounted = fresh.filter(({ countedBy }) => countedBy !== null);
    const detail = [
      `Read ${plural(spend.postReads, "post", "posts")} and ${plural(spend.userReads, "account", "accounts")} (${dollars(spend.runMicros)}): ${newCounted.length} of ${plural(fresh.length, "new post", "new posts")} counted, ${plural(rereads, "re-read", "re-reads")}.`,
      `${monthName} (UTC): ${dollars(spend.monthMicros)} of the ${dollars(CAP_MICROS)} cap${projection === null ? "" : `; month-end projection ${dollars(projection)}`}.`,
      ...(skippedDay30 > 0
        ? [
            `Skipped ${plural(skippedDay30, "30-day re-read", "30-day re-reads")} to keep the projection under the cap.`,
          ]
        : []),
      ...notes,
    ].join(" ");
    const covered = stopped
      ? []
      : config.accounts.flatMap((account) => {
          const entry = known.get(account.handle.slice(1).toLowerCase());
          return entry &&
            (finished.has(entry.user.id) || entry.coveredRunId !== null)
            ? [accountItem({ ...entry, coveredRunId: runId })]
            : [];
        });
    return {
      items: covered,
      outcome: {
        rowCount,
        windowStart: readDate,
        windowEnd: readDate,
        configFingerprint: fingerprint,
        detail,
        ...(stopped ? { stopped } : {}),
      },
    };
  },
};
