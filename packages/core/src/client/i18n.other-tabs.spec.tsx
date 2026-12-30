// @vitest-environment happy-dom

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LOCALE_STORAGE_KEY } from "../localization/shared.js";
import {
  AgentNativeI18nProvider,
  type AgentNativeI18nCatalog,
  useLocale,
  useT,
} from "./i18n.js";
import { resetUiLocaleForTests } from "./ui-locale.js";

const greetings: Record<string, string> = {
  "en-US": "Hello",
  "es-ES": "Hola",
  "de-DE": "Hallo",
};

const catalog: AgentNativeI18nCatalog = {
  sourceLocale: "en-US",
  messages: { greeting: "Hello" },
  supportedLocales: ["en-US", "es-ES", "de-DE"],
  loadMessages: async (locale) => ({ greeting: greetings[locale] }),
};

function LocaleProbe() {
  const { locale } = useLocale();
  const t = useT();
  return (
    <span>
      {locale}:{t("greeting")}
    </span>
  );
}

describe("AgentNativeI18nProvider when another tab stores a language", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}", { status: 401 })),
    );
    vi.spyOn(window.navigator, "languages", "get").mockReturnValue(["en-US"]);
    vi.spyOn(window.navigator, "language", "get").mockReturnValue("en-US");
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    resetUiLocaleForTests();
  });

  it.each([
    {
      page: "a page that sets its language and saves no preference",
      initialLocale: "es-ES" as const,
      persistPreference: false,
      before: "es-ES:Hola",
      after: "es-ES:Hola",
    },
    {
      page: "a page without its own language",
      initialLocale: undefined,
      persistPreference: false,
      before: "en-US:Hello",
      after: "de-DE:Hallo",
    },
    {
      page: "a page that saves the preference",
      initialLocale: "es-ES" as const,
      persistPreference: true,
      before: "es-ES:Hola",
      after: "de-DE:Hallo",
    },
  ])(
    "shows $after on $page",
    async ({ initialLocale, persistPreference, before, after }) => {
      await act(async () => {
        root.render(
          <AgentNativeI18nProvider
            catalog={catalog}
            initialLocale={initialLocale}
            persistPreference={persistPreference}
          >
            <LocaleProbe />
          </AgentNativeI18nProvider>,
        );
      });
      await vi.waitFor(() => expect(container.textContent).toBe(before));

      await act(async () => {
        window.dispatchEvent(
          new StorageEvent("storage", {
            key: LOCALE_STORAGE_KEY,
            newValue: "de-DE",
          }),
        );
      });
      await vi.waitFor(() => expect(container.textContent).toBe(after));
    },
  );
});
