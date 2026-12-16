import type {
  InboxThreadItem,
  InboxThreadsResult,
} from "../../../shared/inbox-threads.js";

export type SampleTriageVariables = {
  threadId: string;
  reset?: boolean | undefined;
  isUnread?: boolean | undefined;
  isStarred?: boolean | undefined;
  isArchived?: boolean | undefined;
  isSnoozed?: boolean | undefined;
  labelIds?: "sample-projects"[] | undefined;
  reminderAt?: string | null | undefined;
};

export type QueuedSampleTriage =
  | { status: "ready"; entries: SampleTriageVariables[] }
  | { status: "absent" }
  | { status: "unreadable" };

const STORAGE_KEY = "mail2.sample-triage-offline.v1";
const KNOWN_STORAGE_KEY = "mail2.sample-triage-known.v1";

type KnownSampleTriageValues = {
  isArchived?: boolean;
  isStarred?: boolean;
  labelIds?: "sample-projects"[];
};

export type KnownSampleTriage = Record<string, KnownSampleTriageValues>;
export type KnownSampleTriageRead =
  | { status: "ready"; entries: KnownSampleTriage }
  | { status: "absent" }
  | { status: "unreadable" };

export type RememberedSampleTriage = {
  threadId: string;
  applied: KnownSampleTriageValues;
  previous: KnownSampleTriageValues;
};

function knownTriageValues(
  entry: SampleTriageVariables,
): KnownSampleTriageValues {
  const values: KnownSampleTriageValues = {};
  if (typeof entry.isArchived === "boolean")
    values.isArchived = entry.isArchived;
  if (typeof entry.isStarred === "boolean") values.isStarred = entry.isStarred;
  if (Array.isArray(entry.labelIds)) values.labelIds = [...entry.labelIds];
  return values;
}

export function rememberSampleTriage(
  entry: SampleTriageVariables,
): RememberedSampleTriage | null {
  if (typeof localStorage === "undefined") return null;
  const applied = knownTriageValues(entry);
  if (Object.keys(applied).length === 0) return null;
  const read = readKnownSampleTriage();
  const current = read.status === "ready" ? read.entries : {};
  const thread = current[entry.threadId] ?? {};
  const previous: KnownSampleTriageValues = {};
  if (
    applied.isArchived !== undefined &&
    typeof thread.isArchived === "boolean"
  )
    previous.isArchived = thread.isArchived;
  if (applied.isStarred !== undefined && typeof thread.isStarred === "boolean")
    previous.isStarred = thread.isStarred;
  if (applied.labelIds !== undefined && Array.isArray(thread.labelIds))
    previous.labelIds = [...thread.labelIds];
  current[entry.threadId] = { ...thread, ...applied };
  try {
    localStorage.setItem(KNOWN_STORAGE_KEY, JSON.stringify(current));
  } catch (error) {
    console.warn("[mail-2] could not remember the sample triage", error);
    return null;
  }
  return { threadId: entry.threadId, applied, previous };
}

export function rollbackSampleTriage(
  remembered: RememberedSampleTriage,
): "written" | "unavailable" {
  if (typeof localStorage === "undefined") return "unavailable";
  const read = readKnownSampleTriage();
  if (read.status !== "ready") return "unavailable";
  const thread = read.entries[remembered.threadId];
  if (!thread) return "unavailable";
  if (
    remembered.applied.isArchived !== undefined &&
    thread.isArchived !== remembered.applied.isArchived
  )
    return "unavailable";
  if (
    remembered.applied.isStarred !== undefined &&
    thread.isStarred !== remembered.applied.isStarred
  )
    return "unavailable";
  if (
    remembered.applied.labelIds !== undefined &&
    JSON.stringify(thread.labelIds) !==
      JSON.stringify(remembered.applied.labelIds)
  )
    return "unavailable";
  const next: KnownSampleTriageValues = { ...thread };
  for (const field of ["isArchived", "isStarred"] as const) {
    if (remembered.applied[field] === undefined) continue;
    const pinned = remembered.previous[field];
    if (pinned === undefined) delete next[field];
    else next[field] = pinned;
  }
  if (remembered.applied.labelIds !== undefined) {
    const pinned = remembered.previous.labelIds;
    if (pinned === undefined) delete next.labelIds;
    else next.labelIds = [...pinned];
  }
  if (Object.keys(next).length === 0) delete read.entries[remembered.threadId];
  else read.entries[remembered.threadId] = next;
  try {
    localStorage.setItem(KNOWN_STORAGE_KEY, JSON.stringify(read.entries));
  } catch {
    return "unavailable";
  }
  return "written";
}

export function readKnownSampleTriage(): KnownSampleTriageRead {
  if (typeof localStorage === "undefined") return { status: "unreadable" };
  let raw: string | null;
  try {
    raw = localStorage.getItem(KNOWN_STORAGE_KEY);
  } catch {
    return { status: "unreadable" };
  }
  if (!raw) return { status: "absent" };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { status: "unreadable" };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
    return { status: "unreadable" };
  return { status: "ready", entries: parsed as KnownSampleTriage };
}

