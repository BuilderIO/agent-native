export interface PageDraftJournalScope {
  accountId: string;
  orgId: string | null;
  documentId: string;
  writerId: string;
}

export interface PageDraftJournalSnapshot {
  title: string;
  content: string;
  baseTitle: string;
  baseContent: string;
  baseUpdatedAt: string | null;
  baseRevision?: string;
  authoredBaseRevision?: string;
  authoredBaseContent?: string;
  authoredCandidateContent?: string;
  priorAuthoredCandidateContent?: string;
  priorAuthoredEditGeneration?: number;
  editGeneration: number;
  saveAttemptId?: string;
  priorSaveAttemptIds?: string[];
  /**
   * Other attempts that sent every change in this snapshot, such as a hidden
   * tab's keepalive copy sent before the flush moved onto a newer base. A
   * receipt for any of them confirms this snapshot; prior attempt IDs belong
   * to older snapshots and do not.
   */
  equivalentSaveAttemptIds?: string[];
}

export interface PageDraftJournalEntry {
  scope: PageDraftJournalScope;
  snapshot: PageDraftJournalSnapshot;
  writtenAt: number;
  recoveryStatus?: "retained_in_history";
}

export class PageDraftJournalError extends Error {
  constructor(
    readonly code:
      | "unavailable"
      | "write_failed"
      | "read_failed"
      | "invalid_entry"
      | "rollback_failed",
    readonly cause?: unknown,
  ) {
    super(`Page draft journal ${code.replace(/_/g, " ")}.`);
    this.name = "PageDraftJournalError";
  }
}

const PREFIX = "content-page-draft-journal-v1:";
// Retired: these markers kept a permanent "saved to History" banner on screen.
const LEGACY_RETAINED_PREFIX = "content-page-draft-retained-v1:";
const WRITER_LOCK_PREFIX = "content-page-draft-writer-v1:";

function lockManager(): LockManager | null {
  return typeof navigator === "undefined" ? null : (navigator.locks ?? null);
}

/**
 * Holds a Web Lock named for this editor session until the returned release
 * runs. Every tab shares the journal, so the lock is how another tab tells an
 * entry whose editor is still open from one a closed or reloaded tab left
 * behind; the browser drops it with the tab.
 */
export function holdPageDraftWriter(writerId: string): () => void {
  const locks = lockManager();
  if (!locks) return () => {};
  let released = false;
  let release: (() => void) | null = null;
  locks
    .request(
      WRITER_LOCK_PREFIX + writerId,
      () =>
        new Promise<void>((resolve) => {
          if (released) resolve();
          else release = resolve;
        }),
    )
    .catch((error: unknown) => {
      // coercion-ok: A writer whose lock was refused reads as gone, so another
      // tab may replay its journal, as it did before writer locks. Reading it
      // as live instead would strand that journal once this tab closed.
      console.warn(
        "Could not hold the page draft writer lock; another tab may replay this editor's draft",
        error,
      );
    });
  return () => {
    released = true;
    release?.();
  };
}

/**
 * The writer IDs whose editors are open in some tab, or null when this
 * browser has no Web Locks and cannot tell.
 */
export async function liveDraftWriterIds(): Promise<ReadonlySet<string> | null> {
  const locks = lockManager();
  if (!locks) return null;
  const { held = [] } = await locks.query();
  return new Set(
    held.flatMap(({ name }) =>
      name?.startsWith(WRITER_LOCK_PREFIX)
        ? [name.slice(WRITER_LOCK_PREFIX.length)]
        : [],
    ),
  );
}

function storage(): Storage {
  try {
    if (typeof window === "undefined") throw new Error("No browser window.");
    return window.localStorage;
  } catch (cause) {
    throw new PageDraftJournalError("unavailable", cause);
  }
}

function normalizedScope(scope: PageDraftJournalScope): PageDraftJournalScope {
  const accountId = scope.accountId.trim().toLowerCase();
  if (!accountId || !scope.documentId || !scope.writerId)
    throw new PageDraftJournalError("invalid_entry");
  return { ...scope, accountId, orgId: scope.orgId ?? null };
}

