// @vitest-environment jsdom
// oracle-change: the page gained an apps scroller, and the mods link moved to the Mods page
// oracle-change(packages/docs/app/components/store-site/store-framework.test.tsx): the page it tested was replaced; its sections, links and copy command are covered here
// oracle-change(packages/docs/app/components/store-site/framework-samples.test.ts): the code samples it colored were removed with the old Framework page

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import enUS from "../../i18n/en-US";
import { copyText } from "./ds/clipboard";
import { SnackbarProvider } from "./ds/snackbar";
import { FrameworkHome } from "./framework-home";

vi.mock("./ds/clipboard", () => ({ copyText: vi.fn() }));

afterEach(cleanup);

function renderPage() {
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
}

describe("FrameworkHome", () => {
  it("shows the sections in order, with no stack names in the headings", () => {
    renderPage();

    const { hero, apps, mods, actions, builtIn, stack, bottomCta } =
      enUS.homepage;
    expect(
      screen.getByRole("heading", { level: 1, name: hero.title }),
    ).toBeTruthy();
    expect(
      screen
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(
      [apps, mods, actions, builtIn, stack, bottomCta].map(
        ({ title }) => title,
      ),
    );
    for (const heading of screen.getAllByRole("heading")) {
      expect(heading.textContent).not.toMatch(/React|Next\.js|homepage\./);
    }
    expect(
      screen.getByRole("link", { name: mods.link }).getAttribute("href"),
    ).toBe("/docs/mods/#your-own-app");
    expect(
      screen
        .getByRole("link", { name: stack.integrations })
        .getAttribute("href"),
    ).toBe("/docs/integrations/");
  });

  it("copies the create command at the top and the end", async () => {
    vi.mocked(copyText).mockResolvedValue(true);
    renderPage();
    const buttons = screen.getAllByRole("button", {
      name: new RegExp(`^${enUS.homepage.install.copyCommand}`),
    });
    expect(buttons).toHaveLength(2);
    for (const button of buttons) fireEvent.click(button);
    expect(await screen.findByText(enUS.common.copied)).toBeTruthy();
    const command = "npx @agent-native/core@latest create my-app";
    expect(vi.mocked(copyText).mock.calls).toEqual([[command], [command]]);
  });
});
