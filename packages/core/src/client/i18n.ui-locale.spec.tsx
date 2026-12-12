// @vitest-environment happy-dom

import React, { act, useEffect } from "react";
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
} from "./i18n.js";
import { getUiLocale, resetUiLocaleForTests } from "./ui-locale.js";

describe("AgentNativeI18nProvider UI locale publishing", () => {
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
          <span />
        </AgentNativeI18nProvider>,
      );
    });

    expect(getUiLocale()).toBe("en-US");
  });

  it("publishes before child effects run so a mount-time request carries it", async () => {
    vi.spyOn(window.navigator, "languages", "get").mockReturnValue(["de-DE"]);
    vi.spyOn(window.navigator, "language", "get").mockReturnValue("de-DE");
    loadCoreMessagesForLocaleMock.mockResolvedValue({});
    const catalog: AgentNativeI18nCatalog = {
      sourceLocale: "en-US",
      messages: { greeting: "Hello" },
      supportedLocales: ["en-US", "de-DE"],
    };
    const seenByChild: Array<string | undefined> = [];
    function MountRequest() {
      useEffect(() => {
        seenByChild.push(getUiLocale());
      }, []);
      return null;
    }

    await act(async () => {
      root.render(
        <AgentNativeI18nProvider
          catalog={catalog}
          initialLocale="en-US"
          initialPreference="en-US"
          persistPreference={false}
        >
          <MountRequest />
        </AgentNativeI18nProvider>,
      );
    });

    expect(seenByChild[0]).toBe("en-US");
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
});
