import type { IndexableType } from "dexie";

import type { GmailOutboxThreadState } from "../../actions/get-gmail-outbox-thread-state.js";
import type {
  InboxSplit,
  InboxThreadItem,
} from "../../shared/inbox-threads.js";
import {
  CalendarMetadataStaleError,
  indexCalendarAttachments,
  mergeCalendarMetadata,
  preserveCalendarMetadata,
} from "../../shared/mail-calendar-classification.js";
import { applyMailHistoryChanges } from "../../shared/mail-history-changes.js";
import {
  isAccountMailIdentity,
  parseMailIdentityAliases,
  type MailIdentityAlias,
} from "../../shared/mail-identity.js";
import {
  importantIdentityAddresses,
  importantIdentityAddressesForAliases,
} from "../../shared/mail-important-split.js";
import {
  applyMailModifiers,
  compareLocalMailThreadsForList,
  createDefaultMailSplitSettings,
  enabledMailSplitIds,
  filterLocalMailQuery,
  getMailCacheScopeKey,
  localMailVisibility,
  localThreadFromSync,
  createThreadRouter,
  routeThreadToLists,
} from "../../shared/mail-local-model.js";
import type {
  LocalMailThread,
  MailCacheModifier,
  MailCacheScope,
  MailHistoryPage,
  MailListMembership,
  MailListState,
  MailRoutingContext,
  MailSplitConfiguration,
  MailSplitDefinition,
  MailSyncPage,
  MailSyncProfile,
  MailSyncRequest,
  MailSyncResponse,
  MailSyncThreadResult,
  MailThreadPatch,
} from "../../shared/mail-local-types.js";
import {
  assessMessageSplit,
  evaluateCalendarSplit,
  messageSplitEvidence,
} from "../../shared/mail-message-split-query.js";
import { priorityStatus } from "../../shared/mail-priority.js";
import {
  mailboxFolderQueries,
  compileMailProviderCandidateQuery,
} from "../../shared/mail-provider-query.js";
import {
  createMailSearchAccountKey,
  createMailSearchCacheScope,
} from "../../shared/mail-search-cache.js";
import {
  isAiSplitDefinition,
  isUndefinedMailSplit,
} from "../../shared/mail-split-definition.js";
import {
  isPrefetchMailThreadSkipped,
  type InboxThreadDetailResult,
  type PrefetchMailThreadSkipped,
} from "../../shared/thread-detail.js";
import type { MailOutboxEntry } from "../hooks/use-mail-outbox.js";
import {
  archiveFenceConfirmation,
  readMailArchiveFence,
  type MailArchiveFence,
} from "./mail-archive-fence.js";
import {
  bulkDeleteByKeys,
  deleteMessagesByThreadIds,
  deleteMetaByPrefix,
  retryTransientIdbWrite,
} from "./mail-idb-writes";
import { MAIL_INBOX_PUSH_EVENT } from "./mail-inbox-push-events.js";
import {
  localContactRelated,
  type LocalContactRelated,
} from "./mail-local-contact.js";
import {
  MailLocalDatabase,
  mailProfileVersion,
  readActiveMailConnection,
  type MailCacheMeta,
} from "./mail-local-database.js";
import { withMailConnectionLock } from "./mail-local-lifecycle.js";
import {
  localModifiersFromOutbox,
  overlayModifiersOnItems,
} from "./mail-local-modifiers.js";
import { MailModifierOverlay } from "./mail-modifier-overlay.js";
import { pauseMailNavigationReads } from "./mail-navigation-pause.js";
import { isMailReadCancelled } from "./mail-read-cancellation.js";

export type MailLocalStoreStatus =
  | "opening"
  | "ready"
  | "syncing"
  | "offline"
  | "needs_reauth"
  | "error"
  | "closed";
export interface MailLocalScan {
  loaded: number;
  total: number | null;
}
export interface MailInboxCount {
  total: number;
  complete: boolean;
}
export interface MailLocalSnapshot {
  backgroundPaused?: boolean;
  /**
   * The deployment Gmail pause refused the latest list or profile read. It is
   * not an error (rows already cached stay on screen), but an inbox with no rows
   * must say mail is paused instead of claiming Inbox Zero. Cleared by the next
   * list or profile read that succeeds.
   */
  providerPaused?: boolean;
  /** Why mail is paused; absent means a provider limit. */
  providerPauseCause?: "provider" | "deployment";
  rateLimit?: { error: unknown; until: number };
  revision: number;
  status: MailLocalStoreStatus;
  configuration: MailSplitConfiguration;
  lists: ReadonlyMap<string, readonly InboxThreadItem[]>;
  progress: ReadonlyMap<string, MailListState>;
  splits: InboxSplit[];
  inboxCount?: MailInboxCount;
  error: unknown | null;
  initialSyncComplete: boolean;
  bodies: ReadonlyMap<string, InboxThreadDetailResult>;
  historyId: string | null;
  scan?: MailLocalScan | null;
}
export interface MailLocalTransport {
  sync(
    request: MailSyncRequest,
    options?: {
      historyRefresh?: boolean;
      visibleFill?: boolean;
      reconciliation?: boolean;
    },
  ): Promise<MailSyncResponse>;
  withHistoryRefresh?(
    run: (foreground: boolean) => Promise<void>,
  ): Promise<void>;
  visibleListIds?(): readonly string[];
  /** The split the user is looking at, before it maps to its coverage list. */
  visibleSplitListId?(): string | null;
  configuration(): Promise<MailSplitConfiguration>;
  visibleThreadIds?(): readonly string[];
  prefetchBody?(
    threadId: string,
    options?: { priority?: boolean },
  ): Promise<InboxThreadDetailResult | PrefetchMailThreadSkipped>;
}

interface MailHistoryContinuation {
  scope: string;
  profileAliases: string | null;
  deletionVersion: string | null;
  startHistoryId: string;
  pageToken: string;
  pagesRead: number;
  changesRead: number;
}

const HISTORY_CONTINUATION_KEY = "historyContinuation";
const PENDING_HISTORY_PREFIX = "pending-history:";
const FAILED_HISTORY_PREFIX = "failed-history:";
const HISTORY_HYDRATION_RETRY_PREFIX = "history-hydration-retry:";
const MAX_PENDING_HISTORY_ATTEMPTS = 3;
const DISK_PAGE_SIZE = 100;
const WARM_THREAD_TARGET = 200;
const COLD_OPEN_VISIBLE_PAGE_BUDGET = 3;
// With background reads paused, only foreground pages fill the visible split.
// A split carved out of the inbox (Important) can hold a handful of a page's
// rows, so keep paging until it has a screenful, within a hard page cap.
const PAUSED_SPLIT_FILL_TARGET = 15;
const PAUSED_SPLIT_FILL_MAX_PAGES = 6;
const MIRROR_SPLIT_FILL_MAX_PAGES = 15;
const WARM_DELAY_MS = 3_500;
const SETTLED_MUTATION_PREFIX = "settled-mutation:";
const SETTLED_THREAD_PREFIX = "settled-thread:";
const REMINDER_TOUCH = "$reminder";
const ARCHIVE_FENCE_PREFIX = "archive-fence:";
class AmbiguousMailAcknowledgement extends Error {}
const POLL_INTERVAL_MS = 45_000;
const PREFETCH_TOP_ROWS = 50;
const MAX_PREFETCH_BODIES_PER_RUN = 100;
const PREFETCH_CONCURRENCY = 2;
const PREFETCH_RETRY_DELAY_MS = 30_000;
const RESTORED_BODY_LIMIT = 150;
const STORED_BODY_LIMIT = 400;
// A warm reopen serves cached rows without a network read, so the first poll
// must not wait out the interval or changes made while closed stay hidden.
const FIRST_POLL_DELAY_MS = 2_000;
const POLL_BACKOFF_MAX_MS = 600_000;
const WAKE_SYNC_MIN_GAP_MS = 15_000;
// A hidden leader skips its polls, so a visible follower announces itself on
// this cadence and the leader keeps polling while the last announcement is
// younger than the TTL.
const PEER_VISIBLE_HEARTBEAT_MS = 30_000;
const PEER_VISIBLE_TTL_MS = 40_000;
const INBOX_SCAN_DELAY_MS = 1_000;
// Background pages the exact-count scan may walk before it waits for the user
// to scroll. Each page is a provider read, and an unbounded walk of a large
// mailbox is what exhausts the Gmail allowance.
const MAX_BACKGROUND_INBOX_SCAN_PAGES = 5;
const MAX_MIRROR_INBOX_SCAN_PAGES = 80;
const MIRROR_INBOX_SCAN_BATCH_PAGES = 5;
const MAX_HISTORY_PAGES = 100;
const FOREGROUND_HISTORY_PAGE_BATCH = 5;
const MAX_HISTORY_CHANGES = 10_000;
const GMAIL_DOMAIN_POLICY_BLOCKED = "gmail_domain_policy_blocked";
// One cheap first-page comparison against Gmail, on the first poll after boot
// and then at most this far apart.
const DRIFT_CHECK_MAX_AGE_MS = 300_000;
// A history read that keeps failing from one cursor will never catch up.
const HISTORY_STALL_RESET_FAILURES = 3;
const HISTORY_STALL_EXEMPT_CODES = new Set([
  GMAIL_DOMAIN_POLICY_BLOCKED,
  "gmail_reconnect_required",
  "gmail_connection_changed",
  "gmail_connection_unavailable",
  "unauthenticated",
  "mail_local_first_disabled",
]);
// An infrastructure fault (5xx, transport failure, cache/database unavailable)
// leaves the history cursor valid, so it must not count as a stall. Counting it
// made a Labs DB timeout burst wipe the cache and re-download the mailbox
// (about 2-3k Gmail calls per rebuild) three sweeps apart.
const HISTORY_STALL_TRANSIENT_CODES = new Set([
  "gmail_provider_unavailable",
  "gmail_network_error",
  "gmail_cache_unavailable",
  "mail_cache_unavailable",
  "mail_history_unavailable",
  "mail_sync_unavailable",
  "internal_error",
]);
// A rebuild re-downloads the mailbox, so at most one stall-driven resetHistory
// per account per window; a second failure inside it means the cause is still
// present and another rebuild would only repeat the Gmail cost.
const HISTORY_RESET_MIN_INTERVAL_MS = 20 * 60_000;
const LEGACY_REFRESH_RETRY_BASE_MS = 30_000;
const LEGACY_REFRESH_RETRY_MAX_MS = 30 * 60_000;
const CALENDAR_DEFER_BASE_MS = 5_000;
const CALENDAR_DEFER_MAX_MS = 5 * 60_000;
const HISTORY_RESET_AT_META_KEY = "historyResetAt";
const MAX_PROFILE_EPOCH_RETRIES = 3;
const MAX_LIST_CONTENTION_RETRIES = 5;
const LIST_CONTENTION_RETRY_BASE_MS = 1_000;
const LIST_CONTENTION_RETRY_MAX_MS = 30_000;
// How long an acknowledged archive keeps a page that still shows the thread in INBOX out of the
// list. Gmail's index lags a write by seconds, so a page fetched right after the acknowledgement
// carries the pre-move labels. The write itself can also sit behind an earlier operation for the same
// conversation that is waiting out a retry backoff, which is how a row archived in a fast burst came
// back up to a minute later; ten minutes covers that wait. Past the window the provider is
// authoritative again, so an archive can never become a permanent hide.
const ARCHIVE_FENCE_HOLD_MS = 10 * 60_000;

type MailProfileWithAliases = MailSyncProfile & {
  aliases?: readonly MailIdentityAlias[];
};
type MailListStateWithMetadataProof = MailListState & {
  metadataTraversalComplete?: boolean;
  mirrorBacked?: boolean | undefined;
  mirrorIncomplete?: boolean | undefined;
  senderResolutionTraversalVersion?: 2;
  calendarPendingThreadIds?: string[];
  calendarKnownCandidateIds?: string[];
  providerQueryVersion?: 9;
  historyProofVersion?: 1;
  inboxPageMatchVersion?: 1;
  folderPageVersion?: 1;
  pendingHistoryProof?: string | undefined;
};

function sameEntries<T>(
  a: readonly T[],
  b: readonly T[],
  same: (left: T, right: T) => boolean = Object.is,
): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let index = 0; index < a.length; index++)
    if (!same(a[index] as T, b[index] as T)) return false;
  return true;
}

function sameMapEntries<K, V>(
  a: ReadonlyMap<K, V>,
  b: ReadonlyMap<K, V>,
): boolean {
  if (a === b) return true;
  if (a.size !== b.size) return false;
  for (const [key, value] of b)
    if (!a.has(key) || !Object.is(a.get(key), value)) return false;
  return true;
}

function sameSplit(a: InboxSplit, b: InboxSplit): boolean {
  return (
    a.id === b.id &&
    a.name === b.name &&
    a.total === b.total &&
    a.capped === b.capped &&
    a.unread === b.unread &&
    a.complete === b.complete
  );
}

function sameSnapshot(
  previous: MailLocalSnapshot,
  next: Omit<MailLocalSnapshot, "revision">,
): boolean {
  return (
    previous.status === next.status &&
    previous.configuration === next.configuration &&
    previous.lists === next.lists &&
    previous.progress === next.progress &&
    previous.splits === next.splits &&
    previous.inboxCount === next.inboxCount &&
    Object.is(previous.error, next.error) &&
    previous.initialSyncComplete === next.initialSyncComplete &&
    previous.backgroundPaused === next.backgroundPaused &&
    previous.providerPaused === next.providerPaused &&
    previous.providerPauseCause === next.providerPauseCause &&
    previous.rateLimit === next.rateLimit &&
    previous.bodies === next.bodies &&
    previous.historyId === next.historyId &&
    (previous.scan ?? null) === (next.scan ?? null)
  );
}

function hasTerminalMetadataScan(state: MailListState): boolean {
  return (
    (state as MailListStateWithMetadataProof).metadataTraversalComplete === true
  );
}

function invalidateUnknownIdentityCoverage(
  states: readonly MailListState[],
): MailListStateWithMetadataProof[] {
  return states.map((state) => ({
    ...state,
    pageToken: null,
    minSort: null,
    complete: false,
    totalEstimate: null,
    metadataTraversalComplete: false,
    senderResolutionTraversalVersion: 2,
    pendingHistoryProof: undefined,
  }));
}

function hasCurrentSenderMetadata(thread: LocalMailThread): boolean {
  return (
    thread.messages.length > 0 &&
    thread.messages.every(
      (message) =>
        message.rawFrom !== undefined &&
        message.senderResolutionVersion === 1 &&
        message.reminderMetadataVersion === 1,
    )
  );
}

function hasCurrentSyncMetadata(thread: LocalMailThread): boolean {
  return (
    hasCurrentSenderMetadata(thread) &&
    typeof thread.historyId === "string" &&
    /^\d+$/.test(thread.historyId)
  );
}

function aliasKey(profile: MailSyncProfile | null): string | null {
  const aliases = (profile as MailProfileWithAliases | null)?.aliases;
  if (!profile) return null;
  const parsedAliases = parseMailIdentityAliases(aliases, profile.accountEmail);
  if (!parsedAliases) return null;
  return JSON.stringify(
    parsedAliases.map((alias) => ({
      email: alias.email,
      isPrimary: alias.isPrimary,
      isDefault: alias.isDefault,
      treatAsAlias: alias.treatAsAlias,
      active: alias.active,
      verificationStatus: alias.verificationStatus ?? null,
    })),
  );
}

function profileFromRecord(value: unknown): MailSyncProfile | null {
  if (
    !value ||
    typeof value !== "object" ||
    !("kind" in value) ||
    value.kind !== "profile" ||
    !("accountEmail" in value) ||
    typeof value.accountEmail !== "string" ||
    !("connectionId" in value) ||
    typeof value.connectionId !== "string" ||
    !("historyId" in value) ||
    typeof value.historyId !== "string"
  )
    return null;
  parseMailIdentityAliases(
    (value as MailProfileWithAliases).aliases,
    value.accountEmail,
  );
  return value as MailSyncProfile;
}

async function visitPages<T, TKey extends IndexableType>(
  readPage: (after: TKey | undefined) => Promise<T[]>,
  keyOf: (row: T) => TKey,
  visit: (page: readonly T[]) => void,
): Promise<void> {
  let page = await readPage(undefined);
  while (page.length === DISK_PAGE_SIZE) {
    // Queue one read while processing the current bounded page. The
    // transaction still produces the same cursor order and page size.
    const last = page.at(-1);
    if (last === undefined) break;
    const next = readPage(keyOf(last));
    try {
      visit(page);
    } finally {
      page = await next;
    }
  }
  visit(page);
}

// A recent-only mirror can run out of pages while the provider still has
// older mail. Only a complete tail proves that those cached threads are gone.
function inboxWindowFloor(
  page: MailSyncPage,
  threads: readonly LocalMailThread[],
): number {
  return page.nextPageToken || page.mirrorComplete === false
    ? Math.min(...threads.map((thread) => thread.sort))
    : -Infinity;
}

function pageDeletedThreadIds(page: MailSyncPage): Set<string> {
  const deleted = new Set(page.deletedThreadIds ?? []);
  if (page.threads.some((thread) => deleted.has(thread.item.threadId))) {
    throw new Error("Mail page contains conflicting thread evidence.");
  }
  return deleted;
}

export class MailProfileChangedError extends Error {
  readonly code = "mail_profile_changed";
}

export class MailHistoryLimitError extends Error {
  readonly code = "mail_history_limit_exceeded";
}

export class MailHistoryContentionError extends Error {
  readonly code = "mail_history_contention";
}

/**
 * The store was closed under a read (scope change, another tab clearing the cache). That is
 * lifecycle, not a failed read: the owner reopens the scope and retries instead of showing it.
 */
export class MailCacheClosedError extends Error {
  constructor() {
    super("The Mail cache is closed.");
    this.name = "MailCacheClosedError";
  }
}

export class MailListContentionError extends Error {
  readonly code = "mail_list_contention";
}

export class MailSyncDriftError extends Error {
  readonly code = "mail_sync_drift";
  readonly errorCode = "mail_sync_drift";

  constructor(
    readonly missingLocally: readonly string[],
    readonly staleLocally: readonly string[],
  ) {
    super(
      `The inbox no longer matches Gmail (${missingLocally.length} missing, ${staleLocally.length} stale); it was resynced.`,
    );
  }
}

export class MailSyncStalledError extends Error {
  readonly code = "mail_sync_stalled";
  readonly errorCode = "mail_sync_stalled";

  constructor(
    readonly failures: number,
    override readonly cause: unknown,
  ) {
    super(
      `Mail history failed ${failures} times from the same cursor; the cache was resynced from Gmail.`,
    );
  }
}

export class MailPendingHistoryHydrationError extends Error {
  readonly errorCode = "mail_pending_history_hydration_failed";

  constructor(
    readonly threadId: string,
    readonly attempts: number,
    override readonly cause?: unknown,
  ) {
    super(
      `Mail could not update a conversation after ${attempts} attempts. Refresh to try again.`,
    );
  }
}

function isTransientHistoryFailure(error: object): boolean {
  const status =
    "status" in error ? Number((error as { status?: unknown }).status) : NaN;
  if (Number.isFinite(status) && status >= 500) return true;
  const code =
    "errorCode" in error
      ? String((error as { errorCode?: unknown }).errorCode)
      : "";
  return HISTORY_STALL_TRANSIENT_CODES.has(code);
}

function countsAsHistoryStall(error: unknown): boolean {
  if (isMailReadCancelled(error)) return false;
  if (error instanceof MailHistoryContentionError) return false;
  if (isRateLimited(error)) return false;
  if (typeof navigator !== "undefined" && !navigator.onLine) return false;
  if (typeof error !== "object" || error === null) return true;
  if (isTransientHistoryFailure(error)) return false;
  return !(
    "errorCode" in error &&
    HISTORY_STALL_EXEMPT_CODES.has(String(error.errorCode))
  );
}

function isRateLimited(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  return (
    ("status" in error && Number(error.status) === 429) ||
    ("errorCode" in error && error.errorCode === "gmail_rate_limited")
  );
}

const RATE_LIMIT_DEFAULT_MS = 30_000;

export function isProviderRateLimit(error: unknown): boolean {
  if (!isRateLimited(error)) return false;
  const details =
    typeof error === "object" && error !== null && "details" in error
      ? (error.details as { source?: unknown } | null | undefined)
      : undefined;
  const source =
    typeof details === "object" && details !== null
      ? details.source
      : undefined;
  return (
    source === undefined || source === "provider" || source === "core_cooldown"
  );
}

function rateLimitSourceOf(error: unknown): string | undefined {
  const source = (error as { details?: { source?: unknown } } | null)?.details
    ?.source;
  return typeof source === "string" ? source : undefined;
}

function providerCooldownMs(error: unknown): number {
  if (typeof error !== "object" || error === null) return 0;
  const delay = "retryAfterMs" in error ? error.retryAfterMs : undefined;
  const headerDelay =
    typeof delay === "number" && Number.isFinite(delay) && delay > 0
      ? delay
      : 0;
  const details = "details" in error ? error.details : undefined;
  const seconds =
    typeof details === "object" &&
    details !== null &&
    !Array.isArray(details) &&
    "retryAfterSeconds" in details
      ? details.retryAfterSeconds
      : undefined;
  const detailDelay =
    typeof seconds === "number" &&
    seconds > 0 &&
    Number.isSafeInteger(seconds) &&
    Number.isSafeInteger(seconds * 1000)
      ? seconds * 1000
      : 0;
  // The HTTP hint is bounded; the structured action detail retains the
  // provider's full cooldown. Neither may shorten the other.
  return Math.max(headerDelay, detailDelay);
}

export function rateLimitRetryDelayMs(error: unknown): number | null {
  if (!isRateLimited(error)) return null;
  return providerCooldownMs(error) || RATE_LIMIT_DEFAULT_MS;
}

function isDomainPolicyBlocked(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "errorCode" in error &&
    error.errorCode === GMAIL_DOMAIN_POLICY_BLOCKED
  );
}

function isInvalidCursorError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "errorCode" in error &&
    error.errorCode === "gmail_invalid_cursor"
  );
}

function errorCodeOf(error: unknown): string {
  if (typeof error !== "object" || error === null) return "";
  const code = (error as { errorCode?: unknown }).errorCode;
  return typeof code === "string" ? code : "";
}

/** The HTTP status a prefetch failure carries, or 0 when it carries none. */
function prefetchErrorStatus(error: unknown): number {
  if (typeof error !== "object" || error === null) return 0;
  const status =
    "status" in error
      ? Number(error.status)
      : "statusCode" in error
        ? Number(error.statusCode)
        : 0;
  if (Number.isFinite(status) && status > 0) return status;
  return errorCodeOf(error) === "gmail_resource_not_found" ? 404 : 0;
}

/** A prefetch the server refused because the mailbox is syncing in the background. */
function isDeferredPrefetch(error: unknown): boolean {
  return errorCodeOf(error) === "gmail_background_deferred";
}

// A provider cursor can expire or stop matching the list; restart that list
// from the top a bounded number of times instead of surfacing an error state.
const MAX_CURSOR_RESETS = 2;

function modifierMutationId(modifier: MailCacheModifier): string {
  const end = modifier.id.indexOf(":");
  return end < 0 ? modifier.id : modifier.id.slice(0, end);
}

export class MailLocalStore {
  readonly database: MailLocalDatabase;
  private readonly subscribers = new Set<(bodyOnly?: true) => void>();
  private bases = new Map<string, LocalMailThread>();
  private readonly removedThreadIds = new Set<string>();
  private readonly goneThreadIds = new Set<string>();
  private membershipsByThread = new Map<string, Set<string>>();
  private readonly modifiers = new MailModifierOverlay();
  /**
   * Threads an acknowledged local mutation moved out of the inbox, kept until a
   * provider page proves the move landed. A page that is not newer than the
   * acknowledgement (or that still reports the old inbox label) cannot reopen
   * the thread, so an in-flight poll cannot make an archived row pop back.
   */
  private readonly archiveFences = new Map<string, MailArchiveFence>();
  private readonly settledMutations = new Set<string>();
  private readonly splitMutationLog: Array<{
    at: number;
    deltas: Map<string, number>;
  }> = [];
  private pendingSplitDeltas = new Map<string, number>();
  private readonly progress = new Map<string, MailListState>();
  private readonly bodies = new Map<string, InboxThreadDetailResult>();
  private readonly bodyPrefetches = new Map<string, Promise<void>>();
  private readonly bodyPrefetchPriorities = new Set<string>();
  private readonly bodyReadGenerations = new Map<string, number>();
  /**
   * Thread ids the provider answered 404 for during a body prefetch. Asking
   * again costs a provider call for a thread that cannot come back, so this
   * session stops prefetching them; the next sync's deletedThreadIds removes
   * the row itself.
   */
  private readonly missingBodies = new Set<string>();
  private readonly bodyPrefetchCooldowns = new Map<
    string,
    { historyId: string | null; generation: number; retryAt: number }
  >();
  private prefetchRetryAt = 0;
  private configuration: MailSplitConfiguration;
  private configurationPreview: MailSplitConfiguration | null = null;
  private snapshot: MailLocalSnapshot;
  private channel: BroadcastChannel | null = null;
  private stopped = false;
  private booted = false;
  private pushSyncPending = false;
  private terminalSyncFailure: unknown = null;
  private restored = false;
  private leader = false;
  private followerListLoads = new Map<
    string,
    { target: number; pageBudget: number }
  >();
  private peerVisibleUntil = 0;
  private detachPeerVisibility: (() => void) | null = null;
  private leaderSyncError: Error | null = null;
  private initializationRequest: Promise<void> | null = null;
  private initializationRetryGeneration = 0;
  private openHistoryRefreshPending = false;
  private lastDriftCheckAt = 0;
  private lastHistoryResetAt = 0;
  private historyFailures = 0;
  private pendingHistoryFailure: MailPendingHistoryHydrationError | null = null;
  private historyId: string | null = null;
  private deletionEpoch = 0;
  private profile: MailSyncProfile | null = null;
  private backgroundPaused = false;
  private deploymentBackgroundPaused = false;
  private providerPaused = false;
  private providerPauseCause: "provider" | "deployment" = "provider";
  private rateLimit: { error: unknown; until: number; at: number } | null =
    null;
  private rateLimitTimer: ReturnType<typeof setTimeout> | null = null;
  private profileEpoch = 0;
  private revision = 0;
  private releaseLeadership: (() => void) | null = null;
  private leadershipRequest: AbortController | null = null;
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private readonly wakeWaiters = new Set<() => void>();
  private pauseUntil = 0;
  private pollGeneration = 0;
  private pollRunning = false;
  private pollBackoffMs = 0;
  private pollBackoffUntil = 0;
  private lastPollEndedAt = 0;
  private detachWakeListeners: (() => void) | null = null;
  private readonly listRequests = new Map<string, Promise<void>>();
  private readonly listContentionRetries = new Map<
    string,
    { target: number; pageBudget: number }
  >();
  // Scheduled retries since the list last finished a walk; past the cap the
  // list stays as it is until the reader or a later sync asks again.
  private readonly listContentionAttempts = new Map<string, number>();
  // Lists that have received at least one fresh sync page in this session.
  // A floor restored from a previous session only describes how deep that
  // session paged; until this session fetches the list, the floor must not
  // hide the cached rows we already hold (that blanks a warm inbox for the
  // whole first sync). Fresh pages switch the floor back on for that list.
  private readonly listsSyncedThisSession = new Set<string>();
  private readonly legacyRefreshScheduled = new Set<string>();
  private readonly legacyRefreshRetry = new Map<
    string,
    { attempts: number; until: number }
  >();
  private readonly calendarRefreshScheduled = new Set<string>();
  private readonly calendarReconciliations = new Map<string, Promise<void>>();
  private readonly calendarUnreadableThreadIds = new Set<string>();
  private readonly calendarDeferred = new Map<
    string,
    { attempts: number; until: number }
  >();
  private calendarDeferredUntil = 0;
  private historyProofScheduled = false;
  private historyContentionRetryScheduled = false;
  private historyContentionRetryGeneration = 0;
  private historyRequest: Promise<void> | null = null;
  private readonly inflightReads = new Map<
    string,
    { read: Promise<MailSyncResponse>; foreground: boolean }
  >();
  // A history reset clears and rebuilds the cache; while that re-sync is in
  // flight the last published rows stay on screen so the inbox does not blank.
  private settlingHistoryReset = false;
  // The pre-clear rows held for rendering during a reset. Publishing routes
  // these through the current modifiers, so optimistic actions still apply.
  private resetPresentationBases: Map<string, LocalMailThread> | null = null;
  private warmRequest: Promise<void> | null = null;
  private inboxScanActive = false;
  private inboxScanQueued = false;
  private inboxScanPages = 0;
  private mirrorSynced = false;
  // Lists walked since the current sync session opened; the session spans the
  // gaps between page requests so the counts never blink off mid-sync.
  private readonly scanLists = new Set<string>();
  private prefetchRequest: Promise<void> | null = null;
  private priorityBodyIds: string[] = [];
  private prefetchRerun = false;
  private bodyWritesSincePrune = 0;
  private bodyPublishScheduled = false;
  private bodyChannelPending = false;
  private domainPolicyError: Error | null = null;
  private serialWrite: Promise<void> = Promise.resolve();
  private hookOwnsSurfaceReturns: boolean = false;
  private contactRelatedCache: {
    key: string;
    value: LocalContactRelated | null;
  } | null = null;
  private routingMemo: {
    settings: MailSplitConfiguration["settings"];
    labels: MailSplitConfiguration["labels"];
    autoLabels: MailSplitConfiguration["autoLabels"];
    aliases: readonly MailIdentityAlias[] | undefined;
    context: MailRoutingContext;
    routeThread: ReturnType<typeof createThreadRouter>;
    routes: WeakMap<LocalMailThread, readonly string[]>;
    splitEvidence: WeakMap<
      LocalMailThread,
      readonly ("complete" | "incomplete" | "needs-refresh")[]
    >;
  } | null = null;

