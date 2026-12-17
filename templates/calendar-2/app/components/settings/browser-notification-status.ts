import { CALENDAR_HELP_LINKS } from "@/lib/calendar-help-links";

export type BrowserNotificationPermission =
  | NotificationPermission
  | "unsupported";

type BrowserNotificationStatus = {
  translationKey:
    | "calendarStudio.settings.notifications.unsupported"
    | "calendarStudio.settings.notifications.enabled"
    | "calendarStudio.settings.notifications.blocked"
    | "calendarStudio.settings.notifications.remindersOff";
  defaultMessage: string;
  canRequest: boolean;
  outboundHref?: string;
};

export function getBrowserNotificationStatus(
  permission: BrowserNotificationPermission,
  host: string,
): BrowserNotificationStatus {
  if (permission === "unsupported") {
    return {
      translationKey: "calendarStudio.settings.notifications.unsupported",
      defaultMessage: "Browser notifications are unavailable for this site.",
      canRequest: false,
    };
  }

  if (permission === "granted") {
    return {
      translationKey: "calendarStudio.settings.notifications.enabled",
      defaultMessage: `Browser notifications are on for ${host}. You’ll see event reminders and invitations.`,
      canRequest: false,
    };
  }

  if (permission === "denied") {
    return {
      translationKey: "calendarStudio.settings.notifications.blocked",
      defaultMessage: `Your browser blocks notifications for ${host}, so you won’t see event reminders or invitations.`,
      canRequest: false,
      outboundHref: CALENDAR_HELP_LINKS.browserNotifications,
    };
  }

  return {
    translationKey: "calendarStudio.settings.notifications.remindersOff",
    defaultMessage: `Allow browser notifications for ${host} to see event reminders and invitations.`,
    canRequest: true,
  };
}
