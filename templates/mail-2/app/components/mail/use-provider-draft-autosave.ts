import { useEffect, useRef } from "react";

import { isComposeBodyEmpty } from "../../lib/compose-body-empty.js";
import type { LocalMailDraft } from "./LocalCompose";

export const PROVIDER_DRAFT_AUTOSAVE_MS = 1000;
export const PROVIDER_DRAFT_AUTOSAVE_RETRY_MS = 2000;
export const PROVIDER_DRAFT_AUTOSAVE_MAX_RETRIES = 3;

export type ProviderDraftSaveResult = boolean | "retry";

// A draft that already lives in Gmail is what `send-gmail-draft` reads by id, so
// edits made in the open composer have to reach that same draft before the user
// (or the agent) sends it. A compose with no provider draft yet creates one on
// its first meaningful edit, then keeps updating that same draft.
export function useProviderDraftAutosave({
  enabled,
  providerDraftId,
  canCreate = false,
  unsaved = () => false,
  draft,
  recipients,
  from,
  saving,
  save,
  revision = 0,
  signature = "",
}: {
  enabled: boolean;
  providerDraftId: string | null;
  canCreate?: boolean;
  unsaved?: () => boolean;
  draft: LocalMailDraft;
  recipients?: { cc: string[]; bcc: string[] };
  from?: string | undefined;
  saving: () => boolean;
  revision?: number;
  signature?: string;
  save: (
    draft: LocalMailDraft,
    recipients?: { cc: string[]; bcc: string[] } | undefined,
    options?: { finalAttempt: true },
  ) => Promise<ProviderDraftSaveResult>;
}) {
  const saveRef = useRef(save);
  const savingRef = useRef(saving);
  saveRef.current = save;
  savingRef.current = saving;
  const signatureRef = useRef(signature);
  signatureRef.current = signature;
  // Compared by content: the composer may hand back an equal draft object
  // after a save, and that must not write to Gmail again.
  const baselineRef = useRef<{
    id: string;
    revision: number;
    content: string | null;
  } | null>(null);
  // Content a create is saving; the new id's baseline, so edits typed while the
  // create was in flight still save.
  const createdContentRef = useRef<string | null>(null);

  const rawContent = draftContent(draft, recipients, from);
  const content = providerDraftId
    ? rawContent
    : draftContent(draft, recipients, from, signature);
  const latestRef = useRef({
    draft,
    recipients,
    content,
    rawContent,
    revision,
  });
  latestRef.current = { draft, recipients, content, rawContent, revision };
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const runningRef = useRef<symbol | null>(null);
  const retriesRef = useRef(0);
  const previousContentRef = useRef(content);
  if (previousContentRef.current !== content) {
    previousContentRef.current = content;
    retriesRef.current = 0;
  }
  const unmountedRef = useRef(false);
  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
    };
  }, []);
  useEffect(
    () => () => {
      clearTimeout(timerRef.current);
      timerRef.current = undefined;
      retriesRef.current = 0;
    },
    [enabled, providerDraftId, revision],
  );

  useEffect(() => {
    if (!enabled || (!providerDraftId && !canCreate)) {
      baselineRef.current = null;
      return;
    }
    const id = providerDraftId ?? "";
    if (
      baselineRef.current?.id !== id ||
      baselineRef.current.revision !== revision
    ) {
      const created = providerDraftId ? createdContentRef.current : null;
      createdContentRef.current = null;
      const neverSaved = !providerDraftId && unsaved();
      baselineRef.current = {
        id,
        revision,
        content: neverSaved ? null : (created ?? content),
      };
      if (created === null && !neverSaved) return;
    }
    if (
      baselineRef.current.content === content ||
      timerRef.current !== undefined ||
      (!providerDraftId && !hasMeaningfulContent(draft, recipients, signature))
    )
      return;
    const attempt = () => {
      timerRef.current = undefined;
      const baseline = baselineRef.current;
      if (
        !baseline ||
        baseline.id !== id ||
        latestRef.current.revision !== revision
      )
        return;
      if (runningRef.current || savingRef.current()) {
        timerRef.current = setTimeout(attempt, 50);
        return;
      }
      const snapshot = latestRef.current;
      if (snapshot.content === baseline.content) return;
      if (
        !providerDraftId &&
        !hasMeaningfulContent(
          snapshot.draft,
          snapshot.recipients,
          signatureRef.current,
        )
      )
        return;
      const token = Symbol();
      runningRef.current = token;
      if (!providerDraftId) createdContentRef.current = snapshot.rawContent;
      const finalAttempt =
        retriesRef.current >= PROVIDER_DRAFT_AUTOSAVE_MAX_RETRIES;
      void (
        finalAttempt
          ? saveRef.current(snapshot.draft, snapshot.recipients, {
              finalAttempt: true,
            })
          : snapshot.recipients
            ? saveRef.current(snapshot.draft, snapshot.recipients)
            : saveRef.current(snapshot.draft)
      )
        .then((saved) => {
          if (saved !== true && !providerDraftId)
            createdContentRef.current = null;
          if (
            saved === "retry" &&
            !finalAttempt &&
            !unmountedRef.current &&
            baselineRef.current === baseline &&
            timerRef.current === undefined
          ) {
            retriesRef.current += 1;
            timerRef.current = setTimeout(
              attempt,
              PROVIDER_DRAFT_AUTOSAVE_RETRY_MS * retriesRef.current,
            );
          }
          if (saved === true) retriesRef.current = 0;
          if (saved === true && baselineRef.current === baseline)
            baselineRef.current = {
              id: baseline.id,
              revision: baseline.revision,
              content: snapshot.content,
            };
        })
        .finally(() => {
          if (runningRef.current === token) runningRef.current = null;
        });
    };
    timerRef.current = setTimeout(attempt, PROVIDER_DRAFT_AUTOSAVE_MS);
  }, [enabled, providerDraftId, canCreate, content, revision]);
}

function hasMeaningfulContent(
  draft: LocalMailDraft,
  recipients?: { cc: string[]; bcc: string[] },
  signature = "",
): boolean {
  return Boolean(
    draft.to.trim() ||
    draft.subject.trim() ||
    !isComposeBodyEmpty(draft.body, draft.bodyHtml, signature) ||
    recipients?.cc.length ||
    recipients?.bcc.length,
  );
}

function draftContent(
  draft: LocalMailDraft,
  recipients?: { cc: string[]; bcc: string[] },
  from?: string,
  signature?: string,
): string {
  const emptyBody =
    signature !== undefined &&
    isComposeBodyEmpty(draft.body, draft.bodyHtml, signature);
  return JSON.stringify([
    draft.to,
    draft.subject,
    emptyBody ? "" : draft.body,
    emptyBody ? undefined : draft.bodyHtml,
    recipients?.cc,
    recipients?.bcc,
    from,
  ]);
}