  constructor(
    readonly scope: MailCacheScope,
    private transport: MailLocalTransport,
    database = new MailLocalDatabase(scope),
  ) {
    getMailCacheScopeKey(scope);
    this.database = database;
    this.hookOwnsSurfaceReturns = Boolean(transport.withHistoryRefresh);
    this.configuration = {
      accountEmail: scope.accountEmail,
      settings: createDefaultMailSplitSettings(),
      labels: [],
    };
    this.snapshot = {
      revision: 0,
      status: "opening",
      configuration: this.configuration,
      lists: new Map(),
      progress: new Map(),
      splits: [],
      error: null,
      initialSyncComplete: false,
      bodies: new Map(),
      historyId: null,
    };
  }

  replaceTransport(transport: MailLocalTransport): void {
    this.transport = transport;
    this.hookOwnsSurfaceReturns = Boolean(transport.withHistoryRefresh);
  }

  readonly subscribe = (callback: (bodyOnly?: true) => void) => {
    this.subscribers.add(callback);
    return () => this.subscribers.delete(callback);
  };
  readonly getSnapshot = () => this.snapshot;
  getIdentityAliases() {
    return this.profile?.aliases ?? [];
  }
  getContactRelated(
    selectedThreadId: string,
    openThreadId: string | null,
    folder?: "spam" | "trash",
    messageId?: string | null,
  ) {
    if (this.stopped || !this.restored || !this.profile) return null;
    const aliases = parseMailIdentityAliases(
      this.profile.aliases,
      this.scope.accountEmail,
    );
    if (!aliases) return null;
    try {
      if (
        readActiveMailConnection(
          this.scope.ownerId,
          this.scope.orgId,
          this.scope.accountEmail,
        ) !== this.scope.connectionId
      )
        return null;
    } catch {
      return null;
    }
    const key = JSON.stringify([
      this.snapshot.revision,
      selectedThreadId,
      openThreadId,
      folder,
      messageId ?? null,
    ]);
    if (this.contactRelatedCache?.key === key)
      return this.contactRelatedCache.value;
    const value = localContactRelated(
      [...this.bases.values()],
      selectedThreadId,
      openThreadId,
      (email) => isAccountMailIdentity(aliases, this.scope.accountEmail, email),
      [...this.modifiers.values()],
      folder,
      messageId,
    );
    this.contactRelatedCache = { key, value };
    return value;
  }
  getItemsByThreadIds(threadIds: readonly string[]): InboxThreadItem[] {
    return threadIds.flatMap((id) => {
      const item = this.bases.get(id)?.item;
      return item ? [item] : [];
    });
  }

  getThreadHistoryId(threadId: string): string | null | undefined {
    return this.bases.get(threadId)?.historyId;
  }

  getBodyReadGeneration(threadId: string): number {
    return this.bodyReadGenerations.get(threadId) ?? 0;
  }

  getCoverageListId(listId: string): string {
    const split = this.configuration.settings.splits.find(
      (entry) => entry.externalId === listId,
    );
    return split &&
      !split.isDisabled &&
      (split.type === "important" ||
        split.type === "other" ||
        split.type === "inbox")
      ? "inbox"
      : listId;
  }

  private publish(
    requestedStatus = this.snapshot.status,
    requestedError: unknown | null = this.snapshot.error,
  ): void {
    const status =
      this.domainPolicyError && requestedStatus !== "closed"
        ? "error"
        : requestedStatus;
    const error =
      this.domainPolicyError && requestedStatus !== "closed"
        ? this.domainPolicyError
        : requestedStatus === "closed"
          ? requestedError
          : (requestedError ?? this.pendingHistoryFailure);
    if (this.stopped && status !== "closed") return;
    const routed = new Map<string, LocalMailThread[]>();
    const membershipCounts = new Map<
      string,
      {
        total: number;
        unread: number;
        minSort: number | null;
        rows: LocalMailThread[];
      }
    >();
    const context = this.routingContext();
    const inboxSplitIds = new Set(
      this.configuration.settings.splits
        .filter((split) => split.type !== "inbox")
        .map((split) => split.externalId),
    );
    const inboxCoverage = this.progress.get("inbox");
    const inboxFloor = inboxCoverage?.complete
      ? 0
      : (inboxCoverage?.minSort ?? null);
    const presentationBases =
      this.settlingHistoryReset &&
      this.resetPresentationBases &&
      status !== "closed"
        ? this.resetPresentationBases
        : this.bases;
    const modifiersByThread = new Map<string, MailCacheModifier[]>();
    for (const modifier of this.modifiers.values()) {
      const group = modifiersByThread.get(modifier.threadId);
      if (group) group.push(modifier);
      else modifiersByThread.set(modifier.threadId, [modifier]);
    }
    const pendingSplitDeltas = new Map<string, number>();
    for (const base of presentationBases.values()) {
      if (this.goneThreadIds.has(base.id)) continue;
      const modifiers = modifiersByThread.get(base.id);
      const thread = modifiers ? applyMailModifiers(base, modifiers) : base;
      // A cached thread whose sender metadata is stale re-routes to "other" (or
      // to no custom split) until the background scan refreshes its labels, so
      // its split would blank for the whole first sync even though the row is
      // cached. Keep the persisted membership for those threads so the row
      // renders in the split it was last routed to; the scan replaces the
      // membership when fresh metadata lands. Threads with current metadata
      // still use live routing only, so archive, trash and label changes take
      // effect immediately (same rule as the membership rewrite).
      const baseRoutes = modifiers
        ? routeThreadToLists(thread, this.configuration.settings, context)
        : this.routeBaseThread(base);
      if (modifiers) {
        const priorRoutes = new Set(this.routeBaseThread(base));
        const nextRoutes = new Set(baseRoutes);
        for (const id of priorRoutes)
          if (!nextRoutes.has(id))
            pendingSplitDeltas.set(id, (pendingSplitDeltas.get(id) ?? 0) - 1);
        for (const id of nextRoutes)
          if (!priorRoutes.has(id))
            pendingSplitDeltas.set(id, (pendingSplitDeltas.get(id) ?? 0) + 1);
      }
      let listIds: Iterable<string> = baseRoutes;
      if (!hasCurrentSenderMetadata(base)) {
        const merged = new Set(baseRoutes);
        for (const listId of this.retainedStaleMemberships(thread, merged))
          merged.add(listId);
        listIds = merged;
      }
      for (const listId of listIds) {
        let count = membershipCounts.get(listId);
        if (!count) {
          const coverage = this.progress.get(listId);
          const listFloor = coverage?.complete
            ? 0
            : (coverage?.minSort ?? null);
          const minSort = inboxSplitIds.has(listId)
            ? listFloor === null
              ? inboxFloor
              : inboxFloor === null
                ? listFloor
                : Math.min(listFloor, inboxFloor)
            : listFloor;
          // A floor from the previous session must not hide cached rows on
          // first paint. Apply it only after fetching this list this session.
          count = {
            total: 0,
            unread: 0,
            minSort: this.listsSyncedThisSession.has(listId) ? minSort : null,
            rows: [],
          };
          membershipCounts.set(listId, count);
        }
        count.total += 1;
        if (thread.item.isUnread) count.unread += 1;
        if (count.minSort !== null && thread.sort < count.minSort) continue;
        if (!count.rows.length) routed.set(listId, count.rows);
        count.rows.push(thread);
      }
    }
    this.pendingSplitDeltas = pendingSplitDeltas;
    const previous = this.snapshot;
    const lists = new Map<string, readonly InboxThreadItem[]>();
    for (const [id, rows] of routed) {
      const items = rows
        .sort((a, b) => compareLocalMailThreadsForList(id, a, b))
        .map((thread) => thread.item);
      const prior = previous.lists.get(id);
      lists.set(id, prior && sameEntries(prior, items) ? prior : items);
    }
    const settings = this.configuration.settings;
    const visibleIds = enabledMailSplitIds(settings);
    const splits: InboxSplit[] = visibleIds.flatMap((id) => {
      const definition = settings.splits.find(
        (split) => split.externalId === id,
      );
      if (!definition || definition.isDisabled) return [];
      const count = membershipCounts.get(id) ?? { total: 0, unread: 0 };
      // A count is exact only once the whole list was scanned and every cached
      // thread carries the routing proof this split needs; otherwise it stays
      // provisional (rendered with a "+").
      const inboxState = this.progress.get("inbox") as
        | MailListStateWithMetadataProof
        | undefined;
      const inboxMirrorComplete =
        inboxState?.complete === true &&
        inboxState.settingsRevision === settings.revision &&
        (this.mirrorSynced || inboxState.mirrorBacked === true);
      const coverageComplete =
        this.progress.get(this.getCoverageListId(id))?.complete === true ||
        ((definition.type === "custom" || definition.type === "reminders") &&
          inboxMirrorComplete);
      const complete = coverageComplete && !this.hasLegacyMetadataForList(id);
      return [
        {
          id,
          name: definition.name,
          total: Math.min(1_000, count.total),
          capped: count.total > 1_000,
          unread: Math.min(1_000, count.unread),
          complete,
        },
      ];
    });
    const inboxCount: MailInboxCount = {
      total: membershipCounts.get("inbox")?.total ?? 0,
      complete: inboxCoverage?.complete === true,
    };
    const scan = this.scanProgress(routed);
    const next: Omit<MailLocalSnapshot, "revision"> = {
      status,
      configuration: this.configurationPreview ?? this.configuration,
      lists: sameMapEntries(previous.lists, lists) ? previous.lists : lists,
      progress: sameMapEntries(previous.progress, this.progress)
        ? previous.progress
        : new Map(this.progress),
      splits: sameEntries(previous.splits, splits, sameSplit)
        ? previous.splits
        : splits,
      inboxCount:
        previous.inboxCount?.total === inboxCount.total &&
        previous.inboxCount.complete === inboxCount.complete
          ? previous.inboxCount
          : inboxCount,
      error,
      initialSyncComplete: this.booted,
      ...(this.backgroundPaused ? { backgroundPaused: true } : {}),
      ...(this.providerPaused
        ? { providerPaused: true, providerPauseCause: this.providerPauseCause }
        : {}),
      ...(this.rateLimit && this.rateLimit.until > Date.now()
        ? {
            rateLimit:
              previous.rateLimit?.error === this.rateLimit.error &&
              previous.rateLimit?.until === this.rateLimit.until
                ? previous.rateLimit
                : { error: this.rateLimit.error, until: this.rateLimit.until },
          }
        : {}),
      bodies: sameMapEntries(previous.bodies, this.bodies)
        ? previous.bodies
        : new Map(this.bodies),
      historyId: this.historyId,
      scan:
        previous.scan &&
        scan &&
        previous.scan.loaded === scan.loaded &&
        previous.scan.total === scan.total
          ? previous.scan
          : scan,
    };
    // Sync publishes far more often than anything visible changes; an
    // unchanged snapshot must keep its identity or every subscriber re-renders
    // the whole inbox for nothing.
    if (sameSnapshot(previous, next)) return;
    this.snapshot = { ...next, revision: ++this.revision };
    performance.mark("mail-store-publish");
    for (const subscriber of this.subscribers) subscriber();
  }

  /** Rows downloaded so far against the provider's estimate, across the whole sync session. */
  private scanProgress(
    routed: ReadonlyMap<string, readonly LocalMailThread[]>,
  ): MailLocalScan | null {
    const open =
      this.listRequests.size > 0 ||
      this.warmRequest !== null ||
      this.inboxScanActive;
    if (!open) {
      this.scanLists.clear();
      return null;
    }
    for (const coverageId of this.listRequests.keys())
      this.scanLists.add(coverageId);
    if (!this.scanLists.size) return null;
    let loaded = 0;
    let total: number | null = 0;
    for (const coverageId of this.scanLists) {
      const ids = new Set<string>();
      for (const [listId, threads] of routed)
        if (this.getCoverageListId(listId) === coverageId)
          for (const thread of threads) ids.add(thread.id);
      loaded += ids.size;
      const state = this.progress.get(coverageId);
      const finished =
        state?.complete === true || (state && hasTerminalMetadataScan(state));
      const estimate =
        finished || !state ? ids.size : (state.totalEstimate ?? null);
      total = total === null || estimate === null ? null : total + estimate;
    }
    return { loaded, total };
  }

