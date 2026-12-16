import { useT } from "@agent-native/core/client/i18n";
import { useEffect, useState } from "react";

import { MailCircularLoader } from "./mail-loading";

export function MailComposeRecoveryPlaceholder({
  inline = false,
}: {
  inline?: boolean;
}) {
  const t = useT();
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!inline) return;
    const timer = window.setTimeout(() => setShow(true), 200);
    return () => window.clearTimeout(timer);
  }, [inline]);
  if (inline && !show) return null;
  return (
    <div
      role="progressbar"
      aria-label={t("mail.compose.title")}
      aria-busy="true"
      className="flex min-h-0 min-w-0 flex-1 items-center justify-center"
    >
      <MailCircularLoader size="small" />
    </div>
  );
}

export function showsComposeRecoveryPlaceholder({
  composeOpen,
  locationChanged,
  recoveryReady,
  storageFailed,
  recoveryUnavailable,
}: {
  composeOpen: boolean;
  locationChanged: boolean;
  recoveryReady: boolean;
  storageFailed: boolean;
  recoveryUnavailable: boolean;
}) {
  return (
    composeOpen &&
    locationChanged &&
    !recoveryReady &&
    !storageFailed &&
    !recoveryUnavailable
  );
}
