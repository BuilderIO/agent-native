import {
  compareAndSetAppState,
  compareAndSetManyAppState,
  listAppState,
  readAppState,
} from "@agent-native/core/application-state";
import { z } from "zod";

import type {
  InboxThreadItem,
  InboxThreadsResult,
} from "../../shared/inbox-threads.js";
import { INBOX_SPLITS } from "../../shared/inbox-threads.js";
import { buildSampleInbox, SAMPLE_OWNER_EMAIL } from "./inbox-fixtures.js";

const SAMPLE_THREAD_ID_RE = /^sample-(important|other)-\d{3}$/;
const TRIAGE_PREFIX = "mail-2:sample-triage:";
const SENDER_SPLIT_PREFIX = "mail-2:sample-sender-split:";
const SENDER_SPLIT_SCHEMA = z
  .object({ split: z.enum(["important", "other"]) })
  .strict();
const SPLIT_PREFERENCES_KEY = "mail-2:sample-split-preferences";
const DEFAULT_SAMPLE_SPLIT_PREFERENCES = {
  includeVipInImportant: true,
  includeTeamInImportant: false,
} satisfies { includeVipInImportant: boolean; includeTeamInImportant: boolean };
const TRIAGE_SCHEMA = z
  .object({
    threadId: z.string().regex(SAMPLE_THREAD_ID_RE),
    isUnread: z.boolean().optional(),
    isStarred: z.boolean().optional(),
    isArchived: z.boolean().optional(),
    isMuted: z.boolean().optional(),
    isTrashed: z.boolean().optional(),
    isSpam: z.boolean().optional(),
    reminderAt: z.string().datetime().nullable().optional(),
    isSnoozed: z.boolean().optional(),
    labelIds: z.array(z.literal("sample-projects")).max(1).optional(),
    split: z.enum(["important", "other"]).optional(),
    updatedAt: z.string().datetime(),
  })
  .strict();
const SPLIT_PREFERENCES_SCHEMA = z
  .object({
    includeVipInImportant: z.boolean(),
    includeTeamInImportant: z.boolean(),
    updatedAt: z.string().datetime(),
  })
  .strict();

export type SampleThreadTriage = z.infer<typeof TRIAGE_SCHEMA>;
export type SampleSplitPreferences = {
  includeVipInImportant: boolean;
  includeTeamInImportant: boolean;
};
export type SampleThreadTriagePatch = Partial<
  Pick<
    SampleThreadTriage,
    | "isUnread"
    | "isStarred"
    | "isArchived"
    | "isMuted"
    | "isTrashed"
    | "isSpam"
    | "reminderAt"
    | "labelIds"
    | "isSnoozed"
    | "split"
  >
>;

export class SampleThreadStateConflictError extends Error {}
export class SampleSplitPreferenceConflictError extends Error {}

export function isSampleInboxThreadId(threadId: string): boolean {
  return SAMPLE_THREAD_ID_RE.test(threadId);
}

function assertSampleThreadId(threadId: string): void {
  if (!isSampleInboxThreadId(threadId)) {
    throw new Error(
      "Only fictional sample thread IDs can use local mail state.",
    );
  }
}

function triageKey(threadId: string): string {
  assertSampleThreadId(threadId);
  return `${TRIAGE_PREFIX}${threadId}`;
}

function parseTriage(
  value: Record<string, unknown> | null,
): SampleThreadTriage | null {
  if (value === null) return null;
  const parsed = TRIAGE_SCHEMA.safeParse(value);
  if (!parsed.success) {
    throw new Error("Stored sample mail triage state is invalid.");
  }
  return parsed.data;
}

function parseStoredSplitPreferences(
  value: Record<string, unknown> | null,
): (SampleSplitPreferences & { updatedAt: string }) | null {
  if (value === null) return null;
  const parsed = SPLIT_PREFERENCES_SCHEMA.safeParse(value);
  if (!parsed.success) {
    throw new Error("Stored sample split preferences are invalid.");
  }
  return parsed.data;
}

