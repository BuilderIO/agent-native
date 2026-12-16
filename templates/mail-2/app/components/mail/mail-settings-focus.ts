export const MAIL_SETTINGS_FOCUS_SELECTOR = "[data-mail-settings-focus]";
export const MAIL_SETTINGS_TRIGGER_SELECTOR = "[data-mail-settings-trigger]";

export function focusMailSettingsPanel(scope?: ParentNode | null) {
  if (typeof window === "undefined") return;
  window.requestAnimationFrame(() => {
    const root = scope ?? document;
    const target =
      root.querySelector<HTMLElement>(MAIL_SETTINGS_FOCUS_SELECTOR) ??
      document.querySelector<HTMLElement>(
        '[data-mail-context-panel="settings"]',
      );
    target?.focus({ preventScroll: true });
  });
}

export function focusMailSettingsTrigger() {
  if (typeof window === "undefined") return;
  const triggers = Array.from(
    document.querySelectorAll<HTMLElement>(MAIL_SETTINGS_TRIGGER_SELECTOR),
  );
  const target =
    triggers.find((trigger) => trigger.getClientRects().length > 0) ??
    triggers[0];
  target?.focus({ preventScroll: true });
}
