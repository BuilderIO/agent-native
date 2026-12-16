import { callAction } from "@agent-native/core/client/hooks";
import { useCallback, useEffect, useRef, useState } from "react";

import type { MailInboxProgress } from "../../shared/mail-inbox-progress";
import {
  clearPendingInboxZeroHit,
  hasPendingInboxZeroHit,
  loadMailInboxProgress,
  markPendingInboxZeroHit,
  recordInboxZeroHit,
  saveMailInboxProgress,
} from "../components/mail/inbox-progress-store";
import { useDeferredReadOpen } from "../lib/inbox-first-paint";

type MailInboxProgressResponse = {
  accountEmail: string;
  progress: MailInboxProgress;
};

// Hydrates the device-local cache from the durable server record and records
// hits through the shared action. The cache paints instantly; the server
// response is authoritative and is written back, so the streak survives a
// cleared browser or another device. Every async response is checked against
// the account generation it started in, so a late reply for one account can
// never paint over the account selected now, including switch-away-and-back. A
// read only applies when no local write landed after it began, so a delayed GET
// cannot roll a fresh hit back. A write that fails is never left on screen as if
// it saved: the confirmed record is restored, the hit is kept pending, and the
// next hydration retries it (the server write is idempotent within the week).
export function useMailInboxProgress(
  accountEmail: string,
  options?: { enabled?: boolean; immediate?: boolean },
): {
  progress: MailInboxProgress;
  recordHit: () => Promise<void>;
} {
  const enabled = options?.enabled !== false;
  const hydrateOpen = useDeferredReadOpen(options?.immediate === true);
  const [progress, setProgress] = useState<MailInboxProgress>(() =>
    loadMailInboxProgress(accountEmail),
  );
  const accountEpoch = useRef(0);
  const writeEpoch = useRef(0);

  useEffect(() => {
    let cancelled = false;
    const account = accountEmail;
    // A fresh generation every account activation (mount or switch, including
    // back to an account seen before), so a response from an earlier activation
    // cannot apply to this one.
    const generation = accountEpoch.current + 1;
    accountEpoch.current = generation;
    const epoch = writeEpoch.current;
    setProgress(loadMailInboxProgress(account));
    if (!enabled || !hydrateOpen || !account.trim()) {
      return () => {
        cancelled = true;
      };
    }

    const hydrate = async () => {
      if (hasPendingInboxZeroHit(account)) {
        try {
          const retried = await callAction<MailInboxProgressResponse>(
            "update-mail-inbox-progress",
            { accountEmail: account },
          );
          if (cancelled || accountEpoch.current !== generation) return;
          if (retried?.progress) {
            clearPendingInboxZeroHit(account);
            saveMailInboxProgress(account, retried.progress);
            if (writeEpoch.current === epoch) {
              setProgress(retried.progress);
            }
            return;
          }
        } catch (error) {
          console.warn("[mail] inbox progress retry failed", error);
        }
      }
      try {
        const data = await callAction<MailInboxProgressResponse>(
          "get-mail-inbox-progress",
          { accountEmail: account },
          { method: "GET" },
        );
        if (cancelled || accountEpoch.current !== generation) return;
        if (!data?.progress || writeEpoch.current !== epoch) return;
        saveMailInboxProgress(account, data.progress);
        setProgress(data.progress);
      } catch {
        // Keep the warm cache; a failed read must not clear the record.
      }
    };
    void hydrate();

    return () => {
      cancelled = true;
    };
  }, [accountEmail, enabled, hydrateOpen]);

  const recordHit = useCallback(async () => {
    if (!enabled || !accountEmail.trim()) return;
    const account = accountEmail;
    const generation = accountEpoch.current;
    writeEpoch.current += 1;
    const confirmed = loadMailInboxProgress(account);
    const optimistic = recordInboxZeroHit(account);
    setProgress(optimistic);
    try {
      const data = await callAction<MailInboxProgressResponse>(
        "update-mail-inbox-progress",
        { accountEmail: account },
      );
      if (data?.progress) {
        clearPendingInboxZeroHit(account);
        saveMailInboxProgress(account, data.progress);
      }
      if (accountEpoch.current !== generation) return;
      if (data?.progress) setProgress(data.progress);
    } catch {
      // Do not present an uncommitted value as a saved achievement: restore the
      // confirmed record, keep the hit pending, and retry it on next hydration.
      markPendingInboxZeroHit(account);
      saveMailInboxProgress(account, confirmed);
      if (accountEpoch.current !== generation) return;
      setProgress(confirmed);
    }
  }, [accountEmail, enabled]);

  return { progress, recordHit };
}