function splitPreferencesFromStored(
  value: (SampleSplitPreferences & { updatedAt: string }) | null,
): SampleSplitPreferences {
  if (value === null) return DEFAULT_SAMPLE_SPLIT_PREFERENCES;
  return {
    includeVipInImportant: value.includeVipInImportant,
    includeTeamInImportant: value.includeTeamInImportant,
  };
}

export async function readSampleSplitPreferences(): Promise<SampleSplitPreferences> {
  return splitPreferencesFromStored(
    parseStoredSplitPreferences(await readAppState(SPLIT_PREFERENCES_KEY)),
  );
}

export async function updateSampleSplitPreferences(
  patch: Partial<SampleSplitPreferences>,
): Promise<{
  changed: boolean;
  previous: SampleSplitPreferences;
  current: SampleSplitPreferences;
}> {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const previousStored = parseStoredSplitPreferences(
      await readAppState(SPLIT_PREFERENCES_KEY),
    );
    const previous = splitPreferencesFromStored(previousStored);
    const current = { ...previous, ...patch };
    if (
      current.includeVipInImportant === previous.includeVipInImportant &&
      current.includeTeamInImportant === previous.includeTeamInImportant
    ) {
      return { changed: false, previous, current };
    }

    const next = {
      ...current,
      updatedAt: new Date().toISOString(),
    };
    if (
      await compareAndSetAppState(SPLIT_PREFERENCES_KEY, previousStored, next)
    ) {
      return { changed: true, previous, current };
    }
  }
  throw new SampleSplitPreferenceConflictError(
    "Sample split preferences changed repeatedly; retry the update.",
  );
}

export async function readSampleThreadTriage(
  threadId: string,
): Promise<SampleThreadTriage | null> {
  return parseTriage(await readAppState(triageKey(threadId)));
}

export async function updateSampleThreadTriage(
  threadId: string,
  patch: SampleThreadTriagePatch,
): Promise<{
  previous: SampleThreadTriage | null;
  current: SampleThreadTriage;
}> {
  const key = triageKey(threadId);
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const previous = parseTriage(await readAppState(key));
    const current = applySampleThreadTriagePatch(threadId, previous, patch);
    if (await compareAndSetAppState(key, previous, current)) {
      return { previous, current };
    }
  }
  throw new SampleThreadStateConflictError(
    "Sample mail state changed repeatedly; retry the update.",
  );
}

export async function updateSampleThreadTriageMany(
  threadIds: readonly string[],
  patch: SampleThreadTriagePatch,
): Promise<
  Array<{ previous: SampleThreadTriage | null; current: SampleThreadTriage }>
> {
  if (threadIds.length === 0 || new Set(threadIds).size !== threadIds.length) {
    throw new Error("Sample triage updates require unique thread IDs.");
  }

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const updates = await Promise.all(
      threadIds.map(async (threadId) => {
        const key = triageKey(threadId);
        const previous = parseTriage(await readAppState(key));
        const current = applySampleThreadTriagePatch(threadId, previous, patch);
        return { key, previous, current };
      }),
    );
    const saved = await compareAndSetManyAppState(
      updates.map(({ key, previous, current }) => ({
        key,
        expectedValue: previous,
        nextValue: current,
      })),
    );
    if (saved) {
      return updates.map(({ previous, current }) => ({ previous, current }));
    }
  }

  throw new SampleThreadStateConflictError(
    "Sample mail state changed repeatedly; retry the update.",
  );
}

function applySampleThreadTriagePatch(
  threadId: string,
  previous: SampleThreadTriage | null,
  patch: SampleThreadTriagePatch,
): SampleThreadTriage {
  const next: Record<string, unknown> = {
    ...previous,
    threadId,
    updatedAt: new Date().toISOString(),
  };
  for (const field of [
    "isUnread",
    "isStarred",
    "isArchived",
    "isMuted",
    "isTrashed",
    "isSpam",
    "reminderAt",
    "labelIds",
    "isSnoozed",
    "split",
  ] as const) {
    if (patch[field] !== undefined) next[field] = patch[field];
  }
  if (patch.isTrashed === true) next.isSpam = false;
  if (patch.isSpam === true) next.isTrashed = false;
  return TRIAGE_SCHEMA.parse(next);
}

