import { useModsOn } from "@agent-native/toolkit/app/house/mods-provider";
import { useT } from "@agent-native/core/client/i18n";
import { AgentNativeIcon } from "@agent-native/toolkit/app/shared";
import { sonnerToast } from "@/components/ui/sonner";
import {
  conferencingDefaultForAccount,
  type CalendarConferencingSettings,
  type CalendarConferencingSettingsUpdate,
} from "@shared/calendar-conferencing-settings";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, type ComponentProps, type RefCallback } from "react";

import { preloadCalendarAgentPanel } from "@/components/calendars/LazyCalendarAgentPanel";
import type { GoogleConnectionStatus } from "@/components/GooglePermissionsPage";
import { Button } from "@/components/house/forms";
import {
  CalendarSettingsHost,
  type CalendarPrimaryAccountOption,
  type CalendarSettingsCalendarAccount,
} from "@/components/settings";
import { handleSettingsEscape } from "@/components/settings/CalendarSettingsDialogTitle";
import { CalendarSettingsDialogFrame } from "@/components/settings/CalendarSettingsFrame";
import {
  actionErrorMessage,
  useActionMutation,
  useActionQuery,
  useSession,
} from "@/lib/calendar-action-hooks";
import { startGoogleCalendarConnect } from "@/lib/calendar-google-connect";

type CalendarStudioSettingsSurfaceProps = Omit<
  ComponentProps<typeof CalendarSettingsHost>,
  "agentPanel" | "agentToggle"
> & {
  browserTabId: string | null;
  settingsAgentOpen: boolean;
  agentSlotRef: RefCallback<HTMLElement>;
  onToggleAgent: () => void;
  settingsPageTitle?: string | undefined;
};

const ZOOM_SETTINGS_URL = "https://zoom.us/profile/setting";

function stripProviderPrefix(accountId: string): string {
  return accountId.startsWith("provider:")
    ? accountId.slice("provider:".length)
    : accountId;
}

function deriveConnectionAccessRecovery(
  connection: GoogleConnectionStatus["connections"][number] | undefined,
  canGrant: boolean,
  t: ReturnType<typeof useT>,
): CalendarSettingsCalendarAccount["accessRecovery"] {
  if (!connection) return undefined;
  const hasMissingScope = Object.values(connection.scopeCapabilities).includes(
    "missing",
  );
  const needsReconnect =
    connection.status === "needs_reauth" ||
    connection.status === "error" ||
    hasMissingScope;
  if (needsReconnect) {
    if (connection.canReconnect) {
      return { kind: "reconnect" };
    }
    return {
      kind: "restricted",
      message:
        !connection.grantedToApp && hasMissingScope
          ? t("calendarStudio.connectionReconnectGrantPrerequisite")
          : t("calendarStudio.connectionReconnectAdminOnly"),
    };
  }
  if (connection.status === "connected" && !connection.grantedToApp) {
    if (canGrant) {
      return { kind: "grant" };
    }
    return {
      kind: "restricted",
      message: t("calendarStudio.connectionGrantAdminOnly"),
    };
  }
  return undefined;
}

