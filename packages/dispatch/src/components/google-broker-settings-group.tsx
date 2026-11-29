import { useT } from "@agent-native/core/client/i18n";
import { useLab } from "@agent-native/core/client/labs/use-lab";
import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/use-action";
import { SettingsGroup, SettingsRow } from "@agent-native/toolkit/app/settings";
import { toast } from "sonner";

import { GOOGLE_BROKER_LAB } from "../shared/labs.js";
import { Button } from "./ui/button.js";

type Grant = {
  id: string;
  google_account_id: string;
  app_id: string;
  service: string;
};

export function GoogleBrokerSettingsGroup() {
  const t = useT();
  const enabled = useLab(GOOGLE_BROKER_LAB);
  const query = useActionQuery<{ grants: Grant[] }>(
    "list-google-app-grants",
    {},
    { enabled },
  );
  const revoke = useActionMutation<{ revoked: boolean }, { id: string }>(
    "revoke-google-app-grant",
    {
      onSuccess: () => void query.refetch(),
      onError: (error) => toast.error(error.message),
    },
  );
  if (!enabled || (!query.isError && !query.data?.grants.length)) return null;

  return (
    <SettingsGroup
      id="google-broker"
      title={t("agentChat.settingsShell.appGroup.googleBroker")}
    >
      {query.isError && (
        <SettingsRow
          label={t("agentChat.googleServices.loadFailed")}
          control={
            <Button onClick={() => void query.refetch()} variant="outline">
              {t("agentChat.googleServices.retry")}
            </Button>
          }
        />
      )}
      {query.data?.grants.map((grant) => (
        <SettingsRow
          key={grant.id}
          label={`${grant.app_id} · ${grant.service}`}
          description={grant.google_account_id}
          control={
            <Button
              variant="outline"
              disabled={revoke.isPending}
              onClick={() => revoke.mutate({ id: grant.id })}
            >
              {t("agentChat.settingsShell.appGroup.googleBrokerRevoke")}
            </Button>
          }
        />
      ))}
    </SettingsGroup>
  );
}
