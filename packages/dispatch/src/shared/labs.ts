import { defineLab } from "@agent-native/core/labs/registry";

export const COMMUNITY_APPS_LAB = defineLab({
  key: "dispatch.community-apps",
  displayName: "Community apps",
  description:
    "Connect trusted remote agents and install reviewed, pinned community app templates.",
  keywords: "community apps templates connect install",
});

export const GOOGLE_BROKER_LAB = defineLab({
  key: "dispatch.google-broker",
  defaultEnabled: false,
  displayName: "Cross-app Google access",
  displayNameKey: "agentChat.settingsShell.appGroup.googleBroker",
  descriptionKey: "agentChat.settingsShell.appGroup.googleBrokerDescription",
});
