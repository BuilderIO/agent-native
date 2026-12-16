// The "clearing toast" shown after a thread is marked Done. Dismissal is stored under a dedicated
// local key rather than in MailSettings, so settings stay unchanged. The key is origin-wide, not
// per-account: a dismissal in one mailbox suppresses the discovery toast in every mailbox signed in
// on this origin.
export const MARK_DONE_DISCOVERY_STORAGE_KEY = "mail-2.clearing-toasts.v1";

// The titled discovery toast is an experiment treatment, not the default: everyone else gets the
// plain "Marked as Done." toast. The cohort is carried in local storage ("test" is the treatment).
export const ENHANCED_CLEARING_STORAGE_KEY = "mail-2.enhanced-clearing";

export function hasEnhancedClearingTreatment(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return (
      window.localStorage.getItem(ENHANCED_CLEARING_STORAGE_KEY) === "test"
    );
    // coercion-ok: blocked storage means no cohort, which is the default (plain toast) audience
  } catch {
    return false;
  }
}

const MARK_DONE_TOAST_ID = "markDone";

function readDismissed(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(MARK_DONE_DISCOVERY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { dismissed?: unknown };
    if (!Array.isArray(parsed.dismissed)) return [];
    return parsed.dismissed.filter(
      (value): value is string => typeof value === "string",
    );
  } catch {
    return [];
  }
}

export function hasDismissedMarkDoneDiscovery(): boolean {
  return readDismissed().includes(MARK_DONE_TOAST_ID);
}

export function dismissMarkDoneDiscovery(): void {
  if (typeof window === "undefined") return;
  try {
    const dismissed = readDismissed();
    if (dismissed.includes(MARK_DONE_TOAST_ID)) return;
    window.localStorage.setItem(
      MARK_DONE_DISCOVERY_STORAGE_KEY,
      JSON.stringify({ dismissed: [...dismissed, MARK_DONE_TOAST_ID] }),
    );
  } catch {
    // A blocked or full store only costs us the one-time discovery toast.
  }
}

export type MarkDoneNotice = {
  titleKey: string | null;
  messageKey: string;
};

/**
 * Maps a mark-done / mark-not-done toggle to the notification to show: a one-time titled discovery
 * toast with the Done-folder shortcut (enhanced cohort only), the plain success toast afterwards, and the no-op toast when
 * nothing changed.
 *
 * `restoreTarget` is the undo offer's target (what Undo would restore), so a thread that was just
 * marked Done has `restoreTarget === false`.
 */
export function markDoneNotice({
  restoreTarget,
  alreadyDone,
  discoveryDismissed,
  enhancedTreatment,
}: {
  restoreTarget: boolean;
  alreadyDone: boolean;
  discoveryDismissed: boolean;
  enhancedTreatment: boolean;
}): MarkDoneNotice {
  const done = !restoreTarget;
  if (alreadyDone) {
    return {
      titleKey: null,
      messageKey: done
        ? "mail.thread.alreadyMarkedDone"
        : "mail.thread.alreadyMarkedNotDone",
    };
  }
  if (done && enhancedTreatment && !discoveryDismissed) {
    return {
      titleKey: "mail.thread.markDoneDiscoveryTitle",
      messageKey: "mail.thread.markDoneDiscoveryBody",
    };
  }
  return {
    titleKey: null,
    messageKey: done ? "mail.thread.markedDone" : "mail.thread.markedNotDone",
  };
}
