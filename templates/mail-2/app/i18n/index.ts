import { createToolkitI18nCatalog } from "@agent-native/toolkit/app/i18n";

import enUS from "./en-US";

export const i18nCatalog = createToolkitI18nCatalog({
  messages: enUS,
  localeLoaders: {
    "zh-CN": () => import("./zh-CN").then(({ default: messages }) => messages),
    "zh-TW": () => import("./zh-TW").then(({ default: messages }) => messages),
    "es-ES": () => import("./es-ES").then(({ default: messages }) => messages),
    "fr-FR": () => import("./fr-FR").then(({ default: messages }) => messages),
    "de-DE": () => import("./de-DE").then(({ default: messages }) => messages),
    "ja-JP": () => import("./ja-JP").then(({ default: messages }) => messages),
    "ko-KR": () => import("./ko-KR").then(({ default: messages }) => messages),
    "pt-BR": () => import("./pt-BR").then(({ default: messages }) => messages),
    "hi-IN": () => import("./hi-IN").then(({ default: messages }) => messages),
    "ar-SA": () => import("./ar-SA").then(({ default: messages }) => messages),
  },
});
