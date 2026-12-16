import {
  remoteComposeDraft,
  sameComposeBody,
} from "../../lib/compose-draft-body";
import { actionErrorCode } from "../../lib/mail-action-hooks";

export interface ServerDraftView {
  messageId: string;
  attachmentFingerprint?: string | null;
  to: string[];
  cc: string[];
  bcc: string[];
  from?: string | undefined;
  subject: string;
  bodyText: string;
  bodyHtml?: string;
}

export interface ComposeDraftBody {
  body: string;
  bodyHtml?: string;
}

/** Content this client wrote to, or loaded from, the provider draft. */
export interface KnownDraftContent {
  to: string[];
  cc: string[];
  bcc: string[];
  from?: string | undefined;
  subject: string;
  bodyText?: string;
  composeBody?: { body: string; bodyHtml?: string };
}

const sameList = (a: string[], b: string[]) =>
  a.length === b.length && a.every((value, index) => value === b[index]);

function changedRange(base: string, edited: string) {
  let start = 0;
  while (start < base.length && base[start] === edited[start]) start += 1;
  let baseEnd = base.length;
  let editedEnd = edited.length;
  while (
    baseEnd > start &&
    editedEnd > start &&
    base[baseEnd - 1] === edited[editedEnd - 1]
  ) {
    baseEnd -= 1;
    editedEnd -= 1;
  }
  return {
    start,
    end: baseEnd,
    replacement: edited.slice(start, editedEnd),
  };
}

function mergeConcurrentText(
  base: string,
  local: string,
  remote: string,
): string | null {
  if (local === remote) return local;
  if (local === base) return remote;
  if (remote === base) return local;
  const localChange = changedRange(base, local);
  const remoteChange = changedRange(base, remote);
  if (
    localChange.start === remoteChange.start &&
    localChange.end === remoteChange.end
  ) {
    if (localChange.start === localChange.end)
      return `${base.slice(0, localChange.start)}${remoteChange.replacement}${localChange.replacement}${base.slice(localChange.end)}`;
    const replaced = base.slice(localChange.start, localChange.end);
    if (/^\s*<br\s*\/?>\s*$/i.test(replaced))
      return `${base.slice(0, localChange.start)}${remoteChange.replacement}<br>${localChange.replacement}${base.slice(localChange.end)}`;
    return null;
  }
  if (
    localChange.start < remoteChange.end &&
    remoteChange.start < localChange.end
  )
    return null;
  const changes = [localChange, remoteChange].sort(
    (left, right) => right.start - left.start || right.end - left.end,
  );
  let merged = base;
  for (const change of changes)
    merged =
      merged.slice(0, change.start) +
      change.replacement +
      merged.slice(change.end);
  return merged;
}

export function mergeConcurrentComposeBody(
  base: ComposeDraftBody,
  local: ComposeDraftBody,
  remote: ComposeDraftBody,
): ComposeDraftBody | null {
  if (
    base.bodyHtml === undefined &&
    local.bodyHtml === undefined &&
    remote.bodyHtml === undefined
  ) {
    const body = mergeConcurrentText(base.body, local.body, remote.body);
    return body === null ? null : { body };
  }
  if (
    base.bodyHtml === undefined ||
    local.bodyHtml === undefined ||
    remote.bodyHtml === undefined
  )
    return null;
  const bodyHtml = mergeConcurrentText(
    base.bodyHtml,
    local.bodyHtml,
    remote.bodyHtml,
  );
  const body = mergeConcurrentText(base.body, local.body, remote.body);
  return body === null || bodyHtml === null ? null : { body, bodyHtml };
}

function serverMatches(server: ServerDraftView, known: KnownDraftContent) {
  if (
    server.subject !== known.subject ||
    server.from !== known.from ||
    !sameList(server.to, known.to) ||
    !sameList(server.cc, known.cc) ||
    !sameList(server.bcc, known.bcc)
  )
    return false;
  if (known.composeBody)
    return sameComposeBody(remoteComposeDraft(server), known.composeBody);
  return known.bodyText !== undefined && known.bodyText === server.bodyText;
}

export async function saveWithFenceRecovery<R>({
  save,
  fetchCurrent,
  known,
  rebase,
}: {
  save: (
    fence: { messageId: string; attachmentFingerprint: string | null } | null,
    body?: ComposeDraftBody,
  ) => Promise<R>;
  fetchCurrent: () => Promise<ServerDraftView>;
  known: () => KnownDraftContent[];
  rebase?: (current: ServerDraftView) => ComposeDraftBody | null;
}): Promise<R> {
  try {
    return await save(null);
  } catch (error) {
    if (actionErrorCode(error) !== "gmail_draft_conflict") throw error;
    const current = await fetchCurrent();
    const fence = {
      messageId: current.messageId,
      attachmentFingerprint: current.attachmentFingerprint ?? null,
    };
    if (known().some((content) => serverMatches(current, content)))
      return save(fence);
    const body = rebase?.(current);
    if (!body) throw error;
    return save(fence, body);
  }
}
