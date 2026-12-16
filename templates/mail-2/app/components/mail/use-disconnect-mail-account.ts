import { useActionMutation } from "@agent-native/core/client/hooks";
import { useCallback, useState } from "react";
import { toast } from "sonner";

type Translator = (key: string, options?: Record<string, unknown>) => string;

// One disconnect path for both Add Accounts mounts (the workspace overlay and
// the settings region). The action deletes the caller's Gmail connection, so the
// account query invalidation that follows removes the row.
export function useDisconnectMailAccount(t: Translator) {
  const mutation = useActionMutation("disconnect-mail-account");
  const [disconnecting, setDisconnecting] = useState<string | null>(null);
  const disconnectAccount = useCallback(
    (email: string) => {
      if (disconnecting) return;
      setDisconnecting(email);
      void mutation
        .mutateAsync({ accountEmail: email })
        .catch(() => {
          toast.error(
            t("mail.accounts.disconnectFailed", {
              defaultValue: "Mail couldn’t disconnect {{account}}. Try again.",
              account: email,
            }),
          );
        })
        .finally(() => setDisconnecting(null));
    },
    [disconnecting, mutation, t],
  );
  return { disconnectAccount, disconnecting };
}
