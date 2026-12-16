import { lazy, Suspense, useRef, useState } from "react";

import type { MailConnectionState } from "../../../shared/mail-connection-state.js";
import type {
  MailSplitConfiguration,
  MailSplitSettings,
} from "../../../shared/mail-local-types.js";
import {
  actionErrorMessage,
  useActionMutation,
  useActionQuery,
} from "../../lib/mail-action-hooks";
import { MailConnectGmailPrompt } from "../mail/MailConnectGmailPrompt";
import { Skeleton } from "../ui/skeleton";

function SplitSettingsPageSkeleton() {
  return (
    <div role="status" className="space-y-3">
      <Skeleton className="h-5 w-40" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
      <span className="sr-only">Loading split settings…</span>
    </div>
  );
}

// Split settings open rarely; keeping the editor off first paint holds mail-2
// under its client graph budget (the workspace controller loads it lazily too).
const MailSplitSettingsEditor = lazy(() =>
  import("../mail/MailSplitSettingsEditor").then((module) => ({
    default: module.MailSplitSettingsEditor,
  })),
);

/**
 * Settings → Split Inbox.
 *
 * The settings page used to render a generic local-storage "Custom inboxes"
 * list (`splitInboxNames`) that had no connection to the split configuration
 * the inbox actually runs on, so the served page showed an empty list beside a
 * mailbox with real splits (sprint-mail-2#543). This mounts the same
 * MailSplitSettingsEditor the workspace's split dialog uses, reading and
 * writing the real account-scoped split configuration through
 * get-mail-split-config / update-mail-split-config.
 */
export function MailSplitSettingsPage() {
  const connectionQuery = useActionQuery("get-mail-connection-state", {}, {});
  const accounts =
    (connectionQuery.data as MailConnectionState | undefined)?.accounts.filter(
      (account) => account.status === "connected",
    ) ?? [];
  const [selectedAccountEmail, setSelectedAccountEmail] = useState("");
  const accountEmail =
    (selectedAccountEmail &&
    accounts.some((account) => account.accountEmail === selectedAccountEmail)
      ? selectedAccountEmail
      : accounts[0]?.accountEmail) ?? "";
  const accountEmailRef = useRef(accountEmail);
  accountEmailRef.current = accountEmail;
  const configurationQuery = useActionQuery(
    "get-mail-split-config",
    { accountEmail, allLabels: true },
    {
      enabled: Boolean(accountEmail),
      queryKeyScope: ["mail-split-config", accountEmail],
    },
  );
  const updateMutation = useActionMutation("update-mail-split-config", {
    method: "PUT",
  });
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedConfiguration, setSavedConfiguration] =
    useState<MailSplitConfiguration | null>(null);

  const queryConfiguration = configurationQuery.data as
    | MailSplitConfiguration
    | undefined;
  const configuration =
    savedConfiguration &&
    savedConfiguration.accountEmail === accountEmail &&
    (!queryConfiguration ||
      savedConfiguration.settings.revision >=
        queryConfiguration.settings.revision)
      ? savedConfiguration
      : queryConfiguration;

  if (connectionQuery.isLoading) {
    return <SplitSettingsPageSkeleton />;
  }
  if (connectionQuery.isError) {
    return (
      <div className="space-y-2">
        <p role="alert" className="text-sm text-destructive">
          {actionErrorMessage(connectionQuery.error) ||
            "Split settings couldn't be loaded."}
        </p>
        <button
          type="button"
          className="text-sm text-primary underline"
          onClick={() => void connectionQuery.refetch()}
        >
          Try again
        </button>
      </div>
    );
  }
  if (!accounts.length) {
    return <MailConnectGmailPrompt />;
  }
  const accountSwitcher =
    accounts.length > 1 ? (
      <label className="grid max-w-xs gap-1 text-sm">
        <span className="text-muted-foreground">Account</span>
        <select
          className="rounded-sm border border-border bg-background px-2 py-1"
          value={accountEmail}
          onChange={(event) => {
            setSelectedAccountEmail(event.currentTarget.value);
            setSaveError(null);
          }}
        >
          {accounts.map((account) => (
            <option key={account.accountEmail} value={account.accountEmail}>
              {account.accountEmail}
            </option>
          ))}
        </select>
      </label>
    ) : null;

  if (configurationQuery.isError) {
    return (
      <div className="space-y-3">
        {accountSwitcher}
        <div className="space-y-2">
          <p role="alert" className="text-sm text-destructive">
            {actionErrorMessage(configurationQuery.error) ||
              "Split settings couldn't be loaded."}
          </p>
          <button
            type="button"
            className="text-sm text-primary underline"
            onClick={() => void configurationQuery.refetch()}
          >
            Try again
          </button>
        </div>
      </div>
    );
  }
  if (!configuration) {
    return (
      <div className="space-y-3">
        {accountSwitcher}
        <SplitSettingsPageSkeleton />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {accountSwitcher}
      {saveError ? (
        <p role="alert" className="text-sm text-destructive">
          {saveError}
        </p>
      ) : null}
      <Suspense fallback={<SplitSettingsPageSkeleton />}>
        <MailSplitSettingsEditor
          allowOnboardingSuggestions={false}
          configuration={configuration}
          items={[]}
          onSave={async (settings: MailSplitSettings) => {
            const saveAccount = accountEmail;
            setSaveError(null);
            const { revision, ...value } = settings;
            try {
              const saved = (await updateMutation.mutateAsync({
                accountEmail: saveAccount,
                expectedRevision: revision,
                settings: value,
              })) as MailSplitConfiguration | undefined;
              if (accountEmailRef.current !== saveAccount) {
                return saved;
              }
              if (saved?.settings) {
                setSavedConfiguration(saved);
              }
              void configurationQuery.refetch?.();
              return saved;
            } catch (error) {
              if (accountEmailRef.current === saveAccount) {
                setSaveError(
                  actionErrorMessage(error) ||
                    "Split settings couldn't be saved.",
                );
              }
              throw error;
            }
          }}
        />
      </Suspense>
    </div>
  );
}
