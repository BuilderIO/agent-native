import { callAction } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { IconX } from "@tabler/icons-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import {
  mailSummaryPreferencesSchema,
  type MailSummaryPreferences,
} from "../../../shared/mail-summary-preferences";
import {
  registerKeyHandler,
  type KeyDispatchInfo,
} from "../../lib/key-dispatcher";
import { consumeThreadSummaryRequest } from "../../lib/mail-summary-request";
import { MailSummaryConsentDialog } from "./MailSummaryConsentDialog";
import { MailThreadSummaryNotification } from "./MailThreadSummaryNotification";
import { useSummaryCopyRegister } from "./summary-copy-capability";
import {
  SUMMARY_EDUCATION_LINE_BREAK_MARKER,
  SUMMARY_EDUCATION_SHORTCUT_MARKER,
  SummaryEducationContent,
} from "./summary-education-content";
import { writeThreadSummaryToClipboard } from "./thread-summary-clipboard";
import {
  createThreadSummaryController,
  type ThreadSummaryController,
  type ThreadSummaryControllerPorts,
  type ThreadSummaryIdentity,
  type ThreadSummarySnapshot,
} from "./thread-summary-controller";
import { ThreadSummary, type ThreadSummaryState } from "./ThreadSummary";

import "./mail-thread-summary.css";

/**
 * Client fallback for a missing or malformed preference payload. This mirrors
 * the server's absent-value read (both booleans `false`); it is deliberately
 * not a claim about what a *fresh* account seed contains, which is unknown.
 */
const DEFAULT_MAIL_SUMMARY_PREFERENCES: MailSummaryPreferences = {
  enabled: false,
  educationDismissed: false,
};

/** Source-derived placement of the education tooltip: right of the button. */
const EDUCATION_GAP_PX = 12;
const EDUCATION_TOP_OFFSET_PX = -4;

/**
 * The fixed, body-free preference read. It is UI-only, takes only the account
 * email, and any failure is surfaced as the fixed error state by the caller;
 * no raw provider/detail text ever reaches this component's state.
 */
async function readMailSummaryPreferences(
  accountEmail: string,
): Promise<MailSummaryPreferences> {
  const value = await callAction<unknown>(
    "get-mail-summary-preferences",
    { accountEmail },
    { method: "GET", uiOnly: true },
  );
  const parsed = mailSummaryPreferencesSchema.safeParse(value);
  return parsed.success ? parsed.data : DEFAULT_MAIL_SUMMARY_PREFERENCES;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof HTMLElement === "undefined") return false;
  if (!(target instanceof HTMLElement)) return false;
  const tagName = target.tagName.toLowerCase();
  if (tagName === "input" || tagName === "textarea" || tagName === "select") {
    return true;
  }
  return target.isContentEditable;
}

export interface MailThreadSummaryProps {
  messages?: readonly { id: string; bodyText: string }[] | undefined;
  /** Verified binding from the parent; one controller is mounted per identity. */
  identity: ThreadSummaryIdentity;
  /** Parent-owned guard, e.g. while another shortcut surface owns the keyboard. */
  keyboardBlocked?: boolean;
  /** Escape remains available to the inline reply region unless an overlay owns it. */
  escapeBlocked?: boolean;
  /** Reports the outcome of the explicit copy gesture only. */
  onCopyResult?: (success: boolean) => void;
  /** Test seam: inject the controller ports instead of the live defaults. */
  ports?: ThreadSummaryControllerPorts;
}

export function MailThreadSummary({
  messages,
  ...props
}: MailThreadSummaryProps) {
  const [source, setSource] = useState({ messages, revision: 0 });
  const previous = source.messages;
  if (
    messages !== previous &&
    (messages?.length !== previous?.length ||
      messages?.some(
        (message, i) =>
          message.id !== previous?.[i]?.id ||
          message.bodyText !== previous[i].bodyText,
      ))
  ) {
    setSource({ messages, revision: source.revision + 1 });
  }
  return <CurrentThreadSummary key={source.revision} {...props} />;
}

/**
 * React integration for the headless summary controller.
 *
 * It owns exactly one controller per identity (recreated whenever the identity
 * key/thread/account/connection changes), reads and writes account preferences
 * only through the app's UI-only actions, and renders the existing
 * `ThreadSummary` and `MailSummaryConsentDialog` surfaces. No model run starts
 * on mount: an explicit `I` or hint click reads preferences first, and a
 * not-yet-enabled account sees the consent gate before any run. No message body,
 * provider text, or persisted snapshot is held here.
 */