function key(scope: PageDraftJournalScope): string {
  const parts = [
    scope.accountId,
    scope.orgId ?? "",
    scope.documentId,
    scope.writerId,
  ];
  return PREFIX + parts.map(encodeURIComponent).join(":");
}

function partitionPrefix(
  scope: Omit<PageDraftJournalScope, "writerId">,
): string {
  return (
    PREFIX +
    [scope.accountId.trim().toLowerCase(), scope.orgId ?? "", scope.documentId]
      .map(encodeURIComponent)
      .join(":") +
    ":"
  );
}

function validEntry(value: unknown): value is PageDraftJournalEntry {
  if (!value || typeof value !== "object") return false;
  const entry = value as Partial<PageDraftJournalEntry>;
  const scope = entry.scope;
  const snapshot = entry.snapshot;
  return Boolean(
    scope &&
    typeof scope.accountId === "string" &&
    typeof scope.documentId === "string" &&
    typeof scope.writerId === "string" &&
    (scope.orgId === null || typeof scope.orgId === "string") &&
    snapshot &&
    typeof snapshot.title === "string" &&
    typeof snapshot.content === "string" &&
    typeof snapshot.baseTitle === "string" &&
    typeof snapshot.baseContent === "string" &&
    (snapshot.baseUpdatedAt === null ||
      typeof snapshot.baseUpdatedAt === "string") &&
    (snapshot.baseRevision === undefined ||
      typeof snapshot.baseRevision === "string") &&
    (snapshot.authoredBaseRevision === undefined ||
      typeof snapshot.authoredBaseRevision === "string") &&
    (snapshot.authoredBaseContent === undefined ||
      typeof snapshot.authoredBaseContent === "string") &&
    (snapshot.authoredCandidateContent === undefined ||
      typeof snapshot.authoredCandidateContent === "string") &&
    (snapshot.priorAuthoredCandidateContent === undefined ||
      typeof snapshot.priorAuthoredCandidateContent === "string") &&
    (snapshot.priorAuthoredEditGeneration === undefined ||
      (Number.isSafeInteger(snapshot.priorAuthoredEditGeneration) &&
        snapshot.priorAuthoredEditGeneration >= 0)) &&
    Number.isSafeInteger(snapshot.editGeneration) &&
    snapshot.editGeneration >= 0 &&
    (snapshot.saveAttemptId === undefined ||
      (typeof snapshot.saveAttemptId === "string" &&
        snapshot.saveAttemptId.length > 0)) &&
    (snapshot.priorSaveAttemptIds === undefined ||
      (Array.isArray(snapshot.priorSaveAttemptIds) &&
        snapshot.priorSaveAttemptIds.every(
          (value) => typeof value === "string" && value.length > 0,
        ))) &&
    (snapshot.equivalentSaveAttemptIds === undefined ||
      (Array.isArray(snapshot.equivalentSaveAttemptIds) &&
        snapshot.equivalentSaveAttemptIds.every(
          (value) => typeof value === "string" && value.length > 0,
        ))) &&
    (entry.recoveryStatus === undefined ||
      entry.recoveryStatus === "retained_in_history") &&
    typeof entry.writtenAt === "number" &&
    Number.isFinite(entry.writtenAt),
  );
}

function parseEntry(raw: string, expectedKey: string): PageDraftJournalEntry {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch (cause) {
    throw new PageDraftJournalError("invalid_entry", cause);
  }
  if (!validEntry(value) || key(value.scope) !== expectedKey)
    throw new PageDraftJournalError("invalid_entry");
  return value;
}

