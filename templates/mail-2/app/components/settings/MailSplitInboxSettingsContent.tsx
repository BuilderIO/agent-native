import {
  getMailSettingsTabs,
  MAIL_SETTINGS_TAB_IDS,
  type MailSettingsTranslator,
} from "./MailSettingsPages";

// The split-inbox settings tab is the only settings surface the inbox list
// needs, and only once its dialog opens. Keeping it in its own module lets
// `InboxList` lazy-load the settings UI instead of pulling the whole settings
// page graph into the first Mail route chunk.
export function MailSplitInboxSettingsContent({
  t,
}: {
  t: MailSettingsTranslator;
}) {
  const content = getMailSettingsTabs(t).find(
    (tab) => tab.id === MAIL_SETTINGS_TAB_IDS.splitInbox,
  )?.content;
  return <>{content}</>;
}