export async function resetSampleThreadTriage(
  threadId: string,
): Promise<SampleThreadTriage | null> {
  const key = triageKey(threadId);
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const previous = parseTriage(await readAppState(key));
    if (!previous) return null;
    if (await compareAndSetAppState(key, previous, null)) return previous;
  }
  throw new SampleThreadStateConflictError(
    "Sample mail state changed repeatedly; retry the reset.",
  );
}

export async function updateSampleSenderSplit(
  sender: string,
  split: "important" | "other",
): Promise<boolean> {
  const key = SENDER_SPLIT_PREFIX + sender;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const previous = await readAppState(key);
    if (
      previous !== null &&
      SENDER_SPLIT_SCHEMA.parse(previous).split === split
    ) {
      return false;
    }
    if (await compareAndSetAppState(key, previous, { split })) return true;
  }
  throw new SampleThreadStateConflictError(
    "Sample mail state changed repeatedly; retry the update.",
  );
}

export async function overlaySampleThreadTriage(
  items: InboxThreadItem[],
  explicitSplits?: Set<string>,
): Promise<InboxThreadItem[]> {
  const [states, senderStates] = await Promise.all([
    listAppState(TRIAGE_PREFIX),
    listAppState(SENDER_SPLIT_PREFIX),
  ]);
  const senderSplits = new Map(
    senderStates.map(({ key, value }) => [
      key.slice(SENDER_SPLIT_PREFIX.length),
      SENDER_SPLIT_SCHEMA.parse(value).split,
    ]),
  );
  const byId = new Map<string, SampleThreadTriage>();
  for (const entry of states) {
    const threadId = entry.key.slice(TRIAGE_PREFIX.length);
    assertSampleThreadId(threadId);
    const state = parseTriage(entry.value);
    if (state) {
      if (state.threadId !== threadId) {
        throw new Error(
          "Stored sample mail triage key does not match its thread.",
        );
      }
      byId.set(threadId, state);
    }
  }

  for (const item of items) assertSampleThreadId(item.threadId);

  return items.flatMap((item) => {
    const triage = byId.get(item.threadId);
    const split =
      triage?.split ?? senderSplits.get(item.fromEmail.trim().toLowerCase());
    if (!triage && !split) return [item];
    const state: SampleThreadTriagePatch = triage ?? {};
    const labels = new Set(item.labels);
    if (state.isSnoozed) labels.add("SAMPLE_SNOOZED");
    if (state.labelIds) {
      labels.delete("sample-projects");
      for (const label of state.labelIds) labels.add(label);
    }
    if (split) {
      explicitSplits?.add(item.threadId);
      labels.delete("SPLIT_IMPORTANT");
      labels.delete("SPLIT_OTHER");
      labels.add(`SPLIT_${split.toUpperCase()}`);
    }
    if (state.isArchived === true) labels.delete("INBOX");
    else if (state.isArchived === false) labels.add("INBOX");
    if (state.isMuted) labels.add("MUTE");
    else if (state.isMuted === false) labels.delete("MUTE");
    if (state.isTrashed) {
      labels.add("TRASH");
      labels.delete("SPAM");
      labels.delete("INBOX");
    } else if (state.isTrashed === false) labels.delete("TRASH");
    if (state.isSpam) {
      labels.add("SPAM");
      labels.delete("TRASH");
      labels.delete("INBOX");
    } else if (state.isSpam === false) labels.delete("SPAM");
    if (state.isUnread !== undefined) {
      if (state.isUnread) labels.add("UNREAD");
      else labels.delete("UNREAD");
    }
    if (state.isStarred !== undefined) {
      if (state.isStarred) labels.add("STARRED");
      else labels.delete("STARRED");
    }
    const messageLabels = item.messageLabelIdsByMessage?.map((message) => {
      if (message === null) return null;
      const next = new Set(message);
      for (const [label, enabled] of [
        [
          "INBOX",
          state.isTrashed || state.isSpam
            ? false
            : state.isArchived === undefined
              ? undefined
              : !state.isArchived,
        ],
        ["TRASH", state.isTrashed],
        ["SPAM", state.isSpam],
        ["MUTE", state.isMuted],
        ["UNREAD", state.isUnread],
        ["STARRED", state.isStarred],
      ] as const) {
        if (enabled === true) next.add(label);
        else if (enabled === false) next.delete(label);
      }
      if (state.labelIds) {
        next.delete("sample-projects");
        for (const label of state.labelIds) next.add(label);
      }
      if (split) {
        next.delete("SPLIT_IMPORTANT");
        next.delete("SPLIT_OTHER");
        next.add(`SPLIT_${split.toUpperCase()}`);
      }
      return [...next];
    });
    return [
      {
        ...item,
        labels: [...labels],
        ...(messageLabels ? { messageLabelIdsByMessage: messageLabels } : {}),
        ...(state.isUnread === undefined ? {} : { isUnread: state.isUnread }),
        ...(state.isUnread === true ? { isUnreadExplicit: true } : {}),
        ...(state.isStarred === undefined
          ? {}
          : { isStarred: state.isStarred }),
        ...(state.reminderAt === undefined
          ? {}
          : { reminderAt: state.reminderAt }),
      },
    ];
  });
}