export function writePageDraftJournal(input: {
  scope: PageDraftJournalScope;
  snapshot: PageDraftJournalSnapshot;
}): PageDraftJournalEntry;
export function writePageDraftJournal(input: {
  scope: PageDraftJournalScope;
  snapshot: PageDraftJournalSnapshot;
  currentTitle: string;
}): PageDraftJournalEntry | null;
export function writePageDraftJournal(input: {
  scope: PageDraftJournalScope;
  snapshot: PageDraftJournalSnapshot;
  currentTitle?: string;
}): PageDraftJournalEntry | null {
  // Peer title adoption does not advance editGeneration.
  if (
    input.currentTitle !== undefined &&
    input.snapshot.title !== input.currentTitle
  )
    return null;

  const scope = normalizedScope(input.scope);
  if (
    !Number.isSafeInteger(input.snapshot.editGeneration) ||
    input.snapshot.editGeneration < 0
  )
    throw new PageDraftJournalError("invalid_entry");
  const entry = { scope, snapshot: input.snapshot, writtenAt: Date.now() };
  try {
    const store = storage();
    const raw = store.getItem(key(scope));
    if (raw) {
      const current = parseEntry(raw, key(scope));
      if (current.snapshot.editGeneration > input.snapshot.editGeneration)
        return current;
    }
    store.setItem(key(scope), JSON.stringify(entry));
  } catch (cause) {
    if (cause instanceof PageDraftJournalError) throw cause;
    throw new PageDraftJournalError("write_failed", cause);
  }
  return entry;
}

export function updatePageDraftJournalTitle(
  scope: PageDraftJournalScope,
  title: string,
): boolean {
  const normalized = normalizedScope(scope);
  const itemKey = key(normalized);
  try {
    const store = storage();
    const raw = store.getItem(itemKey);
    if (raw === null) return false;
    const entry = parseEntry(raw, itemKey);
    if (entry.snapshot.title === title && entry.snapshot.baseTitle === title)
      return true;
    if (entry.snapshot.title !== entry.snapshot.baseTitle) return false;
    store.setItem(
      itemKey,
      JSON.stringify({
        ...entry,
        snapshot: { ...entry.snapshot, title, baseTitle: title },
        writtenAt: Date.now(),
      }),
    );
  } catch (cause) {
    if (cause instanceof PageDraftJournalError) throw cause;
    throw new PageDraftJournalError("write_failed", cause);
  }
  return true;
}

export async function syncPageDraftJournalBeforePersistingRecoveryDraft(input: {
  persist: () => Promise<void>;
  scope: PageDraftJournalScope | null;
  title: string;
  editGeneration: number;
  content: string;
}): Promise<boolean> {
  const scope = input.scope;
  let synchronized = false;
  let journalWriteError: unknown;
  let journalItemKey: string | null = null;
  let previousRaw: string | null = null;
  let writtenRaw: string | null = null;
  if (scope) {
    try {
      const normalized = normalizedScope(scope);
      journalItemKey = key(normalized);
      const store = storage();
      previousRaw = store.getItem(journalItemKey);
      if (previousRaw !== null) {
        const entry = parseEntry(previousRaw, journalItemKey);
        if (
          entry.snapshot.editGeneration === input.editGeneration &&
          entry.snapshot.title === entry.snapshot.baseTitle
        ) {
          const contentChanged = entry.snapshot.content !== input.content;
          const snapshot = {
            ...entry.snapshot,
            title: input.title,
            baseTitle: input.title,
            content: input.content,
            ...(contentChanged
              ? {
                  authoredBaseRevision: undefined,
                  authoredBaseContent: undefined,
                  authoredCandidateContent: undefined,
                  priorAuthoredCandidateContent: undefined,
                  priorAuthoredEditGeneration: undefined,
                  saveAttemptId: undefined,
                  priorSaveAttemptIds: undefined,
                  equivalentSaveAttemptIds: undefined,
                }
              : {}),
          };
          writtenRaw = JSON.stringify({
            ...entry,
            snapshot,
            writtenAt: Date.now(),
          });
          store.setItem(journalItemKey, writtenRaw);
          synchronized = true;
        }
      }
    } catch (cause) {
      journalWriteError =
        cause instanceof PageDraftJournalError
          ? cause
          : new PageDraftJournalError("write_failed", cause);
    }
  }

  try {
    await input.persist();
  } catch (persistError) {
    if (
      synchronized &&
      journalItemKey !== null &&
      previousRaw !== null &&
      writtenRaw !== null
    ) {
      try {
        const store = storage();
        if (store.getItem(journalItemKey) === writtenRaw)
          store.setItem(journalItemKey, previousRaw);
      } catch (rollbackError) {
        throw new PageDraftJournalError("rollback_failed", {
          persistError,
          rollbackError,
        });
      }
    }
    throw persistError;
  }
  if (journalWriteError !== undefined) throw journalWriteError;
  return synchronized;
}

