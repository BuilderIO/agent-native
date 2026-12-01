import { useT } from "@agent-native/core/client/i18n";
import { useLab } from "@agent-native/core/client/labs/use-lab";
import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/use-action";
import { SettingsGroup, SettingsRow } from "@agent-native/toolkit/app/settings";
import { useState } from "react";
import { toast } from "sonner";

import { GOOGLE_BROKER_LAB } from "../shared/labs.js";
import { Button } from "./ui/button.js";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select.js";

const destinations = [
  { appId: "mail", label: "Mail", provider: "gmail" },
  { appId: "calendar", label: "Calendar", provider: "google_calendar" },
  { appId: "brain", label: "Brain", provider: "google_drive" },
] as const;

type Account = {
  accountId: string;
  displayName: string | null;
  services: { providerId: string; state: string; label: string }[];
};

function GoogleBrokerGrantControl({
  accounts,
  appId,
  onIssued,
}: {
  accounts: Account[];
  appId: string;
  onIssued: () => void;
}) {
  const t = useT();
  const [accountId, setAccountId] = useState("");
  const issue = useActionMutation<
    { issued: boolean },
    { appId: string; accountId: string }
  >("issue-google-app-grant", {
    onSuccess: onIssued,
    onError: (error) => toast.error(error.message),
  });
  const chooseAccount = t(
    "agentChat.settingsShell.appGroup.googleBrokerAccount",
  );
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select value={accountId} onValueChange={setAccountId}>
        <SelectTrigger aria-label={chooseAccount}>
          <SelectValue placeholder={chooseAccount} />
        </SelectTrigger>
        <SelectContent>
          {accounts.map((account) => (
            <SelectItem key={account.accountId} value={account.accountId}>
              {account.displayName
                ? `${account.displayName} · ${account.accountId}`
                : account.accountId}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        variant="outline"
        disabled={
          issue.isPending ||
          !accounts.some((account) => account.accountId === accountId)
        }
        onClick={() => issue.mutate({ appId, accountId })}
      >
        {t("agentChat.settingsShell.appGroup.googleBrokerAllow")}
      </Button>
    </div>
  );
}

type Grant = {
  id: string;
  google_account_id: string;
  app_id: string;
  service: string;
};

export function GoogleBrokerSettingsGroup() {
  const t = useT();
  const enabled = useLab(GOOGLE_BROKER_LAB);
  const query = useActionQuery<{ grants: Grant[]; apps: string[] }>(
    "list-google-app-grants",
    {},
    { enabled },
  );
  const accounts = useActionQuery<{ accounts: Account[] }>(
    "list-google-accounts",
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
  const available = destinations.flatMap(({ appId, label, provider }) => {
    if (
      !query.data?.apps.includes(appId) ||
      query.data.grants.some((grant) => grant.app_id === appId)
    )
      return [];
    const eligible =
      accounts.data?.accounts.filter((account) =>
        account.services.some(
          (entry) =>
            entry.providerId === provider && entry.state === "connected",
        ),
      ) ?? [];
    const service = eligible[0]?.services.find(
      (entry) => entry.providerId === provider,
    );
    return service
      ? [{ appId, label: `${label} · ${service.label}`, accounts: eligible }]
      : [];
  });
  const failed = query.isError || accounts.isError;
  if (!enabled || (!failed && !query.data?.grants.length && !available.length))
    return null;

  return (
    <SettingsGroup
      id="google-broker"
      title={t("agentChat.settingsShell.appGroup.googleBroker")}
    >
      {failed && (
        <SettingsRow
          label={t("agentChat.googleServices.loadFailed")}
          control={
            <Button
              onClick={() =>
                void Promise.all([query.refetch(), accounts.refetch()])
              }
              variant="outline"
            >
              {t("agentChat.googleServices.retry")}
            </Button>
          }
        />
      )}
      {available.map((item) => (
        <SettingsRow
          key={item.appId}
          label={item.label}
          control={
            <GoogleBrokerGrantControl
              appId={item.appId}
              accounts={item.accounts}
              onIssued={() => void query.refetch()}
            />
          }
        />
      ))}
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
