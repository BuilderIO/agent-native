import { useCallback, useEffect, useRef } from "react";

/**
 * The manager pane and its lock are UI-local browser preferences, so they live
 * in localStorage next to the other calendar recents rather than in SQL.
 */
const STORAGE_PREFIX = "calendar-2:scheduling-pane";

export interface SchedulingPaneSnapshot {
  open: boolean;
  pinned: boolean;
}

export interface SchedulingPanePersistenceOptions {
  /** Signed-in email that owns the stored preference; null before sign-in. */
  ownerEmail: string | null;
  authenticated: boolean;
  /** False while the session or view settings are still loading. */
  sessionReady: boolean;
  managerOpen: boolean;
  pinned: boolean;
  setPinned: (pinned: boolean) => void;
  /** False when the current route already carries an explicit intent. */
  restoreAllowed: boolean;
  /** Router key for the current location; a newer route cancels a restore. */
  routeKey: string;
  requestOpen: () => void;
  closePane: () => void;
}

export interface SchedulingPanePersistence {
  requestClose: () => void;
}

const CLOSED: SchedulingPaneSnapshot = { open: false, pinned: false };

function storageKey(owner: string): string {
  return `${STORAGE_PREFIX}:${owner}`;
}

function normalize(snapshot: SchedulingPaneSnapshot): SchedulingPaneSnapshot {
  // A closed pane has no lock; storing one would reopen it on the next load.
  return snapshot.open
    ? { open: true, pinned: snapshot.pinned }
    : { open: false, pinned: false };
}

function serialize(snapshot: SchedulingPaneSnapshot): string {
  return JSON.stringify(normalize(snapshot));
}

function readStoredPane(owner: string): SchedulingPaneSnapshot | null {
  if (typeof window === "undefined") return null;
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(storageKey(owner));
  } catch {
    console.warn("Scheduling pane preferences are unavailable.");
    return null;
  }
  if (raw === null) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    const record = parsed as { open?: unknown; pinned?: unknown };
    if (
      typeof record.open !== "boolean" ||
      typeof record.pinned !== "boolean"
    ) {
      return null;
    }
    return normalize({ open: record.open, pinned: record.pinned });
  } catch {
    console.warn(
      "Scheduling pane preferences were unreadable and were ignored.",
    );
    return null;
  }
}

function writeStoredPane(owner: string, snapshot: SchedulingPaneSnapshot) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey(owner), serialize(snapshot));
  } catch {
    console.warn("Scheduling pane preferences could not be saved.");
  }
}

/**
 * Restores the manager pane/lock once per owner on a plain calendar route and
 * mirrors later changes back to storage. The caller owns the actual state and
 * route, so every callback is read through a ref: `updateUrl` is recreated on
 * each render and must not restart the restore or persistence effects.
 */
