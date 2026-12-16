import { callAction } from "@agent-native/core/client/hooks";
import { useEffect, useRef } from "react";

import type { MailAccountPreferences } from "../../shared/mail-account-preferences";
import {
  applyAccountPreferences,
  applyAccountPreferencesFromRead,
  beginAccountPreferencesRead,
  readAccountPreferences,
  setAccountPreferencesScope,
} from "../components/mail/account-preferences";
import { MAIL_PREFERENCES_CHANGED_EVENT } from "../lib/mail-inbox-push-events";

// Hydrate the durable account preferences into the synchronous local cache the
// switcher reads. This runs at workspace scope so every account surface sees
// the server copy. The write path updates the cache directly, so reactivity is
// driven by the cache subscription rather than a refetch. A read applies only
// if no local write landed after it began, so a delayed GET cannot roll back a
// newer edit.
export function useMailAccountPreferencesSync(
  viewerId: string | null = null,
): void {
  const scopeRef = useRef<string | null>(null);
  if (scopeRef.current !== viewerId) {
    scopeRef.current = viewerId;
    setAccountPreferencesScope(viewerId);
    resetMailAccountPreferencesWrites();
  }
  useEffect(() => {
    let cancelled = false;
    const read = () => {
      const readEpoch = beginAccountPreferencesRead();
      void callAction<MailAccountPreferences>(
        "get-mail-account-preferences",
        {},
        { method: "GET" },
      )
        .then((data) => {
          if (cancelled) return;
          applyAccountPreferencesFromRead(data, readEpoch);
        })
        .catch(() => undefined);
    };
    read();
    window.addEventListener(MAIL_PREFERENCES_CHANGED_EVENT, read);
    return () => {
      cancelled = true;
      window.removeEventListener(MAIL_PREFERENCES_CHANGED_EVENT, read);
    };
  }, [viewerId]);
}

let writeGeneration = 0;
let saveChain: Promise<unknown> = Promise.resolve();
let confirmed: MailAccountPreferences | null = null;
const pending: Partial<MailAccountPreferences>[] = [];

function resetMailAccountPreferencesWrites(): void {
  writeGeneration++;
  confirmed = null;
  pending.length = 0;
  saveChain = Promise.resolve();
}

function applyPatch(
  base: MailAccountPreferences,
  patch: Partial<MailAccountPreferences>,
): MailAccountPreferences {
  const patched = patch.accountColors ?? {};
  const replaced = new Set(
    Object.keys(patched).map((email) => email.trim().toLowerCase()),
  );
  const kept = Object.entries(base.accountColors).filter(
    ([email]) => !replaced.has(email.trim().toLowerCase()),
  );
  return {
    accountOrder: patch.accountOrder ?? base.accountOrder,
    accountColors: { ...Object.fromEntries(kept), ...patched },
  };
}

function reconcilePending(): void {
  if (!confirmed) return;
  applyAccountPreferences(
    pending.reduce<MailAccountPreferences>(applyPatch, confirmed),
  );
  if (!pending.length) confirmed = null;
}

export async function saveMailAccountPreferences(
  patch: Partial<MailAccountPreferences>,
  options: { previous?: MailAccountPreferences } = {},
): Promise<MailAccountPreferences> {
  const generation = writeGeneration;
  const current = readAccountPreferences();
  const previous = options.previous ?? current;
  if (!pending.length) confirmed = previous;
  pending.push(patch);
  const optimistic = applyPatch(current, patch);
  applyAccountPreferences(optimistic);
  const send = async (): Promise<MailAccountPreferences> => {
    if (generation !== writeGeneration) {
      throw new Error("Account preferences scope changed before saving");
    }
    let data: MailAccountPreferences | undefined;
    try {
      data = await callAction<MailAccountPreferences>(
        "update-mail-account-preferences",
        patch,
      );
    } catch (error) {
      if (generation === writeGeneration) {
        pending.shift();
        reconcilePending();
      }
      throw error;
    }
    if (generation !== writeGeneration) {
      return data;
    }
    const saved = data ?? applyPatch(confirmed!, patch);
    confirmed = saved;
    pending.shift();
    reconcilePending();
    return saved;
  };
  const result = saveChain.then(send, send);
  saveChain = result.catch(() => undefined);
  return result;
}
