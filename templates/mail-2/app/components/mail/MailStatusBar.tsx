import { useT } from "@agent-native/core/client/i18n";

import { useMailHouseRoot } from "../../house/mail-house";
import { mailStatusBarKind, type MailStatusBarKind } from "./mail-status-bar";

import "./mail-loading.css";

const TITLE = {
  offline: "mail.status.offlineTitle",
  provider: "mail.status.offlineTitle",
  "gmail-disabled": "mail.status.providerErrorTitle",
  "rate-limit": "mail.status.noteTitle",
  "writes-throttled": "mail.status.noteTitle",
  "writes-paused": "mail.inbox.providerPausedTitle",
} as const satisfies Record<MailStatusBarKind, string>;

const DESCRIPTION = {
  offline: "mail.status.offlineDescription",
  provider: "mail.status.providerOfflineDescription",
  "gmail-disabled": "mail.status.gmailDisabledDescription",
  "rate-limit": "mail.status.rateLimitDescription",
  "writes-throttled": "mail.status.rateLimitDescription",
  "writes-paused": "mail.status.writesPausedDescription",
} as const satisfies Record<MailStatusBarKind, string>;

const NEXT_STEP = {
  offline: "mail.status.offlineNextStep",
  provider: "mail.status.providerOfflineNextStep",
  "gmail-disabled": "mail.status.gmailDisabledNextStep",
  "rate-limit": "mail.status.providerOfflineNextStep",
  "writes-throttled": "mail.status.heldChangesNextStep",
  "writes-paused": "mail.status.heldChangesPausedNextStep",
} as const satisfies Record<MailStatusBarKind, string>;

export function MailStatusBar({
  online,
  providerUnreachable,
  accountDisabled,
  syncErrorCode,
  syncErrorSource,
  writeHeldCode,
}: {
  online: boolean;
  providerUnreachable: boolean;
  accountDisabled?: boolean | undefined;
  syncErrorCode?: string | undefined;
  syncErrorSource?: string | undefined;
  writeHeldCode?: "gmail_rate_limited" | "gmail_paused" | null;
}) {
  const t = useT();
  const houseRoot = useMailHouseRoot("status");
  const kind = mailStatusBarKind({
    online,
    providerUnreachable,
    ...(accountDisabled ? { accountDisabled } : {}),
    ...(syncErrorCode !== undefined ? { syncErrorCode } : {}),
    ...(syncErrorSource !== undefined ? { syncErrorSource } : {}),
    writeHeldCode: writeHeldCode ?? null,
  });
  if (!kind) return null;
  return (
    <div
      {...houseRoot}
      role="status"
      className="mail-status-bar mail-loading-scope"
      data-mail-status-bar={kind}
      {...(kind === "gmail-disabled" ? { "data-fatal": "true" } : {})}
    >
      <span className="mail-status-bar-title">{t(TITLE[kind])}</span>
      <span className="mail-status-bar-description">
        {t(DESCRIPTION[kind])}{" "}
        {kind === "gmail-disabled" ? (
          <a href="https://mail.google.com" target="_blank" rel="noreferrer">
            {t(NEXT_STEP[kind])}
          </a>
        ) : kind === "rate-limit" ? (
          <>
            {t(NEXT_STEP[kind])}{" "}
            <a
              href="https://support.google.com/a/answer/166852"
              target="_blank"
              rel="noreferrer"
            >
              {t("mail.status.moreInfo")}
            </a>
          </>
        ) : (
          t(NEXT_STEP[kind])
        )}
      </span>
    </div>
  );
}
