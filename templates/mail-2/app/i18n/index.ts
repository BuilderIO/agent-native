import { createToolkitI18nCatalog } from "@agent-native/toolkit/app/i18n";

import enUS from "./en-US";
import { withKeyboardHelpComments } from "./keyboard-help-comments";
import { withGmailOAuthMessages } from "./messages/gmail-oauth";

function withMailMessages<T extends { mail: { keyboardHelp: object } }>(
  messages: T,
  locale: Parameters<typeof withGmailOAuthMessages>[1],
) {
  return withGmailOAuthMessages(
    withKeyboardHelpComments(messages, locale),
    locale,
  );
}

export const i18nCatalog = createToolkitI18nCatalog({
  messages: withMailMessages(enUS, "en-US"),
  localeLoaders: {
    "zh-CN": () =>
      import("./zh-CN").then(({ default: messages }) =>
        withMailMessages(messages, "zh-CN"),
      ),
    "zh-TW": () =>
      import("./zh-TW").then(({ default: messages }) =>
        withMailMessages(messages, "zh-TW"),
      ),
    "es-ES": () =>
      import("./es-ES").then(({ default: messages }) =>
        withMailMessages(messages, "es-ES"),
      ),
    "fr-FR": () =>
      import("./fr-FR").then(({ default: messages }) =>
        withMailMessages(messages, "fr-FR"),
      ),
    "de-DE": () =>
      import("./de-DE").then(({ default: messages }) =>
        withMailMessages(messages, "de-DE"),
      ),
    "ja-JP": () =>
      import("./ja-JP").then(({ default: messages }) =>
        withMailMessages(messages, "ja-JP"),
      ),
    "ko-KR": () =>
      import("./ko-KR").then(({ default: messages }) =>
        withMailMessages(messages, "ko-KR"),
      ),
    "pt-BR": () =>
      import("./pt-BR").then(({ default: messages }) =>
        withMailMessages(messages, "pt-BR"),
      ),
    "hi-IN": () =>
      import("./hi-IN").then(({ default: messages }) =>
        withMailMessages(messages, "hi-IN"),
      ),
    "ar-SA": () =>
      import("./ar-SA").then(({ default: messages }) =>
        withMailMessages(messages, "ar-SA"),
      ),
  },
});