function CurrentThreadSummary({
  identity,
  keyboardBlocked = false,
  escapeBlocked = keyboardBlocked,
  onCopyResult,
  ports,
}: MailThreadSummaryProps) {
  const t = useT();
  const [snapshot, setSnapshot] = useState<ThreadSummarySnapshot>({
    state: "hint",
  });
  const [educationDismissed, setEducationDismissed] = useState(false);
  const [educationLocallyDismissed, setEducationLocallyDismissed] =
    useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const [consentBusy, setConsentBusy] = useState(false);
  const [metadataError, setMetadataError] = useState(false);
  const [errorNoticeDismissed, setErrorNoticeDismissed] = useState(false);
  const [educationOffset, setEducationOffset] = useState({
    left: EDUCATION_GAP_PX,
    top: EDUCATION_TOP_OFFSET_PX,
  });

  const controllerRef = useRef<ThreadSummaryController | null>(null);
  const onCopyResultRef = useRef(onCopyResult);
  const summaryCopyRegister = useSummaryCopyRegister();
  const shellRef = useRef<HTMLDivElement | null>(null);
  const collapsedControllerRef = useRef<ThreadSummaryController | null>(null);
  const flowTokenRef = useRef(0);
  const triggerPendingRef = useRef(false);
  const consentBusyRef = useRef(false);
  const autoStartRef = useRef(false);
  const autoStartForThreadRef = useRef<string | null>(null);
  const educationWriteRef = useRef(false);
  const educationDismissedRef = useRef(false);

  // A fresh controller every setup: StrictMode's replay disposes the first and
  // must never hand the disposed instance back. The four identity fields are the
  // remount key so a changed thread/account/connection tears the old one down
  // before the new one can publish.
  useLayoutEffect(() => {
    const controller = createThreadSummaryController({
      identity,
      ...(ports ? { ports } : {}),
    });
    controllerRef.current = controller;
    collapsedControllerRef.current = null;
    flowTokenRef.current += 1;
    triggerPendingRef.current = false;
    consentBusyRef.current = false;
    // A list-scope "i" asks for the summary as the conversation opens. Take the
    // request once per thread: StrictMode replays this effect for the same
    // identity, and a second consume would find nothing left and lose it.
    if (autoStartForThreadRef.current !== identity.threadId) {
      autoStartForThreadRef.current = identity.threadId;
      autoStartRef.current = consumeThreadSummaryRequest(identity.threadId);
    }
    educationWriteRef.current = false;
    educationDismissedRef.current = false;
    setEducationDismissed(false);
    setEducationLocallyDismissed(false);
    setConsentOpen(false);
    setConsentBusy(false);
    setMetadataError(false);
    setErrorNoticeDismissed(false);
    setSnapshot(controller.getSnapshot());
    const unsubscribe = controller.subscribe(() => {
      setSnapshot(controller.getSnapshot());
    });
    return () => {
      unsubscribe();
      if (controllerRef.current === controller) controllerRef.current = null;
      flowTokenRef.current += 1;
      void controller.dispose();
    };
  }, [
    identity.key,
    identity.connectionId,
    identity.accountEmail,
    identity.threadId,
    ports,
  ]);

  // First ready with active education collapses before paint; ready with
  // education already dismissed stays auto-expanded.
  useLayoutEffect(() => {
    if (snapshot.state !== "ready") return;
    const controller = controllerRef.current;
    if (!controller) return;
    if (educationDismissedRef.current) return;
    if (collapsedControllerRef.current === controller) return;
    collapsedControllerRef.current = controller;
    controller.toggle();
  }, [snapshot]);

  const showEducation =
    snapshot.state === "ready" &&
    !snapshot.expanded &&
    !educationDismissed &&
    !educationLocallyDismissed;

  // Source placement: the tooltip anchors at the summary button's right edge
  // plus 12px and its top minus 4px, re-measured on resize.
  useLayoutEffect(() => {
    if (!showEducation) return;
    const measure = () => {
      const shell = shellRef.current;
      const button = shell?.querySelector(".mail-thread-summary-button");
      if (!shell || !button) return;
      const shellRect = shell.getBoundingClientRect();
      const buttonRect = button.getBoundingClientRect();
      setEducationOffset({
        left: buttonRect.right + EDUCATION_GAP_PX - shellRect.left,
        top: buttonRect.top + EDUCATION_TOP_OFFSET_PX - shellRect.top,
      });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [showEducation]);

  const dismissEducation = useCallback(() => {
    const controller = controllerRef.current;
    const token = flowTokenRef.current;
    educationDismissedRef.current = true;
    setEducationDismissed(true);
    setEducationLocallyDismissed(true);
    if (educationWriteRef.current) return;
    educationWriteRef.current = true;
    void callAction(
      "dismiss-mail-summary-education",
      { accountEmail: identity.accountEmail },
      { method: "POST", uiOnly: true },
    ).catch(() => {
      if (
        controllerRef.current !== controller ||
        flowTokenRef.current !== token
      )
        return;
      educationWriteRef.current = false;
      educationDismissedRef.current = false;
      setEducationDismissed(false);
      setEducationLocallyDismissed(false);
    });
  }, [identity.accountEmail]);

  // Explicit trigger for both `I` and the hint click. It reads the account
  // preference first: a known-enabled account runs, a not-yet-enabled account
  // opens consent, and a stale continuation never touches the current state.
  const startFlow = useCallback(() => {
    if (consentOpen || triggerPendingRef.current) return;
    const controller = controllerRef.current;
    if (!controller) return;
    if (controller.getSnapshot().state === "loading") return;
    const token = ++flowTokenRef.current;
    triggerPendingRef.current = true;
    setMetadataError(false);
    setErrorNoticeDismissed(false);
    void (async () => {
      let preferences: MailSummaryPreferences;
      try {
        preferences = await readMailSummaryPreferences(identity.accountEmail);
      } catch {
        if (token !== flowTokenRef.current) return;
        triggerPendingRef.current = false;
        setMetadataError(true);
        return;
      }
      if (token !== flowTokenRef.current) return;
      triggerPendingRef.current = false;
      educationDismissedRef.current = preferences.educationDismissed;
      setEducationDismissed(preferences.educationDismissed);
      if (preferences.enabled) {
        void controller.request();
        return;
      }
      setConsentOpen(true);
    })();
  }, [consentOpen, identity.accountEmail]);

  // Confirm activates the account, then requests on the same controller. The
  // captured token makes a cancel that lands first win: the late activation
  // resolution cannot start a run.
  const confirmConsent = useCallback(() => {
    if (consentBusy || consentBusyRef.current) return;
    consentBusyRef.current = true;
    const controller = controllerRef.current;
    const accountEmail = identity.accountEmail;
    const token = ++flowTokenRef.current;
    setConsentBusy(true);
    void (async () => {
      try {
        await callAction(
          "activate-mail-summary",
          { accountEmail },
          { method: "POST", uiOnly: true },
        );
      } catch {
        if (token !== flowTokenRef.current) return;
        consentBusyRef.current = false;
        setConsentBusy(false);
        setConsentOpen(false);
        setMetadataError(true);
        return;
      }
      if (token !== flowTokenRef.current) return;
      consentBusyRef.current = false;
      setConsentBusy(false);
      setConsentOpen(false);
      void controller?.request();
    })();
  }, [consentBusy, identity.accountEmail]);

  const cancelConsent = useCallback(() => {
    flowTokenRef.current += 1;
    triggerPendingRef.current = false;
    consentBusyRef.current = false;
    setConsentBusy(false);
    setConsentOpen(false);
    controllerRef.current?.invalidate();
  }, []);

  const handleToggle = useCallback(() => {
    const controller = controllerRef.current;
    if (!controller) return;
    const before = controller.getSnapshot();
    if (before.state !== "ready") return;
    controller.toggle();
    const after = controller.getSnapshot();
    if (
      after.state === "ready" &&
      !before.expanded &&
      after.expanded &&
      !educationDismissedRef.current
    ) {
      dismissEducation();
    }
  }, [dismissEducation]);

  // Keep the latest callback reachable from the stable copy function without
  // re-creating (and re-registering) it on every parent render.
  useEffect(() => {
    onCopyResultRef.current = onCopyResult;
  }, [onCopyResult]);

  const copySummary = useCallback(async (): Promise<boolean> => {
    const controller = controllerRef.current;
    if (!controller) return false;
    const token = flowTokenRef.current;
    const current = controller.getSnapshot();
    if (current.state !== "ready") return false;
    const success = await writeThreadSummaryToClipboard(current.summary);
    if (
      controllerRef.current === controller &&
      flowTokenRef.current === token
    ) {
      onCopyResultRef.current?.(success);
    }
    return success;
  }, []);

  const handleCopy = useCallback(() => {
    void copySummary();
  }, [copySummary]);

  // The command palette may only offer the copy row once a run has actually
  // started (loading/error/ready). A bare `hint`, including a failed metadata
  // read, registers nothing so the row never appears before the first run.
  useLayoutEffect(() => {
    if (!summaryCopyRegister) return;
    if (snapshot.state === "hint") return;
    return summaryCopyRegister({
      scopeKey: identity.key,
      threadId: identity.threadId,
      copy: copySummary,
    });
  }, [
    summaryCopyRegister,
    snapshot.state,
    identity.key,
    identity.threadId,
    copySummary,
  ]);

  const handleRetry = useCallback(() => {
    setMetadataError(false);
    startFlow();
  }, [startFlow]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent, info: KeyDispatchInfo) => {
      if (info.overlayOpen) return;
      if (event.key === "Escape" ? escapeBlocked : keyboardBlocked) return;
      if (event.defaultPrevented || event.repeat || event.isComposing) return;
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) {
        return;
      }
      if (
        event.target instanceof Element &&
        event.target.closest(
          '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]',
        )
      )
        return;
      if (consentOpen) return;
      const controller = controllerRef.current;
      if (!controller) return;
      const current = controller.getSnapshot();
      if (event.key === "Escape") {
        if (
          isEditableTarget(event.target) &&
          event.target instanceof Element &&
          !event.target.closest(".mail-thread-pane")
        )
          return;
        if (current.state === "ready" && current.expanded) {
          event.preventDefault();
          handleToggle();
        }
        return;
      }
      if (event.key.toLowerCase() !== "i") return;
      if (isEditableTarget(event.target)) return;
      if (current.state === "loading") return;
      event.preventDefault();
      if (current.state === "ready") {
        handleToggle();
        return;
      }
      startFlow();
    };
    return registerKeyHandler(onKeyDown, { editable: true });
  }, [keyboardBlocked, escapeBlocked, consentOpen, handleToggle, startFlow]);

  // Run the summary once for a thread opened with the list-scope "i". While the
  // thread owns a blocked keyboard (an overlay is open) the request is kept and
  // retried when it frees up, so a mid-open overlay cannot swallow it.
  useEffect(() => {
    if (!autoStartRef.current || keyboardBlocked) return;
    const controller = controllerRef.current;
    if (!controller) return;
    if (controller.getSnapshot().state === "hint") {
      autoStartRef.current = false;
      startFlow();
    }
  }, [keyboardBlocked, startFlow]);

  const showError =
    (snapshot.state === "error" || metadataError) && !errorNoticeDismissed;
  const summaryState: ThreadSummaryState =
    snapshot.state === "ready"
      ? {
          state: "ready",
          summary: snapshot.summary,
          preview: snapshot.preview,
          expanded: snapshot.expanded,
        }
      : snapshot.state === "loading"
        ? { state: "loading" }
        : { state: "hint" };

  return (
    <div className="mail-thread-summary-shell" ref={shellRef}>
      {showError ? (
        <>
          <ThreadSummary
            state="hint"
            onRequest={startFlow}
            onToggle={handleToggle}
            onCopy={handleCopy}
          />
          <MailThreadSummaryNotification
            host={
              shellRef.current?.closest<HTMLElement>(".mail-workspace") ?? null
            }
            message={t("mail.thread.summaryStatus.failed")}
            retryLabel={t("mail.thread.summaryStatus.retry")}
            onRetry={handleRetry}
            onDismiss={() => setErrorNoticeDismissed(true)}
          />
        </>
      ) : (
        <ThreadSummary
          {...summaryState}
          onRequest={startFlow}
          onToggle={handleToggle}
          onCopy={handleCopy}
        />
      )}
      {showEducation ? (
        <div
          className="mail-thread-summary-education"
          role="tooltip"
          style={{
            left: `${educationOffset.left}px`,
            top: `${educationOffset.top}px`,
          }}
        >
          <div className="mail-thread-summary-education-header">
            <span className="mail-thread-summary-education-title">
              {t("mail.thread.summaryEducation.title")}
            </span>
            <button
              type="button"
              className="mail-thread-summary-education-dismiss"
              aria-label={t("mail.thread.summaryEducation.dismiss")}
              onClick={dismissEducation}
            >
              <IconX aria-hidden="true" strokeWidth={1.5} />
            </button>
          </div>
          <div className="mail-thread-summary-education-content">
            <SummaryEducationContent
              formatted={t(
                "mail.thread.summaryEducation.instructionFormatted",
                {
                  shortcut: SUMMARY_EDUCATION_SHORTCUT_MARKER,
                  lineBreak: SUMMARY_EDUCATION_LINE_BREAK_MARKER,
                },
              )}
            />
          </div>
        </div>
      ) : null}
      <MailSummaryConsentDialog
        open={consentOpen}
        busy={consentBusy}
        onCancel={cancelConsent}
        onConfirm={confirmConsent}
      />
    </div>
  );
}