function isSampleTriageVariables(
  value: unknown,
): value is SampleTriageVariables {
  if (!value || typeof value !== "object") return false;
  const entry = value as { threadId?: unknown };
  return typeof entry.threadId === "string" && entry.threadId.length > 0;
}

function readQueued(): QueuedSampleTriage {
  if (typeof localStorage === "undefined") return { status: "absent" };
  let raw: string | null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    return { status: "unreadable" };
  }
  if (!raw) return { status: "absent" };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { status: "unreadable" };
  }
  if (!Array.isArray(parsed)) return { status: "unreadable" };
  return { status: "ready", entries: parsed.filter(isSampleTriageVariables) };
}

function writeQueued(
  entries: readonly SampleTriageVariables[],
): "written" | "unavailable" {
  if (typeof localStorage === "undefined") return "unavailable";
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    return "written";
  } catch {
    return "unavailable";
  }
}

function upsertQueued(
  entry: SampleTriageVariables,
  preferIncoming: boolean,
): "queued" | "unavailable" {
  const read = readQueued();
  const entries = read.status === "ready" ? read.entries : [];
  const index = entries.findIndex(
    (existing) => existing.threadId === entry.threadId,
  );
  if (index >= 0) {
    entries[index] = preferIncoming
      ? { ...entries[index], ...entry }
      : { ...entry, ...entries[index] };
  } else {
    entries.push(entry);
  }
  return writeQueued(entries) === "written" ? "queued" : "unavailable";
}

export function queueSampleTriage(
  entry: SampleTriageVariables,
): "queued" | "unavailable" {
  return upsertQueued(entry, true);
}

export function requeueSampleTriage(
  entry: SampleTriageVariables,
): "queued" | "unavailable" {
  return upsertQueued(entry, false);
}

export function takeQueuedSampleTriage(): QueuedSampleTriage {
  const read = readQueued();
  if (read.status !== "ready") return read;
  if (read.entries.length) writeQueued([]);
  return read;
}

export function readQueuedSampleTriage(): QueuedSampleTriage {
  return readQueued();
}

function triagedItem(
  item: InboxThreadItem,
  patch: SampleTriageVariables,
): InboxThreadItem {
  const labels = new Set(item.labels);
  if (patch.isArchived === false) labels.add("INBOX");
  if (patch.isUnread !== undefined) {
    if (patch.isUnread) labels.add("UNREAD");
    else labels.delete("UNREAD");
  }
  if (patch.isStarred !== undefined) {
    if (patch.isStarred) labels.add("STARRED");
    else labels.delete("STARRED");
  }
  if (patch.isSnoozed) labels.add("SAMPLE_SNOOZED");
  if (patch.labelIds !== undefined) {
    labels.delete("sample-projects");
    for (const label of patch.labelIds) labels.add(label);
  }
  return {
    ...item,
    labels: [...labels],
    ...(patch.isUnread === undefined ? {} : { isUnread: patch.isUnread }),
    ...(patch.isStarred === undefined ? {} : { isStarred: patch.isStarred }),
  };
}

export function overlayQueuedSampleItems(
  items: readonly InboxThreadItem[],
  entries: readonly SampleTriageVariables[],
): { items: InboxThreadItem[]; removed: number; unreadDelta: number } {
  if (entries.length === 0)
    return { items: [...items], removed: 0, unreadDelta: 0 };
  const byId = new Map<string, SampleTriageVariables>();
  for (const entry of entries)
    byId.set(entry.threadId, { ...byId.get(entry.threadId), ...entry });
  const next: InboxThreadItem[] = [];
  let removed = 0;
  let unreadDelta = 0;
  for (const item of items) {
    const patch = byId.get(item.threadId);
    if (!patch) {
      next.push(item);
      continue;
    }
    if (patch.isArchived === true) {
      removed += 1;
      if (item.isUnread) unreadDelta -= 1;
      continue;
    }
    const updated = triagedItem(item, patch);
    if (item.isUnread !== updated.isUnread)
      unreadDelta += Number(updated.isUnread) - Number(item.isUnread);
    next.push(updated);
  }
  return { items: next, removed, unreadDelta };
}

export function overlayQueuedSampleResult(
  result: InboxThreadsResult | undefined,
): InboxThreadsResult | undefined {
  if (!result || result.source !== "sample") return result;
  const queued = readQueuedSampleTriage();
  if (queued.status !== "ready" || queued.entries.length === 0) return result;
  const { items, removed, unreadDelta } = overlayQueuedSampleItems(
    result.items,
    queued.entries,
  );
  const relabeled = items.some((item, index) => item !== result.items[index]);
  if (removed === 0 && unreadDelta === 0 && !relabeled) return result;
  const splits = result.splits.map((split) =>
    split.id === result.activeSplitId
      ? {
          ...split,
          total: Math.max(0, split.total - removed),
          unread: Math.max(0, split.unread + unreadDelta),
        }
      : split,
  );
  return { ...result, items, splits };
}
