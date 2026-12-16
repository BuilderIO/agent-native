import { useT } from "@agent-native/core/client/i18n";
import { useRef, useState } from "react";

import type { InboxThreadItem } from "../../../shared/inbox-threads.js";
import type { MailConnectionState } from "../../../shared/mail-connection-state.js";
import { createDefaultMailSplitSettings } from "../../../shared/mail-local-model.js";
import type {
  MailSplitConfiguration,
  MailSplitSettings,
} from "../../../shared/mail-local-types.js";
import {
  actionErrorMessage,
  useActionMutation,
  useActionQuery,
} from "../../lib/mail-action-hooks";
import { Button } from "../ui/button";
import { Skeleton } from "../ui/skeleton";
import { MailSplitSettingsEditor } from "./MailSplitSettingsEditor";

export function createSampleSplitConfiguration(): MailSplitConfiguration {
  return {
    accountEmail: "sample",
    settings: {
      ...createDefaultMailSplitSettings(),
      revision: 1,
      unifiedInbox: true,
      onboardingComplete: true,
    },
    canUseAutoLabels: false,
    labels: [],
    autoLabels: [],
  };
}

function SplitSettingsLoadingSkeleton() {
  return (
    <div role="status" className="space-y-3">
      <Skeleton className="h-5 w-40" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
      <span className="sr-only">Loading split settings…</span>
    </div>
  );
}

function SplitSettingsStatus({ text }: { text: string }) {
  return (
    <p role="status" className="text-sm text-muted-foreground">
      {text}
    </p>
  );
}

export function MailSplitSettingsSample({
  configuration,
  onSave,
  onDirtyChange,
  onSavingChange,
}: {
  configuration: MailSplitConfiguration;
  onSave: (settings: MailSplitSettings) => Promise<unknown>;
  onDirtyChange?: (dirty: boolean) => void;
  onSavingChange?: (saving: boolean) => void;
}) {
  return (
    <MailSplitSettingsEditor
      allowOnboardingSuggestions={false}
      configuration={configuration}
      items={[]}
      {...(onDirtyChange ? { onDirtyChange } : {})}
      {...(onSavingChange ? { onSavingChange } : {})}
      onSave={onSave}
    />
  );
}

function SplitSettingsError({
  message,
  disabled,
  onRetry,
}: {
  message: string;
  disabled?: boolean;
  onRetry?: () => void;
}) {
  return (
    <div className="space-y-2">
      <p role="alert" className="text-sm text-destructive">
        {message}
      </p>
      {onRetry ? (
        <button
          type="button"
          disabled={Boolean(disabled)}
          className="text-sm text-primary underline disabled:opacity-50"
          onClick={onRetry}
        >
          Try again
        </button>
      ) : null}
    </div>
  );
}

/**
 * Split settings for an account with no local-first store: reads and writes
 * the account-scoped configuration through the same actions the local store
 * syncs from, so every connected account can edit its splits.
 */
