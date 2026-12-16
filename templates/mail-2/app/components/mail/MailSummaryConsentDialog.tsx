import { useT } from "@agent-native/core/client/i18n";
import { IconCheck } from "@tabler/icons-react";
import { useEffect, useId, useRef } from "react";

import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";

import "./mail-summary-consent.css";

/**
 * Consent gate for the mail summary action.
 *
 * This is the legacy two-action consent surface: a title, a short body and a
 * confirm/cancel pair with no close affordance. The host owns eligibility, the
 * variant choice and the consent state; this component only renders and reports
 * an explicit confirm or cancel. Display text comes from the shared locale catalog.
 */

/** English reference copy used by semantic component checks. */
export const MAIL_SUMMARY_CONSENT_COPY = {
  title: "Mail AI",
  bodyPrimary:
    "Create a summary of the conversation you choose using your configured AI provider.",
  bodySecondary: "Only the selected conversation is included in this request.",
  confirm: "Let's go!",
  cancel: "No thanks",
  learnMore: "Learn more \u00bb",
} as const;

/**
 * A destination is only trusted when it parses as an absolute HTTPS URL. This
 * keeps a missing or malformed policy link from rendering inert markup.
 */
export function isSecureExternalUrl(
  value: string | undefined,
): value is string {
  if (!value) return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

export function MailSummaryConsentDialog({
  open,
  busy = false,
  onConfirm,
  onCancel,
  privacyUrl,
}: {
  open: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  privacyUrl?: string;
}) {
  const t = useT();
  const bodyId = useId();
  const confirmButtonRef = useRef<HTMLButtonElement>(null);
  const confirmedRef = useRef(false);
  const wasBusyRef = useRef(busy);
  const securePrivacyUrl = isSecureExternalUrl(privacyUrl)
    ? privacyUrl
    : undefined;

  useEffect(() => {
    if (!open || (wasBusyRef.current && !busy)) {
      confirmedRef.current = false;
    }
    wasBusyRef.current = busy;
  }, [open, busy]);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        // Escape and backdrop dismissal resolve to a cancel. Confirm is never
        // reached from this path, and cancel stays available while busy.
        if (!nextOpen) onCancel();
      }}
    >
      <DialogContent
        aria-describedby={bodyId}
        className="mail-summary-consent"
        hideClose
        onOpenAutoFocus={(event) => {
          if (!busy && confirmButtonRef.current) {
            event.preventDefault();
            confirmButtonRef.current.focus();
          }
        }}
      >
        <DialogTitle className="mail-summary-consent__title">
          {t("mail.thread.summaryConsent.title")}
        </DialogTitle>
        <div className="mail-summary-consent__text" id={bodyId}>
          <p>{t("mail.thread.summaryConsent.bodyPrimary")}</p>
          <p>{t("mail.thread.summaryConsent.bodySecondary")}</p>
          {securePrivacyUrl ? (
            <p>
              <a
                className="mail-summary-consent__link"
                href={securePrivacyUrl}
                rel="noopener noreferrer"
                target="_blank"
              >
                {t("mail.thread.summaryConsent.learnMore")}
              </a>
            </p>
          ) : null}
        </div>
        <div className="mail-summary-consent__actions">
          <button
            ref={confirmButtonRef}
            aria-busy={busy || undefined}
            className="mail-summary-consent__action mail-summary-consent__action--primary"
            data-mail-summary-consent="confirm"
            disabled={busy}
            onClick={() => {
              // The disabled attribute already blocks the click; the guard
              // keeps a busy confirm idempotent if a stray event slips past.
              if (busy || confirmedRef.current) return;
              confirmedRef.current = true;
              onConfirm();
            }}
            type="button"
          >
            {t("mail.thread.summaryConsent.confirm")}
            <IconCheck
              aria-hidden="true"
              className="mail-summary-consent__icon"
            />
          </button>
          <button
            className="mail-summary-consent__action mail-summary-consent__action--secondary"
            data-mail-summary-consent="cancel"
            onClick={onCancel}
            type="button"
          >
            {t("mail.thread.summaryConsent.cancel")}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