export function useSchedulingPanePersistence(
  options: SchedulingPanePersistenceOptions,
): SchedulingPanePersistence {
  const {
    ownerEmail,
    authenticated,
    sessionReady,
    managerOpen,
    pinned,
    setPinned,
    restoreAllowed,
    routeKey,
    requestOpen,
    closePane,
  } = options;

  const ownerRef = useRef(ownerEmail);
  ownerRef.current = ownerEmail;
  const authenticatedRef = useRef(authenticated);
  authenticatedRef.current = authenticated;
  const sessionReadyRef = useRef(sessionReady);
  sessionReadyRef.current = sessionReady;
  const managerOpenRef = useRef(managerOpen);
  managerOpenRef.current = managerOpen;
  const pinnedRef = useRef(pinned);
  pinnedRef.current = pinned;
  const setPinnedRef = useRef(setPinned);
  setPinnedRef.current = setPinned;
  const restoreAllowedRef = useRef(restoreAllowed);
  restoreAllowedRef.current = restoreAllowed;
  const routeKeyRef = useRef(routeKey);
  routeKeyRef.current = routeKey;
  const requestOpenRef = useRef(requestOpen);
  requestOpenRef.current = requestOpen;
  const closePaneRef = useRef(closePane);
  closePaneRef.current = closePane;

  const hydratedOwnerRef = useRef<string | null>(null);
  // Set while a new owner's lock reset is still rendering, so the persist
  // effect cannot copy the previous owner's lock into the new owner's storage.
  const adoptingLockOwnerRef = useRef<string | null>(null);
  const pendingRestoreRef = useRef<{
    owner: string;
    priorPinned: boolean;
    routeKey: string;
  } | null>(null);
  const baselineRef = useRef<{ owner: string; serialized: string } | null>(
    null,
  );
  // Set by an explicit close until its route lands, so the still-mounted pane
  // cannot write itself back as open before the route catches up.
  const closeRequestedRef = useRef<string | null>(null);
  const cancelledRestoreRef = useRef<{
    owner: string;
    pinned: boolean;
    adopted: boolean;
  } | null>(null);

  // Adopt the stored preference once the authenticated owner is known. While a
  // restore is pending nothing is written, so the loading/default render cannot
  // overwrite the stored open pane before the route catches up.
  useEffect(() => {
    if (!sessionReady || !authenticated || !ownerEmail) return;
    if (hydratedOwnerRef.current === ownerEmail) return;
    const previousOwner = hydratedOwnerRef.current;
    const ownerChanged = previousOwner !== null && previousOwner !== ownerEmail;
    hydratedOwnerRef.current = ownerEmail;
    if (ownerChanged) {
      // A pending restore, an in-flight close, and the baseline all belong to
      // the previous owner; none of them may leak into the new owner's state.
      pendingRestoreRef.current = null;
      closeRequestedRef.current = null;
      cancelledRestoreRef.current = null;
      baselineRef.current = null;
    }
    const stored = readStoredPane(ownerEmail);
    if (stored?.open && restoreAllowedRef.current) {
      pendingRestoreRef.current = {
        owner: ownerEmail,
        priorPinned: ownerChanged ? false : pinnedRef.current,
        routeKey: routeKeyRef.current,
      };
      baselineRef.current = {
        owner: ownerEmail,
        serialized: serialize(stored),
      };
      setPinnedRef.current(stored.pinned);
      requestOpenRef.current();
      return;
    }
    // Adopt a lock for this owner instead of inheriting whatever the previous
    // owner left set; the pane route can still be open for a new account.
    const adoptedPinned = ownerChanged ? false : pinnedRef.current;
    if (ownerChanged && pinnedRef.current) {
      adoptingLockOwnerRef.current = ownerEmail;
      setPinnedRef.current(false);
    }
    // Register the current state as the baseline instead of rewriting storage:
    // a route that already carries an intent is not the stored preference.
    baselineRef.current = {
      owner: ownerEmail,
      serialized: serialize({
        open: managerOpenRef.current,
        pinned: managerOpenRef.current && adoptedPinned,
      }),
    };
  }, [sessionReady, authenticated, ownerEmail]);

  // A pending restore only survives until its own pane opens. A newer route
  // that carries an intent, a plain route change, an explicit close, or an
  // owner switch cancels it and puts the lock back to what it was before
  // hydration touched it.
  useEffect(() => {
    if (!sessionReady || !authenticated || !ownerEmail) return;
    const pending = pendingRestoreRef.current;
    if (!pending) return;
    if (pending.owner === ownerEmail && managerOpen && restoreAllowed) {
      pendingRestoreRef.current = null;
      return;
    }
    if (
      pending.owner === ownerEmail &&
      restoreAllowed &&
      pending.routeKey === routeKey
    ) {
      return;
    }
    pendingRestoreRef.current = null;
    if (pending.owner === ownerEmail) {
      cancelledRestoreRef.current = {
        owner: ownerEmail,
        pinned: pending.priorPinned,
        adopted: false,
      };
      baselineRef.current = {
        owner: pending.owner,
        serialized: serialize(CLOSED),
      };
      setPinnedRef.current(pending.priorPinned);
    }
  }, [
    sessionReady,
    authenticated,
    ownerEmail,
    managerOpen,
    restoreAllowed,
    routeKey,
  ]);

  // Closing the pane through any route clears the lock, matching the explicit
  // close path below.
  useEffect(() => {
    if (!sessionReady || !authenticated || !ownerEmail) return;
    if (pendingRestoreRef.current) return;
    if (managerOpen || !pinned) return;
    setPinnedRef.current(false);
  }, [sessionReady, authenticated, ownerEmail, managerOpen, pinned]);

  // Persist only real changes. The baseline is seeded during hydration, so the
  // initial closed render and the restored state never reach storage.
  useEffect(() => {
    if (!sessionReady || !authenticated || !ownerEmail) return;
    if (pendingRestoreRef.current) return;
    if (adoptingLockOwnerRef.current === ownerEmail) {
      if (pinned) return;
      adoptingLockOwnerRef.current = null;
    }
    if (closeRequestedRef.current === ownerEmail) {
      if (managerOpen) return;
      closeRequestedRef.current = null;
    }
    const snapshot = normalize({
      open: managerOpen,
      pinned: managerOpen && pinned,
    });
    const serialized = serialize(snapshot);
    const cancelled = cancelledRestoreRef.current;
    if (cancelled?.owner === ownerEmail) {
      // Rollback can change both the lock and the derived pane visibility.
      // Those intermediate renders are not a new preference to persist.
      if (!cancelled.adopted && pinned !== cancelled.pinned) return;
      cancelled.adopted = true;
      if (pinned === cancelled.pinned) {
        baselineRef.current = { owner: ownerEmail, serialized };
        if (!managerOpen) cancelledRestoreRef.current = null;
        return;
      }
      // A later explicit lock change is a new intent and may be persisted.
      cancelledRestoreRef.current = null;
    }
    const baseline = baselineRef.current;
    if (
      baseline &&
      baseline.owner === ownerEmail &&
      baseline.serialized === serialized
    ) {
      return;
    }
    baselineRef.current = { owner: ownerEmail, serialized };
    writeStoredPane(ownerEmail, snapshot);
  }, [sessionReady, authenticated, ownerEmail, managerOpen, pinned]);

  // The sidebar's close button is an explicit intent: it must beat a restore
  // whose route has not landed yet, and it clears the lock immediately. The
  // callback is owned by the render that created it, so a stale reference held
  // across an owner switch or a lost session cannot close the new owner's pane.
  const requestClose = useCallback(() => {
    if (!ownerEmail) return;
    if (!authenticatedRef.current || !sessionReadyRef.current) return;
    if (ownerRef.current !== ownerEmail) return;
    adoptingLockOwnerRef.current = null;
    cancelledRestoreRef.current = null;
    pendingRestoreRef.current = null;
    setPinnedRef.current(false);
    closeRequestedRef.current = ownerEmail;
    baselineRef.current = {
      owner: ownerEmail,
      serialized: serialize(CLOSED),
    };
    writeStoredPane(ownerEmail, CLOSED);
    closePaneRef.current();
  }, [ownerEmail]);

  return { requestClose };
}