export async function overlaySampleInboxTriage(
  inbox: InboxThreadsResult,
  options: { includeAllSplits?: boolean } = {},
): Promise<InboxThreadsResult> {
  if (inbox.source !== "sample") {
    throw new Error(
      "Local sample triage can only be applied to fictional sample mail.",
    );
  }
  const explicitSplits = new Set<string>();
  const [triagedItems, preferences] = await Promise.all([
    overlaySampleThreadTriage(buildSampleInbox("inbox").items, explicitSplits),
    readSampleSplitPreferences(),
  ]);
  const items = applySampleSplitOverlaps(
    triagedItems,
    preferences,
    explicitSplits,
  );
  const inboxItems = items.filter((item) => item.labels.includes("INBOX"));
  const splits = INBOX_SPLITS.map(({ id, name }) => {
    const splitItems = inboxItems.filter((item) =>
      item.labels.includes(`SPLIT_${id.toUpperCase()}`),
    );
    return {
      id,
      name,
      total: splitItems.length,
      unread: splitItems.filter((item) => item.isUnread).length,
    };
  });

  return {
    ...inbox,
    splits,
    items: options.includeAllSplits
      ? items
      : inbox.activeSplitId === "inbox"
        ? inboxItems
        : inboxItems.filter((item) =>
            item.labels.includes(`SPLIT_${inbox.activeSplitId.toUpperCase()}`),
          ),
  };
}

function sampleOverlapKey(item: InboxThreadItem): string {
  return `${item.fromEmail.toLowerCase()}\u0000${item.subject.replace(/ · Update \d+$/, "")}`;
}

function applySampleSplitOverlaps(
  items: InboxThreadItem[],
  preferences: SampleSplitPreferences,
  explicitSplits: ReadonlySet<string>,
): InboxThreadItem[] {
  const ownerDomain = SAMPLE_OWNER_EMAIL.slice(
    SAMPLE_OWNER_EMAIL.lastIndexOf("@") + 1,
  ).toLowerCase();
  const represented = new Set(
    items
      .filter((item) => item.labels.includes("SPLIT_IMPORTANT"))
      .map((item) => sampleOverlapKey(item)),
  );

  return items.map((item) => {
    if (!item.labels.includes("SAMPLE_ONLY")) {
      throw new Error(
        "Split overlap can only be applied to fictional sample mail.",
      );
    }
    if (explicitSplits.has(item.threadId)) return item;

    const senderDomain = item.fromEmail
      .slice(item.fromEmail.lastIndexOf("@") + 1)
      .toLowerCase();
    const isVipOverlap =
      preferences.includeVipInImportant && item.labels.includes("SAMPLE_VIP");
    const isTeamOverlap =
      preferences.includeTeamInImportant && senderDomain === ownerDomain;
    if (!isVipOverlap && !isTeamOverlap) return item;
    if (item.labels.includes("SPLIT_IMPORTANT")) return item;
    if (isVipOverlap && represented.has(sampleOverlapKey(item))) return item;

    return {
      ...item,
      labels: [...item.labels, "SPLIT_IMPORTANT"],
    };
  });
}