export function listPageDraftJournal(
  scope: Omit<PageDraftJournalScope, "writerId">,
): PageDraftJournalEntry[] {
  const prefix = partitionPrefix(scope);
  const entries: PageDraftJournalEntry[] = [];
  try {
    const store = storage();
    for (let index = 0; index < store.length; index++) {
      const itemKey = store.key(index);
      if (!itemKey?.startsWith(prefix)) continue;
      const raw = store.getItem(itemKey);
      if (raw === null) throw new PageDraftJournalError("read_failed");
      const entry = parseEntry(raw, itemKey);
      entries.push(entry);
    }
  } catch (cause) {
    if (cause instanceof PageDraftJournalError) throw cause;
    throw new PageDraftJournalError("read_failed", cause);
  }
  return entries.sort(
    (left, right) =>
      left.writtenAt - right.writtenAt ||
      left.scope.writerId.localeCompare(right.scope.writerId),
  );
}

export function readPageDraftJournal(
  scope: Omit<PageDraftJournalScope, "writerId">,
  skipWriterIds: ReadonlySet<string> = new Set(),
): PageDraftJournalEntry | null {
  return (
    listPageDraftJournal(scope).find(
      (entry) =>
        entry.recoveryStatus !== "retained_in_history" &&
        !skipWriterIds.has(entry.scope.writerId),
    ) ?? null
  );
}

/** Removes every legacy retained-draft marker. Never throws. */
export function sweepLegacyRetainedPageDraftMarkers(): void {
  try {
    const store = storage();
    const keys: string[] = [];
    for (let index = 0; index < store.length; index++) {
      const itemKey = store.key(index);
      if (itemKey?.startsWith(LEGACY_RETAINED_PREFIX)) keys.push(itemKey);
    }
    for (const itemKey of keys) store.removeItem(itemKey);
  } catch {
    // coercion-ok: Only obsolete notice markers are being cleaned up.
    // The markers only drove a notice, so a failed sweep is harmless.
  }
}

export function clearPageDraftJournal(
  scope: PageDraftJournalScope,
  acknowledged: Pick<
    PageDraftJournalSnapshot,
    "editGeneration" | "title" | "content"
  >,
): boolean {
  const itemKey = key(normalizedScope(scope));
  try {
    const store = storage();
    const raw = store.getItem(itemKey);
    if (raw === null) return false;
    const entry = parseEntry(raw, itemKey);
    if (
      entry.snapshot.editGeneration !== acknowledged.editGeneration ||
      entry.snapshot.title !== acknowledged.title ||
      entry.snapshot.content !== acknowledged.content
    )
      return false;
    store.removeItem(itemKey);
    return true;
  } catch (cause) {
    if (cause instanceof PageDraftJournalError) throw cause;
    throw new PageDraftJournalError("write_failed", cause);
  }
}

export function clearPageDraftJournalGeneration(
  scope: PageDraftJournalScope,
  editGeneration: number,
): boolean {
  const itemKey = key(normalizedScope(scope));
  try {
    const store = storage();
    const raw = store.getItem(itemKey);
    if (raw === null) return false;
    const entry = parseEntry(raw, itemKey);
    if (entry.snapshot.editGeneration !== editGeneration) return false;
    store.removeItem(itemKey);
    return true;
  } catch (cause) {
    if (cause instanceof PageDraftJournalError) throw cause;
    throw new PageDraftJournalError("write_failed", cause);
  }
}