export function CalendarStudioSettingsSurfaceBody({
  browserTabId,
  settingsAgentOpen,
  agentSlotRef,
  onToggleAgent,
  settingsPageTitle: _unusedSettingsPageTitle,
  onSelectConferencingProvider: _unusedSelectConferencingProvider,
  ...settingsProps
}: CalendarStudioSettingsSurfaceProps) {
  const t = useT();
  const modsOn = useModsOn();
  const queryClient = useQueryClient();
  const session = useSession();
  const sessionEmail = session.session?.email ?? null;
  const isAuthenticated =
    session.status === "authenticated" && sessionEmail !== null;
  useEffect(() => {
    if (modsOn) void preloadCalendarAgentPanel().catch(() => undefined);
  }, [modsOn]);

  const conferencingSettingsQuery =
    useActionQuery<CalendarConferencingSettings>(
      "get-conferencing-settings",
      {},
      {
        enabled: isAuthenticated,
        queryKeyScope: [sessionEmail],
        staleTime: 60_000,
      },
    );
  const googleConnectionQuery = useActionQuery<GoogleConnectionStatus>(
    "get-google-calendar-connection",
    {},
    {
      enabled: isAuthenticated,
      queryKeyScope: [sessionEmail],
      staleTime: 60_000,
    },
  );

  const updateConferencingMutation = useActionMutation<
    CalendarConferencingSettings,
    CalendarConferencingSettingsUpdate
  >("update-conferencing-settings");
  const grantGoogleAccessMutation = useActionMutation<
    { connectionId: string; granted: true },
    { connectionId: string }
  >("grant-google-calendar-access");
  const disconnectZoomMutation = useActionMutation<
    { disconnectedConnectionIds: string[]; revoked: true },
    Record<string, never>
  >("disconnect-zoom-account");

  const conferencingSettings = conferencingSettingsQuery.data;
  const googleConnection = googleConnectionQuery.data;

  const conferencingProviders = settingsProps.conferencingProviders.map(
    (provider) => {
      if (provider.id === "meet" && provider.connected) {
        return {
          ...provider,
          selected: true,
          statusText:
            provider.statusText ??
            t("calendarStudio.conferencingConnectedByDefault"),
        };
      }
      if (provider.id === "zoom" && provider.connected) {
        return {
          ...provider,
          configureUrl: provider.configureUrl ?? ZOOM_SETTINGS_URL,
          action: provider.action ?? {
            kind: "disconnect" as const,
            label: t(
              "calendarStudio.settings.calendarAccount.disconnectCalendarAccountButton",
            ),
          },
        };
      }
      return provider;
    },
  );

  const enhanceCalendarAccount = (
    account: CalendarSettingsCalendarAccount | null | undefined,
  ): CalendarSettingsCalendarAccount | null | undefined => {
    if (!account) return account;
    const connectionId = account.id.startsWith("provider:")
      ? account.id.slice("provider:".length)
      : null;
    const connection = connectionId
      ? googleConnection?.connections.find(({ id }) => id === connectionId)
      : undefined;

    let nextAccount = account;

    if (account.defaultConferencing && connectionId) {
      const resolvedDefault = conferencingDefaultForAccount(
        conferencingSettings,
        connectionId,
      );
      const selectedId =
        resolvedDefault?.providerId === "custom"
          ? `custom:${resolvedDefault.conferenceAccountId}`
          : (resolvedDefault?.providerId ??
            account.defaultConferencing.selectedId);
      const customOptions = settingsProps.conferencingCustomVideoLinks
        .map((link) => ({
          id: `custom:${link.id}`,
          label: link.label,
        }))
        .filter(
          (customOption) =>
            !account.defaultConferencing?.options.some(
              (option) => option.id === customOption.id,
            ),
        );
      nextAccount = {
        ...nextAccount,
        defaultConferencing: {
          selectedId,
          options: [...account.defaultConferencing.options, ...customOptions],
        },
      };
    }

    const derivedRecovery = deriveConnectionAccessRecovery(
      connection,
      googleConnection?.canGrant === true,
      t,
    );
    const resolvedRecovery =
      nextAccount.accessRecovery !== undefined &&
      typeof nextAccount.accessRecovery !== "string"
        ? nextAccount.accessRecovery
        : (derivedRecovery ?? nextAccount.accessRecovery);

    if (resolvedRecovery !== nextAccount.accessRecovery) {
      nextAccount = {
        ...nextAccount,
        accessRecovery: resolvedRecovery,
      };
    }

    return nextAccount;
  };

  const enhancedCalendarAccount = enhanceCalendarAccount(
    settingsProps.calendarAccount,
  );
  const enhancedCalendarAccounts = settingsProps.calendarAccounts?.map(
    (entry) => {
      const connectionId = entry.id.startsWith("provider:")
        ? entry.id.slice("provider:".length)
        : null;
      const connection = connectionId
        ? googleConnection?.connections.find(({ id }) => id === connectionId)
        : undefined;
      const derivedRecovery = deriveConnectionAccessRecovery(
        connection,
        googleConnection?.canGrant === true,
        t,
      );
      const resolvedRecovery =
        entry.accessRecovery !== undefined &&
        typeof entry.accessRecovery !== "string"
          ? entry.accessRecovery
          : (derivedRecovery ?? entry.accessRecovery);
      if (resolvedRecovery === entry.accessRecovery) return entry;
      return {
        ...entry,
        accessRecovery: resolvedRecovery,
      };
    },
  );

  const handleConferencingProviderAction = async (
    providerId: string,
    action: "connect" | "disconnect",
  ) => {
    if (providerId === "zoom" && action === "disconnect") {
      try {
        await disconnectZoomMutation.mutateAsync({});
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: ["action", "get-zoom-connection"],
          }),
          queryClient.invalidateQueries({
            queryKey: ["action", "get-conferencing-settings"],
          }),
        ]);
      } catch (error) {
        sonnerToast.error(
          actionErrorMessage(error) ?? t("calendarStudio.changeFailed"),
        );
      }
      return;
    }
    await settingsProps.onConferencingProviderAction?.(providerId, action);
  };

  const handleCalendarDefaultConferencingChange = async (
    accountId: string,
    providerId: string | null,
  ) => {
    if (providerId?.startsWith("custom:")) {
      const linkId = providerId.slice("custom:".length);
      try {
        await updateConferencingMutation.mutateAsync({
          operation: "select-provider",
          accountId: stripProviderPrefix(accountId),
          providerId: "custom",
          conferenceAccountId: linkId,
        });
        await queryClient.invalidateQueries({
          queryKey: ["action", "get-conferencing-settings"],
        });
      } catch (error) {
        sonnerToast.error(
          actionErrorMessage(error) ?? t("calendarStudio.changeFailed"),
        );
      }
      return;
    }
    await settingsProps.onCalendarDefaultConferencingChange?.(
      accountId,
      providerId,
    );
  };

  const handleCalendarAccessRecovery =
    settingsProps.onCalendarAccessRecovery ??
    (async (accountId: string, action: "reconnect" | "grant") => {
      const connectionId = stripProviderPrefix(accountId);
      if (action === "grant") {
        try {
          await grantGoogleAccessMutation.mutateAsync({ connectionId });
          sonnerToast(t("calendarStudio.accessGranted"), {
            description: googleConnection?.connections.find(
              ({ id }) => id === connectionId,
            )?.accountLabel,
          });
          await Promise.all([
            queryClient.invalidateQueries({
              queryKey: ["action", "get-google-calendar-connection"],
            }),
            queryClient.invalidateQueries({
              queryKey: ["action", "list-events"],
            }),
          ]);
        } catch (error) {
          sonnerToast.error(t("calendarStudio.grantingAccessFailed"), {
            description:
              actionErrorMessage(error) ??
              t("calendarStudio.accessWasNotGranted"),
          });
        }
        return;
      }
      const connection = googleConnection?.connections.find(
        ({ id }) => id === connectionId,
      );
      const targetAccountEmail = connection?.accountEmail?.trim() || undefined;
      startGoogleCalendarConnect(
        {
          scope: connection?.reconnectScope ?? "user",
          ...(targetAccountEmail ? { targetAccountEmail } : {}),
          returnPath: `${window.location.pathname}${window.location.search}`,
        },
        () => sonnerToast.error(t("calendarStudio.googleConnectPopupBlocked")),
      );
    });

  const derivedPrimaryAccountOptions: CalendarPrimaryAccountOption[] = (
    googleConnection?.connections ?? []
  ).map((connection) => ({
    id: connection.id,
    label: connection.accountLabel ?? connection.label,
    available: connection.status === "connected" && connection.grantedToApp,
  }));
  const primaryAccountOptions =
    settingsProps.primaryAccountOptions ??
    (derivedPrimaryAccountOptions.length > 1
      ? derivedPrimaryAccountOptions
      : undefined);
  const primaryAccountId =
    settingsProps.primaryAccountId ??
    settingsProps.viewSettings.primaryAccountId ??
    primaryAccountOptions?.find((option) => option.available)?.id ??
    primaryAccountOptions?.[0]?.id ??
    null;
  const handleSetPrimaryAccount =
    settingsProps.onSetPrimaryAccount ??
    (primaryAccountOptions && primaryAccountOptions.length > 1
      ? async (accountId: string) => {
          settingsProps.onViewSettingsChange({ primaryAccountId: accountId });
        }
      : undefined);

  return (
    <CalendarSettingsHost
      {...settingsProps}
      calendarAccount={enhancedCalendarAccount}
      calendarAccounts={enhancedCalendarAccounts}
      conferencingProviders={conferencingProviders}
      onCalendarAccessRecovery={handleCalendarAccessRecovery}
      onCalendarDefaultConferencingChange={
        settingsProps.onCalendarDefaultConferencingChange
          ? handleCalendarDefaultConferencingChange
          : undefined
      }
      onConferencingProviderAction={handleConferencingProviderAction}
      primaryAccountId={primaryAccountId}
      primaryAccountOptions={primaryAccountOptions}
      onSetPrimaryAccount={handleSetPrimaryAccount}
      agentPanel={
        settingsAgentOpen ? (
          <aside
            aria-label={t("calendarStudio.agent")}
            className="calendar-agent calendar-settings-agent"
            ref={agentSlotRef}
          >
            {!browserTabId ? (
              <div
                className="calendar-agent-not-ready"
                aria-label={t("calendarStudio.preparingAgent")}
              >
                <div className="calendar-skeleton-block" />
              </div>
            ) : null}
          </aside>
        ) : null
      }
      agentToggle={
        modsOn ? (
          <Button
            aria-label={t("calendarStudio.agentEntryLabel")}
            aria-pressed={settingsAgentOpen}
            className="calendar-settings-agent-toggle"
            data-testid="calendar-settings-agent-toggle"
            onClick={onToggleAgent}
            size="icon-sm"
            title={t("calendarStudio.agentEntryLabel")}
            type="button"
            variant={settingsAgentOpen ? "secondary" : "ghost"}
          >
            <AgentNativeIcon size={16} />
          </Button>
        ) : null
      }
    />
  );
}

export function CalendarStudioSettingsSurface(
  props: CalendarStudioSettingsSurfaceProps,
) {
  return (
    <CalendarSettingsDialogFrame
      settingsPageTitle={props.settingsPageTitle}
      onEscapeKeyDown={(event) =>
        handleSettingsEscape(
          event,
          props.settingsAgentOpen,
          props.onToggleAgent,
        )
      }
    >
      <CalendarStudioSettingsSurfaceBody {...props} />
    </CalendarSettingsDialogFrame>
  );
}
