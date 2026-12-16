import { signOut, SignOutCleanupError } from "@agent-native/core/client/hooks";
import { useCallback, useMemo, useRef, useState } from "react";

/**
 * Footer sign-out gate and exit coordinator.
 *
 * A signed-in Mail session is the whole device scope, not one mailbox: the
 * registered core cleanup clears the viewer/org local scope (every account) and
 * the local compose drafts, while a send that already reached the server queue
 * may still be delivered after leaving. That is a deliberate app architecture
 * difference from a single-account conditional pending prompt, so this module
 * always confirms unless a provider request is genuinely in flight.
 *
 * This module is UI-free and I/O-free except for the injected `exit`, so the
 * decision and the request/confirm/failure/busy lifecycle can be tested without
 * a provider, session or cache.
 */
export interface MailPendingWorkSnapshot {
  /** A provider send or provider draft save is in flight right now. */
  activeProviderWork: boolean;
  /** Durable queued/scheduled/uncertain send state — not a live request. */
  persistedSend: boolean;
  /** Sign-out cleanup clears every account's local scope on this device. */
  clearsAllAccounts: boolean;
  /** Sign-out cleanup clears locally saved compose drafts on this device. */
  clearsLocalDrafts: boolean;
}

export type MailSignOutGate = "blocked" | "confirm";

/**
 * `blocked` waits for a genuinely in-flight provider request; every other case
 * is `confirm`, because local data for all accounts is cleared on exit.
 */
export function evaluateMailSignOutGate(
  work: MailPendingWorkSnapshot,
): MailSignOutGate {
  return work.activeProviderWork ? "blocked" : "confirm";
}

export function mailSignOutConfirmationMessage(
  work: MailPendingWorkSnapshot,
): string {
  const scope =
    work.clearsAllAccounts && work.clearsLocalDrafts
      ? "local drafts and pending changes on this device for all accounts"
      : "local drafts and pending changes on this device";
  return `Signing out clears ${scope}. Mail already queued for sending may still be delivered.`;
}

/**
 * Counting reservation for real provider writes. The sign-out gate reads the
 * live snapshot at decision time, so a path that is about to start or finalize
 * a provider request — including a background effect that began before sign-out
 * started — must reserve after its awaits and before the request, then release
 * in a `finally`. Counting, not a boolean, so overlapping foreground/background
 * owners cannot clear each other's reservation.
 */
export type LiveProviderWrites = { current: number };

export type ReservedProviderWrite<T> =
  | { started: true; value: T }
  | { started: false };

export async function runReservedProviderWrite<T>({
  liveProviderWrites,
  isSignOutBusy,
  write,
}: {
  liveProviderWrites: LiveProviderWrites;
  isSignOutBusy: () => boolean;
  write: () => Promise<T>;
}): Promise<ReservedProviderWrite<T>> {
  // No await between the ownership check and the reservation: sign-out cannot
  // start in that gap, and a later sign-out decision sees the reservation.
  if (isSignOutBusy()) return { started: false };
  liveProviderWrites.current += 1;
  try {
    return { started: true, value: await write() };
  } finally {
    liveProviderWrites.current = Math.max(0, liveProviderWrites.current - 1);
  }
}

/**
 * Publishes an account switch only while its initiating identity is still the
 * verified owner and no sign-out owns the session. The identity is captured
 * before the awaited draft persistence; re-checking both here keeps the route
 * from moving under an exit that started during those awaits.
 */
export function publishAccountSwitch({
  identityStillOwner,
  isSignOutBusy,
  publish,
}: {
  identityStillOwner: boolean;
  isSignOutBusy: () => boolean;
  publish: () => void;
}): boolean {
  if (!identityStillOwner || isSignOutBusy()) return false;
  publish();
  return true;
}

/**
 * The controller-owned state for the footer sign-out. `request` decides from
 * the latest pending work whether to wait or ask; `confirm` and `cancel` resolve
 * the ask; `notice` carries a blocked or retryable cleanup failure.
 */
export interface MailSignOutControl {
  request: () => void;
  confirm: () => void;
  cancel: () => void;
  confirmOpen: boolean;
  confirmMessage: string;
  notice: string;
  busy: boolean;
}

export interface MailSignOutExit {
  control: MailSignOutControl;
  /**
   * `true` from the moment a sign-out starts until core `signOut` settles, so
   * write entry points and account switching can refuse to start.
   */
  busyRef: { current: boolean };
}

export function useMailSignOutExit({
  readWork,
  translate,
  exit = signOut,
}: {
  readWork: () => MailPendingWorkSnapshot;
  translate: (key: string, options?: Record<string, unknown>) => string;
  exit?: () => Promise<void>;
}): MailSignOutExit {
  const [confirming, setConfirming] = useState<MailPendingWorkSnapshot | null>(
    null,
  );
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const run = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setNotice("");
    try {
      await exit();
      setConfirming(null);
    } catch (error) {
      setNotice(
        error instanceof SignOutCleanupError
          ? error.message
          : translate("mail.settingsCopy.signOutFailed", {
              defaultValue: "Sign out could not finish. Try again.",
            }),
      );
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [exit, translate]);

  const request = useCallback(() => {
    if (busyRef.current) return;
    const work = readWork();
    if (evaluateMailSignOutGate(work) === "blocked") {
      setNotice(
        translate("mail.settingsCopy.signOutWaiting", {
          defaultValue:
            "A message is still being sent or saved. Try again once it finishes.",
        }),
      );
      return;
    }
    setNotice("");
    setConfirming(work);
  }, [readWork, translate]);

  const confirm = useCallback(() => {
    if (!confirming || busyRef.current) return;
    // Re-read immediately before exit: a request that started while the dialog
    // was open must not be signed out over.
    const work = readWork();
    if (evaluateMailSignOutGate(work) === "blocked") {
      setNotice(
        translate("mail.settingsCopy.signOutWaiting", {
          defaultValue:
            "A message is still being sent or saved. Try again once it finishes.",
        }),
      );
      return;
    }
    setNotice("");
    void run();
  }, [confirming, readWork, run, translate]);

  const cancel = useCallback(() => {
    if (busyRef.current) return;
    setConfirming(null);
    setNotice("");
  }, []);

  const control = useMemo<MailSignOutControl>(
    () => ({
      request,
      confirm,
      cancel,
      confirmOpen: confirming !== null,
      confirmMessage: confirming
        ? mailSignOutConfirmationMessage(confirming)
        : "",
      notice,
      busy,
    }),
    [request, confirm, cancel, confirming, notice, busy],
  );

  return { control, busyRef };
}
