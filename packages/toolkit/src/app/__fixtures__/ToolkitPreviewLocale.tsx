import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import type { ReactNode } from "react";

import { createLazyToolkitI18nCatalog } from "../i18n/lazy.js";
import { TOOLKIT_SOURCE_LOCALE } from "../i18n/source.js";

const catalog = createLazyToolkitI18nCatalog({ messages: {} });

export function ToolkitPreviewLocale({ children }: { children: ReactNode }) {
  return (
    <AgentNativeI18nProvider
      initialLocale={TOOLKIT_SOURCE_LOCALE}
      initialPreference={TOOLKIT_SOURCE_LOCALE}
      catalog={catalog}
      persistPreference={false}
    >
      {children}
    </AgentNativeI18nProvider>
  );
}
