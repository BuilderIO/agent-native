export type JoinMeetingMenuCopy = {
  key: "calendarStudio.joinProviderMeeting" | "calendarStudio.joinMeeting";
  values?: { provider: string };
};

export function joinMeetingMenuCopy(
  provider: string | undefined,
): JoinMeetingMenuCopy {
  const name = provider?.trim();
  if (!name) return { key: "calendarStudio.joinMeeting" };
  return {
    key: "calendarStudio.joinProviderMeeting",
    values: { provider: name },
  };
}
