import type { AppCapabilityManifest } from "@agent-native/core";

export default {
  version: 1,
  screens: {
    calendar: { route: "/", action: "navigate" },
    day: { route: "/day", action: "navigate" },
    week: { route: "/week", action: "navigate" },
    month: { route: "/month", action: "navigate" },
    search: { route: "/search", action: "navigate" },
    settings: { route: "/settings", action: "navigate" },
    accounts: { route: "/settings/calendar-accounts", action: "navigate" },
  },
} satisfies AppCapabilityManifest;
