import { useModsPinnedOff } from "@agent-native/toolkit/app/house/mods-provider";
import { useSession } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import {
  AccountSettingsCard,
  type SettingsAppArea,
} from "@agent-native/toolkit/app/settings";
import {
  SettingsShell,
  SettingsShellSkeleton,
} from "@agent-native/toolkit/app/settings/shell";
import { LanguagePicker } from "@agent-native/toolkit/app/shared/LanguagePicker";
import { Suspense, useMemo, useState } from "react";

import { useMailLabsKey } from "../../hooks/use-mail-lab";
import { useMailPreferencesSync } from "../../hooks/use-mail-preferences";
import { useMailTabTitle } from "../../hooks/use-mail-tab-title";
import {
  buildMailSettingsNavigation,
  ensureSettingsReturnPath,
} from "../../lib/settings-route";
import {
  MAIL_DELIVERY_SETTINGS_PAGE,
  MailDeliverySettings,
} from "./MailDeliverySettings";
import {
  getMailNotificationsSearchEntries,
  getMailSettingsTabs,
  MailNotificationsSettings,
  mailEnableCalendarLabel,
  useOpenCalendarWeek,
} from "./MailSettingsPages";
import { ThemePreferencePicker } from "./ThemePreferencePicker";

function SignedInMailPreferencesSync() {
  useMailPreferencesSync(true);
  return null;
}

export function SettingsPage() {
  const t = useT();
  const openCalendarWeek = useOpenCalendarWeek();
  const { session } = useSession();
  useMailTabTitle({ account: session?.email, listName: t("settings.title") });
  const labsKey = useMailLabsKey();
  const scoring = useModsPinnedOff();
  const extraTabs = useMemo(
    () => [
      ...getMailSettingsTabs(t).filter(
        ({ id }) => !scoring || id !== "mail-settings-mods",
      ),
      {
        id: MAIL_DELIVERY_SETTINGS_PAGE,
        label: t("mail.delivery.title", {
          defaultValue: "Forwarding and POP/IMAP",
        }),
        content: <MailDeliverySettings />,
        settingsPlacement: "page" as const,
        keywords: "gmail forwarding pop imap delivery",
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, labsKey, scoring],
  );
  const navigationSections = useMemo(
    () => buildMailSettingsNavigation(t("mail.navigation.mail"), extraTabs),
    [extraTabs, t],
  );
  useState(ensureSettingsReturnPath);
  const notificationsSearchEntries = useMemo(
    () => getMailNotificationsSearchEntries(t),
    [t],
  );
  const appAreas = useMemo<SettingsAppArea[]>(
    () => [
      {
        id: "appearance",
        label: t("settings.appearance"),
        content: (
          <div className="space-y-4">
            <ThemePreferencePicker />
          </div>
        ),
      },
    ],
    [t],
  );

  return (
    <div className="h-dvh">
      {session?.email ? (
        <SignedInMailPreferencesSync key={session.email} />
      ) : null}
      <Suspense fallback={<SettingsShellSkeleton />}>
        <SettingsShell
          appName={t("mail.navigation.mail")}
          appId="mail-2"
          appAreas={appAreas}
          account={<AccountSettingsCard />}
          notifications={
            <MailNotificationsSettings
              t={t}
              onEnableCalendar={openCalendarWeek}
              enableCalendarLabel={mailEnableCalendarLabel(t)}
            />
          }
          notificationsSearchEntries={notificationsSearchEntries}
          extraTabs={extraTabs}
          appNavigationSections={navigationSections}
          general={
            <section className="mx-auto w-full max-w-2xl rounded-lg border border-border/50 bg-card px-4 py-4">
              <div className="space-y-1">
                <h2 className="text-[15px] font-semibold text-foreground">
                  {t("settings.languageTitle")}
                </h2>
                <p className="text-[13px] leading-relaxed text-muted-foreground">
                  {t("settings.languageDescription")}
                </p>
              </div>
              <div className="mt-4 max-w-xs">
                <LanguagePicker label={t("settings.languageLabel")} />
              </div>
            </section>
          }
        />
      </Suspense>
    </div>
  );
}
