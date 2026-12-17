// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import frFR from "../../i18n/fr-FR";
import { AppDetail, StoreApps } from "./store-apps";
import { apps } from "./store-content";

vi.mock("@agent-native/core/client/i18n", async (original) => ({
  ...(await original<typeof import("@agent-native/core/client/i18n")>()),
  useLocale: () => ({ locale: "fr-FR" }),
  useT: () => (key: string) => {
    if (key.startsWith("store.summaries.")) {
      const id = key.slice(
        "store.summaries.".length,
      ) as keyof typeof frFR.store.summaries;
      return frFR.store.summaries[id];
    }
    return key === "store.develop" ? "Développement" : key;
  },
}));

afterEach(cleanup);

it("shows each app once and accepts a localized category in search", () => {
  const { container } = render(
    <MemoryRouter initialEntries={["/apps/?tab=apps"]}>
      <StoreApps />
    </MemoryRouter>,
  );
  const links = () =>
    Array.from(container.querySelectorAll('a[href*="/apps/store/"]'), (a) =>
      a.getAttribute("href"),
    );
  expect(links()).toHaveLength(apps.length);
  for (const [id, name] of Object.entries({
    mail: "Agent-Native Mail",
    calendar: "Agent-Native Calendar",
    chat: "Agent-Native Team Chat",
    mailcraft: "MailCraft",
  })) {
    const listing = container.querySelector(
      `a[href="/fr-fr/apps/store/${id}/"]`,
    );
    expect(listing?.textContent).toContain(name);
  }
  expect(new Set(links())).toEqual(
    new Set(apps.map((app) => "/fr-fr/apps/store/" + app.id + "/")),
  );
  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "développement" },
  });
  expect(links()).toContain("/fr-fr/apps/store/t3/");
  expect(links()).toContain("/fr-fr/apps/store/opencode/");
  expect(links()).toContain("/fr-fr/apps/store/drawdb/");
  expect(links()).not.toContain("/fr-fr/apps/store/mail/");
  for (const [provider, id] of [
    ["Gmail", "mail"],
    ["Google", "calendar"],
    ["Slack", "chat"],
  ]) {
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: provider },
    });
    expect(links()).toContain(`/fr-fr/apps/store/${id}/`);
  }
});

it("opens the localized installer chooser from the selected mod", () => {
  render(
    <MemoryRouter initialEntries={["/fr-fr/apps/?tab=mods&mod=simple-sidebar"]}>
      <StoreApps />
    </MemoryRouter>,
  );

  expect(
    screen.getByRole("link", { name: "store.download" }).getAttribute("href"),
  ).toBe("/fr-fr/download/");
});

it("links workspace listings to a localized template and its public source", () => {
  const mail = apps.find((app) => app.id === "mail");
  if (!mail) throw new Error("Missing Mail listing");
  render(
    <MemoryRouter>
      <AppDetail app={mail} />
    </MemoryRouter>,
  );
  expect(
    screen.getByRole("link", { name: "store.view" }).getAttribute("href"),
  ).toBe("/fr-fr/apps/mail/");
  expect(
    screen.getByRole("link", { name: "store.source" }).getAttribute("href"),
  ).toBe(mail.source);
});

it.each([true, false])(
  "hydrates localized app links with Store enabled=%s",
  async (enabled) => {
    vi.stubEnv("VITE_STORE_SITE", enabled ? undefined : "false");
    const fig = apps.find((app) => app.id === "figcraft");
    if (!fig) throw new Error("Missing FigCraft listing");
    const container = document.createElement("div");
    container.innerHTML = renderToString(
      <MemoryRouter>
        <AppDetail app={fig} />
      </MemoryRouter>,
    );
    document.body.append(container);
    const path = "/fr-fr/apps/store/figcraft/?preview=store";
    window.history.replaceState(null, "", path);
    try {
      vi.resetModules();
      const { AppDetail: Detail } = await import("./store-apps");
      const { ShellSettledProvider } = await import("../../shell-ready");
      const page = (mounted: boolean) => (
        <MemoryRouter initialEntries={[path]}>
          <ShellSettledProvider value={mounted}>
            <Detail app={fig} />
          </ShellSettledProvider>
        </MemoryRouter>
      );
      const view = render(page(false), { container, hydrate: true });
      view.rerender(page(true));
      const hrefs = Array.from(container.querySelectorAll("a"), (a) =>
        a.getAttribute("href"),
      );
      expect(hrefs).toContain(
        enabled ? "/fr-fr/download/" : "/fr-fr/download/?preview=store",
      );
      expect(hrefs).toContain(
        "/fr-fr/apps/?tab=mods&app=figcraft" +
          (enabled ? "" : "&preview=store"),
      );
      expect(hrefs).toContain(fig.source);
      expect(
        hrefs
          .filter((href) => href?.startsWith("/fr-fr/"))
          .every((href) => href?.includes("preview=store") === !enabled),
      ).toBe(true);
    } finally {
      vi.unstubAllEnvs();
      window.history.replaceState(null, "", "/");
    }
  },
);