  private schedule(callback: () => void, delay: number): void {
    if (this.stopped) return;
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      if (!this.stopped) callback();
    }, delay);
    this.timers.add(timer);
  }

  private holdRateLimit(error: unknown): void {
    if (this.stopped || !isProviderRateLimit(error)) return;
    const now = Date.now();
    const cooldown = providerCooldownMs(error) || RATE_LIMIT_DEFAULT_MS;
    this.rateLimit = { error, until: now + cooldown, at: now };
    if (this.rateLimitTimer) clearTimeout(this.rateLimitTimer);
    this.rateLimitTimer = setTimeout(() => {
      this.rateLimitTimer = null;
      this.releaseRateLimit();
    }, cooldown + 1);
  }

  private releaseRateLimit(startedAt = Infinity): void {
    if (!this.rateLimit || this.rateLimit.at > startedAt) return;
    this.rateLimit = null;
    if (this.rateLimitTimer) clearTimeout(this.rateLimitTimer);
    this.rateLimitTimer = null;
    if (!this.stopped) this.publish();
  }

  private async waitForListRetry(): Promise<void> {
    if (this.stopped) throw new MailCacheClosedError();
    await new Promise<void>((resolve) => {
      const wake = () => {
        clearTimeout(timer);
        this.timers.delete(timer);
        this.wakeWaiters.delete(wake);
        resolve();
      };
      const timer = setTimeout(wake, 250);
      this.timers.add(timer);
      this.wakeWaiters.add(wake);
    });
    if (this.stopped) throw new MailCacheClosedError();
  }

  /**
   * Local writes and settings churn under an in-flight page keep invalidating it. That is
   * contention, not a fault: the list is retried on its own bounded schedule and the reader
   * keeps the cached rows (or the empty state), instead of the list area replacing them with
   * "Mail cache changed repeatedly".
   */
  private listContentionAfterRetries(
    listId: string,
    target: number,
    pageBudget: number,
    message: string,
  ): MailListContentionError {
    // The bounded retry and the message stay as they were; only the class changes, so the list
    // keeps its rows and its empty state instead of the list area publishing a cache error.
    this.scheduleListContentionRetry(listId, target, pageBudget);
    return new MailListContentionError(message);
  }

  private scheduleListContentionRetry(
    listId: string,
    target: number,
    pageBudget: number,
  ): void {
    const pending = this.listContentionRetries.get(listId);
    if (pending) {
      pending.target = Math.max(pending.target, target);
      pending.pageBudget = Math.max(pending.pageBudget, pageBudget);
      return;
    }
    const attempt = this.listContentionAttempts.get(listId) ?? 0;
    if (attempt >= MAX_LIST_CONTENTION_RETRIES) return;
    this.listContentionAttempts.set(listId, attempt + 1);
    this.listContentionRetries.set(listId, { target, pageBudget });
    const runRetry = () => {
      const retry = this.listContentionRetries.get(listId);
      if (!retry) return;
      if (this.domainPolicyError) {
        this.listContentionRetries.delete(listId);
        return;
      }
      // Do not let a concurrent, smaller request consume this retry. Wait
      // until it finishes, then run with the accumulated demand ourselves.
      if (!this.leader || this.listRequests.has(listId)) {
        this.schedule(runRetry, 1_000);
        return;
      }
      this.listContentionRetries.delete(listId);
      void this.loadList(listId, retry.target, retry.pageBudget)
        .then(() => {
          if (listId === "inbox" && !this.inboxScanActive)
            this.scheduleInboxScan();
          this.schedule(() => {
            void this.warmLists().catch((error) => this.handleSyncError(error));
          }, WARM_DELAY_MS);
        })
        .catch((error) => this.handleSyncError(error));
    };
    const baseDelay = Math.min(
      LIST_CONTENTION_RETRY_BASE_MS * 2 ** attempt,
      LIST_CONTENTION_RETRY_MAX_MS,
    );
    this.schedule(
      runRetry,
      Math.min(
        LIST_CONTENTION_RETRY_MAX_MS,
        Math.max(250, Math.round(baseDelay * (0.8 + Math.random() * 0.4))),
      ),
    );
  }

  private async beforeNetwork(): Promise<void> {
    this.throwIfDomainPolicyBlocked();
    while (!this.stopped) {
      const delay = this.pauseUntil - Date.now();
      if (delay <= 0) {
        this.throwIfDomainPolicyBlocked();
        return;
      }
      await new Promise<void>((resolve) => {
        const wake = () => {
          clearTimeout(timer);
          this.timers.delete(timer);
          this.wakeWaiters.delete(wake);
          resolve();
        };
        const timer = setTimeout(wake, delay);
        this.timers.add(timer);
        this.wakeWaiters.add(wake);
      });
    }
    throw new MailCacheClosedError();
  }

  private throwIfDomainPolicyBlocked(): void {
    if (this.domainPolicyError) throw this.domainPolicyError;
    if (this.terminalSyncFailure) throw this.terminalSyncFailure;
  }

  private latchDomainPolicyBlocked(error: unknown): Error {
    if (this.domainPolicyError) return this.domainPolicyError;
    const policyError =
      error instanceof Error
        ? error
        : Object.assign(
            new Error("Gmail access is restricted by workspace policy."),
            {
              errorCode: GMAIL_DOMAIN_POLICY_BLOCKED,
              status: 403,
            },
          );
    this.domainPolicyError = policyError;
    this.publish("error", policyError);
    if (this.leader)
      this.channel?.postMessage({
        kind: "sync-error",
        errorCode: GMAIL_DOMAIN_POLICY_BLOCKED,
      });
    return policyError;
  }

  private requestSync(
    request: MailSyncRequest,
    options?: {
      historyRefresh?: boolean;
      visibleFill?: boolean;
      reconciliation?: boolean;
    },
  ): Promise<MailSyncResponse> {
    if (options?.reconciliation) return this.sendSync(request, options);
    const key = this.coalescedReadKey(request);
    if (!key) return this.sendSync(request, options);
    const foreground = Boolean(options?.historyRefresh || options?.visibleFill);
    const inflight = this.inflightReads.get(key);
    if (inflight && (inflight.foreground || !foreground)) return inflight.read;
    const read = this.sendSync(request, options);
    const entry = { read, foreground };
    this.inflightReads.set(key, entry);
    const clear = () => {
      if (this.inflightReads.get(key) === entry) this.inflightReads.delete(key);
    };
    read.then(clear, clear);
    return read;
  }

  private coalescedReadKey(request: MailSyncRequest): string | null {
    if (request.mode === "history")
      return JSON.stringify([
        this.revision,
        this.profileEpoch,
        request.mode,
        request.startHistoryId,
        request.pageToken ?? null,
        request.cachedThreadIds ?? null,
        request.unscoredThreadIds ?? null,
        request.pendingThreads ?? null,
      ]);
    if (request.mode === "thread")
      return JSON.stringify([
        this.revision,
        this.profileEpoch,
        request.mode,
        request.threadId,
      ]);
    if (request.mode === "profile")
      return JSON.stringify([
        this.profileEpoch,
        request.mode,
        request.accountEmail,
      ]);
    if (request.mode === "page" && !request.loadOlder)
      return JSON.stringify([
        this.revision,
        this.profileEpoch,
        request.mode,
        request.listId,
        request.pageToken ?? null,
        request.visibleRowCount ?? null,
      ]);
    return null;
  }

  private async sendSync(
    request: MailSyncRequest,
    options?: {
      historyRefresh?: boolean;
      visibleFill?: boolean;
      reconciliation?: boolean;
    },
  ): Promise<MailSyncResponse> {
    this.throwIfDomainPolicyBlocked();
    const startedAt = Date.now();
    try {
      const response = options
        ? await this.transport.sync(request, options)
        : await this.transport.sync(request);
      this.throwIfDomainPolicyBlocked();
      if (
        !(
          (response.kind === "page" || response.kind === "profile") &&
          response.backgroundPaused === true
        )
      )
        this.releaseRateLimit(startedAt);
      // A paused thread read can be answered from the durable cache, so only a
      // list or profile read proves the pause has lifted.
      if (request.mode !== "thread") {
        // A page or profile answered from the server's mirror is a paused read,
        // not a live one: it must not clear the pause the user is shown.
        const pausedAnswer =
          (response.kind === "page" || response.kind === "profile") &&
          response.backgroundPaused === true;
        this.providerPaused = pausedAnswer;
        if (pausedAnswer) {
          this.backgroundPaused = true;
          this.providerPauseCause =
            response.pauseCause === "deployment" ? "deployment" : "provider";
          if (this.providerPauseCause === "deployment")
            this.deploymentBackgroundPaused = true;
        } else {
          const wasBackgroundPaused = this.backgroundPaused;
          if (request.mode === "profile")
            this.deploymentBackgroundPaused = false;
          this.backgroundPaused = this.deploymentBackgroundPaused;
          if (wasBackgroundPaused && !this.backgroundPaused) {
            this.resumePollingAfterPauseLift();
            if (!this.stopped) this.publish();
          }
        }
      }
      return response;
    } catch (error) {
      if (isDomainPolicyBlocked(error)) this.latchDomainPolicyBlocked(error);
      throw this.domainPolicyError ?? error;
    }
  }

  private async requestConfiguration(): Promise<MailSplitConfiguration> {
    this.throwIfDomainPolicyBlocked();
    try {
      const configuration = await this.transport.configuration();
      this.throwIfDomainPolicyBlocked();
      return configuration;
    } catch (error) {
      if (isDomainPolicyBlocked(error)) this.latchDomainPolicyBlocked(error);
      throw this.domainPolicyError ?? error;
    }
  }

  private async requestPrefetchBody(
    threadId: string,
    priority = false,
  ): Promise<InboxThreadDetailResult | PrefetchMailThreadSkipped> {
    this.throwIfDomainPolicyBlocked();
    if (!this.transport.prefetchBody)
      throw new Error("Mail body prefetch is unavailable.");
    try {
      const detail = priority
        ? await this.transport.prefetchBody(threadId, { priority: true })
        : await this.transport.prefetchBody(threadId);
      this.throwIfDomainPolicyBlocked();
      return detail;
    } catch (error) {
      if (isDomainPolicyBlocked(error)) this.latchDomainPolicyBlocked(error);
      throw this.domainPolicyError ?? error;
    }
  }

  pauseBackgroundForPaint(durationMs = 1_250): void {
    this.pauseUntil = Math.max(this.pauseUntil, Date.now() + durationMs);
    pauseMailNavigationReads(durationMs);
  }

  waitForBackgroundNetwork(): Promise<void> {
    return this.beforeNetwork();
  }

  observeProviderFailure(error: unknown): void {
    if (isDomainPolicyBlocked(error)) this.latchDomainPolicyBlocked(error);
    else if (isProviderRateLimit(error)) {
      this.holdRateLimit(error);
      this.publish();
    }
  }

  private verifyResponse(response: MailSyncResponse): void {
    if (
      response.accountEmail.toLowerCase() !==
        this.scope.accountEmail.toLowerCase() ||
      response.connectionId !== this.scope.connectionId
    )
      throw new Error(
        "Mail sync response belongs to a different mailbox or connection.",
      );
  }

  async open(profile: MailSyncProfile): Promise<void> {
    this.deploymentBackgroundPaused = profile.backgroundPaused === true;
    this.backgroundPaused = this.deploymentBackgroundPaused;
    this.verifyResponse(profile);
    // A store can be opened again on a database an earlier store closed (a
    // reopen after sign-out, or a second store on the same cache). Dexie keeps
    // the handle closed, so every read after that would throw
    // DatabaseClosedError; reopen it before touching the cache.
    if (!this.database.isOpen()) await this.database.open();
    parseMailIdentityAliases(
      (profile as MailProfileWithAliases).aliases,
      profile.accountEmail,
    );
    // Fast path: a warm cache already has its profile, so read it without the
    // cross-tab connection lock. Waiting on that lock is what stalled first
    // paint for ~15 s when other Mail tabs were mid-sync. Only take the lock
    // when the profile actually needs to be written.
    let stored: MailCacheMeta | null = null;
    try {
      const savedScope = await this.database.meta.get("scope");
      if (savedScope && savedScope.value !== getMailCacheScopeKey(this.scope))
        throw new Error(
          "Mail cache identity does not match its granted connection.",
        );
      stored = savedScope
        ? ((await this.database.meta.get("profile")) ?? null)
        : null;
    } catch (error) {
      if (
        error instanceof Error &&
        error.message ===
          "Mail cache identity does not match its granted connection."
      )
        throw error;
      stored = null;
    }
    if (!stored) {
      stored = await withMailConnectionLock(async () => {
        if (this.stopped) return null;
        await this.database.verifyScope();
        if (this.stopped) return null;
        return this.database.transaction(
          "rw",
          [this.database.meta, this.database.lists],
          async () => {
            const current = await this.database.meta.get("profile");
            if (current) return current;
            if (this.stopped) return null;
            const existingLists = await this.database.lists.toArray();
            if (this.stopped) return null;
            const invalidated =
              invalidateUnknownIdentityCoverage(existingLists);
            await this.database.meta.put({ key: "profile", value: profile });
            if (invalidated.length)
              await this.database.lists.bulkPut(invalidated);
            return { key: "profile", value: profile };
          },
        );
      }, true);
    }
    if (this.stopped) return;
    if (stored) {
      if (typeof stored.value === "string")
        throw new Error("The cached Mail profile is unreadable.");
      const persistedProfile = profileFromRecord(stored.value);
      if (!persistedProfile)
        throw new Error("The cached Mail profile is invalid.");
      this.verifyResponse(persistedProfile);
      this.profile = persistedProfile;
    }
    this.profileEpoch += 1;
    await this.restore();
    if (this.stopped) return;
    if (
      !parseMailIdentityAliases(
        (this.profile as MailProfileWithAliases | null)?.aliases,
        this.profile?.accountEmail ?? this.scope.accountEmail,
      )
    )
      await this.invalidateCoverage(this.allListIds(), {
        preserveIncomplete: true,
      });
    else await this.invalidateLegacyCoverage();
    if (this.stopped) return;
    this.restored = true;
    this.booted =
      this.bases.size > 0 || this.progress.get("inbox")?.complete === true;
    this.openHistoryRefreshPending = this.historyId !== null;
    this.publish(this.booted ? "ready" : "opening", null);
    // Paint cached rows before the write transaction. A second full list
    // rebuild only helps if that transaction promoted a list to complete.
    const coverageChanged = await this.completeExhaustedLists();
    if (this.stopped) return;
    if (coverageChanged) this.publish(this.booted ? "ready" : "opening", null);
    if (typeof BroadcastChannel !== "undefined") {
      this.channel = new BroadcastChannel(
        `mail-2-local:${getMailCacheScopeKey(this.scope)}`,
      );
      this.channel.onmessage = (event: MessageEvent<unknown>) => {
        const message = event.data;
        if (
          message &&
          typeof message === "object" &&
          "kind" in message &&
          message.kind === "clear"
        ) {
          this.close();
          return;
        }
        if (
          message &&
          typeof message === "object" &&
          "kind" in message &&
          message.kind === "load-list"
        ) {
          if (
            this.leader &&
            "listId" in message &&
            typeof message.listId === "string" &&
            "target" in message &&
            typeof message.target === "number" &&
            Number.isSafeInteger(message.target) &&
            message.target > 0 &&
            message.target <= 10_000
          )
            void this.loadList(message.listId, message.target).catch((error) =>
              this.handleSyncError(error),
            );
          return;
        }
        if (this.stopped || !message || typeof message !== "object") return;
        if ("kind" in message && message.kind === "peer-visible") {
          if (Object.keys(message).length === 1 && this.leader)
            this.notePeerVisible();
          return;
        }
        if ("kind" in message && message.kind === "push-sync") {
          if (Object.keys(message).length === 1 && this.leader)
            this.requestPushSync();
          return;
        }
        if ("kind" in message && message.kind === "retry-initial-sync") {
          if (
            Object.keys(message).length !== 1 ||
            !this.leader ||
            this.domainPolicyError ||
            this.hasUsableInbox() ||
            !this.profile
          )
            return;
          void this.initializeWithRetry(this.profile);
          return;
        }
        if ("kind" in message && message.kind === "sync-error") {
          const messageKeys = Object.keys(message);
          const rateLimited =
            messageKeys.length >= 2 &&
            messageKeys.every((key) =>
              ["kind", "errorCode", "source", "retryAfterMs"].includes(key),
            ) &&
            "errorCode" in message &&
            message.errorCode === "gmail_rate_limited";
          const policyDenial =
            messageKeys.length === 2 &&
            messageKeys.includes("kind") &&
            messageKeys.includes("errorCode") &&
            "errorCode" in message &&
            message.errorCode === GMAIL_DOMAIN_POLICY_BLOCKED;
          if (
            (messageKeys.length !== 1 && !policyDenial && !rateLimited) ||
            this.leader
          )
            return;
          if (rateLimited) {
            const retryAfterMs =
              "retryAfterMs" in message &&
              typeof message.retryAfterMs === "number" &&
              Number.isFinite(message.retryAfterMs) &&
              message.retryAfterMs > 0
                ? message.retryAfterMs
                : undefined;
            const source =
              "source" in message && typeof message.source === "string"
                ? message.source
                : undefined;
            this.holdRateLimit(
              Object.assign(new Error("Gmail rate limited the leader tab."), {
                errorCode: "gmail_rate_limited",
                status: 429,
                retryAfterMs,
                details: source ? { source } : null,
              }),
            );
            this.publish();
          } else if (policyDenial) {
            const error = Object.assign(
              new Error("Gmail access is restricted by workspace policy."),
              {
                errorCode: GMAIL_DOMAIN_POLICY_BLOCKED,
                status: 403,
              },
            );
            this.leaderSyncError = error;
            this.latchDomainPolicyBlocked(error);
          } else if (!this.hasUsableInbox()) {
            this.leaderSyncError = Object.assign(new Error(), {
              errorCode: "mail_sync_leader_failed",
            });
            this.publish("error", this.leaderSyncError);
          }
          return;
        }
        if (
          !("kind" in message) ||
          message.kind !== "changed" ||
          !("revision" in message) ||
          typeof message.revision !== "number" ||
          !Number.isSafeInteger(message.revision) ||
          message.revision < 0 ||
          Object.keys(message).length !== 2
        )
          return;
        void this.restore()
          .then(() => {
            if (this.stopped) return;
            this.booted ||=
              this.bases.size > 0 ||
              this.progress.get("inbox")?.complete === true;
            if (
              !this.domainPolicyError &&
              this.progress.get("inbox")?.complete === true
            )
              this.leaderSyncError = null;
            this.publish(
              this.domainPolicyError || this.leaderSyncError
                ? "error"
                : this.booted
                  ? "ready"
                  : "opening",
              this.domainPolicyError ?? this.leaderSyncError,
            );
          })
          .catch((error) => {
            if (!this.stopped) this.publish("error", error);
          });
      };
    }
    this.announceVisibilityToLeader();
    const lead = async () => {
      if (this.stopped) return;
      this.leader = true;
      try {
        await this.initializeWithRetry(this.profile ?? profile);
        for (const [listId, request] of this.followerListLoads) {
          this.followerListLoads.delete(listId);
          if (!this.stopped)
            void this.loadList(
              listId,
              request.target,
              request.pageBudget,
            ).catch((error) => this.handleSyncError(error));
        }
        if (!this.stopped)
          await new Promise<void>((resolve) => {
            this.releaseLeadership = resolve;
          });
      } finally {
        // Releasing the lock on any exit must also end leadership here, or
        // this tab keeps syncing while the next tab takes the lock.
        this.leader = false;
      }
    };
    if (typeof navigator !== "undefined" && navigator.locks) {
      // Queue for the lock rather than polling with ifAvailable: a reload
      // starts this document before the old one releases it, and a missed
      // try left the new page without sync for a whole poll interval.
      this.leadershipRequest = new AbortController();
      navigator.locks
        .request(
          `mail-2-sync:${getMailCacheScopeKey(this.scope)}`,
          { signal: this.leadershipRequest.signal },
          lead,
        )
        .catch((error) => {
          if (!this.stopped) this.handleSyncError(error);
        });
    } else {
      this.publish(
        "error",
        new Error(
          "This browser does not support the Web Locks required for safe multi-tab Mail sync.",
        ),
      );
    }
  }

  private notePeerVisible(): void {
    const wasStale = Date.now() >= this.peerVisibleUntil;
    this.peerVisibleUntil = Date.now() + PEER_VISIBLE_TTL_MS;
    if (
      !wasStale ||
      typeof document === "undefined" ||
      document.visibilityState !== "hidden" ||
      !this.booted ||
      this.pollRunning ||
      this.domainPolicyError ||
      this.hasTerminalSyncFailure() ||
      (typeof navigator !== "undefined" && navigator.onLine === false) ||
      Date.now() < this.pollBackoffUntil ||
      Date.now() - this.lastPollEndedAt < WAKE_SYNC_MIN_GAP_MS
    )
      return;
    this.schedulePoll(0, true);
  }

  // Only the leader polls and it skips while its own tab is hidden, so a
  // visible follower tells it that someone is looking.
  private announceVisibilityToLeader(): void {
    if (
      this.detachPeerVisibility ||
      typeof document === "undefined" ||
      !this.channel
    )
      return;
    const announce = () => {
      if (this.stopped || this.leader || document.visibilityState === "hidden")
        return;
      this.channel?.postMessage({ kind: "peer-visible" });
    };
    // Not in this.timers: a leader or denied store must still see none pending.
    let timer: ReturnType<typeof setTimeout> | null = null;
    const heartbeat = () => {
      if (this.stopped || this.leader || this.domainPolicyError) return;
      announce();
      timer = setTimeout(heartbeat, PEER_VISIBLE_HEARTBEAT_MS);
    };
    const forwardPush = (event: Event) => {
      if (this.stopped || this.leader) return;
      const detail = (
        event as CustomEvent<{ accountEmail?: unknown } | null | undefined>
      ).detail;
      const accountEmail =
        detail && typeof detail === "object" ? detail.accountEmail : undefined;
      if (
        typeof accountEmail === "string" &&
        accountEmail === this.scope.accountEmail.toLowerCase()
      )
        this.requestPushSync();
    };
    document.addEventListener("visibilitychange", announce);
    if (typeof window !== "undefined")
      window.addEventListener(MAIL_INBOX_PUSH_EVENT, forwardPush);
    this.detachPeerVisibility = () => {
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", announce);
      if (typeof window !== "undefined")
        window.removeEventListener(MAIL_INBOX_PUSH_EVENT, forwardPush);
    };
    heartbeat();
  }

  private async restore(): Promise<void> {
    await this.serialWrite;
    const serialAtRead = this.serialWrite;
    const restored = await this.database.transaction(
      "r",
      [
        this.database.meta,
        this.database.lists,
        this.database.modifiers,
        this.database.memberships,
        this.database.threads,
        this.database.bodies,
      ],
      async () => {
        const membershipsByThread = new Map<string, Set<string>>();
        const bases = new Map<string, LocalMailThread>();
        // Derive routes in the existing bounded IndexedDB turns. Waiting for
        // every page first would evaluate thousands of splits in one task.
        const configuration = await this.database.meta.get("configuration");
        const routing =
          configuration &&
          typeof configuration.value !== "string" &&
          "settings" in configuration.value
            ? this.createRoutingMemo(configuration.value)
            : null;
        const [
          profileRecord,
          cursor,
          lists,
          modifiers,
          settledKeys,
          archiveFenceRecords,
          cachedBodies,
        ] = await Promise.all([
          this.database.meta.get("profile"),
          this.database.meta.get("historyId"),
          this.database.lists.toArray(),
          this.database.modifiers.toArray(),
          this.database.meta
            .where("key")
            .startsWith(SETTLED_MUTATION_PREFIX)
            .primaryKeys(),
          this.database.meta
            .where("key")
            .startsWith(ARCHIVE_FENCE_PREFIX)
            .toArray(),
          this.database.bodies
            .orderBy("cachedAt")
            .reverse()
            .limit(RESTORED_BODY_LIMIT)
            .toArray(),
          visitPages(
            (after) =>
              (after === undefined
                ? this.database.memberships.orderBy(":id")
                : this.database.memberships.where(":id").above(after)
              )
                .limit(DISK_PAGE_SIZE)
                .primaryKeys(),
            (key) => key,
            (page) => {
              for (const [listId, threadId] of page) {
                const listIds = membershipsByThread.get(threadId) ?? new Set();
                listIds.add(listId);
                membershipsByThread.set(threadId, listIds);
              }
            },
          ),
          visitPages(
            (after) =>
              (after === undefined
                ? this.database.threads.orderBy(":id")
                : this.database.threads.where(":id").above(after)
              )
                .limit(DISK_PAGE_SIZE)
                .toArray(),
            (thread) => thread.id,
            (page) => {
              for (const thread of page) {
                bases.set(thread.id, thread);
                if (routing) {
                  this.routeBaseThread(thread, routing);
                  if (hasCurrentSyncMetadata(thread))
                    this.splitEvidenceStates(thread, routing);
                }
              }
            },
          ),
        ]);
        return {
          profileRecord,
          configuration,
          routing,
          cursor,
          lists,
          modifiers,
          membershipsByThread,
          bases,
          cachedBodies,
          settledKeys,
          archiveFenceRecords,
        };
      },
    );
    if (this.stopped) return;
    if (serialAtRead !== this.serialWrite) {
      await this.serialWrite;
      return this.restore();
    }
    let persistedProfileChanged = false;
    if (restored.profileRecord) {
      if (typeof restored.profileRecord.value === "string")
        throw new Error("The cached Mail profile is unreadable.");
      const persistedProfile = profileFromRecord(restored.profileRecord.value);
      if (!persistedProfile)
        throw new Error("The cached Mail profile is invalid.");
      this.verifyResponse(persistedProfile);
      persistedProfileChanged =
        aliasKey(this.profile) !== aliasKey(persistedProfile);
      if (persistedProfileChanged) {
        this.profile = persistedProfile;
        this.profileEpoch += 1;
      }
    }
    if (
      restored.configuration &&
      typeof restored.configuration.value !== "string" &&
      "settings" in restored.configuration.value
    )
      this.configuration = restored.configuration.value;
    // The normal memo identity guard discards work for a superseded profile.
    this.routingMemo = restored.routing;
    if (restored.cursor && typeof restored.cursor.value === "string")
      this.historyId = restored.cursor.value;
    this.progress.clear();
    for (const list of restored.lists) {
      // Old folder cursors and completion flags describe the inbox mirror.
      if (
        mailboxFolderQueries.has(list.id) &&
        (list as MailListStateWithMetadataProof).folderPageVersion !== 1
      )
        continue;
      this.progress.set(list.id, list);
    }
    // Both maps belong to this read. Adopt them only after checking the
    // write sequence and profile, without copying the whole mailbox again.
    this.membershipsByThread = restored.membershipsByThread;
    this.settledMutations.clear();
    for (const key of restored.settledKeys)
      if (typeof key === "string")
        this.settledMutations.add(key.slice(SETTLED_MUTATION_PREFIX.length));
    this.modifiers.clear();
    for (const modifier of restored.modifiers)
      if (!this.settledMutations.has(modifierMutationId(modifier)))
        this.modifiers.set(modifier.id, modifier);
    // A fence we cannot read is dropped rather than enforced: an unreadable
    // record must not hold a thread out of the inbox forever, and the next
    // provider page re-establishes the truth.
    this.archiveFences.clear();
    for (const record of restored.archiveFenceRecords ?? []) {
      if (!record || typeof record.key !== "string") continue;
      const threadId = decodeURIComponent(
        record.key.slice(ARCHIVE_FENCE_PREFIX.length),
      );
      if (!threadId) continue;
      try {
        this.archiveFences.set(
          threadId,
          readMailArchiveFence(record.value, {
            connectionId: this.scope.connectionId,
            threadId,
          }),
        );
      } catch {}
    }
    this.bases = restored.bases;
    for (const thread of this.bases.values()) {
      const ids = this.membershipsByThread.get(thread.id) ?? new Set();
      for (const listId of this.routeBaseThread(thread)) ids.add(listId);
      this.membershipsByThread.set(thread.id, ids);
    }
    this.bodies.clear();
    for (const body of restored.cachedBodies)
      if (this.bases.get(body.threadId)?.historyId === body.historyId)
        this.bodies.set(body.threadId, body.detail);
    if (
      (this.profile &&
        !parseMailIdentityAliases(
          (this.profile as MailProfileWithAliases).aliases,
          this.profile.accountEmail,
        )) ||
      persistedProfileChanged
    )
      await this.invalidateCoverage(this.allListIds(), {
        preserveIncomplete: true,
      });
    else await this.invalidateLegacyCoverage();
    await this.invalidateHistoryProofCoverage();
    const inboxState = this.progress.get("inbox") as
      | MailListStateWithMetadataProof
      | undefined;
    if (inboxState && inboxState.inboxPageMatchVersion !== 1)
      await this.invalidateCoverage(new Set(["inbox"]), {
        requiredVersions: { inboxPageMatchVersion: 1 },
      });
    await this.invalidateCustomQueryCoverage();
    if (
      this.configuration.settings.splits.some(
        (split) =>
          (split.type === "custom" || split.type === "reminders") &&
          !split.isDisabled &&
          split.query.trim(),
      )
    ) {
      await this.invalidateCoverage(
        new Set(["important", "other"].filter((id) => this.progress.has(id))),
        { preserveIncomplete: true },
      );
    }
    if (this.stopped || !this.restored) return;
    await this.completeExhaustedLists();
  }

  private autoLabelKey(configuration: MailSplitConfiguration): string {
    return JSON.stringify(
      [...(configuration.autoLabels ?? [])].sort((a, b) =>
        a.id.localeCompare(b.id),
      ),
    );
  }

  private routingMetadataKey(configuration: MailSplitConfiguration): string {
    return JSON.stringify({
      autoLabels: this.autoLabelKey(configuration),
      labels: configuration.labels,
      canUseAutoLabels: configuration.canUseAutoLabels,
    });
  }

  private async matchesPersistedConfiguration(
    expected: MailSplitConfiguration,
  ): Promise<boolean> {
    const record = await this.database.meta.get("configuration");
    if (
      !record ||
      typeof record.value === "string" ||
      !("settings" in record.value)
    )
      return false;
    return (
      record.value.settings.revision === expected.settings.revision &&
      this.routingMetadataKey(record.value) ===
        this.routingMetadataKey(expected)
    );
  }

  private getRoutingMemo() {
    const aliases = (this.profile as MailProfileWithAliases | null)?.aliases;
    const settings = this.configuration.settings;
    const labels = this.configuration.labels;
    const autoLabels = this.configuration.autoLabels;
    const current = this.routingMemo;
    if (
      current &&
      current.settings === settings &&
      current.labels === labels &&
      current.autoLabels === autoLabels &&
      current.aliases === aliases
    ) {
      return current;
    }
    this.routingMemo = this.createRoutingMemo(this.configuration);
    return this.routingMemo;
  }

  private createRoutingMemo(configuration: MailSplitConfiguration) {
    const { settings, labels, autoLabels } = configuration;
    const aliases = (this.profile as MailProfileWithAliases | null)?.aliases;
    const context: MailRoutingContext = {
      accountEmail: this.scope.accountEmail,
      ...(aliases ? { aliases } : {}),
      labels,
      ...(autoLabels ? { autoLabels } : {}),
    };
    return {
      settings,
      labels,
      autoLabels,
      aliases,
      context,
      routeThread: createThreadRouter(settings),
      routes: new WeakMap<LocalMailThread, readonly string[]>(),
      splitEvidence: new WeakMap<
        LocalMailThread,
        readonly ("complete" | "incomplete" | "needs-refresh")[]
      >(),
    };
  }

  private routingContext(): MailRoutingContext {
    return this.getRoutingMemo().context;
  }

  private routeBaseThread(
    base: LocalMailThread,
    memo = this.getRoutingMemo(),
  ): readonly string[] {
    const cached = memo.routes.get(base);
    if (cached) return cached;
    const computed = memo.routeThread(base, memo.context);
    memo.routes.set(base, computed);
    return computed;
  }

  /**
   * Persisted memberships that may outlive a stale-metadata write. Stale sender
   * metadata only excuses a blank first paint: the thread must still route to
   * the inbox, and only enabled inbox splits may be retained. Folder routes are
   * metadata-independent, so a Move/archive that removes INBOX drops the old
   * split memberships immediately. A custom/reminder split is skipped when the
   * cached messages already prove the query does not match; unknown evidence is
   * kept until the scan refreshes it.
   */
  private retainedStaleMemberships(
    thread: LocalMailThread,
    routed: ReadonlySet<string>,
  ): Set<string> {
    const retained = new Set<string>();
    if (!routed.has("inbox")) return retained;
    const settings = this.configuration.settings;
    const enabled = new Set(enabledMailSplitIds(settings));
    const context = this.routingContext();
    for (const listId of this.membershipsByThread.get(thread.id) ?? []) {
      if (routed.has(listId) || !enabled.has(listId)) continue;
      const split = settings.splits.find(
        (entry) => entry.externalId === listId,
      );
      if (!split || split.isDisabled) continue;
      if (
        (split.type === "important" || split.type === "other") &&
        settings.splits.some(
          (candidate) =>
            (candidate.type === "custom" || candidate.type === "reminders") &&
            !candidate.isDisabled &&
            !candidate.leaveThreadsInImportantOther &&
            routed.has(candidate.externalId),
        )
      )
        continue;
      if (split.type === "custom" || split.type === "reminders") {
        if (!split.query.trim()) continue;
        const knownMiss = split.calendarClassification
          ? evaluateCalendarSplit(thread, split.query, context) === "no-match"
          : (() => {
              const assessment = assessMessageSplit(
                thread.messages,
                split.query,
                context,
              );
              return assessment.status === "complete" && !assessment.matches;
            })();
        if (knownMiss) continue;
      }
      retained.add(listId);
    }
    return retained;
  }

  private async matchesPersistedProfile(): Promise<boolean> {
    const record = await this.database.meta.get("profile");
    if (!record || typeof record.value === "string")
      return this.profile === null;
    if (!("kind" in record.value) || record.value.kind !== "profile")
      return false;
    const profile = record.value as MailSyncProfile;
    this.verifyResponse(profile);
    return aliasKey(profile) === aliasKey(this.profile);
  }

  private allListIds(): Set<string> {
    return new Set([
      "inbox",
      ...this.progress.keys(),
      ...this.configuration.settings.order,
      "folder:starred",
      "folder:sent",
      "folder:done",
    ]);
  }

  private legacyMetadataListIds(thread: LocalMailThread): Set<string> {
    const listIds = new Set(this.membershipsByThread.get(thread.id) ?? []);
    for (const listId of this.routeBaseThread(thread)) listIds.add(listId);
    if (
      thread.item.labels.includes("INBOX") ||
      thread.messages.some((message) => message.labelIds.includes("INBOX"))
    ) {
      listIds.add("inbox");
      listIds.add("important");
      listIds.add("other");
      for (const split of this.configuration.settings.splits)
        listIds.add(split.externalId);
      for (const listId of this.configuration.settings.order)
        listIds.add(listId);
    }
    return listIds;
  }

  private splitEvidenceStates(
    thread: LocalMailThread,
    memo = this.getRoutingMemo(),
  ) {
    if (!thread.item.labels.includes("INBOX")) return [];
    const cached = memo.splitEvidence.get(thread);
    if (cached) return cached;
    const states = memo.settings.splits
      .filter(
        (split) =>
          (split.type === "custom" || split.type === "reminders") &&
          !split.isDisabled &&
          !isAiSplitDefinition(split) &&
          split.query.trim(),
      )
      .map((split) =>
        split.calendarClassification
          ? evaluateCalendarSplit(thread, split.query, memo.context) ===
            "unknown"
            ? ("incomplete" as const)
            : ("complete" as const)
          : assessMessageSplit(thread.messages, split.query, memo.context)
              .status,
      );
    memo.splitEvidence.set(thread, states);
    return states;
  }

  private needsSplitEvidenceRefresh(thread: LocalMailThread): boolean {
    return this.splitEvidenceStates(thread).includes("needs-refresh");
  }

  private hasLegacyMetadataForList(listId: string): boolean {
    if (!this.profile) return true;
    // A split's own list is provisional until its provider query reached the
    // last page with no calendar candidate awaiting evidence. Important and
    // Other come from the complete Inbox and the per-thread split evidence
    // below, so they do not wait for every split's query to be scanned.
    const inboxState = this.progress.get("inbox") as
      | MailListStateWithMetadataProof
      | undefined;
    const inboxMirrorComplete =
      inboxState?.complete === true &&
      inboxState.settingsRevision === this.configuration.settings.revision &&
      (this.mirrorSynced || inboxState.mirrorBacked === true);
    const queryUnproven = (
      split: (typeof this.configuration.settings.splits)[number],
    ) => {
      const state = this.progress.get(split.externalId) as
        | MailListStateWithMetadataProof
        | undefined;
      if (
        inboxMirrorComplete &&
        (!split.calendarClassification ||
          !state?.calendarPendingThreadIds?.length)
      )
        return false;
      return !(
        state?.providerQueryVersion === 9 &&
        hasTerminalMetadataScan(state) &&
        !state.calendarPendingThreadIds?.length
      );
    };
    if (
      this.configuration.settings.splits.some(
        (split) =>
          (split.type === "custom" || split.type === "reminders") &&
          !split.isDisabled &&
          !isAiSplitDefinition(split) &&
          split.query.trim() &&
          split.externalId === listId &&
          queryUnproven(split),
      )
    )
      return true;
    if (
      !parseMailIdentityAliases(
        (this.profile as MailProfileWithAliases).aliases,
        this.profile.accountEmail,
      )
    )
      return true;
    const splitList =
      listId === "inbox" ||
      listId === "important" ||
      listId === "other" ||
      this.configuration.settings.order.includes(listId);
    const rivalList =
      listId === "important"
        ? "other"
        : listId === "other"
          ? "important"
          : null;
    for (const thread of this.bases.values()) {
      // Split evidence can only move a thread out of Important or Other, never
      // from one to the other, so a thread routed to the rival cannot change
      // what this list shows.
      if (rivalList && this.routeBaseThread(thread).includes(rivalList))
        continue;
      const incomplete =
        !hasCurrentSyncMetadata(thread) ||
        (splitList &&
          this.splitEvidenceStates(thread).some(
            (state) => state !== "complete",
          ));
      if (incomplete && this.legacyMetadataListIds(thread).has(listId))
        return true;
    }
    return false;
  }

  private async invalidateCoverage(
    listIds: ReadonlySet<string>,
    options: {
      preserveIncomplete?: boolean;
      requiredVersions?: Partial<
        Pick<
          MailListStateWithMetadataProof,
          | "senderResolutionTraversalVersion"
          | "providerQueryVersion"
          | "historyProofVersion"
          | "inboxPageMatchVersion"
        >
      >;
    } = {},
  ): Promise<boolean> {
    const requiredVersions = options.requiredVersions ?? {};
    const task = this.serialWrite.then(async () => {
      if (this.stopped) return false;
      const invalidated: MailListStateWithMetadataProof[] = [];
      for (const listId of listIds) {
        const old = this.progress.get(listId);
        const currentVersions = Object.entries(requiredVersions).every(
          ([key, value]) => old && Reflect.get(old, key) === value,
        );
        const alreadyInvalidated =
          old &&
          old.settingsRevision === this.configuration.settings.revision &&
          old.pageToken === null &&
          old.minSort === null &&
          old.totalEstimate === null &&
          !hasTerminalMetadataScan(old) &&
          !old.complete;
        if (
          currentVersions &&
          old &&
          ((options.preserveIncomplete && !old.complete) || alreadyInvalidated)
        )
          continue;
        invalidated.push({
          ...old,
          id: listId,
          settingsRevision: this.configuration.settings.revision,
          pageToken: null,
          minSort: null,
          complete: false,
          totalEstimate: null,
          metadataTraversalComplete: false,
          mirrorIncomplete: undefined,
          senderResolutionTraversalVersion: 2,
          pendingHistoryProof: undefined,
          ...requiredVersions,
        });
      }
      if (!invalidated.length) return false;
      await this.database.transaction("rw", this.database.lists, () =>
        this.database.lists.bulkPut(invalidated),
      );
      if (this.stopped) return false;
      for (const state of invalidated) this.progress.set(state.id, state);
      return true;
    });
    this.serialWrite = task.then(
      () => undefined,
      () => undefined,
    );
    return task;
  }

  private async invalidateHistoryProofCoverage(): Promise<boolean> {
    const ids = new Set(
      [...this.progress.values()]
        .filter(
          (state) =>
            (state as MailListStateWithMetadataProof).historyProofVersion !== 1,
        )
        .map((state) => state.id),
    );
    return ids.size
      ? this.invalidateCoverage(ids, {
          preserveIncomplete: true,
          requiredVersions: { historyProofVersion: 1 },
        })
      : false;
  }

  private async invalidateCustomQueryCoverage(): Promise<boolean> {
    const listIds = new Set(
      this.configuration.settings.splits
        .filter(
          (split) =>
            (split.type === "custom" || split.type === "reminders") &&
            !split.isDisabled &&
            this.progress.has(split.externalId) &&
            (this.progress.get(split.externalId)?.complete ||
              (
                this.progress.get(split.externalId) as
                  | MailListStateWithMetadataProof
                  | undefined
              )?.providerQueryVersion !== 9),
        )
        .map((split) => split.externalId),
    );
    return listIds.size
      ? this.invalidateCoverage(listIds, {
          preserveIncomplete: true,
          requiredVersions: { providerQueryVersion: 9 },
        })
      : false;
  }

  private async invalidateLegacyCoverage(
    afterHistory = false,
  ): Promise<boolean> {
    const listIds = new Set<string>();
    const bases = this.bases;
    const write = this.serialWrite;
    let sliceStart = afterHistory ? performance.now() : 0;
    let visited = 0;
    for (const thread of bases.values()) {
      // History can arrive during a swipe. Cold split evidence can take many
      // frames to check, including for legacy rows outside the changed page.
      if (
        afterHistory &&
        ++visited % 256 === 0 &&
        performance.now() - sliceStart >= 8 &&
        (typeof document === "undefined" || !document.hidden)
      ) {
        if (
          typeof globalThis.scheduler !== "undefined" &&
          typeof globalThis.scheduler.yield === "function"
        ) {
          await globalThis.scheduler.yield();
        } else {
          await new Promise<void>((resolve) => setTimeout(resolve, 0));
        }
        if (this.stopped) return false;
        sliceStart = performance.now();
      }
      if (
        hasCurrentSyncMetadata(thread) &&
        this.splitEvidenceStates(thread).every((state) => state === "complete")
      )
        continue;
      for (const listId of this.legacyMetadataListIds(thread))
        listIds.add(listId);
    }
    // A concurrent write or restore can replace a row already checked. Wait
    // for commit or rollback, then recheck the warm evidence in one pass.
    if (write !== this.serialWrite || bases !== this.bases) {
      await this.serialWrite;
      if (this.stopped) return false;
      return this.invalidateLegacyCoverage();
    }
    if (!listIds.size) return false;
    return this.invalidateCoverage(listIds, {
      preserveIncomplete: true,
      requiredVersions: { senderResolutionTraversalVersion: 2 },
    });
  }

  async getPersistedProfileVersion(): Promise<string | null> {
    const record = await this.database.meta.get("profile");
    if (!record) return null;
    if (typeof record.value === "string")
      throw new Error("The cached Mail profile is unreadable.");
    const persistedProfile = profileFromRecord(record.value);
    if (!persistedProfile)
      throw new Error("The cached Mail profile is invalid.");
    this.verifyResponse(persistedProfile);
    return mailProfileVersion(persistedProfile);
  }

  async assertPersistedProfile(profile: MailSyncProfile): Promise<void> {
    if (
      (await this.getPersistedProfileVersion()) !== mailProfileVersion(profile)
    )
      throw new MailProfileChangedError(
        "The cached Mail profile changed while it was being refreshed.",
      );
  }

  async updateProfile(
    profile: MailSyncProfile,
    expectedProfileVersion?: string | null,
  ): Promise<void> {
    this.assertRestored();
    this.verifyResponse(profile);
    const wasBackgroundPaused = this.backgroundPaused;
    this.deploymentBackgroundPaused = profile.backgroundPaused === true;
    this.backgroundPaused = this.deploymentBackgroundPaused;
    if (wasBackgroundPaused && !this.backgroundPaused)
      this.resumePollingAfterPauseLift();
    if (this.stopped) throw new MailCacheClosedError();
    if (
      !parseMailIdentityAliases(
        (profile as MailProfileWithAliases).aliases,
        this.scope.accountEmail,
      )
    )
      throw new Error("The refreshed Mail profile has no alias metadata.");
    let aliasesChanged = false;
    const updated = await this.writeMaterialized([], [], async () => {
      if (expectedProfileVersion !== undefined) {
        const record = await this.database.meta.get("profile");
        let persistedProfile: MailSyncProfile | null = null;
        if (record) {
          if (typeof record.value === "string")
            throw new Error("The cached Mail profile is unreadable.");
          persistedProfile = profileFromRecord(record.value);
          if (!persistedProfile)
            throw new Error("The cached Mail profile is invalid.");
          this.verifyResponse(persistedProfile);
        }
        if (
          mailProfileVersion(persistedProfile) !== expectedProfileVersion &&
          mailProfileVersion(persistedProfile) !== mailProfileVersion(profile)
        )
          throw new MailProfileChangedError(
            "The cached Mail profile changed while it was being refreshed.",
          );
      }
      aliasesChanged = aliasKey(this.profile) !== aliasKey(profile);
      // A refresh returns new alias objects even when every routing input is
      // unchanged. Keep the computed routes, but expose the refreshed profile.
      const memo = this.routingMemo;
      if (!aliasesChanged && memo && memo.aliases === this.profile?.aliases) {
        memo.aliases = profile.aliases;
        memo.context = { ...memo.context, aliases: profile.aliases };
      }

      this.profile = profile;
      if (aliasesChanged) this.profileEpoch += 1;
      const changedLists = aliasesChanged
        ? this.allListIds()
        : new Set<string>();
      if (!aliasesChanged) {
        for (const thread of this.bases.values()) {
          if (hasCurrentSyncMetadata(thread)) continue;
          for (const listId of this.legacyMetadataListIds(thread))
            changedLists.add(listId);
        }
      }
      const invalidated: MailListState[] = [];
      for (const listId of changedLists) {
        const old = this.progress.get(listId);
        if (
          !aliasesChanged &&
          old &&
          !old.complete &&
          (old as MailListStateWithMetadataProof)
            .senderResolutionTraversalVersion === 2
        )
          continue;
        const state: MailListStateWithMetadataProof = {
          id: listId,
          settingsRevision: this.configuration.settings.revision,
          ...old,
          pageToken: null,
          minSort: null,
          complete: false,
          totalEstimate: null,
          metadataTraversalComplete: false,
          mirrorIncomplete: undefined,
          senderResolutionTraversalVersion: 2,
          pendingHistoryProof: undefined,
        };
        invalidated.push(state);
      }
      await this.database.meta.put({ key: "profile", value: profile });
      if (invalidated.length) {
        for (const state of invalidated) this.progress.set(state.id, state);
        await this.database.lists.bulkPut(invalidated);
      }
    });
    if (!updated)
      throw new Error("The Mail cache closed during profile refresh.");
    const waitingForLeader =
      !this.leader &&
      this.leaderSyncError &&
      this.progress.get("inbox")?.complete !== true;
    this.publish(
      waitingForLeader ? "error" : this.booted ? "ready" : "opening",
      waitingForLeader || this.snapshot.error,
    );
    if (aliasesChanged)
      this.schedule(() => {
        void this.warmLists().catch((error) => this.handleSyncError(error));
      }, WARM_DELAY_MS);
  }

  private hasUsableInbox(): boolean {
    return (
      this.progress.get("inbox")?.complete === true ||
      (this.snapshot.lists.get("inbox")?.length ?? 0) > 0
    );
  }

  retryInitialSync(): boolean {
    if (
      this.stopped ||
      this.domainPolicyError ||
      this.hasUsableInbox() ||
      !this.restored ||
      !this.profile
    )
      return false;
    if (this.leader) {
      void this.initializeWithRetry(this.profile);
      return true;
    }
    if (!this.channel) return false;
    this.channel.postMessage({ kind: "retry-initial-sync" });
    return true;
  }

  private initializeWithRetry(
    profile: MailSyncProfile,
    attempt = 0,
  ): Promise<void> {
    if (this.domainPolicyError) return Promise.resolve();
    if (this.initializationRequest) return this.initializationRequest;
    const generation = ++this.initializationRetryGeneration;
    const task = (async () => {
      try {
        await this.initialize(profile);
      } catch (error) {
        this.handleSyncError(error);
        if (this.domainPolicyError || this.backgroundPaused) return;
        const baseDelay = Math.min(120_000, 2_000 * 2 ** Math.min(attempt, 6));
        const cooldownMs = this.rateLimit
          ? Math.max(0, this.rateLimit.until - Date.now())
          : 0;
        this.schedule(
          () => {
            if (
              generation === this.initializationRetryGeneration &&
              !this.domainPolicyError
            )
              void this.initializeWithRetry(profile, attempt + 1);
          },
          Math.max(
            cooldownMs,
            Math.min(
              120_000,
              Math.max(
                500,
                Math.round(baseDelay * (0.8 + Math.random() * 0.4)),
              ),
            ),
          ),
        );
      }
    })();
    this.initializationRequest = task;
    void task.finally(() => {
      if (this.initializationRequest === task)
        this.initializationRequest = null;
    });
    return task;
  }

  private async initialize(profile: MailSyncProfile): Promise<void> {
    await this.beforeNetwork();
    const configuration = await this.requestConfiguration();
    await this.setConfiguration(configuration);
    let openRefreshFailure: { error: unknown } | undefined;
    if (this.openHistoryRefreshPending) {
      // Consume before sending so initialization retries cannot refresh twice.
      this.openHistoryRefreshPending = false;
      try {
        await this.syncHistory({ onOpen: true });
      } catch (error) {
        if (!isMailReadCancelled(error)) {
          this.handleSyncError(error);
          if (this.hasTerminalSyncFailure()) return;
          openRefreshFailure = { error };
        }
      }
    }
    if (!this.historyId) {
      this.historyId = profile.historyId;
      await this.database.meta.put({
        key: "historyId",
        value: profile.historyId,
      });
    }
    const visibleListIds = this.transport.visibleListIds?.() ?? [];
    const visibleListId =
      visibleListIds.find((id) => !id.startsWith("folder:")) ??
      visibleListIds[0] ??
      "inbox";
    const folderBoot = visibleListId.startsWith("folder:");
    if (folderBoot) {
      this.booted = true;
      this.publish("ready", null);
      void this.loadList(
        visibleListId,
        this.backgroundPaused ? 20 : 50,
        this.backgroundPaused ? 1 : COLD_OPEN_VISIBLE_PAGE_BUDGET,
      ).catch((error) => this.handleSyncError(error));
    } else {
      await this.loadList(
        visibleListId,
        this.backgroundPaused ? 20 : 50,
        this.backgroundPaused ? 1 : COLD_OPEN_VISIBLE_PAGE_BUDGET,
      );
      if (this.backgroundPaused)
        await this.fillPausedVisibleSplit(visibleListId).catch((error) =>
          this.handleSyncError(error),
        );
      else if (this.mirrorSynced)
        await this.fillVisibleSplitFromMirror(visibleListId).catch((error) =>
          this.handleSyncError(error),
        );
      this.booted = true;
    }
    this.leaderSyncError = null;
    if (visibleListId !== "inbox" && !this.backgroundPaused) {
      this.publish("ready", null);
      try {
        await this.loadList("inbox", 50, Infinity);
      } catch (error) {
        this.handleSyncError(error);
        return;
      }
    }
    // Loading cached coverage must not erase a refused open-time refresh.
    if (openRefreshFailure) this.handleSyncError(openRefreshFailure.error);
    else this.publish("ready", null);
    this.schedule(() => {
      void this.prefetchBodies().catch((error) =>
        this.handlePrefetchError(error),
      );
    }, 1_500);
    this.schedule(() => {
      void this.warmLists().catch((error) => this.handleSyncError(error));
    }, WARM_DELAY_MS);
    this.schedulePoll(this.pushSyncPending ? 0 : FIRST_POLL_DELAY_MS);
    this.attachWakeListeners();
  }

  private handleSyncError(error: unknown): void {
    if (this.stopped || isMailReadCancelled(error)) return;
    if (
      error &&
      typeof error === "object" &&
      (("status" in error && (error.status === 401 || error.status === 403)) ||
        ("statusCode" in error &&
          (error.statusCode === 401 || error.statusCode === 403)) ||
        ("errorCode" in error &&
          error.errorCode === "gmail_reconnect_required"))
    )
      this.terminalSyncFailure = error;
    if (error instanceof MailListContentionError) return;
    if (error instanceof MailHistoryContentionError) {
      if (!this.historyContentionRetryScheduled) {
        this.historyContentionRetryScheduled = true;
        const generation = this.historyContentionRetryGeneration;
        this.schedule(() => {
          if (generation !== this.historyContentionRetryGeneration) return;
          this.historyContentionRetryScheduled = false;
          this.scheduleHistoryProof();
        }, 1_000);
      }
      return;
    }
    this.historyContentionRetryGeneration += 1;
    this.historyContentionRetryScheduled = false;
    if (isDomainPolicyBlocked(error)) {
      this.latchDomainPolicyBlocked(error);
      return;
    }
    if (this.domainPolicyError) {
      this.publish("error", this.domainPolicyError);
      return;
    }
    this.holdRateLimit(error);
    if (this.leader)
      this.channel?.postMessage(
        this.rateLimit && isProviderRateLimit(error)
          ? {
              kind: "sync-error",
              errorCode: "gmail_rate_limited",
              source: rateLimitSourceOf(error),
              retryAfterMs: this.rateLimit.until - this.rateLimit.at,
            }
          : { kind: "sync-error" },
      );
    const pauseCode = errorCodeOf(error);
    if (pauseCode === "gmail_paused") {
      // A plain read refused by the deployment pause is not a page failure: the
      // rows the reader already has stay rendered, and the pause rides as a
      // non-blocking status instead of becoming snapshot.error (Audit 19:38).
      this.backgroundPaused = true;
      this.providerPaused = true;
      this.providerPauseCause =
        typeof error === "object" &&
        error !== null &&
        "details" in error &&
        (error.details as { source?: unknown } | null | undefined)?.source ===
          "deployment_pause"
          ? "deployment"
          : "provider";
      if (this.providerPauseCause === "deployment")
        this.deploymentBackgroundPaused = true;
      this.publish(
        this.snapshot.status === "error" ? "ready" : this.snapshot.status,
        null,
      );
      return;
    }
    const code = errorCodeOf(error);
    this.publish(
      code === "gmail_reconnect_required"
        ? "needs_reauth"
        : typeof navigator !== "undefined" && !navigator.onLine
          ? "offline"
          : "error",
      error,
    );
  }

  private handlePrefetchError(error: unknown): void {
    const code = errorCodeOf(error);
    const status = prefetchErrorStatus(error);
    const transportFailed =
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "network_error" &&
      !code;
    if (
      code !== "gmail_reconnect_required" &&
      code !== "gmail_connection_changed" &&
      code !== "gmail_connection_unavailable" &&
      code !== "unauthenticated" &&
      code !== "mail_local_first_disabled" &&
      (code === "gmail_message_too_large" ||
        transportFailed ||
        status === 404 ||
        status === 429 ||
        status >= 500)
    )
      return;
    this.handleSyncError(error);
  }

  previewConfiguration(configuration: MailSplitConfiguration | null): void {
    if (configuration) this.assertRestored();
    if (
      configuration &&
      configuration.accountEmail.toLowerCase() !==
        this.scope.accountEmail.toLowerCase()
    )
      throw new Error("Split settings belong to another mailbox.");
    if (this.configurationPreview === configuration) return;
    this.configurationPreview = configuration;
    this.publish();
  }

  async setConfiguration(configuration: MailSplitConfiguration): Promise<void> {
    this.assertRestored();
    if (
      configuration.accountEmail.toLowerCase() !==
      this.scope.accountEmail.toLowerCase()
    )
      throw new Error("Split settings belong to another mailbox.");
    let needsWarm = false;
    let unchanged = false;
    const applied = await this.writeMaterialized(
      [],
      [],
      async () => {
        const aiSettingsKey = (config: MailSplitConfiguration) =>
          JSON.stringify(
            config.settings.splits
              .filter((split) => isAiSplitDefinition(split))
              .map((split) => ({
                externalId: split.externalId,
                name: split.name,
                query: split.query.trim(),
                aiPrompt: split.aiPrompt.trim(),
                isDisabled: split.isDisabled,
                leaveThreadsInImportantOther:
                  split.leaveThreadsInImportantOther,
              })),
          );
        const nonAiSettingsKey = (config: MailSplitConfiguration) =>
          JSON.stringify({
            unifiedInbox: config.settings.unifiedInbox,
            splits: config.settings.splits
              .filter((split) => !isAiSplitDefinition(split))
              .map((split) => ({
                externalId: split.externalId,
                type: split.type,
                query: split.query.trim(),
                isDisabled: split.isDisabled,
                calendarClassification: Boolean(split.calendarClassification),
                leaveThreadsInImportantOther:
                  split.leaveThreadsInImportantOther,
                labelIds: split.labelIds ?? [],
              })),
          });
        const routingMetadataChanged =
          this.routingMetadataKey(this.configuration) !==
          this.routingMetadataKey(configuration);
        const aiSplitsChangedOnly =
          !routingMetadataChanged &&
          aiSettingsKey(this.configuration) !== aiSettingsKey(configuration) &&
          nonAiSettingsKey(this.configuration) ===
            nonAiSettingsKey(configuration);
        needsWarm =
          !aiSplitsChangedOnly &&
          (routingMetadataChanged ||
            this.configuration.settings.revision !==
              configuration.settings.revision);
        // A fresh response object alone must not reroute the entire mailbox.
        // A different persisted value still requires the normal reconciliation.
        if (!unchanged) this.configuration = configuration;
        this.configurationPreview = null;
        await this.database.meta.put({
          key: "configuration",
          value: configuration,
        });
        for (const list of this.progress.values()) {
          if (
            routingMetadataChanged ||
            list.settingsRevision !== configuration.settings.revision
          ) {
            const changed = aiSplitsChangedOnly
              ? {
                  ...list,
                  settingsRevision: configuration.settings.revision,
                }
              : {
                  ...list,
                  pageToken: null,
                  complete: false,
                  minSort: null,
                  metadataTraversalComplete: false,
                  senderResolutionTraversalVersion: 2,
                  pendingHistoryProof: undefined,
                  calendarPendingThreadIds: [],
                  calendarKnownCandidateIds: [],
                  settingsRevision: configuration.settings.revision,
                };
            this.progress.set(list.id, changed);
            await this.database.lists.put(changed);
          }
        }
      },
      undefined,
      undefined,
      async () => {
        if (
          configuration.settings.revision < this.configuration.settings.revision
        )
          return false;
        const record = await this.database.meta.get("configuration");
        unchanged = false;
        if (!record) return true;
        if (typeof record.value === "string" || !("settings" in record.value))
          throw new Error("The cached Mail configuration is unreadable.");
        const incoming = JSON.stringify(configuration);
        unchanged =
          incoming === JSON.stringify(this.configuration) &&
          incoming === JSON.stringify(record.value);
        return (
          record.value.settings.revision <= configuration.settings.revision
        );
      },
    );
    if (!applied) {
      this.configurationPreview = null;
      await this.restore();
    }
    if (this.stopped) throw new MailCacheClosedError();
    this.publish(this.booted ? "ready" : "opening", null);
    if (applied && this.booted && needsWarm) {
      this.schedule(() => {
        void (async () => {
          await this.warmRequest?.catch(() => {});
          await this.warmLists();
        })().catch((error) => this.handleSyncError(error));
      }, WARM_DELAY_MS);
    }
  }

  private async writeMaterialized(
    threads: readonly LocalMailThread[],
    deletedIds: readonly string[],
    extra?: () => Promise<void>,
    afterMemberships?: () => Promise<void>,
    guard?: () => Promise<boolean>,
    precondition?: () => Promise<boolean>,
    /** True only for a provider page/history write; local patches are never fenced. */
    providerPage = false,
    replacedModifierThreadIds: readonly string[] = [],
  ): Promise<boolean> {
    const staleWrite = new Error("stale mail page");
    const task = this.serialWrite.then(async () => {
      if (this.stopped) throw new MailCacheClosedError();
      this.assertRestored();
      if (guard && !(await guard())) return false;
      if (precondition && !(await precondition())) return false;
      const fencesToClear: string[] = [];
      const incomingThreads = threads
        .filter((thread) => {
          const current = this.bases.get(thread.id)?.historyId;
          const incoming = thread.historyId;
          return !(
            current &&
            incoming &&
            /^\d+$/.test(current) &&
            /^\d+$/.test(incoming) &&
            BigInt(incoming) < BigInt(current)
          );
        })
        // A page that has not advanced past the acknowledgement carries the
        // labels from before the mutation, so it cannot re-open a thread an
        // acknowledged local mutation moved out of the inbox: an in-flight page
        // or poll fetched before the write landed must not make the row pop
        // back. A page that did advance is the provider's own newer state and
        // wins; the fence is then retired only once that page proves the move
        // landed, so a later stale page still cannot resurrect the row.
        .filter((thread) => {
          if (!providerPage) return true;
          const fence = this.archiveFences.get(thread.id);
          if (!fence) return true;
          const incoming = thread.historyId;
          if (!incoming || !/^\d+$/.test(incoming)) return false;
          if (BigInt(incoming) <= BigInt(fence.baseHistoryId)) return false;
          const outcome = archiveFenceConfirmation(fence, {
            connectionId: this.scope.connectionId,
            threadId: thread.id,
            startedAfterAcknowledgement: true,
            historyId: incoming,
            messageCount: thread.messages.length,
            messages: thread.messages.map((message) => ({
              id: message.id,
              labelIds: message.labelIds ?? [],
            })),
          });
          if (outcome === "confirmed") {
            fencesToClear.push(thread.id);
            return true;
          }
          // "pending" means the page is newer than the acknowledgement and still carries INBOX: the
          // provider has not published the move yet, so this is the pre-move version of the thread.
          // Applying it is what made an archived row come back seconds later and leave again. Hold
          // the row out for the fence window, then let the provider win so an archive is never a
          // permanent hide.
          if (Date.now() - fence.createdAt <= ARCHIVE_FENCE_HOLD_MS)
            return false;
          fencesToClear.push(thread.id);
          return true;
        })
        .map((thread) => {
          const previous = this.bases.get(thread.id);
          const inboxPageMatch =
            thread.inboxPageMatch === true ||
            (thread.inboxPageMatch !== false &&
              previous?.inboxPageMatch === true &&
              previous.historyId === thread.historyId);
          return indexCalendarAttachments({
            ...preserveCalendarMetadata(previous, thread),
            inboxPageMatch,
          });
        });
      const previous = new Map(this.bases);
      const previousModifierThreadIds = [...this.modifiers.values()].map(
        (modifier) => modifier.threadId,
      );
      this.modifiers.beginJournal();
      const previousFences = new Map(this.archiveFences);
      const previousConfiguration = this.configuration;
      const previousProfile = this.profile;
      const previousProfileEpoch = this.profileEpoch;
      const previousProgress = new Map(this.progress);
      // A materialized write replaces each affected set, never mutating it.
      // Keep the old references for rollback instead of copying every split.
      const previousMemberships = new Map(this.membershipsByThread);
      for (const id of deletedIds) this.bases.delete(id);
      for (const thread of incomingThreads) this.bases.set(thread.id, thread);
      try {
        await retryTransientIdbWrite(() =>
          this.database.transaction(
            "rw",
            [
              this.database.threads,
              this.database.messages,
              this.database.memberships,
              this.database.lists,
              this.database.modifiers,
              this.database.meta,
              this.database.bodies,
            ],
            async () => {
              if (guard && !(await guard())) throw staleWrite;
              if (precondition && !(await precondition())) throw staleWrite;
              if (incomingThreads.length) {
                await this.database.threads.bulkPut([...incomingThreads]);
                await deleteMessagesByThreadIds(
                  this.database.messages,
                  incomingThreads.map((thread) => thread.id),
                );
                const messages = incomingThreads.flatMap(
                  (thread) => thread.messages,
                );
                if (messages.length)
                  await this.database.messages.bulkPut(messages);
                const staleBodyIds = incomingThreads
                  .filter(
                    (thread) =>
                      previous.get(thread.id)?.historyId !== thread.historyId,
                  )
                  .map((thread) => thread.id);
                if (staleBodyIds.length)
                  await bulkDeleteByKeys(this.database.bodies, staleBodyIds);
              }
              const fenceIds = new Set([...fencesToClear, ...deletedIds]);
              for (const id of fenceIds) this.archiveFences.delete(id);
              if (fenceIds.size)
                await bulkDeleteByKeys(
                  this.database.meta,
                  [...fenceIds].map(
                    (id) => ARCHIVE_FENCE_PREFIX + encodeURIComponent(id),
                  ),
                );
              if (deletedIds.length) {
                await bulkDeleteByKeys(this.database.threads, deletedIds);
                await bulkDeleteByKeys(this.database.bodies, deletedIds);
                await deleteMessagesByThreadIds(
                  this.database.messages,
                  deletedIds,
                );
                await this.database.meta.put({
                  key: "deletionVersion",
                  value: crypto.randomUUID(),
                });
              }
              await extra?.();
              if (guard && !(await guard())) throw staleWrite;
              const rerouteAll =
                this.configuration !== previousConfiguration ||
                this.profileEpoch !== previousProfileEpoch;
              const changedIds = new Set<string>(deletedIds);
              if (rerouteAll) {
                for (const id of this.bases.keys()) changedIds.add(id);
              } else {
                for (const thread of incomingThreads) changedIds.add(thread.id);
                for (const id of previousModifierThreadIds) changedIds.add(id);
                for (const id of replacedModifierThreadIds) changedIds.add(id);
                for (const modifier of this.modifiers.values())
                  changedIds.add(modifier.threadId);
              }
              const existingMemberships = rerouteAll
                ? await this.database.memberships.toArray()
                : changedIds.size
                  ? await this.database.memberships
                      .where("threadId")
                      .anyOf([...changedIds])
                      .toArray()
                  : [];
              const nextMemberships = new Map<string, Set<string>>();
              const wanted = new Map<string, MailListMembership>();
              for (const id of changedIds) {
                const base = this.bases.get(id);
                if (!base) continue;
                const thread = applyMailModifiers(base, [
                  ...this.modifiers.values(),
                ]);
                const listIds = new Set(this.routeBaseThread(thread));
                if (!hasCurrentSenderMetadata(base))
                  for (const listId of this.retainedStaleMemberships(
                    thread,
                    listIds,
                  ))
                    listIds.add(listId);
                nextMemberships.set(base.id, listIds);
                for (const listId of listIds) {
                  wanted.set(JSON.stringify([listId, thread.id]), {
                    listId,
                    threadId: thread.id,
                    sort: thread.sort,
                  });
                }
              }
              const staleKeys: [string, string][] = [];
              for (const membership of existingMemberships) {
                if (
                  !previous.has(membership.threadId) &&
                  !this.bases.has(membership.threadId)
                )
                  continue;
                const key = JSON.stringify([
                  membership.listId,
                  membership.threadId,
                ]);
                const next = wanted.get(key);
                if (!next) {
                  staleKeys.push([membership.listId, membership.threadId]);
                } else if (next.sort === membership.sort) {
                  wanted.delete(key);
                }
              }
              if (staleKeys.length)
                await bulkDeleteByKeys(this.database.memberships, staleKeys);
              if (wanted.size)
                await this.database.memberships.bulkPut([...wanted.values()]);
              if (rerouteAll) this.membershipsByThread.clear();
              for (const id of changedIds) {
                const ids = nextMemberships.get(id);
                if (ids) this.membershipsByThread.set(id, ids);
                else this.membershipsByThread.delete(id);
              }
              await afterMemberships?.();
              if (guard && !(await guard())) throw staleWrite;
            },
          ),
        );
      } catch (error) {
        this.modifiers.rollbackJournal();
        if (!this.stopped) {
          this.bases.clear();
          for (const [id, thread] of previous) this.bases.set(id, thread);
          this.archiveFences.clear();
          for (const [id, fence] of previousFences)
            this.archiveFences.set(id, fence);
          this.membershipsByThread.clear();
          for (const [id, ids] of previousMemberships)
            this.membershipsByThread.set(id, ids);
          this.progress.clear();
          for (const [id, state] of previousProgress)
            this.progress.set(id, state);
          this.configuration = previousConfiguration;
          this.profile = previousProfile;
          this.profileEpoch = previousProfileEpoch;
          // Another reader may have painted the tentative maps while the
          // transaction yielded. Rebuild that view after restoring the maps.
          this.publish();
        }
        if (error === staleWrite) return false;
        throw error;
      }
      this.modifiers.commitJournal();
      if (this.stopped) throw new MailCacheClosedError();
      if (deletedIds.length) this.deletionEpoch += 1;
      for (const id of deletedIds) this.removedThreadIds.add(id);
      for (const thread of incomingThreads) {
        this.removedThreadIds.delete(thread.id);
        if (previous.get(thread.id)?.historyId !== thread.historyId)
          this.goneThreadIds.delete(thread.id);
      }
      for (const thread of incomingThreads)
        if (previous.get(thread.id)?.historyId !== thread.historyId)
          this.bodies.delete(thread.id);
      for (const id of deletedIds) this.bodies.delete(id);
      this.channel?.postMessage({
        kind: "changed",
        revision: this.revision + 1,
      });
      return true;
    });
    this.serialWrite = task.then(
      () => undefined,
      () => undefined,
    );
    return task;
  }

  private assertRestored(): void {
    if (this.stopped) throw new MailCacheClosedError();
    if (!this.restored)
      throw new Error("The Mail cache must restore before it can be changed.");
  }

  async applyConfirmedSentThread(receipt: MailSyncThreadResult): Promise<void> {
    this.assertRestored();
    this.verifyResponse(receipt);
    const metadata = receipt.thread;
    if (
      !metadata ||
      metadata.item.threadId !== receipt.threadId ||
      !metadata.historyId ||
      !/^\d+$/.test(metadata.historyId)
    )
      throw new Error("The Mail send receipt is missing its provider thread.");
    const thread = localThreadFromSync(metadata);
    const historyId = BigInt(metadata.historyId);
    const profileEpoch = this.profileEpoch;
    const deletionVersion = await this.readDeletionVersion();
    const applied = await this.writeMaterialized(
      [thread],
      [],
      undefined,
      undefined,
      async () =>
        this.profileEpoch === profileEpoch &&
        (await this.matchesPersistedProfile()),
      async () => {
        if ((await this.readDeletionVersion()) !== deletionVersion)
          return false;
        const persisted = await this.database.threads.get(thread.id);
        const current = persisted?.historyId;
        return !(
          current &&
          /^\d+$/.test(current) &&
          BigInt(current) > historyId
        );
      },
      true,
    );
    if (applied) this.publish(this.snapshot.status, this.snapshot.error);
  }

  private async readDeletionVersion(): Promise<string | null> {
    const value =
      (await this.database.meta.get("deletionVersion"))?.value ?? null;
    if (value !== null && typeof value !== "string")
      throw new Error("The Mail deletion version is invalid.");
    return value;
  }

  async applyPage(
    page: MailSyncPage,
    expectedProfileEpoch = this.profileEpoch,
    expectedDeletionEpoch = this.deletionEpoch,
    expectedDeletionVersion?: string | null,
    expectedBases: ReadonlyMap<string, LocalMailThread> = new Map(this.bases),
  ): Promise<boolean> {
    return (
      (await this.applyPageDetailed(
        page,
        expectedProfileEpoch,
        expectedDeletionEpoch,
        expectedDeletionVersion,
        expectedBases,
      )) === "applied"
    );
  }

  private async applyPageDetailed(
    page: MailSyncPage,
    expectedProfileEpoch: number,
    expectedDeletionEpoch: number,
    expectedDeletionVersion: string | null | undefined,
    expectedBases: ReadonlyMap<string, LocalMailThread>,
  ): Promise<"applied" | "local-contention" | "invalidated"> {
    this.verifyResponse(page);
    this.assertRestored();
    const deletedSet = pageDeletedThreadIds(page);
    const expectedConfiguration = this.configuration;
    if (page.settingsRevision !== this.configuration.settings.revision)
      throw new Error("Mail page belongs to a stale split configuration.");
    const threads = page.threads.map((thread) => ({
      ...localThreadFromSync(thread),
      ...(page.listId === "inbox" && !thread.item.labels.includes("INBOX")
        ? { inboxPageMatch: true }
        : {}),
    }));
    const previous = this.progress.get(page.listId);
    // A fetched inbox page is the provider's full answer for the window it
    // covers, so a local inbox row inside that window that the page omits was
    // archived or trashed elsewhere. History can miss that, and the row would
    // otherwise survive reloads. Rows with a pending local write stay. A page
    // served from the paused mirror is not the provider's answer, so it never
    // evicts.
    if (page.listId === "inbox" && threads.length && !page.backgroundPaused) {
      const pageSorts = new Set(threads.map((thread) => thread.sort));
      const pageIds = new Set(threads.map((thread) => thread.id));
      const pendingIds = new Set(
        [...this.modifiers.values()].map((modifier) => modifier.threadId),
      );
      const windowFloor = inboxWindowFloor(page, threads);
      // A first page is capped at its newest row: mail that arrived through
      // sync after this page was requested is newer and must not be evicted.
      const windowCeiling =
        previous?.pageToken && previous.minSort
          ? previous.minSort
          : Math.max(...threads.map((thread) => thread.sort)) + 1;
      for (const [id, base] of expectedBases) {
        if (
          pageIds.has(id) ||
          deletedSet.has(id) ||
          pendingIds.has(id) ||
          this.archiveFences.has(id) ||
          !this.membershipsByThread.get(id)?.has("inbox") ||
          pageSorts.has(base.sort) ||
          base.sort < windowFloor ||
          base.sort >= windowCeiling
        )
          continue;
        deletedSet.add(id);
      }
    }
    const floor = threads.length
      ? Math.min(...threads.map((thread) => thread.sort))
      : (previous?.minSort ?? null);
    if (page.mirrorComplete !== undefined) {
      this.mirrorSynced = true;
    }
    // Backoff reads can populate rows but never move a Gmail cursor.
    const cachedFolder =
      page.backgroundPaused && mailboxFolderQueries.has(page.listId);
    const mirrorBacked = page.mirrorComplete !== undefined;
    const mirrorCompleteAtTail =
      page.nextPageToken === null &&
      page.mirrorComplete === true &&
      !page.backgroundPaused;
    const mirrorIncompleteAtTail =
      page.nextPageToken === null && page.mirrorComplete === false;
    const needsHistoryProof =
      page.nextPageToken === null &&
      !mirrorCompleteAtTail &&
      !mirrorIncompleteAtTail;
    const state: MailListStateWithMetadataProof = {
      id: page.listId,
      pageToken: page.nextPageToken,
      minSort:
        page.nextPageToken === null && !mirrorIncompleteAtTail
          ? 0
          : floor === null
            ? (previous?.minSort ?? null)
            : Math.min(previous?.minSort ?? Infinity, floor),
      complete: false,
      totalEstimate: page.resultSizeEstimate,
      settingsRevision: this.configuration.settings.revision,
      metadataTraversalComplete: false,
      ...(mirrorBacked ? { mirrorBacked: true } : {}),
      mirrorIncomplete: mirrorIncompleteAtTail ? true : undefined,
      senderResolutionTraversalVersion: 2,
      historyProofVersion: 1,
      ...(mailboxFolderQueries.has(page.listId)
        ? { folderPageVersion: 1 as const }
        : {}),
      ...(page.listId === "inbox" ? { inboxPageMatchVersion: 1 as const } : {}),
      ...(needsHistoryProof
        ? { pendingHistoryProof: crypto.randomUUID() }
        : {}),
      ...(this.configuration.settings.splits.some(
        (split) =>
          split.externalId === page.listId &&
          (split.type === "custom" || split.type === "reminders") &&
          !split.isDisabled,
      )
        ? { providerQueryVersion: 9 as const }
        : {}),
      ...(this.configuration.settings.splits.some(
        (split) =>
          split.externalId === page.listId &&
          split.calendarClassification &&
          !split.isDisabled,
      )
        ? {
            calendarKnownCandidateIds: [
              ...new Set([
                ...((previous as MailListStateWithMetadataProof | undefined)
                  ?.calendarKnownCandidateIds ?? []),
                ...((previous as MailListStateWithMetadataProof | undefined)
                  ?.calendarPendingThreadIds ?? []),
                ...threads.map((thread) => thread.id),
              ]),
            ],
            calendarPendingThreadIds: [
              ...new Set([
                ...((previous as MailListStateWithMetadataProof | undefined)
                  ?.calendarPendingThreadIds ?? []),
                ...threads
                  .filter(
                    (thread) =>
                      !this.calendarUnreadableThreadIds.has(thread.id) &&
                      thread.messages.some((message) => !message.calendar),
                  )
                  .map((thread) => thread.id),
              ]),
            ],
          }
        : {}),
    };
    if (state.calendarKnownCandidateIds) {
      state.calendarKnownCandidateIds = state.calendarKnownCandidateIds.filter(
        (id) => !deletedSet.has(id),
      );
    }
    if (state.calendarPendingThreadIds) {
      state.calendarPendingThreadIds = state.calendarPendingThreadIds.filter(
        (id) => !deletedSet.has(id),
      );
    }
    const discoveredTargets = new Set<string>();
    let rejection: "local-contention" | "invalidated" = "invalidated";
    const deletedThreadIds = [...deletedSet];
    const applied = await this.writeMaterialized(
      threads,
      deletedThreadIds,
      async () => {
        if (cachedFolder) return;
        // Seed whole-inbox calendar splits before the page state is persisted
        // so same-page (own-page) additions are part of the captured state.
        for (const id of await this.discoverWholeInboxCalendarCandidates(
          page.listId,
          threads,
          state,
          mirrorBacked,
        ))
          discoveredTargets.add(id);
        this.progress.set(page.listId, state);
        await this.database.lists.put(state);
        if (deletedSet.size) {
          for (const [id, value] of this.progress) {
            if (id === page.listId) continue;
            const current = value as MailListStateWithMetadataProof;
            const known = current.calendarKnownCandidateIds?.filter(
              (candidate) => !deletedSet.has(candidate),
            );
            const pending = current.calendarPendingThreadIds?.filter(
              (candidate) => !deletedSet.has(candidate),
            );
            if (
              known?.length === current.calendarKnownCandidateIds?.length &&
              pending?.length === current.calendarPendingThreadIds?.length
            )
              continue;
            const next = {
              ...current,
              ...(known ? { calendarKnownCandidateIds: known } : {}),
              ...(pending ? { calendarPendingThreadIds: pending } : {}),
            };
            await this.database.lists.put(next);
            this.progress.set(id, next);
          }
        }
      },
      async () => {
        if (cachedFolder) return;
        const terminalMetadataScan =
          page.nextPageToken === null && !mirrorIncompleteAtTail;
        const interimState: MailListStateWithMetadataProof = {
          ...state,
          metadataTraversalComplete: terminalMetadataScan,
        };
        this.progress.set(page.listId, interimState);
        const metadataIncomplete = this.hasLegacyMetadataForList(page.listId);
        const finalState: MailListStateWithMetadataProof = {
          ...state,
          complete: mirrorCompleteAtTail && !metadataIncomplete,
          metadataTraversalComplete: terminalMetadataScan,
          mirrorIncomplete: mirrorIncompleteAtTail ? true : undefined,
          minSort:
            page.nextPageToken !== null || mirrorIncompleteAtTail
              ? state.minSort
              : metadataIncomplete
                ? (state.minSort ?? 0)
                : 0,
        };
        this.progress.set(page.listId, finalState);
        await this.database.lists.put(finalState);
      },
      async () => {
        if (
          expectedProfileEpoch !== this.profileEpoch ||
          this.configuration.settings.revision !==
            expectedConfiguration.settings.revision ||
          this.routingMetadataKey(this.configuration) !==
            this.routingMetadataKey(expectedConfiguration) ||
          !(await this.matchesPersistedProfile()) ||
          !(await this.matchesPersistedConfiguration(expectedConfiguration))
        )
          return false;
        if (expectedDeletionEpoch !== this.deletionEpoch) {
          rejection = "local-contention";
          return false;
        }
        return true;
      },
      async () => {
        if (
          expectedDeletionVersion !== undefined &&
          ((await this.database.meta.get("deletionVersion"))?.value ?? null) !==
            expectedDeletionVersion
        ) {
          rejection = "local-contention";
          return false;
        }
        for (let i = 0; i < deletedThreadIds.length; i += DISK_PAGE_SIZE) {
          const ids = deletedThreadIds.slice(i, i + DISK_PAGE_SIZE);
          const stored = await this.database.threads.bulkGet(ids);
          if (
            ids.some(
              (id, index) =>
                JSON.stringify(stored[index]) !==
                JSON.stringify(expectedBases.get(id)),
            )
          ) {
            rejection = "local-contention";
            return false;
          }
        }
        return true;
      },
      true,
    );
    if (!applied) return rejection;
    if (!cachedFolder) this.listsSyncedThisSession.add(page.listId);
    await this.serialWrite;
    this.publish("ready", null);
    // A calendar page can prove candidates before the remaining pages finish.
    // Hydrate them now instead of waiting for the whole list walk; the
    // loadList fallback below still covers pending work.
    if (this.leader && state.calendarPendingThreadIds)
      this.scheduleCalendarCandidates(page.listId);
    // An INBOX-coverage page can seed a different calendar split's queue; the
    // walk's own end only schedules `inbox`, so schedule each affected split.
    if (this.leader)
      for (const id of discoveredTargets)
        if (id !== page.listId) this.scheduleCalendarCandidates(id);
    return "applied";
  }

  async ensureVisibleList(listId: string): Promise<void> {
    await this.initializationRequest;
    this.throwIfDomainPolicyBlocked();
    const split = this.configuration.settings.splits.find(
      (entry) => entry.externalId === listId,
    );
    if (isAiSplitDefinition(split)) return;
    const coverage = this.progress.get(this.getCoverageListId(listId)) as
      | MailListStateWithMetadataProof
      | undefined;
    if (
      coverage &&
      (coverage.complete ||
        hasTerminalMetadataScan(coverage) ||
        coverage.mirrorIncomplete === true ||
        coverage.pageToken ||
        coverage.minSort !== null)
    )
      return;
    await this.loadList(listId, 20, 1);
  }

  private async fillPausedVisibleSplit(coverageListId: string): Promise<void> {
    const splitId = this.transport.visibleSplitListId?.();
    if (!splitId || splitId === coverageListId) return;
    for (let page = 1; page < PAUSED_SPLIT_FILL_MAX_PAGES; page += 1) {
      if (this.stopped || this.progress.get(coverageListId)?.complete) return;
      // Paint what is here first; the count below reads the fresh snapshot.
      this.publish("ready", null);
      if (
        (this.snapshot.lists.get(splitId)?.length ?? 0) >=
        PAUSED_SPLIT_FILL_TARGET
      )
        return;
      const before = this.snapshot.lists.get(coverageListId)?.length ?? 0;
      await this.loadList(
        coverageListId,
        Number.MAX_SAFE_INTEGER,
        1,
        false,
        true,
      );
      if ((this.snapshot.lists.get(coverageListId)?.length ?? 0) <= before)
        return;
    }
  }

  private async fillVisibleSplitFromMirror(
    coverageListId: string,
  ): Promise<void> {
    const splitId = this.transport.visibleSplitListId?.();
    if (!splitId || splitId === coverageListId) return;
    for (let page = 0; page < MIRROR_SPLIT_FILL_MAX_PAGES; page += 1) {
      const state = this.progress.get(coverageListId) as
        | MailListStateWithMetadataProof
        | undefined;
      if (
        this.stopped ||
        state?.complete ||
        state?.mirrorIncomplete === true ||
        (state && hasTerminalMetadataScan(state))
      )
        return;
      if (
        (this.snapshot.lists.get(splitId)?.length ?? 0) >=
        PAUSED_SPLIT_FILL_TARGET
      )
        return;
      this.publish("ready", null);
      const before = this.snapshot.lists.get(coverageListId)?.length ?? 0;
      await this.loadList(
        coverageListId,
        Number.MAX_SAFE_INTEGER,
        1,
        false,
        true,
      );
      if ((this.snapshot.lists.get(coverageListId)?.length ?? 0) <= before)
        return;
    }
  }

  /** A scroll may race a scan for the same inbox page, including on a split. */
  async loadInboxContinuation(cursor: string): Promise<void> {
    const pending = this.listRequests.get("inbox");
    if (pending) await pending;
    // Ignore a delayed scroll once the scan consumed or invalidated its cursor.
    if (this.stopped || this.progress.get("inbox")?.pageToken !== cursor)
      return;
    if (this.leader) return this.loadList("inbox", Infinity, 1);

    // A follower can page its own visible list even if the leader is hidden.
    const page = await this.requestSync(
      {
        accountEmail: this.scope.accountEmail,
        mode: "page",
        listId: "inbox",
        pageToken: cursor,
      },
      { visibleFill: true },
    );
    if (
      page.kind === "page" &&
      this.progress.get("inbox")?.pageToken === cursor
    )
      await this.applyPage(page);
  }

  async loadList(
    listId: string,
    target = WARM_THREAD_TARGET,
    pageBudget = 100,
    foregroundHistoryRefresh = false,
    visibleFill = false,
  ): Promise<void> {
    this.assertRestored();
    if (this.stopped) return;
    const split = this.configuration.settings.splits.find(
      (entry) => entry.externalId === listId,
    );
    if (isAiSplitDefinition(split)) return;
    if (split && isUndefinedMailSplit(split, this.configuration) === true)
      return;
    listId = this.getCoverageListId(listId);
    if (!this.leader) {
      this.followerListLoads.set(listId, { target, pageBudget });
      this.channel?.postMessage({ kind: "load-list", listId, target });
      return;
    }
    const current = this.listRequests.get(listId);
    if (current) return current;
    const request = (async () => {
      await this.invalidateCustomQueryCoverage();
      let pages = 0;
      let refreshedRows = 0;
      let profileEpochRetries = 0;
      let localContentionRetries = 0;
      let configurationRetries = 0;
      let cursorResets = 0;
      do {
        const state = this.progress.get(listId);
        if (state?.complete || (state && hasTerminalMetadataScan(state))) break;
        const hasLegacyMetadata = this.hasLegacyMetadataForList(listId);
        if (hasLegacyMetadata) {
          if (pages > 0 && refreshedRows >= target) break;
        } else if (
          state?.minSort !== null &&
          state !== undefined &&
          (this.snapshot.lists.get(listId)?.length ?? 0) >= target
        )
          break;
        const expectedRevision = this.configuration.settings.revision;
        const expectedProfileEpoch = this.profileEpoch;
        const expectedDeletionEpoch = this.deletionEpoch;
        const expectedDeletionVersion = await this.readDeletionVersion();
        const expectedBases = new Map(this.bases);
        await this.beforeNetwork();
        if (expectedProfileEpoch !== this.profileEpoch) {
          profileEpochRetries += 1;
          if (profileEpochRetries > MAX_PROFILE_EPOCH_RETRIES)
            throw this.listContentionAfterRetries(
              listId,
              target,
              pageBudget,
              "Mail aliases changed repeatedly during list sync.",
            );
          continue;
        }
        let result: MailSyncResponse;
        try {
          result = await this.requestSync(
            {
              accountEmail: this.scope.accountEmail,
              mode: "page",
              listId,
              ...(state?.pageToken ? { pageToken: state.pageToken } : {}),
            },
            foregroundHistoryRefresh
              ? { historyRefresh: true }
              : visibleFill
                ? { visibleFill: true }
                : undefined,
          );
        } catch (error) {
          if (
            mailboxFolderQueries.has(listId) &&
            errorCodeOf(error) === "gmail_background_deferred" &&
            (this.listContentionAttempts.get(listId) ?? 0) <
              MAX_LIST_CONTENTION_RETRIES
          ) {
            this.scheduleListContentionRetry(listId, target, pageBudget);
            return;
          }
          if (isInvalidCursorError(error) && state?.pageToken) {
            cursorResets += 1;
            if (cursorResets > MAX_CURSOR_RESETS) throw error;
            await this.resetListCursor(listId);
            continue;
          }
          throw error;
        }
        if (result.kind !== "page")
          throw new Error("Mail sync returned a different operation.");
        // An empty mirror page is "nothing cached", not "nothing here": leave
        // the list state and its cached rows untouched and stop walking.
        if (
          result.backgroundPaused &&
          result.threads.length === 0 &&
          (result.deletedThreadIds?.length ?? 0) === 0
        )
          break;
        if (expectedProfileEpoch !== this.profileEpoch) {
          profileEpochRetries += 1;
          if (profileEpochRetries > MAX_PROFILE_EPOCH_RETRIES)
            throw this.listContentionAfterRetries(
              listId,
              target,
              pageBudget,
              "Mail aliases changed repeatedly during list sync.",
            );
          continue;
        }
        if (expectedRevision !== this.configuration.settings.revision) {
          configurationRetries++;
          if (configurationRetries > MAX_PROFILE_EPOCH_RETRIES)
            throw this.listContentionAfterRetries(
              listId,
              target,
              pageBudget,
              "Mail split settings changed repeatedly during list sync.",
            );
          continue;
        }
        if (result.settingsRevision !== expectedRevision) {
          configurationRetries++;
          if (configurationRetries > MAX_PROFILE_EPOCH_RETRIES)
            throw this.listContentionAfterRetries(
              listId,
              target,
              pageBudget,
              "Mail split settings changed repeatedly during list sync.",
            );
          await this.beforeNetwork();
          await this.setConfiguration(await this.requestConfiguration());
          continue;
        }
        const split = this.configuration.settings.splits.find(
          (item) => item.externalId === listId,
        );
        if (
          split &&
          /(?:^|[^a-z0-9_])(?:splitlabel|autolabel):/i.test(split.query)
        ) {
          const pageKey = this.autoLabelKey({
            ...this.configuration,
            autoLabels: result.autoLabels ?? [],
          });
          if (
            !result.autoLabels ||
            pageKey !== this.autoLabelKey(this.configuration)
          ) {
            configurationRetries++;
            if (configurationRetries > MAX_PROFILE_EPOCH_RETRIES)
              throw this.listContentionAfterRetries(
                listId,
                target,
                pageBudget,
                "Mail Auto Label settings changed repeatedly during list sync.",
              );
            await this.beforeNetwork();
            await this.setConfiguration(await this.requestConfiguration());
            continue;
          }
        }
        configurationRetries = 0;
        if (result.nextPageToken && result.nextPageToken === state?.pageToken)
          throw new Error("Mail sync cursor did not advance.");
        const applied = await this.applyPageDetailed(
          result,
          expectedProfileEpoch,
          expectedDeletionEpoch,
          expectedDeletionVersion,
          expectedBases,
        );
        if (applied !== "applied") {
          await this.restore();
          if (applied === "local-contention") {
            localContentionRetries += 1;
            if (localContentionRetries >= 12) {
              this.scheduleListContentionRetry(listId, target, pageBudget);
              throw new MailListContentionError(
                "Mail list sync is waiting for local changes to settle.",
              );
            }
            if (localContentionRetries % 3 === 0) await this.waitForListRetry();
            continue;
          }
          profileEpochRetries += 1;
          if (profileEpochRetries > MAX_PROFILE_EPOCH_RETRIES)
            throw this.listContentionAfterRetries(
              listId,
              target,
              pageBudget,
              "Mail cache changed repeatedly during list sync.",
            );
          continue;
        }
        if (expectedProfileEpoch !== this.profileEpoch) {
          profileEpochRetries += 1;
          if (profileEpochRetries > MAX_PROFILE_EPOCH_RETRIES)
            throw this.listContentionAfterRetries(
              listId,
              target,
              pageBudget,
              "Mail aliases changed repeatedly during list sync.",
            );
          continue;
        }
        profileEpochRetries = 0;
        localContentionRetries = 0;
        pages += 1;
        refreshedRows += result.threads.length;
        if (
          !result.nextPageToken &&
          (result.mirrorComplete === false ||
            this.hasLegacyMetadataForList(listId))
        )
          break;
        if (
          mailboxFolderQueries.has(listId) &&
          this.transport.visibleListIds?.().includes(listId) === false
        )
          break;
        if (pages >= pageBudget && result.nextPageToken) {
          if (pageBudget === 100)
            throw new Error(
              "The Mail list sync exceeded its bounded page budget.",
            );
          break;
        }
      } while (!this.stopped);
      this.listContentionAttempts.delete(listId);
      this.scheduleCalendarCandidates(listId);
      if (
        (
          this.progress.get(listId) as
            | MailListStateWithMetadataProof
            | undefined
        )?.pendingHistoryProof
      )
        this.scheduleHistoryProof();
      const terminalState = this.progress.get(listId);
      if (
        terminalState &&
        hasTerminalMetadataScan(terminalState) &&
        this.hasLegacyMetadataForList(listId) &&
        !this.legacyRefreshScheduled.has(listId)
      ) {
        this.legacyRefreshScheduled.add(listId);
        this.schedule(() => {
          void this.reconcileLegacyMetadata(listId)
            .catch((error) => this.handleSyncError(error))
            .finally(() => this.legacyRefreshScheduled.delete(listId));
        }, 0);
      }
    })();
    this.listRequests.set(listId, request);
    this.publish();
    try {
      await request;
    } finally {
      this.listRequests.delete(listId);
      this.publish();
    }
  }

  private async resetListCursor(listId: string): Promise<void> {
    const state = this.progress.get(listId) as
      | MailListStateWithMetadataProof
      | undefined;
    if (!state) return;
    const next: MailListStateWithMetadataProof = {
      ...state,
      pageToken: null,
      complete: false,
      minSort: null,
      metadataTraversalComplete: false,
      mirrorIncomplete: undefined,
      senderResolutionTraversalVersion: 2,
      pendingHistoryProof: undefined,
      calendarPendingThreadIds: [],
      calendarKnownCandidateIds: [],
    };
    await this.writeMaterialized([], [], async () => {
      await this.database.lists.put(next);
    });
    this.progress.set(listId, next);
    this.publish();
  }

  // The calendar split's provider candidate query is whole inbox exactly when
  // the shared compiler produces the same breadth as the server's fallback.
  // Any compiler failure (unresolved/unrepresentable label or autolabel) means
  // no discovery; the server keeps its own denial path and we never broaden on
  // failure. This mirrors `compileConfiguredListQuery`'s `compiled || "in:inbox"`.
  private calendarCandidateQueryIsWholeInbox(
    split: MailSplitDefinition,
  ): boolean {
    if (split.isDisabled || split.calendarClassification !== true) return false;
    if (split.type !== "custom") return false;
    if (!split.query.trim()) return false;
    try {
      const mine = importantIdentityAddresses([
        this.scope.accountEmail,
        ...importantIdentityAddressesForAliases(this.getIdentityAliases()),
      ]);
      const compiled = compileMailProviderCandidateQuery(
        split.query,
        this.configuration.labels,
        this.configuration.autoLabels ?? [],
        mine,
      );
      return (compiled || "in:inbox") === "in:inbox";
    } catch {
      return false;
    }
  }

  // Discovery only: decide which already-cached inbox threads a whole-inbox
  // calendar split still needs to hydrate. The pool is the freshly applied
  // INBOX-coverage page plus the materialized Important snapshot resolved
  // through the current bases; it never sweeps the whole cache by label or
  // name. Returns the calendar list ids whose pending queue gained candidates.
  private async discoverWholeInboxCalendarCandidates(
    pageListId: string,
    pageThreads: readonly LocalMailThread[],
    pageState: MailListStateWithMetadataProof,
    mirrorBacked = false,
  ): Promise<Set<string>> {
    const affected = new Set<string>();
    const calendarSplits = this.configuration.settings.splits.filter(
      (split) =>
        split.type === "custom" &&
        !split.isDisabled &&
        split.calendarClassification === true &&
        split.query.trim(),
    );
    if (!calendarSplits.length) return affected;
    const pageIsInboxCoverage = this.getCoverageListId(pageListId) === "inbox";
    const inboxProof = this.progress.get("inbox") as
      | MailListStateWithMetadataProof
      | undefined;
    const inboxPageMatchProven = inboxProof?.inboxPageMatchVersion === 1;
    const qualifying: string[] = [];
    const seen = new Set<string>();
    const consider = (thread: LocalMailThread | undefined): void => {
      if (!thread || seen.has(thread.id)) return;
      seen.add(thread.id);
      if (!thread.historyId || !thread.historyId.length) return;
      if (!hasCurrentSyncMetadata(thread)) return;
      if (this.calendarUnreadableThreadIds.has(thread.id)) return;
      if (!thread.messages.some((message) => !message.calendar)) return;
      if (!this.routeBaseThread(thread).includes("inbox")) return;
      const rawInboxLabel = thread.item.labels.includes("INBOX");
      if (
        !rawInboxLabel &&
        !(thread.inboxPageMatch === true && inboxPageMatchProven)
      )
        return;
      qualifying.push(thread.id);
    };
    if (pageIsInboxCoverage) for (const thread of pageThreads) consider(thread);
    for (const item of this.snapshot.lists.get("important") ?? [])
      consider(this.bases.get(item.threadId));
    if (!qualifying.length) return affected;
    for (const split of calendarSplits) {
      const targetId = split.externalId;
      const ownPage = targetId === pageListId;
      if (!ownPage && !pageIsInboxCoverage) continue;
      const eligibleQuery =
        this.calendarCandidateQueryIsWholeInbox(split) ||
        (mirrorBacked && /\bfilename:ics\b/i.test(split.query));
      if (!eligibleQuery) continue;
      let target = ownPage
        ? pageState
        : (this.progress.get(targetId) as
            | MailListStateWithMetadataProof
            | undefined);
      if (!ownPage && mirrorBacked) {
        if (
          !target ||
          target.settingsRevision !== this.configuration.settings.revision
        ) {
          target = {
            id: targetId,
            pageToken: null,
            minSort: null,
            complete: false,
            totalEstimate: null,
            settingsRevision: this.configuration.settings.revision,
            providerQueryVersion: 9,
          };
        }
      } else {
        if (!target) continue;
        if (target.settingsRevision !== this.configuration.settings.revision)
          continue;
        if (!ownPage && target.providerQueryVersion !== 9) continue;
      }
      const knownBefore = target.calendarKnownCandidateIds ?? [];
      const pendingBefore = target.calendarPendingThreadIds ?? [];
      const known = [...new Set([...knownBefore, ...qualifying])];
      const pending = [...new Set([...pendingBefore, ...qualifying])];
      if (
        known.length === knownBefore.length &&
        pending.length === pendingBefore.length
      )
        continue;
      if (ownPage) {
        // `afterMemberships` spreads the captured page state into its final
        // write; mutate it here so these additions are not clobbered.
        target.calendarKnownCandidateIds = known;
        target.calendarPendingThreadIds = pending;
      } else {
        const next: MailListStateWithMetadataProof = {
          ...target,
          calendarKnownCandidateIds: known,
          calendarPendingThreadIds: pending,
        };
        await this.database.lists.put(next);
        this.progress.set(targetId, next);
      }
      affected.add(targetId);
    }
    return affected;
  }

  private scheduleCalendarCandidates(listId: string): void {
    if (this.backgroundPaused) return;
    const pending = (
      this.progress.get(listId) as MailListStateWithMetadataProof | undefined
    )?.calendarPendingThreadIds;
    if (
      !pending?.length ||
      this.calendarRefreshScheduled.has(listId) ||
      this.stopped
    )
      return;
    this.calendarRefreshScheduled.add(listId);
    const wait = Math.max(0, this.calendarDeferredUntil - Date.now());
    this.schedule(() => {
      void this.reconcileCalendarCandidates(listId)
        .then(() => {
          if (
            !this.stopped &&
            (
              this.progress.get(listId) as
                | MailListStateWithMetadataProof
                | undefined
            )?.calendarPendingThreadIds?.length
          )
            this.schedule(() => this.scheduleCalendarCandidates(listId), 2000);
        })
        .catch((error) => this.handleSyncError(error))
        .finally(() => this.calendarRefreshScheduled.delete(listId));
    }, wait);
  }

  private reconcileCalendarCandidates(listId: string): Promise<void> {
    if (this.backgroundPaused) return Promise.resolve();
    const existing = this.calendarReconciliations.get(listId);
    if (existing) return existing;
    const request = this.runCalendarReconciliation(listId).finally(() => {
      this.calendarReconciliations.delete(listId);
    });
    this.calendarReconciliations.set(listId, request);
    return request;
  }

  private async runCalendarReconciliation(listId: string): Promise<void> {
    const revision = this.configuration.settings.revision;
    const queued =
      (this.progress.get(listId) as MailListStateWithMetadataProof | undefined)
        ?.calendarPendingThreadIds ?? [];
    const now = Date.now();
    const pending = queued.filter(
      (id) => (this.calendarDeferred.get(id)?.until ?? 0) <= now,
    );
    if (queued.length && !pending.length) return;
    // The bounded pass should spend its reads on rows the user can currently
    // see. Candidates already materialized in the Important list go first, in
    // the snapshot's display order (the order compareLocalMailThreads gives the
    // Important list); every other pending id keeps its original order behind
    // them. When a background tail exists the pass caps Important work at nine
    // of its ten reads and reserves one slot for that tail, so an early
    // background row cannot be starved by ten persistently stale Important
    // candidates. All pending ids stay queued, only this pass is ordered.
    const pendingSet = new Set(pending);
    const importantPending = (this.snapshot.lists.get("important") ?? [])
      .map((item) => item.threadId)
      .filter((id) => pendingSet.has(id));
    const importantSet = new Set(importantPending);
    const tail = pending.filter((id) => !importantSet.has(id));
    const head = importantPending.slice(0, tail.length ? 9 : 10);
    const candidates = [
      ...head,
      ...tail,
      ...importantPending.slice(head.length),
    ].slice(0, 10);
    for (const id of candidates) {
      if (this.stopped || revision !== this.configuration.settings.revision)
        return;
      const candidate = this.bases.get(id);
      let unreadable = false;
      let retryAfterMs: number | undefined;
      if (
        candidate &&
        candidate.messages.some((message) => !message.calendar)
      ) {
        // A candidate whose metadata is stale or no longer matches is skipped
        // (not fatal) so the remaining candidates still hydrate; the pass
        // reschedules and retries the skipped id later. Any other failure
        // (e.g. a provider error) still throws to the sync-error handler.
        try {
          const hydration = await this.hydrateCalendarMetadata(id);
          if (hydration === "unchanged") continue;
          if (hydration === "pending") retryAfterMs = CALENDAR_DEFER_BASE_MS;
        } catch (error) {
          if (error instanceof CalendarMetadataStaleError) continue;
          if (errorCodeOf(error) === "mail_calendar_metadata_incomplete") {
            unreadable = true;
            this.calendarUnreadableThreadIds.add(id);
          } else if (errorCodeOf(error) === "gmail_background_deferred") {
            retryAfterMs = providerCooldownMs(error) || CALENDAR_DEFER_BASE_MS;
          } else throw error;
        }
      }
      if (retryAfterMs !== undefined) {
        const attempts = (this.calendarDeferred.get(id)?.attempts ?? 0) + 1;
        const now = Date.now();
        this.calendarDeferredUntil = now + retryAfterMs;
        this.calendarDeferred.set(id, {
          attempts,
          until:
            now +
            Math.max(
              retryAfterMs,
              Math.min(retryAfterMs * 2 ** attempts, CALENDAR_DEFER_MAX_MS),
            ),
        });
        break;
      }
      this.calendarDeferred.delete(id);
      const task = this.serialWrite.then(async () => {
        if (this.stopped || revision !== this.configuration.settings.revision)
          return false;
        const current = this.progress.get(listId) as
          | MailListStateWithMetadataProof
          | undefined;
        if (!current || current.settingsRevision !== revision) return false;
        return this.database.transaction(
          "rw",
          [this.database.lists, this.database.threads, this.database.meta],
          async () => {
            if (!(await this.matchesPersistedConfiguration(this.configuration)))
              return false;
            const persisted = await this.database.lists.get(listId);
            const persistedThread = await this.database.threads.get(id);
            if (
              JSON.stringify(persisted) !== JSON.stringify(current) ||
              (!unreadable &&
                persistedThread &&
                persistedThread.messages.some((message) => !message.calendar))
            )
              return false;
            const next = {
              ...current,
              calendarPendingThreadIds: (
                current.calendarPendingThreadIds ?? []
              ).filter((item) => item !== id),
            };
            await this.database.lists.put(next);
            this.progress.set(listId, next);
            return true;
          },
        );
      });
      this.serialWrite = task.then(
        () => undefined,
        () => undefined,
      );
      if (!(await task)) {
        await this.restore();
        return;
      }
    }
    await this.completeExhaustedLists();
    this.publish("ready", null);
  }

  async hydrateCalendarMetadata(
    threadId: string,
  ): Promise<"applied" | "unchanged" | "pending"> {
    if (this.backgroundPaused) return "unchanged";
    this.assertRestored();
    const candidate = this.bases.get(threadId);
    if (!candidate)
      throw new Error("Calendar metadata requires a cached thread.");
    const expectedProfileEpoch = this.profileEpoch;
    await this.beforeNetwork();
    const result = await this.requestSync({
      accountEmail: this.scope.accountEmail,
      mode: "calendar-metadata",
      threadId,
      acceptPending: true,
    });
    if (
      (result.kind !== "calendar-metadata" &&
        result.kind !== "calendar-metadata-pending") ||
      result.threadId !== threadId
    )
      throw new Error("Calendar metadata returned a different thread.");
    this.verifyResponse(result);
    if (result.kind === "calendar-metadata-pending") return "pending";
    const updated = mergeCalendarMetadata(candidate, result);
    const applied = await this.writeMaterialized(
      [updated],
      [],
      undefined,
      undefined,
      async () =>
        expectedProfileEpoch === this.profileEpoch &&
        (await this.matchesPersistedProfile()),
      async () => {
        const persisted = await this.database.threads.get(threadId);
        return (
          !!persisted && JSON.stringify(persisted) === JSON.stringify(candidate)
        );
      },
    );
    if (applied) this.publish("ready", null);
    return applied ? "applied" : "unchanged";
  }

  private async reconcileLegacyMetadata(listId: string): Promise<void> {
    if (this.backgroundPaused) return;
    const now = Date.now();
    const candidates = [...this.bases.values()]
      .filter(
        (thread) =>
          (this.legacyRefreshRetry.get(thread.id)?.until ?? 0) <= now &&
          (!hasCurrentSyncMetadata(thread) ||
            this.needsSplitEvidenceRefresh(thread)) &&
          this.legacyMetadataListIds(thread).has(listId),
      )
      .slice(0, 10);
    let refreshed = 0;
    for (const candidate of candidates) {
      const expectedProfileEpoch = this.profileEpoch;
      const needsSplitEvidence = this.needsSplitEvidenceRefresh(candidate);
      await this.beforeNetwork();
      if (this.stopped) return;
      const result = await this.requestSync({
        accountEmail: this.scope.accountEmail,
        mode: "thread",
        threadId: candidate.id,
      });
      if (
        result.kind !== "thread" ||
        result.threadId !== candidate.id ||
        (result.thread && result.thread.item.threadId !== candidate.id)
      )
        throw new Error("Mail metadata refresh returned a different thread.");
      this.verifyResponse(result);
      // The synced mailbox may not hold this thread's full read yet; the
      // background sync writes it and a later pass refreshes the row.
      const answered = result.thread;
      const unanswered =
        !answered || !hasCurrentSyncMetadata(localThreadFromSync(answered));
      const missingSplitEvidence =
        !unanswered &&
        needsSplitEvidence &&
        !messageSplitEvidence(answered.messages);
      if (unanswered || missingSplitEvidence) {
        const attempts =
          (this.legacyRefreshRetry.get(candidate.id)?.attempts ?? 0) + 1;
        this.legacyRefreshRetry.set(candidate.id, {
          attempts,
          until:
            Date.now() +
            Math.min(
              LEGACY_REFRESH_RETRY_BASE_MS * 2 ** (attempts - 1),
              LEGACY_REFRESH_RETRY_MAX_MS,
            ),
        });
        if (missingSplitEvidence)
          throw new Error(
            "Mail metadata refresh returned incomplete split evidence.",
          );
        continue;
      }
      this.legacyRefreshRetry.delete(candidate.id);
      const precondition = async () => {
        const persisted = await this.database.threads.get(candidate.id);
        if (
          !persisted ||
          JSON.stringify(persisted) !== JSON.stringify(candidate)
        )
          return false;
        return true;
      };
      const applied = await this.writeMaterialized(
        [localThreadFromSync(answered)],
        [],
        undefined,
        undefined,
        async () =>
          expectedProfileEpoch === this.profileEpoch &&
          (await this.matchesPersistedProfile()),
        precondition,
      );
      if (!applied) {
        await this.restore();
        break;
      }
      refreshed++;
    }
    await this.completeExhaustedLists();
    this.publish("ready", null);
    if (refreshed === 10 && this.hasLegacyMetadataForList(listId))
      this.schedule(() => {
        void this.loadList(listId).catch((error) =>
          this.handleSyncError(error),
        );
      }, 2_000);
  }

  private async warmLists(): Promise<void> {
    if (this.backgroundPaused) return;
    if (this.domainPolicyError) return;
    if (this.warmRequest) return this.warmRequest;
    const request = this.runWarmLists();
    this.warmRequest = request;
    try {
      await request;
    } finally {
      if (this.warmRequest === request) {
        this.warmRequest = null;
        this.publish();
      }
    }
  }

  private async runWarmLists(): Promise<void> {
    // Calendar-classified splits request their own pages, and a broad inbox
    // walk must not starve their metadata hydration. Warm those splits first,
    // preserving configured order, then keep the existing list order.
    const calendarPriority = this.configuration.settings.order.filter((id) => {
      const split = this.configuration.settings.splits.find(
        (entry) => entry.externalId === id,
      );
      return (
        split?.calendarClassification === true &&
        !split.isDisabled &&
        split.leaveThreadsInImportantOther === false
      );
    });
    const ids = [
      ...new Set([
        ...calendarPriority,
        "inbox",
        "folder:sent",
        ...this.configuration.settings.order,
      ]),
    ];
    const loaded = new Set<string>();
    for (const id of ids) {
      if (this.stopped || this.domainPolicyError) return;
      const definition = this.configuration.settings.splits.find(
        (split) => split.externalId === id,
      );
      if (definition?.isDisabled || isAiSplitDefinition(definition)) continue;
      if (
        this.mirrorSynced &&
        definition &&
        (definition.type === "custom" || definition.type === "reminders")
      )
        continue;
      const coverageId = this.getCoverageListId(id);
      if (loaded.has(coverageId)) continue;
      loaded.add(coverageId);
      await this.loadList(id);
    }
    await this.syncHistory();
    this.scheduleInboxScan();
    this.schedule(() => {
      void this.prefetchBodies().catch((error) =>
        this.handlePrefetchError(error),
      );
    }, 1_500);
  }

  // Split counts are only exact once the whole inbox is scanned, so keep
  // paging in the background instead of waiting for one page per poll.
  private scheduleInboxScan(): void {
    if (this.backgroundPaused) return;
    this.inboxScanActive = true;
    if (this.inboxScanQueued) return;
    this.inboxScanQueued = true;
    this.schedule(() => {
      this.inboxScanQueued = false;
      void this.continueInboxScan().catch((error) => {
        this.endInboxScan();
        this.handleSyncError(error);
      });
    }, INBOX_SCAN_DELAY_MS);
  }

  /** An explicit scroll or load-more lifts the background scan bound. */
  resumeInboxScan(): void {
    const pageBound = this.mirrorSynced
      ? MAX_MIRROR_INBOX_SCAN_PAGES
      : MAX_BACKGROUND_INBOX_SCAN_PAGES;
    const exhausted = this.inboxScanPages >= pageBound;
    this.inboxScanPages = 0;
    if (exhausted && !this.inboxScanActive) this.scheduleInboxScan();
  }

  private endInboxScan(): void {
    if (!this.inboxScanActive) return;
    this.inboxScanActive = false;
    this.publish();
  }

  private async continueInboxScan(): Promise<void> {
    if (this.backgroundPaused) return;
    if (this.stopped || !this.leader) return this.endInboxScan();
    const state = this.progress.get("inbox") as
      | MailListStateWithMetadataProof
      | undefined;
    if (
      state?.complete ||
      (state && hasTerminalMetadataScan(state)) ||
      state?.mirrorIncomplete === true
    )
      return this.endInboxScan();
    if (Date.now() < this.pauseUntil) return this.scheduleInboxScan();
    const pageBound = this.mirrorSynced
      ? MAX_MIRROR_INBOX_SCAN_PAGES
      : MAX_BACKGROUND_INBOX_SCAN_PAGES;
    if (this.inboxScanPages >= pageBound) return this.endInboxScan();
    const batch = this.mirrorSynced
      ? Math.min(
          MIRROR_INBOX_SCAN_BATCH_PAGES,
          Math.max(1, pageBound - this.inboxScanPages),
        )
      : 1;
    this.inboxScanPages += batch;
    await this.loadList("inbox", Infinity, batch);
    this.scheduleInboxScan();
  }

  bodyPrefetchSettled(threadId: string): Promise<void> | null {
    return this.bodyPrefetches.get(threadId) ?? null;
  }

  bodyPrefetchIsPriority(threadId: string): boolean {
    return this.bodyPrefetchPriorities.has(threadId);
  }

  prefetchBodiesFirst(threadIds: readonly string[]): void {
    if (this.stopped || !this.transport.prefetchBody) return;
    const wanted = threadIds.filter((id) => id && this.wantsBody(id));
    if (!wanted.length) return;
    this.priorityBodyIds = [
      ...new Set([...wanted, ...this.priorityBodyIds]),
    ].slice(0, PREFETCH_TOP_ROWS);
    void this.prefetchBodies({ priority: true }).catch((error) =>
      this.handlePrefetchError(error),
    );
  }

  private async prefetchBodies(
    options: { priority?: boolean } = {},
  ): Promise<void> {
    if (this.backgroundPaused && !options.priority) return;
    if (
      !this.transport.prefetchBody ||
      this.stopped ||
      this.domainPolicyError ||
      (!this.leader && !options.priority)
    )
      return;
    if (this.prefetchRequest) {
      if (options.priority) this.prefetchRerun = true;
      return this.prefetchRequest;
    }
    const request = this.runPrefetchBodies(options.priority === true);
    this.prefetchRequest = request;
    try {
      await request;
    } finally {
      if (this.prefetchRequest === request) this.prefetchRequest = null;
    }
    if (this.prefetchRerun && !this.stopped) {
      this.prefetchRerun = false;
      if (this.priorityBodyIds.length)
        await this.prefetchBodies({ priority: true });
    }
  }

  private prefetchTargets(priorityOnly: boolean): string[] {
    if (priorityOnly) return [];
    const lists = [
      this.snapshot.lists.get("inbox") ?? [],
      ...[...this.snapshot.lists.entries()]
        .filter(([id]) => id !== "inbox")
        .map(([, items]) => items),
    ];
    return [
      ...new Set(
        lists.flatMap((items) =>
          items.slice(0, PREFETCH_TOP_ROWS).map((item) => item.threadId),
        ),
      ),
    ]
      .filter((id) => this.wantsBody(id))
      .slice(0, MAX_PREFETCH_BODIES_PER_RUN);
  }

  private wantsBody(threadId: string): boolean {
    const historyId = this.bases.get(threadId)?.historyId;
    if (
      Date.now() < this.prefetchRetryAt ||
      this.missingBodies.has(threadId) ||
      this.bodies.has(threadId) ||
      historyId === undefined
    )
      return false;
    const cooldown = this.bodyPrefetchCooldowns.get(threadId);
    if (!cooldown) return true;
    if (
      cooldown.historyId === historyId &&
      cooldown.generation === this.getBodyReadGeneration(threadId) &&
      Date.now() < cooldown.retryAt
    )
      return false;
    this.bodyPrefetchCooldowns.delete(threadId);
    return true;
  }

  private deferBodyPrefetch(
    threadId: string,
    historyId: string | null,
    generation: number,
    delay = PREFETCH_RETRY_DELAY_MS,
  ): void {
    if (
      this.stopped ||
      this.bases.get(threadId)?.historyId !== historyId ||
      this.getBodyReadGeneration(threadId) !== generation
    )
      return;
    this.bodyPrefetchCooldowns.delete(threadId);
    if (this.bodyPrefetchCooldowns.size >= STORED_BODY_LIMIT) {
      const oldest = this.bodyPrefetchCooldowns.keys().next().value;
      if (oldest !== undefined) this.bodyPrefetchCooldowns.delete(oldest);
    }
    this.bodyPrefetchCooldowns.set(threadId, {
      historyId,
      generation,
      retryAt: Date.now() + delay,
    });
  }

  private nextPrefetchTarget(
    queue: string[],
  ): { threadId: string; priority: boolean } | null {
    while (this.priorityBodyIds.length) {
      const threadId = this.priorityBodyIds.shift()!;
      if (this.wantsBody(threadId)) return { threadId, priority: true };
    }
    while (queue.length) {
      const threadId = queue.shift()!;
      if (this.wantsBody(threadId)) return { threadId, priority: false };
    }
    return null;
  }

  private deferAllBodyPrefetch(delay: number): void {
    if (this.stopped) return;
    this.prefetchRetryAt = Math.max(this.prefetchRetryAt, Date.now() + delay);
  }

  private async runPrefetchBodies(priorityOnly: boolean): Promise<void> {
    if (!this.transport.prefetchBody) return;
    const queue = this.prefetchTargets(priorityOnly);
    const inFlight = new Set<string>();
    let failure: unknown = null;
    let deferred = false;
    const worker = async () => {
      while (
        failure === null &&
        !deferred &&
        !this.stopped &&
        !this.domainPolicyError
      ) {
        const target = this.nextPrefetchTarget(queue);
        if (!target) return;
        const { threadId, priority } = target;
        if (inFlight.has(threadId)) continue;
        inFlight.add(threadId);
        let settle: () => void = () => {};
        this.bodyPrefetches.set(
          threadId,
          new Promise<void>((resolve) => {
            settle = resolve;
          }),
        );
        if (priority) this.bodyPrefetchPriorities.add(threadId);
        const historyId = this.bases.get(threadId)!.historyId;
        const generation = this.getBodyReadGeneration(threadId);
        try {
          if (!priority) await this.beforeNetwork();
          if (!this.wantsBody(threadId)) continue;
          const detail = await this.requestPrefetchBody(threadId, priority);
          if (isPrefetchMailThreadSkipped(detail)) {
            this.deferBodyPrefetch(threadId, historyId, generation);
            deferred = true;
            break;
          }
          await this.cacheBody(detail, historyId, generation);
        } catch (error) {
          if (prefetchErrorStatus(error) === 404) {
            this.missingBodies.add(threadId);
            continue;
          }
          const delay = Math.max(
            PREFETCH_RETRY_DELAY_MS,
            providerCooldownMs(error),
          );
          if (prefetchErrorStatus(error) === 429 || isRateLimited(error))
            this.deferAllBodyPrefetch(delay);
          this.deferBodyPrefetch(threadId, historyId, generation, delay);
          if (isDeferredPrefetch(error)) {
            deferred = true;
            break;
          }
          failure ??= error;
        } finally {
          inFlight.delete(threadId);
          this.bodyPrefetches.delete(threadId);
          this.bodyPrefetchPriorities.delete(threadId);
          settle();
        }
      }
    };
    const workers = Math.min(
      PREFETCH_CONCURRENCY,
      queue.length + this.priorityBodyIds.length,
    );
    await Promise.all(Array.from({ length: workers }, worker));
    if (failure !== null) throw failure;
  }

  async cacheBody(
    detail: InboxThreadDetailResult,
    expectedHistoryId = this.bases.get(detail.threadId)?.historyId,
    expectedGeneration = this.getBodyReadGeneration(detail.threadId),
  ): Promise<boolean> {
    this.assertRestored();
    if (this.stopped) throw new MailCacheClosedError();
    const base = this.bases.get(detail.threadId);
    if (!base)
      throw new Error(
        "Mail body cache requires a downloaded conversation in this account.",
      );
    if (
      base.historyId !== expectedHistoryId ||
      this.getBodyReadGeneration(detail.threadId) !== expectedGeneration
    )
      return false;
    const saved = await this.database.transaction(
      "rw",
      [this.database.threads, this.database.bodies],
      async () => {
        const persisted = await this.database.threads.get(detail.threadId);
        if (
          persisted?.historyId !== expectedHistoryId ||
          this.getBodyReadGeneration(detail.threadId) !== expectedGeneration
        )
          return false;
        await this.database.bodies.put({
          threadId: detail.threadId,
          cachedAt: Date.now(),
          historyId: base.historyId,
          detail,
        });
        return true;
      },
    );
    if (saved && ++this.bodyWritesSincePrune >= 25) {
      this.bodyWritesSincePrune = 0;
      void this.pruneStoredBodies().catch(() => {});
    }
    if (!saved) return false;
    if (
      this.stopped ||
      this.getBodyReadGeneration(detail.threadId) !== expectedGeneration ||
      this.bases.get(detail.threadId)?.historyId !== expectedHistoryId
    )
      return false;
    this.bodies.set(detail.threadId, detail);
    this.bodyPrefetchCooldowns.delete(detail.threadId);
    this.publishBodies();
    if (!this.bodyChannelPending) {
      this.bodyChannelPending = true;
      this.schedule(() => {
        this.bodyChannelPending = false;
        this.channel?.postMessage({ kind: "changed", revision: this.revision });
      }, 750);
    }
    return true;
  }

  private publishBodies(): void {
    if (this.bodyPublishScheduled) return;
    this.bodyPublishScheduled = true;
    queueMicrotask(() => {
      this.bodyPublishScheduled = false;
      if (this.stopped || sameMapEntries(this.snapshot.bodies, this.bodies))
        return;
      this.snapshot = {
        ...this.snapshot,
        bodies: new Map(this.bodies),
        revision: ++this.revision,
      };
      for (const subscriber of this.subscribers) subscriber(true);
    });
  }

  private async pruneStoredBodies(): Promise<void> {
    if (this.stopped) return;
    const stale = await this.database.bodies
      .orderBy("cachedAt")
      .reverse()
      .offset(STORED_BODY_LIMIT)
      .primaryKeys();
    if (stale.length) await this.database.bodies.bulkDelete(stale);
  }

  /**
   * Drops a cached body whose thread just changed outside the mailbox sync
   * (a confirmed send). The base keeps the pre-send message count until the next
   * sync, so a restored body would otherwise be trusted over a fresh read.
   */
  markThreadGone(threadId: string): void {
    if (this.stopped || this.goneThreadIds.has(threadId)) return;
    this.goneThreadIds.add(threadId);
    this.missingBodies.add(threadId);
    const before = this.snapshot;
    this.publish(this.snapshot.status, this.snapshot.error);
    if (this.snapshot === before) {
      this.snapshot = { ...before, revision: ++this.revision };
      for (const subscriber of this.subscribers) subscriber();
    }
  }

  async discardBody(threadId: string): Promise<void> {
    this.assertRestored();
    if (this.stopped) throw new MailCacheClosedError();
    this.bodyReadGenerations.set(
      threadId,
      this.getBodyReadGeneration(threadId) + 1,
    );
    await this.database.bodies.delete(threadId);
    if (!this.bodies.delete(threadId)) return;
    this.publish(this.snapshot.status, this.snapshot.error);
    this.channel?.postMessage({ kind: "changed", revision: this.revision });
  }

  private scheduleHistoryProof(): void {
    if (this.backgroundPaused) return;
    if (!this.leader || this.stopped || this.historyProofScheduled) return;
    this.historyProofScheduled = true;
    this.schedule(() => {
      void this.syncHistory()
        .then(() => {
          if (
            [...this.progress.values()].some(
              (state) =>
                (state as MailListStateWithMetadataProof).pendingHistoryProof,
            )
          )
            this.schedule(() => this.scheduleHistoryProof(), 1000);
        })
        .catch((error) => this.handleSyncError(error))
        .finally(() => {
          this.historyProofScheduled = false;
        });
    }, 50);
  }

  async syncPendingHistory(): Promise<void> {
    this.assertRestored();
    if (
      await this.database.meta
        .where("key")
        .startsWith(PENDING_HISTORY_PREFIX)
        .count()
    )
      await this.syncHistory();
  }

  async syncHistory(
    options: {
      retryFailedPending?: boolean;
      onOpen?: boolean;
      refreshProfile?: boolean;
    } = {},
  ): Promise<void> {
    this.assertRestored();
    if (this.stopped || !this.leader) return;
    if (this.historyRequest) {
      await this.historyRequest;
      if (!options.retryFailedPending) return;
    }
    if (options.retryFailedPending) {
      await this.database.transaction("rw", this.database.meta, async () => {
        const failed = await this.database.meta
          .where("key")
          .startsWith(FAILED_HISTORY_PREFIX)
          .toArray();
        for (const row of failed) {
          if (typeof row.value !== "string" || !/^\d{1,32}$/.test(row.value))
            throw new Error("Mail failed history is unreadable.");
          const id = row.key.slice(FAILED_HISTORY_PREFIX.length);
          await this.database.meta.put({
            key: PENDING_HISTORY_PREFIX + id,
            value: row.value,
          });
          await this.database.meta.delete(HISTORY_HYDRATION_RETRY_PREFIX + id);
          await this.database.meta.delete(row.key);
        }
      });
      this.pendingHistoryFailure = null;
    }
    const run = async (foreground: boolean) => {
      if (options.refreshProfile) {
        const profile = await this.requestSync(
          { accountEmail: this.scope.accountEmail, mode: "profile" },
          foreground ? { historyRefresh: true } : undefined,
        );
        if (profile.kind !== "profile")
          throw new Error("The Mail profile response is invalid.");
        await this.updateProfile(profile);
      }
      if (options.onOpen || options.refreshProfile) {
        // The foreground transport verifies and updates the profile before run.
        if (foreground) {
          if (this.profile?.historyId === this.historyId) return;
        } else if (!this.booted || this.hasLegacyMetadataForList("inbox")) {
          return;
        }
      }
      await this.runHistoryRefresh(foreground);
    };
    const request = this.transport.withHistoryRefresh
      ? this.transport.withHistoryRefresh(run)
      : run(false);
    this.historyRequest = request;
    try {
      await request;
    } finally {
      this.historyRequest = null;
    }
  }

  private async runHistoryRefresh(foreground: boolean): Promise<void> {
    try {
      if (this.historyId) await this.readHistory(foreground);
      else await this.resetHistory(foreground);
      this.historyFailures = 0;
    } catch (error) {
      if (
        error instanceof MailHistoryLimitError ||
        (error &&
          typeof error === "object" &&
          "errorCode" in error &&
          (error.errorCode === "mail_sync_traversal_limit" ||
            error.errorCode === "gmail_invalid_cursor"))
      ) {
        await this.resetHistory(foreground);
        this.historyFailures = 0;
      } else if (
        countsAsHistoryStall(error) &&
        (this.historyFailures += 1) >= HISTORY_STALL_RESET_FAILURES
      ) {
        const failures = this.historyFailures;
        // The stall-driven rebuild is the only one capped: a provider
        // resetRequired or a leader without a cursor still resets at once.
        if (await this.claimHistoryReset()) await this.resetHistory(foreground);
        this.historyFailures = 0;
        throw new MailSyncStalledError(failures, error);
      } else throw error;
    }
  }

  private async readHistory(foreground: boolean): Promise<void> {
    const startHistoryId = this.historyId;
    if (!startHistoryId)
      throw new Error("Mail history has no starting cursor.");
    const pending = await this.database.meta
      .where("key")
      .startsWith(PENDING_HISTORY_PREFIX)
      .toArray();
    const pendingProofs = new Map(
      [...this.progress.values()].flatMap((state) => {
        const token = (state as MailListStateWithMetadataProof)
          .pendingHistoryProof;
        return token ? [[state.id, token] as const] : [];
      }),
    );
    const continuation = await this.readHistoryContinuation(startHistoryId);
    let pageToken = continuation?.pageToken;
    let changes = continuation?.changesRead ?? 0;
    let pagesRead = continuation?.pagesRead ?? 0;
    let hydrationBudget = foreground || this.backgroundPaused ? 8 : Infinity;
    let deletionRetries = 0;
    let foregroundPagesRead = 0;
    while (pagesRead < MAX_HISTORY_PAGES) {
      if (
        foreground &&
        (foregroundPagesRead >= FOREGROUND_HISTORY_PAGE_BATCH ||
          pagesRead >= FOREGROUND_HISTORY_PAGE_BATCH)
      )
        throw new MailHistoryLimitError(
          "Mail foreground history requires a bounded list resync.",
        );
      const expectedDeletionVersion = await this.readDeletionVersion();
      const expectedProfileEpoch = this.profileEpoch;
      await this.beforeNetwork();
      const unscoredThreadIds = [...this.bases.values()]
        .filter(
          (thread) =>
            thread.inboxPageMatch !== false &&
            priorityStatus(thread.item.priorityReason) !== "ok",
        )
        .sort((a, b) => Date.parse(b.item.date) - Date.parse(a.item.date))
        .slice(0, 200)
        .map((thread) => thread.id);
      const result = await this.requestSync(
        {
          accountEmail: this.scope.accountEmail,
          mode: "history",
          startHistoryId,
          cachedThreadIds: [...this.bases.keys()],
          ...(unscoredThreadIds.length > 0 ? { unscoredThreadIds } : {}),
          ...(Number.isFinite(hydrationBudget)
            ? { hydrationLimit: hydrationBudget }
            : {}),
          ...(pageToken ? { pageToken } : {}),
        },
        foreground ? { historyRefresh: true } : undefined,
      );
      if (result.kind !== "history")
        throw new Error("Mail history returned a different operation.");
      this.verifyResponse(result);
      foregroundPagesRead += 1;
      hydrationBudget -= result.threads.length + result.deletedThreadIds.length;
      if (result.resetRequired) {
        await this.resetHistory(foreground);
        return;
      }
      const pageChanges = new Set([
        ...result.threads.map((thread) => thread.item.threadId),
        ...result.deletedThreadIds,
        ...(result.pendingThreads ?? []).map((thread) => thread.threadId),
        ...(result.changes ?? []).map((change) => change.threadId),
      ]).size;
      if (changes + pageChanges > MAX_HISTORY_CHANGES)
        throw new MailHistoryLimitError(
          "Mail history requires a bounded list resync.",
        );
      if (result.nextPageToken && result.nextPageToken === pageToken)
        throw new Error("Mail history cursor did not advance.");
      const nextContinuation: MailHistoryContinuation | null =
        result.nextPageToken
          ? {
              scope: getMailCacheScopeKey(this.scope),
              profileAliases: aliasKey(this.profile),
              deletionVersion: expectedDeletionVersion,
              startHistoryId,
              pageToken: result.nextPageToken,
              pagesRead: pagesRead + 1,
              changesRead: changes + pageChanges,
            }
          : null;
      const applied = await this.applyHistoryPage(
        result,
        !result.nextPageToken,
        pendingProofs,
        expectedDeletionVersion,
        nextContinuation,
        expectedProfileEpoch,
      );
      if (!applied) {
        await this.restore();
        if (
          ++deletionRetries > MAX_PROFILE_EPOCH_RETRIES ||
          this.historyId !== startHistoryId
        )
          throw new MailHistoryContentionError(
            "Mail cache changed repeatedly during history sync.",
          );
        continue;
      }
      deletionRetries = 0;
      changes += pageChanges;
      pagesRead += 1;
      if (!result.nextPageToken) {
        await this.hydratePendingHistory(
          pending,
          startHistoryId,
          hydrationBudget,
          foreground,
        );
        return;
      }
      pageToken = result.nextPageToken;
    }
    throw new MailHistoryLimitError(
      "Mail history exceeded its page budget; the history cursor was not advanced.",
    );
  }

  private async readHistoryContinuation(
    startHistoryId: string,
  ): Promise<MailHistoryContinuation | null> {
    return this.database.transaction("rw", this.database.meta, async () => {
      const record = await this.database.meta.get(HISTORY_CONTINUATION_KEY);
      if (!record) return null;
      if (typeof record.value !== "string")
        throw new MailHistoryLimitError(
          "Mail history continuation is unreadable.",
        );
      let value: unknown;
      try {
        value = JSON.parse(record.value);
      } catch {
        throw new MailHistoryLimitError(
          "Mail history continuation is unreadable.",
        );
      }
      if (
        !value ||
        typeof value !== "object" ||
        !("scope" in value) ||
        typeof value.scope !== "string" ||
        !("profileAliases" in value) ||
        (value.profileAliases !== null &&
          typeof value.profileAliases !== "string") ||
        !("deletionVersion" in value) ||
        (value.deletionVersion !== null &&
          typeof value.deletionVersion !== "string") ||
        !("startHistoryId" in value) ||
        typeof value.startHistoryId !== "string" ||
        !/^\d{1,32}$/.test(value.startHistoryId) ||
        !("pageToken" in value) ||
        typeof value.pageToken !== "string" ||
        !value.pageToken ||
        !("pagesRead" in value) ||
        typeof value.pagesRead !== "number" ||
        !Number.isInteger(value.pagesRead) ||
        value.pagesRead < 1 ||
        value.pagesRead > MAX_HISTORY_PAGES ||
        !("changesRead" in value) ||
        typeof value.changesRead !== "number" ||
        !Number.isInteger(value.changesRead) ||
        value.changesRead < 0 ||
        value.changesRead > MAX_HISTORY_CHANGES
      )
        throw new MailHistoryLimitError(
          "Mail history continuation is unreadable.",
        );
      if (
        value.scope !== getMailCacheScopeKey(this.scope) ||
        value.profileAliases !== aliasKey(this.profile) ||
        value.deletionVersion !== (await this.readDeletionVersion()) ||
        value.startHistoryId !== startHistoryId
      ) {
        throw new MailHistoryLimitError(
          "Mail history continuation no longer matches this cache.",
        );
      }
      return value as MailHistoryContinuation;
    });
  }

  private async hydratePendingHistory(
    pending: Array<{ key: string; value: unknown }>,
    startHistoryId: string,
    hydrationBudget: number,
    foreground: boolean,
  ): Promise<void> {
    if (!this.pendingHistoryFailure) {
      const failed = await this.database.meta
        .where("key")
        .startsWith(FAILED_HISTORY_PREFIX)
        .first();
      if (failed) {
        if (
          typeof failed.value !== "string" ||
          !/^\d{1,32}$/.test(failed.value)
        )
          throw new Error("Mail failed history is unreadable.");
        this.pendingHistoryFailure = new MailPendingHistoryHydrationError(
          failed.key.slice(FAILED_HISTORY_PREFIX.length),
          MAX_PENDING_HISTORY_ATTEMPTS,
        );
      }
    }
    if (pending.length && hydrationBudget > 0) {
      const visible = new Set(this.transport.visibleThreadIds?.() ?? []);
      pending.sort(
        (a, b) =>
          Number(visible.has(b.key.slice(PENDING_HISTORY_PREFIX.length))) -
          Number(visible.has(a.key.slice(PENDING_HISTORY_PREFIX.length))),
      );
      const eligible: Array<{
        threadId: string;
        historyId: string;
        attempts: number;
      }> = [];
      for (const row of pending) {
        if ((await this.database.meta.get(row.key))?.value !== row.value)
          continue;
        if (typeof row.value !== "string" || !/^\d{1,32}$/.test(row.value))
          throw new Error("Mail pending history is unreadable.");
        const threadId = row.key.slice(PENDING_HISTORY_PREFIX.length);
        const retryKey = HISTORY_HYDRATION_RETRY_PREFIX + threadId;
        const retry = await this.database.meta.get(retryKey);
        let attempts = 0;
        if (retry) {
          if (
            typeof retry.value !== "string" ||
            !/^\d{1,32}:[12]:\d+$/.test(retry.value)
          )
            throw new Error("Mail pending history retry is unreadable.");
          const [version, count, retryAt] = retry.value.split(":");
          if (version === row.value) {
            attempts = Number(count);
            if (Date.now() < Number(retryAt)) continue;
          }
        }
        eligible.push({ threadId, historyId: row.value, attempts });
        if (eligible.length >= Math.min(8, hydrationBudget)) break;
      }
      const chunks: Array<typeof eligible> = [];
      for (const entry of eligible) {
        const previous = chunks.at(-1);
        if (
          entry.attempts === 0 &&
          previous?.every((item) => item.attempts === 0)
        )
          previous.push(entry);
        else chunks.push([entry]);
      }
      for (const chunk of chunks) {
        const expectedDeletionVersion = await this.readDeletionVersion();
        await this.beforeNetwork();
        try {
          // Preserve the foreground batch allowance. After a rejected batch,
          // isolate retries so one conversation cannot hold its siblings back.
          const result = await this.requestSync(
            {
              accountEmail: this.scope.accountEmail,
              mode: "history",
              startHistoryId,
              pendingThreads: chunk.map(({ threadId, historyId }) => ({
                threadId,
                historyId,
              })),
            },
            foreground ? { historyRefresh: true } : undefined,
          );
          if (
            result.kind !== "history" ||
            result.resetRequired ||
            result.nextPageToken
          )
            throw new Error(
              "Mail pending history returned an invalid continuation.",
            );
          this.verifyResponse(result);
          const resolved = new Set([
            ...result.threads.map((thread) => thread.item.threadId),
            ...result.deletedThreadIds,
          ]);
          if (chunk.some(({ threadId }) => !resolved.has(threadId)))
            throw new Error(
              "Mail pending history returned incomplete hydration.",
            );
          if (
            !(await this.applyHistoryPage(
              result,
              false,
              new Map(),
              expectedDeletionVersion,
            ))
          )
            throw new MailHistoryContentionError(
              "Mail cache changed during pending history sync.",
            );
        } catch (error) {
          if (isMailReadCancelled(error)) throw error;
          const code =
            typeof error === "object" && error !== null && "errorCode" in error
              ? String(error.errorCode)
              : "";
          const status =
            typeof error === "object" && error !== null
              ? Number(
                  "statusCode" in error
                    ? error.statusCode
                    : "status" in error
                      ? error.status
                      : 0,
                )
              : 0;
          if (
            status === 401 ||
            status === 403 ||
            status === 429 ||
            isRateLimited(error) ||
            code === "gmail_paused" ||
            HISTORY_STALL_EXEMPT_CODES.has(code)
          )
            throw error;
          for (const entry of chunk) {
            const { threadId, historyId } = entry;
            const attempts = entry.attempts + 1;
            const retryKey = HISTORY_HYDRATION_RETRY_PREFIX + threadId;
            const recorded = await this.database.transaction(
              "rw",
              this.database.meta,
              async () => {
                // A response for an old queue version cannot fail a newer change.
                const key = PENDING_HISTORY_PREFIX + threadId;
                if ((await this.database.meta.get(key))?.value !== historyId)
                  return false;
                if (attempts >= MAX_PENDING_HISTORY_ATTEMPTS) {
                  await this.database.meta.put({
                    key: FAILED_HISTORY_PREFIX + threadId,
                    value: historyId,
                  });
                  await this.database.meta.delete(key);
                  await this.database.meta.delete(retryKey);
                } else {
                  const retryDelayMs = Math.max(
                    250,
                    Math.round(
                      1000 * 2 ** (attempts - 1) * (0.8 + Math.random() * 0.4),
                    ),
                  );
                  await this.database.meta.put({
                    key: retryKey,
                    value: `${historyId}:${attempts}:${Date.now() + retryDelayMs}`,
                  });
                }
                return true;
              },
            );
            if (!recorded) continue;
            if (attempts >= MAX_PENDING_HISTORY_ATTEMPTS) {
              this.pendingHistoryFailure = new MailPendingHistoryHydrationError(
                threadId,
                attempts,
                error,
              );
              this.handleSyncError(this.pendingHistoryFailure);
            } else this.handleSyncError(error);
          }
          continue;
        }
      }
    }
  }

  private async applyHistoryPage(
    page: MailHistoryPage,
    final: boolean,
    pendingProofs: ReadonlyMap<string, string>,
    expectedDeletionVersion: string | null,
    continuation?: MailHistoryContinuation | null,
    expectedProfileEpoch = this.profileEpoch,
  ): Promise<boolean> {
    const incoming = new Map(
      page.threads.map((thread) => [
        thread.item.threadId,
        localThreadFromSync(thread),
      ]),
    );
    const deleted = new Set(page.deletedThreadIds);
    const changesByThread = new Map<
      string,
      NonNullable<MailHistoryPage["changes"]>
    >();
    for (const change of page.changes ?? []) {
      const changes = changesByThread.get(change.threadId) ?? [];
      changes.push(change);
      changesByThread.set(change.threadId, changes);
    }
    const pending = new Set(
      page.pendingThreads?.map((thread) => thread.threadId),
    );
    for (const [id, changes] of changesByThread) {
      if (deleted.has(id)) continue;
      const base = incoming.get(id) ?? this.bases.get(id);
      if (!base) continue;
      const updated = applyMailHistoryChanges(base, changes, pending.has(id));
      if (updated) {
        incoming.set(id, updated);
        if (updated.historyId === base.historyId) {
          const unresolved = changes.filter(
            (change) =>
              !base.historyId ||
              BigInt(change.historyId) > BigInt(base.historyId),
          );
          if (unresolved.length && !pending.has(id)) {
            const historyId = unresolved.reduce(
              (latest, change) =>
                BigInt(change.historyId) > BigInt(latest)
                  ? change.historyId
                  : latest,
              base.historyId ?? "0",
            );
            page = {
              ...page,
              pendingThreads: [
                ...(page.pendingThreads ?? []),
                { threadId: id, historyId },
              ],
            };
          }
        }
      } else {
        incoming.delete(id);
        deleted.add(id);
      }
    }
    page = {
      ...page,
      threads: [...incoming.values()],
      deletedThreadIds: [...deleted],
    };
    const inboxMatchChanged = page.threads.some((thread) => {
      const previous = this.bases.get(thread.item.threadId);
      return (
        previous?.inboxPageMatch === true &&
        previous.historyId !== thread.historyId &&
        !thread.item.labels.includes("INBOX")
      );
    });
    const applied = await this.writeMaterialized(
      page.threads.map(localThreadFromSync),
      page.deletedThreadIds,
      async () => {
        // Pending ids and the cursor commit together. Failure rolls back both,
        // so advancing history can never strand an unhydrated change.
        for (const threadId of [
          ...page.threads.map((thread) => thread.item.threadId),
          ...page.deletedThreadIds,
        ]) {
          const current = await this.database.meta.get(
            PENDING_HISTORY_PREFIX + threadId,
          );
          const resolvedVersion = page.threads.find(
            (thread) => thread.item.threadId === threadId,
          )?.historyId;
          if (current && !page.deletedThreadIds.includes(threadId)) {
            if (
              typeof current.value !== "string" ||
              !/^\d{1,32}$/.test(current.value)
            )
              throw new Error("Mail pending history is unreadable.");
            if (
              !resolvedVersion ||
              BigInt(current.value) > BigInt(resolvedVersion)
            )
              continue;
          }
          const failed = await this.database.meta.get(
            FAILED_HISTORY_PREFIX + threadId,
          );
          if (failed && !page.deletedThreadIds.includes(threadId)) {
            if (
              typeof failed.value !== "string" ||
              !/^\d{1,32}$/.test(failed.value)
            )
              throw new Error("Mail failed history is unreadable.");
            if (
              !resolvedVersion ||
              BigInt(failed.value) > BigInt(resolvedVersion)
            )
              continue;
          }
          await this.database.meta.delete(PENDING_HISTORY_PREFIX + threadId);
          await this.database.meta.delete(FAILED_HISTORY_PREFIX + threadId);
          await this.database.meta.delete(
            HISTORY_HYDRATION_RETRY_PREFIX + threadId,
          );
        }
        for (const pending of page.pendingThreads ?? []) {
          if (!/^\d{1,32}$/.test(pending.historyId))
            throw new Error(
              "Mail history returned an unreadable pending version.",
            );
          const failed = await this.database.meta.get(
            FAILED_HISTORY_PREFIX + pending.threadId,
          );
          if (failed) {
            if (
              typeof failed.value !== "string" ||
              !/^\d{1,32}$/.test(failed.value)
            )
              throw new Error("Mail failed history is unreadable.");
            if (BigInt(failed.value) >= BigInt(pending.historyId)) continue;
          }
          await this.database.meta.delete(
            FAILED_HISTORY_PREFIX + pending.threadId,
          );
          const current = await this.database.meta.get(
            PENDING_HISTORY_PREFIX + pending.threadId,
          );
          if (current) {
            if (
              typeof current.value !== "string" ||
              !/^\d{1,32}$/.test(current.value)
            )
              throw new Error("Mail pending history is unreadable.");
            if (BigInt(current.value) > BigInt(pending.historyId)) continue;
          }
          await this.database.meta.put({
            key: PENDING_HISTORY_PREFIX + pending.threadId,
            value: pending.historyId,
          });
        }
        const changedIds = new Set(
          page.threads.map((thread) => thread.item.threadId),
        );
        const deletedIds = new Set(page.deletedThreadIds);
        const changedInbox = page.threads
          .filter((thread) => thread.item.labels.includes("INBOX"))
          .map((thread) => thread.item.threadId);
        const changedInboxIds = new Set(changedInbox);
        for (const state of this.progress.values()) {
          const current = state as MailListStateWithMetadataProof;
          const calendarSplit = this.configuration.settings.splits.find(
            (split) =>
              split.externalId === state.id &&
              split.calendarClassification &&
              !split.isDisabled,
          );
          if (
            !calendarSplit ||
            current.settingsRevision !== this.configuration.settings.revision
          )
            continue;
          const keep = (id: string) =>
            !deletedIds.has(id) &&
            (!changedIds.has(id) || changedInboxIds.has(id));
          const known = [
            ...new Set([
              ...(current.calendarKnownCandidateIds ?? []).filter(keep),
              ...changedInbox,
            ]),
          ];
          const pending = [
            ...new Set([
              ...(current.calendarPendingThreadIds ?? []).filter(keep),
              ...changedInbox.filter((id) =>
                this.bases
                  .get(id)
                  ?.messages.some((message) => !message.calendar),
              ),
            ]),
          ];
          const next = {
            ...current,
            calendarKnownCandidateIds: known,
            calendarPendingThreadIds: pending,
          };
          await this.database.lists.put(next);
          this.progress.set(state.id, next);
        }
        if (final) {
          for (const [id, token] of pendingProofs) {
            const state = this.progress.get(id) as
              | MailListStateWithMetadataProof
              | undefined;
            if (!state || state.pendingHistoryProof !== token) continue;
            const next = { ...state, pendingHistoryProof: undefined };
            await this.database.lists.put(next);
            this.progress.set(id, next);
          }
        }
        if (continuation !== undefined) {
          if (continuation)
            await this.database.meta.put({
              key: HISTORY_CONTINUATION_KEY,
              value: JSON.stringify({
                ...continuation,
                deletionVersion: await this.readDeletionVersion(),
              }),
            });
          else await this.database.meta.delete(HISTORY_CONTINUATION_KEY);
        }
        if (final)
          await this.database.meta.put({
            key: "historyId",
            value: page.historyId,
          });
      },
      undefined,
      undefined,
      async () =>
        expectedProfileEpoch === this.profileEpoch &&
        (await this.matchesPersistedProfile()) &&
        (await this.readDeletionVersion()) === expectedDeletionVersion,
      true,
    );
    if (!applied) return false;
    if (
      this.pendingHistoryFailure &&
      (page.threads.some(
        (thread) =>
          thread.item.threadId === this.pendingHistoryFailure?.threadId,
      ) ||
        page.deletedThreadIds.includes(this.pendingHistoryFailure.threadId))
    )
      this.pendingHistoryFailure = null;
    if (final) this.historyId = page.historyId;
    if (inboxMatchChanged) {
      await this.invalidateCoverage(new Set(["inbox"]), {
        requiredVersions: { inboxPageMatchVersion: 1 },
      });
      this.scheduleInboxScan();
    }
    for (const listId of this.progress.keys())
      this.scheduleCalendarCandidates(listId);
    const legacyCoverageInvalidated = await this.invalidateLegacyCoverage(true);
    await this.completeExhaustedLists();
    if (legacyCoverageInvalidated)
      this.schedule(() => {
        void this.warmLists().catch((error) => this.handleSyncError(error));
      }, WARM_DELAY_MS);
    this.publish("ready", null);
    return true;
  }

  private async completeExhaustedLists(): Promise<boolean> {
    const expectedProfileEpoch = this.profileEpoch;
    let completed: MailListState[] = [];
    const task = this.serialWrite.then(async () => {
      if (this.stopped) return;
      await this.database.transaction(
        "rw",
        [this.database.lists, this.database.meta],
        async () => {
          if (expectedProfileEpoch !== this.profileEpoch) return;
          if (this.profile && !(await this.matchesPersistedProfile())) return;
          const candidates: MailListState[] = [];
          for (const state of this.progress.values()) {
            if (
              state.complete ||
              (state as MailListStateWithMetadataProof).pendingHistoryProof ||
              !hasTerminalMetadataScan(state) ||
              this.hasLegacyMetadataForList(state.id)
            )
              continue;
            const persisted = await this.database.lists.get(state.id);
            if (
              persisted &&
              !persisted.complete &&
              persisted.settingsRevision ===
                this.configuration.settings.revision &&
              !(persisted as MailListStateWithMetadataProof)
                .pendingHistoryProof &&
              hasTerminalMetadataScan(persisted)
            )
              candidates.push({
                ...persisted,
                complete: true,
                minSort: 0,
              } as MailListStateWithMetadataProof);
          }
          completed = candidates;
          if (completed.length) {
            await this.database.lists.bulkPut(completed);
          }
        },
      );
      if (this.stopped || expectedProfileEpoch !== this.profileEpoch) return;
      for (const state of completed) this.progress.set(state.id, state);
    });
    this.serialWrite = task.then(
      () => undefined,
      () => undefined,
    );
    await task;
    if (completed.length)
      this.channel?.postMessage({
        kind: "changed",
        revision: this.revision + 1,
      });
    return completed.length > 0;
  }

  /** At most one stall-driven rebuild per account per HISTORY_RESET_MIN_INTERVAL_MS. */
  private async claimHistoryReset(): Promise<boolean> {
    const now = Date.now();
    if (this.lastHistoryResetAt === 0) {
      const record = await this.database.meta.get(HISTORY_RESET_AT_META_KEY);
      const stored =
        typeof record?.value === "string" ? Number(record.value) : NaN;
      this.lastHistoryResetAt =
        Number.isFinite(stored) && stored > 0 ? stored : 0;
    }
    if (
      this.lastHistoryResetAt !== 0 &&
      now - this.lastHistoryResetAt < HISTORY_RESET_MIN_INTERVAL_MS
    )
      return false;
    this.lastHistoryResetAt = now;
    await this.database.meta.put({
      key: HISTORY_RESET_AT_META_KEY,
      value: String(now),
    });
    return true;
  }

  private async resetHistory(foreground = false): Promise<void> {
    for (let attempt = 0; ; attempt += 1) {
      try {
        await this.resetHistoryAttempt(foreground);
        return;
      } catch (error) {
        if (
          !(error instanceof MailHistoryContentionError) ||
          attempt >= MAX_PROFILE_EPOCH_RETRIES
        )
          throw error;
        await this.restore();
      }
    }
  }

  private async resetHistoryAttempt(foreground: boolean): Promise<void> {
    this.assertRestored();
    const expectedProfileEpoch = this.profileEpoch;
    const expectedDeletionEpoch = this.deletionEpoch;
    const originalDeletionVersion = await this.readDeletionVersion();
    const matchesProfile = async () =>
      expectedProfileEpoch === this.profileEpoch &&
      (await this.matchesPersistedProfile());
    await this.beforeNetwork();
    const profile = await this.requestSync(
      {
        accountEmail: this.scope.accountEmail,
        mode: "profile",
      },
      foreground ? { historyRefresh: true } : undefined,
    );
    if (profile.kind !== "profile")
      throw new Error("Mail reset returned a different operation.");
    this.verifyResponse(profile);
    const preserved = new Set(
      [...this.modifiers.values()].map((modifier) => modifier.threadId),
    );
    const deleted = [...this.bases.keys()].filter((id) => !preserved.has(id));
    const previousProgress = new Map(this.progress);
    this.progress.clear();
    this.settlingHistoryReset = true;
    this.resetPresentationBases = new Map(this.bases);
    try {
      const cleared = await this.writeMaterialized(
        [],
        deleted,
        async () => {
          await this.database.lists.clear();
          await this.database.meta.delete(HISTORY_CONTINUATION_KEY);
          for (const prefix of [
            PENDING_HISTORY_PREFIX,
            FAILED_HISTORY_PREFIX,
            HISTORY_HYDRATION_RETRY_PREFIX,
          ])
            await deleteMetaByPrefix(this.database.meta, prefix);
        },
        undefined,
        undefined,
        async () =>
          (await matchesProfile()) &&
          expectedDeletionEpoch === this.deletionEpoch &&
          (await this.readDeletionVersion()) === originalDeletionVersion,
        true,
      );
      if (!cleared)
        throw new MailHistoryContentionError(
          "Mail cache changed before history reset.",
        );
    } catch (error) {
      // The clear did not commit, so the pre-reset coverage is still valid.
      this.settlingHistoryReset = false;
      this.resetPresentationBases = null;
      if (!this.stopped)
        for (const [id, progress] of previousProgress)
          this.progress.set(id, progress);
      this.publish(this.snapshot.status, this.snapshot.error);
      throw error;
    }
    const resetDeletionVersion = await this.readDeletionVersion();
    const resetDeletionEpoch = this.deletionEpoch;
    try {
      const visibleLists = new Set(
        (this.transport.visibleListIds?.() ?? ["inbox"]).map((id) =>
          this.getCoverageListId(id),
        ),
      );
      for (const listId of visibleLists) {
        await this.loadList(
          listId,
          this.backgroundPaused ? 20 : 50,
          1,
          foreground,
        );
        if (this.stopped || !this.leader || !this.progress.has(listId))
          throw new MailHistoryContentionError(
            "Mail reset did not rebuild visible list coverage.",
          );
      }
      const applied = await this.writeMaterialized(
        [],
        [],
        async () => {
          await this.database.meta.put({
            key: "historyId",
            value: profile.historyId,
          });
          await this.database.meta.delete(HISTORY_CONTINUATION_KEY);
        },
        undefined,
        undefined,
        async () =>
          (await matchesProfile()) &&
          resetDeletionEpoch === this.deletionEpoch &&
          (await this.readDeletionVersion()) === resetDeletionVersion,
        true,
      );
      if (!applied)
        throw new MailHistoryContentionError(
          "Mail cache changed during history reset.",
        );
      this.historyId = profile.historyId;
    } finally {
      // The clear already committed; never restore the pre-clear coverage, so
      // a failed page keeps the rebuild retryable. The fresh page (or the
      // empty result of a failure) swaps in now.
      this.settlingHistoryReset = false;
      this.resetPresentationBases = null;
      this.publish(this.snapshot.status, this.snapshot.error);
    }
    this.schedule(() => {
      void this.warmLists().catch((error) => this.handleSyncError(error));
    }, WARM_DELAY_MS);
  }

  private isDeploymentBackgroundPaused(): boolean {
    return (
      this.backgroundPaused &&
      (this.deploymentBackgroundPaused ||
        this.providerPauseCause === "deployment")
    );
  }

  private resumePollingAfterPauseLift(): void {
    if (
      this.stopped ||
      this.backgroundPaused ||
      !this.leader ||
      !this.booted ||
      this.pollRunning ||
      this.hasTerminalSyncFailure()
    )
      return;
    this.pollBackoffMs = 0;
    this.pollBackoffUntil = 0;
    this.schedulePoll(this.pushSyncPending ? 0 : POLL_INTERVAL_MS);
  }

  /** Push bypasses focus throttling, while keeping the poll's refusal and backoff rules. */
  requestPushSync(): void {
    if (this.isDeploymentBackgroundPaused()) return;
    if (this.stopped || this.domainPolicyError) return;
    if (this.hasTerminalSyncFailure()) return;
    if (!this.leader) {
      this.channel?.postMessage({ kind: "push-sync" });
      return;
    }
    this.pushSyncPending = true;
    if (
      !this.booted ||
      this.pollRunning ||
      (typeof navigator !== "undefined" && navigator.onLine === false)
    )
      return;
    this.schedulePoll(Math.max(0, this.pollBackoffUntil - Date.now()), true);
  }

  hasTerminalSyncFailure(): boolean {
    const error = this.snapshot.error;
    return Boolean(
      this.terminalSyncFailure ||
      this.domainPolicyError ||
      this.snapshot.status === "needs_reauth" ||
      (error &&
        typeof error === "object" &&
        "status" in error &&
        (error.status === 401 || error.status === 403)),
    );
  }

  private schedulePoll(delay: number, refreshConfiguration = false): void {
    if (this.isDeploymentBackgroundPaused()) return;
    if (this.hasTerminalSyncFailure()) return;
    const generation = (this.pollGeneration += 1);
    this.schedule(() => {
      if (generation === this.pollGeneration && !this.domainPolicyError)
        void this.poll(refreshConfiguration);
    }, delay);
  }

  // Window focus, returning to the tab and coming back online sync now instead
  // of waiting out the interval. A rate-limit backoff outranks them: Gmail said
  // to slow down, and a focus event is not a reason to ignore it.
  private attachWakeListeners(): void {
    if (
      this.detachWakeListeners ||
      typeof window === "undefined" ||
      typeof document === "undefined"
    )
      return;
    const wake = () => {
      if (document.visibilityState === "hidden") return;
      if (this.pushSyncPending) {
        this.requestPushSync();
        return;
      }
      if (
        this.stopped ||
        this.domainPolicyError ||
        !this.leader ||
        this.pollRunning ||
        navigator.onLine === false ||
        Date.now() < this.pollBackoffUntil ||
        Date.now() - this.lastPollEndedAt < WAKE_SYNC_MIN_GAP_MS
      )
        return;
      this.schedulePoll(0, true);
    };
    const push = (event: Event) => {
      const detail = (
        event as CustomEvent<{ accountEmail?: unknown } | null | undefined>
      ).detail;
      const accountEmail =
        detail && typeof detail === "object" ? detail.accountEmail : undefined;
      if (
        typeof accountEmail === "string" &&
        accountEmail === this.scope.accountEmail.toLowerCase()
      )
        this.requestPushSync();
    };
    // A transport with withHistoryRefresh is the interactive hook, which owns
    // surface returns: a second focus/visibility poll here would refetch the
    // split configuration on every blur/focus and return.
    window.addEventListener(MAIL_INBOX_PUSH_EVENT, push);
    window.addEventListener("online", wake);
    if (!this.hookOwnsSurfaceReturns) {
      window.addEventListener("focus", wake);
      document.addEventListener("visibilitychange", wake);
    }
    this.detachWakeListeners = () => {
      window.removeEventListener(MAIL_INBOX_PUSH_EVENT, push);
      window.removeEventListener("online", wake);
      window.removeEventListener("focus", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }

  private async poll(refreshConfiguration = true): Promise<void> {
    if (this.isDeploymentBackgroundPaused()) return;
    if (
      this.stopped ||
      this.hasTerminalSyncFailure() ||
      !this.leader ||
      this.pollRunning
    )
      return;
    this.pollRunning = true;
    const skipHiddenPoll =
      typeof document !== "undefined" &&
      document.visibilityState === "hidden" &&
      !(Date.now() < this.peerVisibleUntil);
    try {
      if (skipHiddenPoll) return;
      if (typeof navigator !== "undefined" && navigator.onLine === false)
        return;
      this.pushSyncPending = false;
      await this.beforeNetwork();
      if (refreshConfiguration) {
        const configuration = await this.requestConfiguration();
        if (
          configuration.settings.revision !==
            this.configuration.settings.revision ||
          this.routingMetadataKey(configuration) !==
            this.routingMetadataKey(this.configuration)
        )
          await this.setConfiguration(configuration);
      }
      await this.syncHistory();
      await this.loadList("inbox", Infinity, 1);
      if (this.mirrorSynced) {
        const inboxProgress = this.progress.get("inbox") as
          | MailListStateWithMetadataProof
          | undefined;
        if (
          inboxProgress &&
          !inboxProgress.complete &&
          !hasTerminalMetadataScan(inboxProgress) &&
          inboxProgress.mirrorIncomplete !== true &&
          Boolean(inboxProgress.pageToken)
        ) {
          this.inboxScanPages = 0;
          if (!this.inboxScanActive) this.scheduleInboxScan();
        }
      }
      this.pollBackoffMs = 0;
      this.pollBackoffUntil = 0;
      if (Date.now() - this.lastDriftCheckAt >= DRIFT_CHECK_MAX_AGE_MS) {
        // Stamped first: a mismatch Gmail keeps reporting must not rebuild the
        // cache on every poll.
        this.lastDriftCheckAt = Date.now();
        await this.verifyInboxAgainstGmail();
      }
    } catch (error) {
      if (error instanceof MailSyncDriftError) {
        // The cache was rebuilt from Gmail before this was thrown, so the inbox
        // is healthy; publishing it as an error blanks a device with no rows.
        console.warn(error.message);
        this.publish("ready", null);
      } else if (
        isRateLimited(error) ||
        (errorCodeOf(error) === "gmail_paused" &&
          !this.deploymentBackgroundPaused &&
          !(
            typeof error === "object" &&
            error !== null &&
            (error as { details?: { source?: unknown } }).details?.source ===
              "deployment_pause"
          ))
      ) {
        this.pollBackoffMs = Math.max(
          providerCooldownMs(error),
          Math.min(
            POLL_BACKOFF_MAX_MS,
            Math.max(POLL_INTERVAL_MS * 2, this.pollBackoffMs * 2),
          ),
        );
        this.pollBackoffUntil = Date.now() + this.pollBackoffMs;
        this.handleSyncError(error);
      } else if (
        error instanceof MailHistoryLimitError ||
        (error &&
          typeof error === "object" &&
          "errorCode" in error &&
          error.errorCode === "mail_sync_traversal_limit")
      ) {
        try {
          await this.resetHistory();
        } catch (resetError) {
          this.handleSyncError(resetError);
        }
      } else this.handleSyncError(error);
    } finally {
      this.pollRunning = false;
      if (!skipHiddenPoll) this.lastPollEndedAt = Date.now();
      // Every exit, including the offline early return, must queue the next
      // poll or the chain dies and the cache stops following Gmail.
      if (this.hasTerminalSyncFailure()) {
        this.pushSyncPending = false;
        this.pollGeneration += 1;
      } else {
        const pushReady =
          !skipHiddenPoll &&
          this.pushSyncPending &&
          (typeof navigator === "undefined" || navigator.onLine !== false) &&
          Date.now() >= this.pollBackoffUntil;
        this.schedulePoll(
          pushReady ? 0 : this.pollBackoffMs || POLL_INTERVAL_MS,
        );
      }
    }
  }

  // History is the incremental path; this is the proof. It compares Gmail's
  // newest inbox page with the local inbox, ignoring threads with a pending
  // local write, and resyncs from a fresh cursor when they disagree.
  private async verifyInboxAgainstGmail(): Promise<void> {
    const result = await this.requestSync({
      accountEmail: this.scope.accountEmail,
      mode: "page",
      listId: "inbox",
    });
    if (result.kind !== "page")
      throw new Error("Mail drift check returned a different operation.");
    this.verifyResponse(result);
    if (this.stopped || !this.leader) return;
    const explicitlyDeleted = pageDeletedThreadIds(result);
    const pending = new Set(
      [...this.modifiers.values()].map((modifier) => modifier.threadId),
    );
    const remote = result.threads.map(localThreadFromSync);
    const remoteIds = new Set(remote.map((thread) => thread.id));
    const localInbox = (id: string) =>
      this.membershipsByThread.get(id)?.has("inbox") ?? false;
    const missingLocally = remote
      .filter((thread) => !pending.has(thread.id) && !localInbox(thread.id))
      .map((thread) => thread.id);
    const floor = inboxWindowFloor(result, remote);
    const staleLocally = [...this.bases.values()]
      .filter(
        (base) =>
          !pending.has(base.id) &&
          localInbox(base.id) &&
          (explicitlyDeleted.has(base.id) ||
            (base.sort >= floor && !remoteIds.has(base.id))),
      )
      .map((base) => base.id);
    if (!missingLocally.length && !staleLocally.length) return;
    await this.resetHistory();
    throw new MailSyncDriftError(missingLocally, staleLocally);
  }

  overlayItems(items: readonly InboxThreadItem[]): InboxThreadItem[] {
    return overlayModifiersOnItems(
      items.filter((item) => !this.goneThreadIds.has(item.threadId)),
      [...this.modifiers.values()],
    );
  }

  overlayStreamedItems(items: readonly InboxThreadItem[]): InboxThreadItem[] {
    return this.overlayItems(items).flatMap((item) => {
      const base = this.bases.get(item.threadId);
      if (!base) return item;
      const inInbox = item.labels.includes("INBOX");
      const fence = this.archiveFences.get(item.threadId);
      if (inInbox && !fence) return item;
      if (this.routesThreadToList(item.threadId, "inbox"))
        return inInbox ? item : { ...item, labels: [...item.labels, "INBOX"] };
      if (
        fence &&
        Date.now() - fence.createdAt <= ARCHIVE_FENCE_HOLD_MS &&
        item.messageCount <= fence.messageIds.length &&
        Date.parse(item.date) <= base.sort &&
        !item.messageIdsByMessage?.some((id) => !fence.messageIds.includes(id))
      ) {
        if (!item.labels.length) return [];
        return {
          ...item,
          labels: item.labels.filter((label) => label !== "INBOX"),
        };
      }
      return item;
    });
  }

  async replaceModifiers(
    modifiers: readonly MailCacheModifier[],
    rolledBackMutationIds: ReadonlySet<string> = new Set(),
  ): Promise<void> {
    this.assertRestored();
    const previous = new Map(this.modifiers);
    // A mutation leaves the outbox list when its row is consumed into a settled
    // outcome, which can be before this tab reads that outcome. Its overlay
    // stays until `settleModifiers` patches the cached thread, or the cached
    // row would show the pre-change labels in between and after a reload.
    const listed = new Set(
      modifiers.map((modifier) => modifierMutationId(modifier)),
    );
    const candidates = [
      ...modifiers,
      ...[...previous.values()].filter(
        (modifier) =>
          !listed.has(modifierMutationId(modifier)) &&
          !rolledBackMutationIds.has(modifierMutationId(modifier)),
      ),
    ].filter(
      (modifier) => !this.settledMutations.has(modifierMutationId(modifier)),
    );
    const unchanged =
      candidates.length === previous.size &&
      candidates.every((candidate) => {
        const prior = previous.get(candidate.id);
        return (
          prior !== undefined &&
          prior.threadId === candidate.threadId &&
          prior.sequence === candidate.sequence &&
          prior.status === candidate.status &&
          prior.attempts === candidate.attempts &&
          prior.queuedAt === candidate.queuedAt &&
          prior.nextAttemptAt === candidate.nextAttemptAt &&
          prior.errorCode === candidate.errorCode &&
          JSON.stringify(prior.patch) === JSON.stringify(candidate.patch)
        );
      });
    if (unchanged && candidates.length === 0) return;
    if (!unchanged) {
      this.modifiers.replaceAll(candidates);
      this.publish(this.snapshot.status, this.snapshot.error);
    }
    try {
      let droppedSettled = false;
      await this.writeMaterialized(
        [],
        [],
        async () => {
          const prefixes = [
            ...new Set(
              [...this.modifiers.values()].map((modifier) =>
                modifierMutationId(modifier),
              ),
            ),
          ];
          const records = await this.database.meta.bulkGet(
            prefixes.map((prefix) => SETTLED_MUTATION_PREFIX + prefix),
          );
          for (const [index, prefix] of prefixes.entries())
            if (records[index]) this.settledMutations.add(prefix);
          for (const modifier of [...this.modifiers.values()])
            if (this.settledMutations.has(modifierMutationId(modifier))) {
              this.modifiers.deleteJournaled(modifier.id);
              droppedSettled = true;
            }
          if (unchanged && !droppedSettled) return;
          const accepted = [...this.modifiers.values()];
          await this.database.modifiers.clear();
          if (accepted.length) await this.database.modifiers.bulkPut(accepted);
        },
        undefined,
        undefined,
        undefined,
        false,
        [...previous.values()].map((modifier) => modifier.threadId),
      );
      if (droppedSettled) {
        this.publish(this.snapshot.status, this.snapshot.error);
      }
    } catch (error) {
      if (!this.stopped) this.publish("error", error);
      throw error;
    }
  }

  async reconcileRejectedModifiers(
    threadIds: readonly string[],
    retainedIds: ReadonlySet<string> = new Set(),
  ): Promise<
    Map<
      string,
      {
        exists: boolean;
        inInbox: boolean | undefined;
        discarded: boolean | undefined;
        messageLabels?: string[][];
      }
    >
  > {
    this.assertRestored();
    const ids = [...new Set(threadIds)];
    const epoch = this.profileEpoch;
    const previous = new Map(ids.map((id) => [id, this.bases.get(id)]));
    const refreshed: LocalMailThread[] = [];
    const deleted = [];
    const facts = new Map<
      string,
      {
        exists: boolean;
        inInbox: boolean | undefined;
        discarded: boolean | undefined;
        messageLabels?: string[][];
      }
    >();
    for (const threadId of ids) {
      await this.beforeNetwork();
      const result = await this.requestSync(
        {
          accountEmail: this.scope.accountEmail,
          mode: "thread",
          threadId,
        },
        { reconciliation: true },
      );
      if (
        result.kind !== "thread" ||
        result.threadId !== threadId ||
        (result.thread && result.thread.item.threadId !== threadId)
      )
        throw new Error("Mail reconciliation returned a different thread.");
      this.verifyResponse(result);
      if (result.backgroundPaused)
        throw new Error(
          "Mail reconciliation requires a current provider read.",
        );
      if (result.thread) {
        if (!retainedIds.has(threadId))
          refreshed.push(localThreadFromSync(result.thread));
        const liveMessages = result.thread.messages.filter(
          (message) =>
            !message.labelIds.some((label) =>
              ["TRASH", "SPAM", "DRAFT"].includes(label),
            ),
        );
        const complete =
          result.thread.messages.length > 0 &&
          result.thread.messages.length === result.thread.item.messageCount &&
          result.thread.messages.every(
            (message) => message.id.trim().length > 0,
          ) &&
          new Set(result.thread.messages.map((message) => message.id)).size ===
            result.thread.messages.length;
        const hasInbox = liveMessages.some((message) =>
          message.labelIds.includes("INBOX"),
        );
        facts.set(threadId, {
          exists: true,
          inInbox: hasInbox ? true : complete ? false : undefined,
          discarded: liveMessages.length ? false : complete ? true : undefined,
          ...(complete
            ? {
                messageLabels: result.thread.messages.map(
                  (message) => message.labelIds,
                ),
              }
            : {}),
        });
      } else {
        if (!retainedIds.has(threadId)) deleted.push(threadId);
        facts.set(threadId, {
          exists: false,
          inInbox: false,
          discarded: false,
        });
      }
    }
    const restoredFenceIds = refreshed
      .filter((thread) => facts.get(thread.id)?.inInbox === true)
      .map((thread) => thread.id);
    const applied = await this.writeMaterialized(
      refreshed,
      deleted,
      restoredFenceIds.length
        ? async () => {
            for (const id of restoredFenceIds) {
              this.archiveFences.delete(id);
              await this.database.meta.delete(
                ARCHIVE_FENCE_PREFIX + encodeURIComponent(id),
              );
            }
          }
        : undefined,
      undefined,
      async () =>
        epoch === this.profileEpoch && (await this.matchesPersistedProfile()),
      async () => {
        for (const id of ids) {
          const current = await this.database.threads.get(id);
          const stored = JSON.stringify(current);
          if (stored === JSON.stringify(previous.get(id))) continue;
          // A concurrent folder page can install the exact readback first.
          const incoming = refreshed.find((thread) => thread.id === id);
          if (
            !incoming ||
            this.archiveFences.has(id) ||
            stored !==
              JSON.stringify({
                ...incoming,
                inboxPageMatch: current?.inboxPageMatch,
              }) ||
            stored !== JSON.stringify(this.bases.get(id))
          )
            return false;
        }
        return true;
      },
    );
    if (!applied) throw new Error("Mail changed during reconciliation.");
    this.publish("ready", null);
    return facts;
  }

  matchesOutboxEntry(entry: MailOutboxEntry): boolean {
    return (
      entry.scopeKey ===
        createMailSearchCacheScope(this.scope.ownerId, this.scope.orgId) &&
      entry.accountKey ===
        createMailSearchAccountKey("gmail", this.scope.accountEmail) &&
      entry.accountEmail.trim().toLowerCase() ===
        this.scope.accountEmail.trim().toLowerCase()
    );
  }

  acceptsOutboxOverlay(entry: MailOutboxEntry): boolean {
    return (
      this.matchesOutboxEntry(entry) &&
      entry.connectionId === this.scope.connectionId
    );
  }

  hasSettledMutation(id: string): boolean {
    return this.settledMutations.has(id);
  }

  // Remote actions have no browser outbox entry. Only settle complete, current
  // mirror facts for cached rows. Never hydrate missing threads on this path.
  async settleRemoteArchive(
    clientMutationId: string,
    createdAt: number,
    facts: GmailOutboxThreadState["facts"],
  ): Promise<void> {
    if (
      this.stopped ||
      !this.restored ||
      this.hasSettledMutation(clientMutationId)
    )
      return;
    const pending = new Set(
      [...this.modifiers.values()].map((modifier) => modifier.threadId),
    );
    const threadIds = facts.flatMap(
      ({ threadId, exists, inInbox, discarded, messageIds }) => {
        if (
          !exists ||
          inInbox !== false ||
          discarded !== false ||
          !messageIds?.length ||
          pending.has(threadId)
        )
          return [];
        const base = this.bases.get(threadId);
        if (
          !base ||
          base.messages.length !== messageIds.length ||
          !base.item.labels.includes("INBOX")
        )
          return [];
        const ids = new Set(messageIds);
        return base.messages.every((message) => ids.has(message.id))
          ? [threadId]
          : [];
      },
    );
    if (!threadIds.length) return;
    const modifiers = localModifiersFromOutbox([
      {
        clientMutationId,
        createdAt,
        status: "completed",
        operation: { type: "archive", threadIds },
      },
    ]);
    await this.settleModifiers(
      clientMutationId,
      true,
      undefined,
      modifiers,
      false,
      createdAt,
      threadIds,
    );
  }

  async settleCompletedOutboxEntry(entry: MailOutboxEntry): Promise<void> {
    if (!this.matchesOutboxEntry(entry))
      throw new Error("Mail account changed during reconciliation.");
    if (entry.operation.type === "send") return;
    if (!Number.isSafeInteger(entry.createdAt) || entry.createdAt < 0)
      throw new Error("Mail acknowledgement has an invalid time.");
    const verifiedConnection = entry.connectionId === this.scope.connectionId;
    const fallback = verifiedConnection
      ? localModifiersFromOutbox([{ ...entry, status: "queued" }])
      : [];
    const patch =
      entry.operation.type === "snooze"
        ? { addLabelIds: ["INBOX"], reminder: null }
        : undefined;
    if (!verifiedConnection)
      await this.reconcileRejectedModifiers(entry.operation.threadIds);
    try {
      await this.settleModifiers(
        entry.clientMutationId,
        true,
        patch,
        fallback,
        !verifiedConnection,
        entry.createdAt,
        entry.operation.threadIds,
      );
    } catch (error) {
      if (!(error instanceof AmbiguousMailAcknowledgement)) throw error;
      const touched = new Set(
        fallback.flatMap(({ patch }) => [
          ...(patch.addLabelIds ?? []),
          ...(patch.removeLabelIds ?? []),
          ...("reminder" in patch ? [REMINDER_TOUCH] : []),
        ]),
      );
      const commuting: string[] = [];
      for (const threadId of new Set(entry.operation.threadIds)) {
        const prior = await this.readThreadAcknowledgement(threadId);
        if (
          prior?.touched &&
          !prior.touched.some((label) => touched.has(label))
        )
          commuting.push(threadId);
      }
      await this.reconcileRejectedModifiers(
        entry.operation.threadIds,
        new Set(commuting),
      );
      await this.settleModifiers(
        entry.clientMutationId,
        true,
        undefined,
        fallback,
        true,
        entry.createdAt,
        entry.operation.threadIds,
        commuting,
      );
    }
  }

  private async readThreadAcknowledgement(threadId: string): Promise<{
    createdAt: number;
    mutationId: string;
    touched?: string[];
  } | null> {
    const record = await this.database.meta.get(
      SETTLED_THREAD_PREFIX + encodeURIComponent(threadId),
    );
    if (!record) return null;
    if (typeof record.value !== "string")
      throw new Error("Mail acknowledgement order is invalid.");
    let value: unknown;
    try {
      value = JSON.parse(record.value);
    } catch {
      throw new Error("Mail acknowledgement order is invalid.");
    }
    if (
      !value ||
      typeof value !== "object" ||
      !("createdAt" in value) ||
      !Number.isSafeInteger(value.createdAt) ||
      typeof value.createdAt !== "number" ||
      value.createdAt < 0 ||
      !("mutationId" in value) ||
      typeof value.mutationId !== "string" ||
      !value.mutationId
    )
      throw new Error("Mail acknowledgement order is invalid.");
    // Records written before this field existed carry no label set; they stay
    // ambiguous against every later change.
    const touched =
      "touched" in value &&
      Array.isArray(value.touched) &&
      value.touched.every((label) => typeof label === "string")
        ? (value.touched as string[])
        : undefined;
    return {
      createdAt: value.createdAt,
      mutationId: value.mutationId,
      ...(touched ? { touched } : {}),
    };
  }

  /**
   * A thread opened from search was never in a cached page, so settling its
   * acknowledged move has no base row to patch and its folder would stay
   * empty. The read runs after the settlement: the outbox, undo and list
   * rendering never wait on a provider read.
   */
  private async materializeMissingBases(
    prefix: string,
    threadIds: readonly string[],
    modifiers: readonly MailCacheModifier[],
    finalPatch: MailThreadPatch | undefined,
    acknowledgedAt: number | undefined,
  ): Promise<void> {
    for (const threadId of threadIds) {
      try {
        await this.beforeNetwork();
        const result = await this.requestSync(
          {
            accountEmail: this.scope.accountEmail,
            mode: "thread",
            threadId,
          },
          { reconciliation: true },
        );
        if (
          result.kind !== "thread" ||
          result.threadId !== threadId ||
          !result.thread ||
          result.thread.item.threadId !== threadId
        )
          continue;
        this.verifyResponse(result);
        const own = modifiers.filter(
          (modifier) => modifier.threadId === threadId,
        );
        const thread = applyMailModifiers(
          localThreadFromSync(result.thread),
          finalPatch
            ? own.map((modifier) => ({ ...modifier, patch: finalPatch }))
            : own,
        );
        // A newer local move, a page, or a later acknowledgement owns the
        // thread now; this late read must not overwrite it.
        const ownsThread = async (): Promise<boolean> => {
          if (this.bases.has(threadId)) return false;
          if (
            [...this.modifiers.values()].some(
              (modifier) =>
                modifier.threadId === threadId &&
                (acknowledgedAt === undefined ||
                  modifier.queuedAt > acknowledgedAt),
            )
          )
            return false;
          const latest = await this.readThreadAcknowledgement(threadId);
          return !(
            latest &&
            latest.mutationId !== prefix &&
            (acknowledgedAt === undefined || latest.createdAt >= acknowledgedAt)
          );
        };
        let verdict: boolean | undefined;
        const wrote = await this.writeMaterialized(
          [thread],
          [],
          undefined,
          undefined,
          async () => {
            // The write re-runs its guard after it installs the base, so only the
            // first answer, taken before that, is meaningful.
            if (verdict !== undefined) return verdict;
            verdict = await ownsThread();
            return verdict;
          },
        );
        if (wrote) this.publish(this.snapshot.status, this.snapshot.error);
      } catch (error) {
        if (error instanceof MailCacheClosedError) return;
        // The acknowledgement already settled; the next provider page that
        // carries the thread lists it.
        console.warn(
          `Mail settle could not read thread ${threadId}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }
  }

  async settleModifiers(
    prefix: string,
    completed: boolean,
    finalPatch?: MailThreadPatch,
    fallbackModifiers: readonly MailCacheModifier[] = [],
    skipBasePatch = false,
    acknowledgedAt?: number,
    acknowledgedThreadIds: readonly string[] = [],
    commutingThreadIds: readonly string[] = [],
  ): Promise<void> {
    this.assertRestored();
    const installed = [...this.modifiers.values()].filter((modifier) =>
      modifier.id.startsWith(`${prefix}:`),
    );
    const matching = [
      ...new Map(
        [
          ...(completed
            ? fallbackModifiers.filter((modifier) =>
                modifier.id.startsWith(`${prefix}:`),
              )
            : []),
          ...installed,
        ].map((modifier) => [modifier.id, modifier]),
      ).values(),
    ];
    const priorBases = new Map(
      matching.map((modifier) => [
        modifier.threadId,
        this.bases.get(modifier.threadId),
      ]),
    );
    const touched = new Set<string>();
    for (const patch of [
      ...matching.map((modifier) => modifier.patch),
      ...(finalPatch ? [finalPatch] : []),
    ]) {
      for (const label of patch.addLabelIds ?? []) touched.add(label);
      for (const label of patch.removeLabelIds ?? []) touched.add(label);
      if ("reminder" in patch) touched.add(REMINDER_TOUCH);
    }
    // An ambiguous acknowledgement is settled against the provider's thread, but
    // a change that touches none of the labels its predecessors touched cannot
    // have been reordered by them, so it is still applied to that thread.
    const commuting = new Set(commutingThreadIds);
    const threads =
      completed && (!skipBasePatch || commuting.size > 0)
        ? [...new Set(matching.map((modifier) => modifier.threadId))].flatMap(
            (id) => {
              if (skipBasePatch && !commuting.has(id)) return [];
              const base = this.bases.get(id);
              const own = matching.filter(
                (modifier) => modifier.threadId === id,
              );
              return base
                ? [
                    applyMailModifiers(
                      base,
                      finalPatch
                        ? own.map((modifier) => ({
                            ...modifier,
                            patch: finalPatch,
                          }))
                        : own,
                    ),
                  ]
                : [];
            },
          )
        : [];
    const applied = await this.writeMaterialized(
      threads,
      [],
      async () => {
        for (const modifier of matching) {
          this.modifiers.deleteJournaled(modifier.id);
          await this.database.modifiers.delete(modifier.id);
        }
        if (completed) {
          await this.database.meta.put({
            key: SETTLED_MUTATION_PREFIX + prefix,
            value: "completed",
          });
          const restored = new Set<string>();
          for (const modifier of matching) {
            const patch = finalPatch ?? modifier.patch;
            const removesInbox =
              patch.removeLabelIds?.includes("INBOX") === true;
            const addsInbox = patch.addLabelIds?.includes("INBOX") === true;
            if (addsInbox && !removesInbox) restored.add(modifier.threadId);
          }
          for (const threadId of restored) {
            this.archiveFences.delete(threadId);
            await this.database.meta.delete(
              ARCHIVE_FENCE_PREFIX + encodeURIComponent(threadId),
            );
          }
          // Remember that these threads left the inbox, so a page or poll that
          // predates the acknowledgement cannot put them back.
          if (!skipBasePatch) {
            const fenced = new Set<string>();
            for (const modifier of matching) {
              const patch = finalPatch ?? modifier.patch;
              const removesInbox =
                patch.removeLabelIds?.includes("INBOX") === true;
              const addsInbox = patch.addLabelIds?.includes("INBOX") === true;
              if (removesInbox && !addsInbox) fenced.add(modifier.threadId);
            }
            for (const threadId of fenced) {
              const base = priorBases.get(threadId);
              const baseHistoryId = base?.historyId;
              const messageIds = (base?.messages ?? [])
                .map((message) => message.id)
                .filter((id) => typeof id === "string" && id.length > 0);
              if (
                !base ||
                !baseHistoryId ||
                !/^\d+$/.test(baseHistoryId) ||
                messageIds.length === 0
              )
                continue;
              const fence: MailArchiveFence = {
                version: 1,
                connectionId: this.scope.connectionId,
                threadId,
                mutationId: prefix,
                createdAt: acknowledgedAt ?? Date.now(),
                messageIds,
                baseHistoryId,
              };
              this.archiveFences.set(threadId, fence);
              await this.database.meta.put({
                key: ARCHIVE_FENCE_PREFIX + encodeURIComponent(threadId),
                value: JSON.stringify(fence),
              });
            }
          }
          if (acknowledgedAt !== undefined)
            for (const threadId of new Set(acknowledgedThreadIds)) {
              const prior = await this.readThreadAcknowledgement(threadId);
              if (!prior || prior.createdAt < acknowledgedAt)
                await this.database.meta.put({
                  key: SETTLED_THREAD_PREFIX + encodeURIComponent(threadId),
                  value: JSON.stringify({
                    createdAt: acknowledgedAt,
                    mutationId: prefix,
                    // Earlier changes stay in the set: ordering against them is
                    // still unproven for the labels they touched.
                    touched: prior?.touched
                      ? [...new Set([...prior.touched, ...touched])]
                      : prior
                        ? undefined
                        : [...touched],
                  }),
                });
            }
        }
      },
      undefined,
      undefined,
      completed
        ? async () => {
            if (await this.database.meta.get(SETTLED_MUTATION_PREFIX + prefix))
              return false;
            if (!skipBasePatch) {
              if (acknowledgedAt !== undefined)
                for (const threadId of new Set(acknowledgedThreadIds)) {
                  const prior = await this.readThreadAcknowledgement(threadId);
                  // Creation and callback order do not prove Gmail write order.
                  if (prior && prior.mutationId !== prefix)
                    throw new AmbiguousMailAcknowledgement();
                }
              for (const [id, expected] of priorBases) {
                if (
                  JSON.stringify(await this.database.threads.get(id)) !==
                  JSON.stringify(expected)
                )
                  return false;
              }
            }
            return true;
          }
        : undefined,
    );
    if (completed) {
      if (
        !applied &&
        !(await this.database.meta.get(SETTLED_MUTATION_PREFIX + prefix))
      )
        throw new Error(
          "Mail changed during acknowledgement; retry reconciliation.",
        );
      this.settledMutations.add(prefix);
      if (applied && threads.length > 0) {
        const settledDeltas = new Map<string, number>();
        const routingCtx = this.routingContext();
        for (const thread of threads) {
          const prior = priorBases.get(thread.id);
          if (!prior) continue;
          const before = new Set(
            routeThreadToLists(prior, this.configuration.settings, routingCtx),
          );
          const after = new Set(
            routeThreadToLists(thread, this.configuration.settings, routingCtx),
          );
          for (const id of before)
            if (!after.has(id))
              settledDeltas.set(id, (settledDeltas.get(id) ?? 0) - 1);
          for (const id of after)
            if (!before.has(id))
              settledDeltas.set(id, (settledDeltas.get(id) ?? 0) + 1);
        }
        if (settledDeltas.size > 0) {
          const now = Date.now();
          this.splitMutationLog.push({ at: now, deltas: settledDeltas });
          const cutoff = now - 300_000;
          for (
            let oldest = this.splitMutationLog[0];
            oldest && oldest.at < cutoff;
            oldest = this.splitMutationLog[0]
          ) {
            this.splitMutationLog.shift();
          }
        }
      }
      if (!applied) await this.restore();
      if (applied && (!skipBasePatch || commuting.size > 0)) {
        const missing = [
          ...new Set(matching.map((modifier) => modifier.threadId)),
        ].filter(
          (id) => !this.bases.has(id) && (!skipBasePatch || commuting.has(id)),
        );
        if (missing.length)
          void this.materializeMissingBases(
            prefix,
            missing,
            matching,
            finalPatch,
            acknowledgedAt,
          );
      }
    }
    this.publish(this.snapshot.status, this.snapshot.error);
  }

  getSplitMutationDeltasSince(sinceMs: number): ReadonlyMap<string, number> {
    const totals = new Map<string, number>();
    for (const entry of this.splitMutationLog) {
      if (entry.at < sinceMs) continue;
      for (const [id, delta] of entry.deltas) {
        totals.set(id, (totals.get(id) ?? 0) + delta);
      }
    }
    for (const [id, delta] of this.pendingSplitDeltas) {
      totals.set(id, (totals.get(id) ?? 0) + delta);
    }
    return totals;
  }

  /**
   * Whether a held row may still appear in `listId`. A thread the cache knows and no
   * longer routes to the list was moved out of it (archived, trashed, relabelled), so it
   * must not be re-added from the held page; a thread the cache has no record of stays
   * held until the scan reaches it.
   */
  routesThreadToList(threadId: string, listId: string): boolean {
    if (this.goneThreadIds.has(threadId)) return false;
    const base = this.bases.get(threadId);
    if (!base) return !this.removedThreadIds.has(threadId);
    const thread = this.modifiers.size
      ? applyMailModifiers(base, [...this.modifiers.values()])
      : base;
    if (listId === "inbox") return localMailVisibility(thread).inInbox;
    return this.routeBaseThread(thread).includes(listId);
  }

  getItems(listId: string, query = ""): readonly InboxThreadItem[] {
    const items = this.snapshot.lists.get(listId) ?? [];
    if (!query.trim()) return items;
    return filterLocalMailQuery(
      items.map((item) =>
        localThreadFromSync({ item, messages: [], historyId: null }),
      ),
      query,
      {
        accountEmail: this.scope.accountEmail,
        labels: this.configuration.labels,
      },
    ).map((thread) => thread.item);
  }

  close(): void {
    if (this.stopped) return;
    this.stopped = true;
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
    if (this.rateLimitTimer) clearTimeout(this.rateLimitTimer);
    this.rateLimitTimer = null;
    this.detachWakeListeners?.();
    this.detachWakeListeners = null;
    this.detachPeerVisibility?.();
    this.detachPeerVisibility = null;
    for (const wake of this.wakeWaiters) wake();
    this.leadershipRequest?.abort();
    this.releaseLeadership?.();
    this.channel?.close();
    this.channel = null;
    this.database.close();
    this.bases.clear();
    this.removedThreadIds.clear();
    this.goneThreadIds.clear();
    this.modifiers.clear();
    this.listContentionRetries.clear();
    this.listContentionAttempts.clear();
    this.settledMutations.clear();
    this.progress.clear();
    this.bodies.clear();
    this.bodyReadGenerations.clear();
    this.bodyPrefetchCooldowns.clear();
    this.prefetchRetryAt = 0;
    // A closed scope must publish empty lists even if a reset was in flight.
    this.settlingHistoryReset = false;
    this.resetPresentationBases = null;
    this.configuration = {
      accountEmail: this.scope.accountEmail,
      settings: createDefaultMailSplitSettings(),
      labels: [],
    };
    this.publish("closed", null);
    this.subscribers.clear();
  }
}
