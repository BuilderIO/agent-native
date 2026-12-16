let settingsPanelLoad: Promise<void> | null = null;

export function preloadMailSettingsPanel(): Promise<void> {
  settingsPanelLoad ??= Promise.allSettled([
    import("./MailSettingsRegion"),
    import("../settings/MailSettingsPages"),
    import("./MailSplitSettingsEditor"),
  ]).then(() => undefined);
  return settingsPanelLoad;
}
