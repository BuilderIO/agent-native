import type {
  PendingMailSend,
  StoredMailComposeDraft,
} from "./use-mail-compose-drafts";

type ByteAttachment = {
  version: 1;
  name: string;
  type: string;
  lastModified: number;
  bytes: ArrayBuffer;
};

type DiskAttachment = ByteAttachment | File;
export type StoredLocalComposeDraft = Omit<
  StoredMailComposeDraft,
  "attachments" | "pendingSend"
> & {
  attachments?: DiskAttachment[] | undefined;
  pendingSend?:
    | (Omit<PendingMailSend, "attachments"> & {
        attachments?: DiskAttachment[] | undefined;
      })
    | null
    | undefined;
};

const attachmentBytes = new WeakMap<File, Promise<ByteAttachment>>();

function encodeAttachment(file: File): Promise<ByteAttachment> {
  const existing = attachmentBytes.get(file);
  if (existing) return existing;
  const encoded = file
    .arrayBuffer()
    .then(
      (bytes): ByteAttachment => ({
        version: 1,
        name: file.name,
        type: file.type,
        lastModified: file.lastModified,
        bytes,
      }),
    )
    .catch((error: unknown) => {
      attachmentBytes.delete(file);
      throw error;
    });
  attachmentBytes.set(file, encoded);
  return encoded;
}

function encodeAttachments(files: File[] | undefined) {
  return files ? Promise.all(files.map(encodeAttachment)) : undefined;
}

function decodeAttachment(file: unknown): File {
  if (file instanceof File) return file;
  if (
    typeof file !== "object" ||
    file === null ||
    !("version" in file) ||
    file.version !== 1 ||
    !("name" in file) ||
    typeof file.name !== "string" ||
    !("type" in file) ||
    typeof file.type !== "string" ||
    !("lastModified" in file) ||
    typeof file.lastModified !== "number" ||
    !Number.isFinite(file.lastModified) ||
    !("bytes" in file) ||
    !(file.bytes instanceof ArrayBuffer)
  )
    throw new Error("Local draft attachment data is invalid.");
  return new File([file.bytes], file.name, {
    type: file.type,
    lastModified: file.lastModified,
  });
}

function decodeAttachments(files: unknown): File[] | undefined {
  if (files === undefined) return undefined;
  if (!Array.isArray(files))
    throw new Error("Local draft attachment data is invalid.");
  return files.map(decodeAttachment);
}

export async function encodeLocalDraftAttachments(
  draft: StoredMailComposeDraft,
): Promise<StoredLocalComposeDraft> {
  const [attachments, pendingAttachments] = await Promise.all([
    encodeAttachments(draft.attachments),
    encodeAttachments(draft.pendingSend?.attachments),
  ]);
  return {
    ...draft,
    attachments,
    pendingSend: draft.pendingSend
      ? { ...draft.pendingSend, attachments: pendingAttachments }
      : draft.pendingSend,
  };
}

export function decodeLocalDraftAttachments(
  draft: StoredLocalComposeDraft,
): StoredMailComposeDraft {
  let pendingSend: PendingMailSend | null | undefined;
  if (draft.pendingSend) {
    const { attachments, ...pending } = draft.pendingSend;
    const restored = decodeAttachments(attachments);
    pendingSend = restored ? { ...pending, attachments: restored } : pending;
  } else {
    pendingSend = draft.pendingSend;
  }
  const { attachments, ...fields } = draft;
  const restored = decodeAttachments(attachments);
  return {
    ...fields,
    ...(restored ? { attachments: restored } : {}),
    pendingSend,
  };
}
