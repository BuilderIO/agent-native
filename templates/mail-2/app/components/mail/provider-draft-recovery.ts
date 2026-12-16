import type {
  StoredMailComposeDraft,
  useMailComposeDrafts,
} from "../../hooks/use-mail-compose-drafts";
import { composeRecoveryStorageKey } from "../../hooks/use-mail-compose-recovery";
import {
  remoteComposeDraft,
  restoreComposeDraft,
} from "../../lib/compose-draft-body";
import { selectValidProviderRecovery } from "./provider-draft-discard";

type Store = Pick<
  ReturnType<typeof useMailComposeDrafts>,
  "list" | "read" | "remove" | "save" | "scopeSignature"
>;

export interface ProviderRecoveryDraft {
  draftId: string;
  messageId: string;
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  bodyText: string;
  bodyHtml?: string;
}

function content(saved: StoredMailComposeDraft) {
  return JSON.stringify([
    saved.to,
    saved.cc,
    saved.bcc ?? [],
    saved.subject,
    saved.bodyText,
    saved.bodyHtml,
    (saved.attachments ?? []).map((file) => [file.name, file.size]),
  ]);
}

function differsFromProvider(
  saved: StoredMailComposeDraft,
  draft: ProviderRecoveryDraft,
) {
  const server = remoteComposeDraft(draft);
  const local = restoreComposeDraft(saved);
  return (
    JSON.stringify([saved.to, saved.cc, saved.bcc ?? []]) !==
      JSON.stringify([draft.to, draft.cc, draft.bcc]) ||
    local.subject !== server.subject ||
    local.body !== server.body ||
    (local.bodyHtml !== undefined && local.bodyHtml !== server.bodyHtml)
  );
}

function keepAsLocalDraft(
  store: Store,
  id: string,
  saved: StoredMailComposeDraft,
) {
  return store.save(id, restoreComposeDraft(saved), {
    cc: saved.cc,
    bcc: saved.bcc ?? [],
    attachments: saved.attachments ?? [],
    mode: saved.mode,
    pendingRecipients: saved.pendingRecipients,
    threading: saved.threading,
  });
}

async function reconcile(store: Store, draft: ProviderRecoveryDraft) {
  const slot = `provider-recovery:${draft.draftId}`;
  const found: Array<{ key: string; saved: StoredMailComposeDraft }> = [];
  for (const key of [slot, ...(await store.list())]) {
    const saved = await store.read(key);
    if (saved && (key === slot || saved.providerDraftId === draft.draftId))
      found.push({ key, saved });
  }
  let unchanged: StoredMailComposeDraft | null = null;
  let restored: StoredMailComposeDraft | null = null;
  const kept = new Set<string>();
  const take = async (key: string) => {
    const saved = await store.read(key);
    if (!saved || saved.providerDraftId !== draft.draftId) {
      if (saved && key === slot) await store.remove(slot);
      return;
    }
    if (saved.pendingSend || saved.pendingCreate) {
      if (key === slot) {
        const valid = selectValidProviderRecovery(saved, draft);
        if (valid) restored ??= valid;
        else await store.remove(slot);
      }
      return;
    }
    const current = selectValidProviderRecovery(saved, draft);
    const unsynced =
      key === slot || current
        ? saved.providerUnsynced !== false
        : saved.providerUnsynced === true;
    if (key === slot && current) {
      if (saved.attachments?.length || differsFromProvider(saved, draft)) {
        restored = current;
        kept.add(content(saved));
      } else unchanged = current;
      return;
    }
    if (!unsynced || !differsFromProvider(saved, draft)) {
      if (key === slot) await store.remove(slot);
      return;
    }
    if (current && !restored) {
      restored = await store.save(slot, restoreComposeDraft(saved), saved);
      kept.add(content(saved));
      await store.remove(key);
      return;
    }
    if (kept.has(content(saved))) {
      await store.remove(key);
      return;
    }
    const id = key === slot ? crypto.randomUUID() : key;
    await keepAsLocalDraft(store, id, saved);
    kept.add(content(saved));
    if (id !== key) await store.remove(key);
  };
  for (const { key } of found) {
    if (key === slot) await take(key);
    else if (navigator.locks)
      await navigator.locks.request(
        `${composeRecoveryStorageKey(store.scopeSignature)}:${key}`,
        { ifAvailable: true },
        async (lock) => {
          if (lock) await take(key);
        },
      );
  }
  return (restored ?? unchanged) as StoredMailComposeDraft | null;
}

export function takeProviderDraftRecovery({
  store,
  draft,
}: {
  store: Store;
  draft: ProviderRecoveryDraft;
}): Promise<StoredMailComposeDraft | null> {
  if (!navigator.locks) return reconcile(store, draft);
  return navigator.locks.request(
    `mail-2-provider-draft-recovery:${JSON.stringify([store.scopeSignature, draft.draftId])}`,
    () => reconcile(store, draft),
  );
}
