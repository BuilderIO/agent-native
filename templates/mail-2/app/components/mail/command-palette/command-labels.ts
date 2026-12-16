export type CommandLabelTranslator = (
  key: string,
  options?: Record<string, unknown>,
) => string;

const LABEL_KEY_PREFIX = "mail.commandLabels.";

const BLOCK_SENDER = /^Block Sender: (.+)$/;
const BLOCK_DOMAIN = /^Block Domain: (.+)$/;
const REMOVE_RECIPIENTS = /^Remove Recipients from (.+)$/;
const UNSUBSCRIBE_FROM = /^(Unsubscribe, and .+) from (.+)$/;

export function mailCommandLabelKey(label: string): string | null {
  const words = label.replace(/&/g, " and ").match(/[A-Za-z0-9]+/g);
  if (!words) return null;
  return (
    LABEL_KEY_PREFIX +
    words
      .map((word, index) =>
        index === 0
          ? word.charAt(0).toLowerCase() + word.slice(1)
          : word.charAt(0).toUpperCase() + word.slice(1),
      )
      .join("")
  );
}

export function localizeMailCommandLabel(
  t: CommandLabelTranslator,
  label: string,
): string {
  if (label === "Advanced Search") return t("mail.advancedSearch.title");
  const sender = BLOCK_SENDER.exec(label)?.[1];
  if (sender) {
    return t(`${LABEL_KEY_PREFIX}blockSenderNamed`, {
      defaultValue: label,
      sender,
    });
  }
  const domain = BLOCK_DOMAIN.exec(label)?.[1];
  if (domain) {
    return t(`${LABEL_KEY_PREFIX}blockDomainNamed`, {
      defaultValue: label,
      domain,
    });
  }
  const recipientsDomain = REMOVE_RECIPIENTS.exec(label)?.[1];
  if (recipientsDomain) {
    return t(`${LABEL_KEY_PREFIX}removeRecipientsFromDomain`, {
      defaultValue: label,
      domain: recipientsDomain,
    });
  }
  const unsubscribe = UNSUBSCRIBE_FROM.exec(label);
  if (unsubscribe?.[1] && unsubscribe[2]) {
    return t(`${LABEL_KEY_PREFIX}labelFromSender`, {
      defaultValue: label,
      label: localizeMailCommandLabel(t, unsubscribe[1]),
      sender: unsubscribe[2],
    });
  }
  const key = mailCommandLabelKey(label);
  return key ? t(key, { defaultValue: label }) : label;
}
