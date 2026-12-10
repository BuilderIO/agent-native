// @vitest-environment happy-dom

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const loadCoreMessagesForLocaleMock = vi.hoisted(() => vi.fn());

vi.mock("../localization/core-messages.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../localization/core-messages.js")>();
  return {
    ...actual,
    loadCoreMessagesForLocale: loadCoreMessagesForLocaleMock,
  };
});

import {
  AgentNativeI18nProvider,
  type AgentNativeI18nCatalog,
  useLocale,
  useT,
} from "./i18n.js";
import { getUiLocale, resetUiLocaleForTests } from "./ui-locale.js";

function LocaleProbe() {
  const { locale } = useLocale();
  const t = useT();
  return (
    <span>
      {locale}:{t("greeting")}
    </span>
  );
}

describe("AgentNativeI18nProvider locale loading", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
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

  it("publishes the locale it resolved, not the browser's unsupported language", async () => {
    vi.spyOn(window.navigator, "languages", "get").mockReturnValue(["fr-FR"]);
    vi.spyOn(window.navigator, "language", "get").mockReturnValue("fr-FR");
    loadCoreMessagesForLocaleMock.mockResolvedValue({});
    const catalog: AgentNativeI18nCatalog = {
      sourceLocale: "en-US",
      messages: { greeting: "Hello" },
      supportedLocales: ["en-US", "es-ES"],
      restrictToCatalogLocales: true,
    };

    await act(async () => {
      root.render(
        <AgentNativeI18nProvider catalog={catalog} persistPreference={false}>
          <LocaleProbe />
        </AgentNativeI18nProvider>,
      );
    });

    expect(container.textContent).toBe("en-US:Hello");
    expect(getUiLocale()).toBe("en-US");
  });

  it("normalizes configured locale codes before applying catalog restrictions", async () => {
    vi.stubGlobal("__AGENT_NATIVE_APP_CONFIG__", {
      translations: { locales: ["FR-fr", "ja-JP"] },
    });
    function Options() {
      return <span>{useLocale().supportedLocales.join(",")}</span>;
    }
    const catalog: AgentNativeI18nCatalog = {
      sourceLocale: "en-US",
      supportedLocales: ["en-US", "fr-FR"],
      restrictToCatalogLocales: true,
    };
    await act(async () => {
      root.render(
        <AgentNativeI18nProvider catalog={catalog} persistPreference={false}>
          <Options />
        </AgentNativeI18nProvider>,
      );
    });
    expect(container.textContent).toBe("en-US,fr-FR");
  });

  it("republishes when the locale changes after mount", async () => {
    loadCoreMessagesForLocaleMock.mockResolvedValue({});
    const catalog: AgentNativeI18nCatalog = {
      sourceLocale: "en-US",
      messages: { greeting: "Hello" },
      supportedLocales: ["en-US", "de-DE"],
      loadMessages: async () => ({ greeting: "Hallo" }),
    };
    const locale: { set?: ReturnType<typeof useLocale>["setPreference"] } = {};
    function Capture() {
      locale.set = useLocale().setPreference;
      return null;
    }

    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          catalog={catalog}
          initialPreference="en-US"
          persistPreference={false}
        >
          <Capture />
        </AgentNativeI18nProvider>,
      );
    });
    expect(getUiLocale()).toBe("en-US");

    await act(async () => {
      await locale.set?.("de-DE");
    });

    await vi.waitFor(() => expect(getUiLocale()).toBe("de-DE"));
  });

  it("falls back to the source locale when supplemental messages fail to load", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    loadCoreMessagesForLocaleMock.mockRejectedValue(
      new Error("supplemental locale chunk failed"),
    );
    const catalog: AgentNativeI18nCatalog = {
      sourceLocale: "en-US",
      messages: { greeting: "Hello" },
      supportedLocales: ["en-US", "es-ES"],
      loadMessages: async () => ({ greeting: "Hola" }),
    };

    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          catalog={catalog}
          initialLocale="es-ES"
          initialPreference="es-ES"
          persistPreference={false}
        >
          <LocaleProbe />
        </AgentNativeI18nProvider>,
      );
    });
    await vi.waitFor(() => expect(container.textContent).toBe("en-US:Hello"));

    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("falling back to en-US"),
      expect.objectContaining({ message: "supplemental locale chunk failed" }),
    );
  });
  it("keeps an explicit initialLocale instead of re-resolving it from the browser language", async () => {
    // A surface that carries its own language passes initialLocale only; the author's
    // browser language must not win once the provider mounts.
    vi.spyOn(window.navigator, "languages", "get").mockReturnValue(["en-US"]);
    vi.spyOn(window.navigator, "language", "get").mockReturnValue("en-US");
    loadCoreMessagesForLocaleMock.mockResolvedValue({});
    const catalog: AgentNativeI18nCatalog = {
      sourceLocale: "en-US",
      messages: { greeting: "Hello" },
      supportedLocales: ["en-US", "de-DE"],
      loadMessages: async () => ({ greeting: "Hallo" }),
    };

    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          catalog={catalog}
          initialLocale="de-DE"
          persistPreference={false}
        >
          <LocaleProbe />
        </AgentNativeI18nProvider>,
      );
    });
    await vi.waitFor(() => expect(container.textContent).toBe("de-DE:Hallo"));
  });
});
