import {
  compareAndSetAppState,
  readAppState,
} from "@agent-native/core/application-state";
import { z } from "zod";

import type { MailDraftSharing } from "../../shared/mail-draft-collaboration.js";

const DRAFT_SHARING_PREFIX = "mail-2:draft-sharing:";

const RECORD_SCHEMA = z
  .object({
    draftId: z.string().min(1).max(512),
    by: z.string().min(1).max(320),
    accessRole: z.enum(["reader", "writer"]),
    name: z.string().max(320).nullable(),
    sharedAt: z.string().datetime(),
    unsharedAt: z.string().datetime().nullable(),
  })
  .strict();

export type DraftSharingRecord = z.infer<typeof RECORD_SCHEMA>;

export type DraftSharingOperation = "share" | "unshare" | "reset";

export class DraftSharingConflictError extends Error {}

export class DraftSharingAccessError extends Error {}

export interface SampleSharedDraftFixture {
  draftId: string;
  to: string;
  cc: string;
  bcc: string;
  subject: string;
  body: string;
  updatedAt: string;
  sharing: MailDraftSharing;
}

/**
 * Deterministic sample drafts a synthetic teammate shared with the viewer. The
 * app loads these through the draft sharing action, so the `team-shared`
 * branch is reachable without a hand-built state object.
 */
export const SAMPLE_SHARED_DRAFTS: readonly SampleSharedDraftFixture[] = [
  {
    draftId: "sample-draft-teammate-shared",
    to: "you@sample.test",
    cc: "",
    bcc: "",
    subject: "Q4 launch notes",
    body: "I started the launch notes and shared them for a second pass. Add the metrics section before Friday.",
    updatedAt: "2026-11-02T09:15:00.000Z",
    sharing: {
      by: "riley@sample.test",
      accessRole: "reader",
      name: "Riley Chen",
      sharedAt: "2026-11-02T09:15:00.000Z",
      unsharedAt: null,
    },
  },
];

function draftSharingKey(draftId: string): string {
  return `${DRAFT_SHARING_PREFIX}${encodeURIComponent(draftId)}`;
}

function parseRecord(
  value: Record<string, unknown> | null,
  draftId: string,
  viewer: string,
): DraftSharingRecord | null {
  if (value === null) return null;
  const parsed = RECORD_SCHEMA.safeParse(value);
  if (!parsed.success || parsed.data.draftId !== draftId) {
    throw new Error("Stored draft sharing state is invalid.");
  }
  if (parsed.data.by.toLowerCase() !== viewer.toLowerCase()) {
    throw new DraftSharingAccessError(
      "You do not have access to this draft's sharing record.",
    );
  }
  return parsed.data;
}

function toSharing(record: DraftSharingRecord): MailDraftSharing {
  return {
    by: record.by,
    accessRole: record.accessRole,
    name: record.name,
    sharedAt: record.sharedAt,
    unsharedAt: record.unsharedAt,
  };
}

function fixtureFor(draftId: string): SampleSharedDraftFixture | null {
  return (
    SAMPLE_SHARED_DRAFTS.find((draft) => draft.draftId === draftId) ?? null
  );
}

function toRecord(
  draftId: string,
  sharing: MailDraftSharing,
): DraftSharingRecord {
  return RECORD_SCHEMA.parse({
    draftId,
    by: sharing.by,
    accessRole: sharing.accessRole,
    name: sharing.name ?? null,
    sharedAt: sharing.sharedAt ?? new Date().toISOString(),
    unsharedAt: sharing.unsharedAt ?? null,
  });
}

function activeSharing(
  record: MailDraftSharing | null,
): MailDraftSharing | null {
  return record && !record.unsharedAt ? record : null;
}

export async function readDraftSharing(
  draftId: string,
  viewer: string,
): Promise<MailDraftSharing | null> {
  const stored = parseRecord(
    await readAppState(draftSharingKey(draftId)),
    draftId,
    viewer,
  );
  if (stored) return toSharing(stored);
  const fixture = fixtureFor(draftId);
  return fixture ? toSharing(toRecord(draftId, fixture.sharing)) : null;
}

export async function listSampleSharedDrafts(
  viewer: string,
): Promise<(SampleSharedDraftFixture & { sharing: MailDraftSharing })[]> {
  return Promise.all(
    SAMPLE_SHARED_DRAFTS.map(async (fixture) => {
      const sharing = await readDraftSharing(fixture.draftId, viewer);
      return { ...fixture, sharing: sharing ?? fixture.sharing };
    }),
  );
}

export async function updateDraftSharing(
  draftId: string,
  operation: DraftSharingOperation,
  by: string,
): Promise<{
  changed: boolean;
  previous: MailDraftSharing | null;
  current: MailDraftSharing | null;
}> {
  const key = draftSharingKey(draftId);
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const previousStored = parseRecord(await readAppState(key), draftId, by);
    const previous = previousStored
      ? toSharing(previousStored)
      : await readDraftSharing(draftId, by);
    const current = activeSharing(previous);

    if (operation === "reset") {
      if (current && current.by !== by) {
        throw new DraftSharingConflictError(
          "A share owned by someone else cannot be reset here.",
        );
      }
      if (!previousStored) {
        return { changed: false, previous, current: previous };
      }
      if (await compareAndSetAppState(key, previousStored, null)) {
        return { changed: true, previous, current: null };
      }
      continue;
    }

    if (operation === "share") {
      if (current) {
        if (current.by === by && current.accessRole === "writer") {
          return { changed: false, previous, current: previous };
        }
        throw new DraftSharingConflictError(
          "This draft is already shared by someone else.",
        );
      }
      const next = toRecord(draftId, {
        by,
        accessRole: "writer",
        name: null,
        sharedAt: new Date().toISOString(),
        unsharedAt: null,
      });
      if (await compareAndSetAppState(key, previousStored, next)) {
        return { changed: true, previous, current: toSharing(next) };
      }
      continue;
    }

    // unshare
    if (!current) {
      return { changed: false, previous, current: previous };
    }
    if (current.by !== by) {
      throw new DraftSharingConflictError(
        "A share owned by someone else cannot be revoked here.",
      );
    }
    const next = toRecord(draftId, {
      ...current,
      unsharedAt: new Date().toISOString(),
    });
    if (await compareAndSetAppState(key, previousStored, next)) {
      return { changed: true, previous, current: toSharing(next) };
    }
  }
  throw new DraftSharingConflictError(
    "Draft sharing changed repeatedly; retry the update.",
  );
}
