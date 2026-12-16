export function scheduledSendNotice(
  t: (key: string) => string,
  draftRemoved: boolean,
): string {
  const scheduled = t("mail.compose.messageScheduled");
  return draftRemoved
    ? scheduled
    : `${scheduled} ${t("mail.compose.discardDraftError")}`;
}
