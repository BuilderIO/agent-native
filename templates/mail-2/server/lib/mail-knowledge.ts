import { createHash } from "node:crypto";

import {
  ATTACHMENT_REF_MAX_CHARS,
  attachmentFailureToError,
  deleteAttachment,
  mintAttachmentRef,
  resolveAttachment,
  unwrapAttachment,
  type AttachmentRef,
} from "@agent-native/core/private-blob";
import { getUserSetting, mutateUserSetting } from "@agent-native/core/settings";
import { z } from "zod";

import {
  KNOWLEDGE_FILE_LIMIT,
  knowledgeDraftSchema,
  type KnowledgeDraft,
  type KnowledgeEntry,
  type KnowledgeSummary,
} from "../../shared/mail-knowledge.js";

const storedFileDraftSchema = knowledgeDraftSchema.options[2]
  .omit({ data: true })
  .extend({
    attachmentRef: z.string().min(1).max(ATTACHMENT_REF_MAX_CHARS),
    contentHash: z.string().regex(/^[a-f0-9]{64}$/),
  });
const inlineFileLimit = 64 * 1024;
const inlineFileDraftSchema = knowledgeDraftSchema.options[2].extend({
  storage: z.literal("inline"),
});
const storedDraftSchema = z.union([
  knowledgeDraftSchema.options[0],
  knowledgeDraftSchema.options[1],
  knowledgeDraftSchema.options[2],
  storedFileDraftSchema,
  inlineFileDraftSchema,
]);
const storedEntrySchema = z.object({
  draft: storedDraftSchema,
  createdAt: z.string().datetime(),
});
const storedSchema = z.object({
  entries: z.array(storedEntrySchema).max(100),
});
type Scope = { owner: string; org: string | null };
type StoredKnowledgeDraft = z.infer<typeof storedDraftSchema>;
type StoredKnowledgeEntry = StoredKnowledgeDraft & { createdAt: string };
const key = (scope: Scope) => `mail-2.knowledge:${scope.org ?? "personal"}`;

function parse(stored: Record<string, unknown> | null): StoredKnowledgeEntry[] {
  if (stored === null) return [];
  return storedSchema
    .parse(stored)
    .entries.map(({ draft, createdAt }) => ({ ...draft, createdAt }));
}

function serialize(entries: StoredKnowledgeEntry[]) {
  return {
    entries: entries.map(({ createdAt, ...draft }) => ({ draft, createdAt })),
  };
}

function summarize(entry: StoredKnowledgeEntry): KnowledgeSummary {
  return {
    id: entry.id,
    name: entry.name,
    kind: entry.kind,
    createdAt: entry.createdAt,
  };
}

function fileContent(draft: Extract<KnowledgeDraft, { kind: "file" }>) {
  const data = Buffer.from(draft.data, "base64");
  if (
    data.byteLength > KNOWLEDGE_FILE_LIMIT ||
    data.toString("base64") !== draft.data
  ) {
    throw new Error("Choose a file no larger than 2 MB.");
  }
  return {
    data,
    contentHash: createHash("sha256").update(data).digest("hex"),
  };
}

function sameDraft(
  existing: StoredKnowledgeEntry,
  draft: KnowledgeDraft,
  fileHash?: string,
) {
  const { createdAt: _createdAt, ...storedDraft } = existing;
  if (draft.kind === "file" && storedDraft.kind === "file") {
    const storedContentMatches =
      "attachmentRef" in storedDraft
        ? storedDraft.contentHash === fileHash
        : storedDraft.data === draft.data;
    return (
      storedDraft.name === draft.name &&
      storedDraft.fileName === draft.fileName &&
      storedDraft.mediaType === draft.mediaType &&
      storedContentMatches
    );
  }
  return JSON.stringify(storedDraft) === JSON.stringify(draft);
}

async function readEntry(
  scope: Scope,
  entry: StoredKnowledgeEntry,
): Promise<KnowledgeEntry> {
  if ("storage" in entry) {
    const { storage: _storage, ...file } = entry;
    return file;
  }
  if (entry.kind !== "file" || !("attachmentRef" in entry)) return entry;
  const file = unwrapAttachment(
    await resolveAttachment(entry.attachmentRef, {
      ownerEmail: scope.owner,
      orgId: scope.org,
    }),
  );
  return {
    id: entry.id,
    name: entry.name,
    kind: "file",
    fileName: entry.fileName,
    mediaType: file.mimeType ?? entry.mediaType,
    data: file.data.toString("base64"),
    createdAt: entry.createdAt,
  };
}

