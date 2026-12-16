import { useFormatters, useT } from "@agent-native/core/client/i18n";
import { useEffect, useRef, useState } from "react";

import type { MailSyncMessage } from "./mail-sync-status";

import "./mail-loading.css";

const LARGE_COUNT_THRESHOLD = 9_999;

export function MailSyncStatus({
  message,
  leaving,
}: {
  message: MailSyncMessage | null;
  leaving: boolean;
}) {
  const t = useT();
  const { formatNumber } = useFormatters();
  const [entering, setEntering] = useState(false);
  const messageKind = message?.kind ?? null;
  const previousKind = useRef(messageKind);
  useEffect(() => {
    if (previousKind.current === messageKind) return;
    previousKind.current = messageKind;
    if (!messageKind) return;
    setEntering(true);
    const frame = requestAnimationFrame(() => setEntering(false));
    return () => cancelAnimationFrame(frame);
  }, [messageKind]);

  let content: React.ReactNode = null;
  if (message) {
    switch (message.kind) {
      case "backgroundPaused":
        content = t("mail.status.backgroundPaused");
        break;
      case "sending":
        content = t("mail.status.sending", {
          current: formatNumber(message.current),
          total: formatNumber(message.total),
        });
        break;
      case "uploading":
        content = t("mail.status.uploading", {
          current: formatNumber(message.current),
          total: formatNumber(message.total),
        });
        break;
      case "emailsToSend":
        content = t("mail.status.emailsToSend", {
          count: formatNumber(message.count),
        });
        break;
      case "changesToUpload":
        content = t("mail.status.changesToUpload", {
          count: formatNumber(message.count),
        });
        break;
      case "updating": {
        const block =
          message.total > LARGE_COUNT_THRESHOLD
            ? "mail-sync-status-block"
            : undefined;
        content = (
          <>
            <span className={block}>{t("mail.status.updating")}</span>{" "}
            <span className={block}>
              {t("mail.status.updatingCounts", {
                loaded: formatNumber(message.loaded),
                total: formatNumber(message.total),
              })}
            </span>
          </>
        );
        break;
      }
      case "updatingUncounted":
        content = t("mail.status.updatingUncounted");
        break;
      case "connecting":
        content = t("mail.status.connecting");
        break;
    }
  }

  return (
    <div
      className="mail-sync-status mail-loading-scope"
      data-collapsed={!message}
      data-mail-sync-status={message?.kind ?? "idle"}
      role="status"
      aria-live="polite"
    >
      {message ? (
        <span
          className="mail-sync-status-message"
          data-leaving={leaving}
          data-entering={entering}
        >
          {content}
        </span>
      ) : null}
    </div>
  );
}
