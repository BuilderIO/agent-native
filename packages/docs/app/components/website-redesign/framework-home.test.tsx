// @vitest-environment jsdom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import enUS from "../../i18n/en-US";
import { SnackbarProvider } from "./ds/snackbar";
import { FrameworkHome } from "./framework-home";

afterEach(cleanup);

describe("FrameworkHome", () => {
  it("shows the sections in order, with no stack names in the headings", () => {
    render(
      <MemoryRouter>
        <AgentNativeI18nProvider
          catalog={docsI18nCatalog}
          initialLocale="en-US"
          initialPreference="en-US"
          initialMessages={enUS}
          persistPreference={false}
        >
          <SnackbarProvider>
            <FrameworkHome />
          </SnackbarProvider>
        </AgentNativeI18nProvider>
      </MemoryRouter>,
    );

    const { hero, adapts, actions, builtIn, stack, bottomCta } = enUS.homepage;
    expect(
      screen.getByRole("heading", { level: 1, name: hero.title }),
    ).toBeTruthy();
    expect(
      screen
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(
      [adapts, actions, builtIn, stack, bottomCta].map(({ title }) => title),
    );
    for (const heading of screen.getAllByRole("heading")) {
      expect(heading.textContent).not.toMatch(/React|Next\.js|homepage\./);
    }
    expect(
      screen.getByRole("link", { name: adapts.link }).getAttribute("href"),
    ).toBe("/docs/extensions/");
    expect(
      screen
        .getByRole("link", { name: stack.integrations })
        .getAttribute("href"),
    ).toBe("/docs/integrations/");
  });
});
