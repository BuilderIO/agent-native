import type { MailComposeMode } from "./use-workspace-compose-navigation";

export function composeContentReady({
  composeMode,
  recoveryReady,
  recoveryPending,
  storageFailed,
  recoveryUnavailable,
}: {
  composeMode: MailComposeMode;
  recoveryReady: boolean;
  recoveryPending: boolean;
  storageFailed: boolean;
  recoveryUnavailable: boolean;
}) {
  return (
    (composeMode === "new" && !recoveryPending) ||
    recoveryReady ||
    storageFailed ||
    recoveryUnavailable
  );
}