async function deleteStoredAttachment(ref: AttachmentRef, scope: Scope) {
  const deleted = await deleteAttachment(ref, {
    ownerEmail: scope.owner,
    orgId: scope.org,
  });
  if (deleted.status !== "ok") throw attachmentFailureToError(deleted, "save");
  if (deleted.deleted) return;
  const remaining = await resolveAttachment(ref, {
    ownerEmail: scope.owner,
    orgId: scope.org,
  });
  if (remaining.status === "notFound") return;
  if (remaining.status !== "ok")
    throw attachmentFailureToError(remaining, "save");
  throw attachmentFailureToError(
    {
      status: "storageUnavailable",
      reason: "provider_unavailable",
      whoCanFix: "operator",
    },
    "save",
  );
}

export async function readKnowledge(scope: Scope, id?: string) {
  const entries = parse(await getUserSetting(scope.owner, key(scope)));
  const entry = id ? entries.find((e) => e.id === id) : undefined;
  if (id && !entry)
    throw new Error("This knowledge source is no longer available.");
  return {
    entries: entries.map(summarize),
    entry: entry ? await readEntry(scope, entry) : null,
  };
}

export async function saveKnowledge(scope: Scope, raw: KnowledgeDraft) {
  const draft = knowledgeDraftSchema.parse(raw);
  const file = draft.kind === "file" ? fileContent(draft) : null;
  const fileHash = file?.contentHash;
  const currentEntries = parse(await getUserSetting(scope.owner, key(scope)));
  const existing = currentEntries.find((entry) => entry.id === draft.id);
  if (existing) {
    if (!sameDraft(existing, draft, fileHash))
      throw new Error(
        "This entry was already saved with different content. Start a new entry.",
      );
    return { entry: summarize(existing) };
  }
  if (currentEntries.length >= 100)
    throw new Error(
      "The knowledge library is full. Remove a source before adding another.",
    );

  let storedDraft: StoredKnowledgeDraft = draft;
  let attachmentRef: AttachmentRef | undefined;
  if (draft.kind === "file") {
    if (!file) throw new Error("The knowledge file could not be prepared.");
    const minted = await mintAttachmentRef({
      data: file.data,
      filename: draft.fileName,
      mimeType: draft.mediaType,
      ownerEmail: scope.owner,
      orgId: scope.org,
      metadata: {
        appId: "mail-2",
        resourceType: "knowledge-source",
        resourceId: draft.id,
      },
    });
    if (minted.status === "ok") {
      attachmentRef = minted.ref;
      const { data: _data, ...metadata } = draft;
      storedDraft = {
        ...metadata,
        attachmentRef,
        contentHash: file.contentHash,
      };
    } else if (minted.reason === "not_configured") {
      if (file.data.byteLength > inlineFileLimit)
        throw new Error(
          "Choose a file no larger than 64 KB when object storage is disconnected.",
        );
      storedDraft = { ...draft, storage: "inline" };
    } else {
      throw attachmentFailureToError(minted, "save");
    }
  }

  let keptReference = false;
  try {
    const saved = await mutateUserSetting(
      scope.owner,
      key(scope),
      (current) => {
        const entries = parse(current);
        const found = entries.find((entry) => entry.id === draft.id);
        if (found) {
          if (!sameDraft(found, draft, fileHash))
            throw new Error(
              "This entry was already saved with different content. Start a new entry.",
            );
          return serialize(entries);
        }
        if (entries.length >= 100)
          throw new Error(
            "The knowledge library is full. Remove a source before adding another.",
          );
        return serialize([
          { ...storedDraft, createdAt: new Date().toISOString() },
          ...entries,
        ]);
      },
    );
    const entry = parse(saved).find((e) => e.id === draft.id);
    if (!entry) throw new Error("The knowledge source could not be verified.");
    if (!sameDraft(entry, draft, fileHash))
      throw new Error("The knowledge source could not be verified.");
    keptReference =
      attachmentRef !== undefined &&
      entry.kind === "file" &&
      "attachmentRef" in entry &&
      entry.attachmentRef === attachmentRef;
    return { entry: summarize(entry) };
  } finally {
    if (attachmentRef && !keptReference)
      await deleteStoredAttachment(attachmentRef, scope);
  }
}

export async function removeKnowledge(scope: Scope, id: string) {
  let removedRef: AttachmentRef | undefined;
  await mutateUserSetting(scope.owner, key(scope), (current) => {
    const entries = parse(current);
    const removed = entries.find((entry) => entry.id === id);
    removedRef =
      removed?.kind === "file" && "attachmentRef" in removed
        ? removed.attachmentRef
        : undefined;
    return serialize(
      removedRef ? entries : entries.filter((entry) => entry.id !== id),
    );
  });
  if (removedRef) {
    await deleteStoredAttachment(removedRef, scope);
    await mutateUserSetting(scope.owner, key(scope), (current) =>
      serialize(
        parse(current).filter(
          (entry) =>
            entry.id !== id ||
            !("attachmentRef" in entry) ||
            entry.attachmentRef !== removedRef,
        ),
      ),
    );
  }
  return { id, removed: true };
}