export function MailSplitSettingsRemote({
  accountEmail,
  onDirtyChange,
  onSavingChange,
}: {
  accountEmail: string;
  onDirtyChange?: (dirty: boolean) => void;
  onSavingChange?: (saving: boolean) => void;
}) {
  const t = useT();
  const accountEmailRef = useRef(accountEmail);
  accountEmailRef.current = accountEmail;
  const retryingRef = useRef(false);
  const query = useActionQuery<MailSplitConfiguration>(
    "get-mail-split-config",
    { accountEmail, allLabels: true },
    {
      enabled: Boolean(accountEmail),
      queryKeyScope: [accountEmail],
    },
  );
  const update = useActionMutation("update-mail-split-config", {
    method: "PUT",
  });
  const [savedConfiguration, setSavedConfiguration] =
    useState<MailSplitConfiguration | null>(null);

  if (!accountEmail) {
    return (
      <SplitSettingsStatus text={t("mail.workspace.splitEditor.noAccount")} />
    );
  }

  if (query.isError) {
    return (
      <SplitSettingsError
        message={
          actionErrorMessage(query.error) ||
          t("mail.workspace.splitEditor.loadFailed")
        }
        disabled={Boolean(query.isFetching)}
        onRetry={() => {
          if (retryingRef.current || query.isFetching) return;
          retryingRef.current = true;
          void Promise.resolve(query.refetch()).finally(() => {
            retryingRef.current = false;
          });
        }}
      />
    );
  }
  const loading = <SplitSettingsLoadingSkeleton />;
  const configuration =
    savedConfiguration &&
    savedConfiguration.accountEmail === accountEmail &&
    (!query.data ||
      savedConfiguration.settings.revision >= query.data.settings.revision)
      ? savedConfiguration
      : query.data;
  if (!configuration) return loading;
  return (
    <MailSplitSettingsEditor
      allowOnboardingSuggestions={false}
      configuration={configuration}
      items={[]}
      {...(onDirtyChange ? { onDirtyChange } : {})}
      {...(onSavingChange ? { onSavingChange } : {})}
      onSave={async (settings: MailSplitSettings) => {
        const saveAccount = accountEmail;
        const { revision, ...value } = settings;
        const saved = (await update.mutateAsync({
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
        void query.refetch();
        return saved;
      }}
    />
  );
}

type LocalInboxForSplits = {
  store: unknown;
  error: unknown;
  snapshot: {
    initialSyncComplete: boolean;
    configuration: MailSplitConfiguration;
    lists: ReadonlyMap<string, readonly InboxThreadItem[]>;
  };
  saveConfiguration: (settings: MailSplitSettings) => Promise<unknown>;
};

export function resolveSplitSettingsConnectionStatus(
  connectionState: MailConnectionState | undefined,
  selectedAccountEmail?: string,
):
  | "connected"
  | "not_connected"
  | "needs_reauth"
  | "selection_required"
  | undefined {
  if (!connectionState) return undefined;
  const normalizedSelected = selectedAccountEmail?.trim().toLowerCase();
  if (normalizedSelected) {
    const matched = connectionState.accounts.find(
      (account) => account.accountEmail.toLowerCase() === normalizedSelected,
    );
    if (matched) {
      if (matched.status === "connected") return "connected";
      if (matched.status === "needs_reauth") return "needs_reauth";
      if (matched.status === "checking") return undefined;
      return "not_connected";
    }
  }
  const connected = connectionState.accounts.filter(
    (account) => account.status === "connected",
  );
  if (connected.length === 1) return "connected";
  if (connected.length > 1) return "selection_required";
  if (
    connectionState.accounts.some(
      (account) => account.status === "needs_reauth",
    )
  ) {
    return "needs_reauth";
  }
  return "not_connected";
}

/**
 * The split editor for the active account. Local-first accounts edit the
 * synced store; every other connected account edits the server configuration.
 * The "not available" dead end does not exist: a connected account always
 * resolves to a loading state, an honest load error, or the editor.
 */
export function MailSplitSettingsContent({
  localFirstEnabled,
  localInbox,
  connectionStatus,
  connectionPending,
  connectionError,
  onRetryConnection,
  flagLoading,
  accountEmail,
  onConnect,
  onDirtyChange,
  onSavingChange,
}: {
  localFirstEnabled: boolean;
  localInbox: LocalInboxForSplits;
  connectionStatus: string | undefined;
  connectionPending: boolean;
  connectionError?: unknown;
  onRetryConnection?: () => void;
  flagLoading: boolean;
  accountEmail: string;
  onConnect?: (() => void) | undefined;
  onDirtyChange: (dirty: boolean) => void;
  onSavingChange: (saving: boolean) => void;
}) {
  const t = useT();
  const status = (text: string) => <SplitSettingsStatus text={text} />;
  const connectPrompt = () => (
    <div className="space-y-2">
      {status(t("mail.workspace.splitEditor.noAccount"))}
      {onConnect ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onConnect}
          data-split-settings-connect
          className="h-auto rounded-sm px-2 py-1 text-[12px] text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          {t("mail.workspace.connectGmail")}
        </Button>
      ) : null}
    </div>
  );
  if (
    localFirstEnabled &&
    localInbox.store &&
    localInbox.snapshot.initialSyncComplete
  ) {
    return (
      <MailSplitSettingsEditor
        allowOnboardingSuggestions={false}
        configuration={localInbox.snapshot.configuration}
        items={localInbox.snapshot.lists.get("inbox") ?? []}
        onSave={localInbox.saveConfiguration}
        onDirtyChange={onDirtyChange}
        onSavingChange={onSavingChange}
      />
    );
  }
  if (connectionStatus === "not_connected") return connectPrompt();
  if (connectionStatus === "needs_reauth")
    return status("Reconnect your mail account to configure splits.");
  if (connectionStatus === "selection_required")
    return status("Choose a mail account to configure splits.");
  if (flagLoading || connectionPending) return <SplitSettingsLoadingSkeleton />;
  if (connectionError) {
    return (
      <SplitSettingsError
        message={
          actionErrorMessage(connectionError) ||
          "Split settings couldn't be loaded."
        }
        {...(onRetryConnection ? { onRetry: onRetryConnection } : {})}
      />
    );
  }
  if (!accountEmail) return connectPrompt();
  if (localFirstEnabled) {
    if (localInbox.error) {
      return (
        <p role="alert" className="text-sm text-destructive">
          Unable to load split settings. Please try again.
        </p>
      );
    }
    return <SplitSettingsLoadingSkeleton />;
  }
  return (
    <MailSplitSettingsRemote
      accountEmail={accountEmail}
      onDirtyChange={onDirtyChange}
      onSavingChange={onSavingChange}
    />
  );
}
