import type messages from "@agent-native/toolkit/app/i18n/catalogs/en-US";

// Reuse the toolkit labels while checking each key against its source catalog.
export function settingsShellKey(
  key: Extract<keyof typeof messages, `settingsShell.${string}`>,
) {
  return `agentChat.${key}` as const;
}
