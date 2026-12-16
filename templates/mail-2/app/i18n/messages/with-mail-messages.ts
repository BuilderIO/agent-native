import { withGmailOAuthMessages } from "./gmail-oauth";
import { withKeyboardHelpComments } from "./keyboard-help-comments";

export function withMailMessages<T extends { mail: { keyboardHelp: object } }>(
  messages: T,
  locale: Parameters<typeof withGmailOAuthMessages>[1],
) {
  return withGmailOAuthMessages(
    withKeyboardHelpComments(messages, locale),
    locale,
  );
}
