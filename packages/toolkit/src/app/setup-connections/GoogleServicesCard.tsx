import { useT } from "@agent-native/core/client/i18n";
import { startWorkspaceProviderOAuth } from "@agent-native/core/client/integrations";
import { useLab } from "@agent-native/core/client/labs/use-lab";
import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/use-action";
import type { GoogleSuiteProviderId } from "@agent-native/core/connections";
import { GOOGLE_SUITE_LAB } from "@agent-native/core/labs/core-labs";
import type {
  GoogleAccountService,
  GoogleAccountSummary,
} from "@agent-native/core/workspace-connections";
import {
  ActionButton,
  Skeleton,
  Status,
  Surface,
} from "@agent-native/toolkit/design-system";
import { cn } from "@agent-native/toolkit/utils";
import { IconCheck } from "@tabler/icons-react";
import { useEffect, useRef } from "react";

import {
  GoogleProductLogo,
  type GoogleProduct,
} from "../integrations/GoogleProductLogo.js";

const DEFAULT_SERVICES: readonly GoogleSuiteProviderId[] = [
  "gmail",
  "google_calendar",
];

const LOGO: Record<GoogleSuiteProviderId, GoogleProduct> = {
  gmail: "gmail",
  google_calendar: "calendar",
  google_drive: "drive",
};

export interface GoogleServicesCardProps {
  /** The app asking, so the grant it needs is recorded against it. */
  appId: string;
  /** Services this app needs. Defaults to Gmail and Google Calendar. */
  services?: readonly GoogleSuiteProviderId[];
  /** Page to land on once an access request completes. */
  returnPath?: string;
  className?: string;
}

function wantedServices(
  account: GoogleAccountSummary,
  services: readonly GoogleSuiteProviderId[],
): GoogleAccountService[] {
  return services
    .map((id) => account.services.find((service) => service.providerId === id))
    .filter(
      (service): service is GoogleAccountService => service !== undefined,
    );
}

/**
 * Per-service status for the Google account(s) a user already connected, with
 * an incremental request for whichever service still needs access, so no app
 * asks for a second full sign-in. Renders nothing when there is no connected
 * Google account or the `google-suite-connect` lab is off: the app's own
 * connect flow is the entry point then.
 */
export function GoogleServicesCard({
  appId,
  services = DEFAULT_SERVICES,
  returnPath,
  className,
}: GoogleServicesCardProps) {
  const t = useT();
  const labEnabled = useLab(GOOGLE_SUITE_LAB);
  const query = useActionQuery<{ accounts: GoogleAccountSummary[] }>(
    "list-google-accounts" as never,
    { providers: [...services] } as never,
    { enabled: labEnabled },
  );
  const sync = useActionMutation("sync-google-connections" as never);
  const accounts = query.data?.accounts ?? [];

  const needsSync = accounts.some((account) =>
    wantedServices(account, services).some(
      (service) => service.state === "connected" && !service.recorded,
    ),
  );
  const syncedRef = useRef(false);
  useEffect(() => {
    if (!needsSync || syncedRef.current) return;
    syncedRef.current = true;
    sync.mutate({} as never, { onSuccess: () => void query.refetch() });
  }, [needsSync, sync, query]);

  if (!labEnabled) return null;
  if (query.isLoading) {
    return (
      <Skeleton
        shape="rectangle"
        height={92}
        className={cn("w-[calc(100%-2rem)] max-w-sm rounded-lg", className)}
      />
    );
  }
  if (query.isError) {
    return (
      <Surface
        padding="compact"
        className={cn(
          "flex w-[calc(100%-2rem)] max-w-sm items-center gap-3 text-start",
          className,
        )}
      >
        <span className="min-w-0 flex-1 text-sm text-muted-foreground">
          {t("agentChat.googleServices.loadFailed")}
        </span>
        <ActionButton
          size="compact"
          emphasis="outline"
          pending={query.isFetching}
          onPress={() => void query.refetch()}
        >
          {t("agentChat.googleServices.retry")}
        </ActionButton>
      </Surface>
    );
  }
  if (accounts.length === 0) return null;

  const request = (
    account: GoogleAccountSummary,
    service: GoogleAccountService,
  ) =>
    startWorkspaceProviderOAuth(service.providerId, {
      appId,
      scope: "user",
      suite: [service.providerId],
      targetAccountEmail: account.accountId,
      ...(returnPath ? { returnPath } : {}),
    });

  return (
    <Surface
      padding="none"
      className={cn(
        "w-[calc(100%-2rem)] max-w-sm divide-y divide-border text-start",
        className,
      )}
    >
      {accounts.map((account) => (
        <div key={account.accountId} className="px-3 py-2.5">
          <p className="truncate text-xs text-muted-foreground">
            {account.accountId}
          </p>
          <ul className="mt-1.5 space-y-1.5">
            {wantedServices(account, services).map((service) => (
              <li
                key={service.providerId}
                className="flex min-h-8 items-center gap-2.5"
              >
                <GoogleProductLogo
                  product={LOGO[service.providerId]}
                  className="size-5 shrink-0"
                />
                <span className="min-w-0 flex-1 truncate text-sm text-foreground">
                  {service.label}
                </span>
                {service.state === "connected" ? (
                  <Status
                    tone="success"
                    size="compact"
                    icon={<IconCheck className="size-3.5" />}
                  >
                    {t("agentChat.googleServices.ready")}
                  </Status>
                ) : (
                  <ActionButton
                    size="compact"
                    emphasis="outline"
                    onPress={() => request(account, service)}
                  >
                    {service.state === "needs_reconnect"
                      ? t("agentChat.googleServices.reconnect")
                      : t("agentChat.googleServices.allow")}
                  </ActionButton>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </Surface>
  );
}
