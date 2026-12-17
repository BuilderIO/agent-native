// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import frFR from "../../i18n/fr-FR";
import { AppDetail, StoreApps } from "./store-apps";
import { apps, storeApps } from "./store-content";
import { STORE_META, storeAppsMeta } from "./store-meta";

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
    Array.from(
      container.querySelectorAll('[data-app-rows] a[href*="/apps/store/"]'),
      (a) => a.getAttribute("href"),
    );
  expect(links()).toHaveLength(storeApps.length);
  for (const [id, name] of Object.entries({
    mail: "Agent-Native Mail",
    calendar: "Agent-Native Calendar",
    clips: "Agent-Native Clips",
    mailcraft: "MailCraft",
  })) {
    const listing = container.querySelector(
      `a[href="/fr-fr/apps/store/${id}/"]`,
    );
    expect(listing?.textContent).toContain(name);
  }
  expect(new Set(links())).toEqual(
    new Set(storeApps.map((app) => "/fr-fr/apps/store/" + app.id + "/")),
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

it("opens Desktop collection and search links, then clears them across tabs", () => {
  const { container } = render(
    <MemoryRouter initialEntries={["/apps/?tab=apps&category=media&q=hyper"]}>
      <StoreApps />
    </MemoryRouter>,
  );
  expect(container.querySelector('[href*="/store/hyperframes/"]')).toBeTruthy();
  expect(container.querySelector('[href*="/store/mail/"]')).toBeNull();
  fireEvent.click(screen.getByRole("tab", { name: "guides.mods" }));
  expect((screen.getByRole("searchbox") as HTMLInputElement).value).toBe("");
  expect(container.querySelector("li a")?.getAttribute("href")).toContain(
    "mod=photocraft-darkroom",
  );
  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "excalidraw-slides" },
  });
  expect(
    container.querySelector('[href*="mod=excalidraw-slides"]'),
  ).toBeTruthy();
  expect(
    container.querySelector('[href*="mod=photocraft-darkroom"]'),
  ).toBeNull();
});
it("leads Discover with apps and links directly into a category", () => {
  const { container } = render(
    <MemoryRouter initialEntries={["/apps/"]}>
      <StoreApps />
    </MemoryRouter>,
  );
  expect(container.querySelector("li a")?.getAttribute("href")).toContain(
    "/store/excalidraw/",
  );
  const button = screen.getAllByRole("button", { name: "store.seeAll" }).at(0);
  if (!button) throw new Error("Missing category link");
  fireEvent.click(button);
  expect(container.querySelector('[href*="/store/appflowy/"]')).toBeTruthy();
  expect(container.querySelector('[href*="/store/photocraft/"]')).toBeNull();
});

it.each([
  ["excalidraw-slides", "excalidraw"],
  ["photocraft-darkroom", "photocraft"],
  ["excalidraw-code-window", "excalidraw"],
])(
  "shows and opens the named mod %s even with stale catalog filters",
  (mod, app) => {
    render(
      <MemoryRouter
        initialEntries={[
          "/apps/?tab=mods&mod=" +
            mod +
            "&install=true&app=mail&q=stale&preview=store",
        ]}
      >
        <StoreApps />
      </MemoryRouter>,
    );
    expect(
      screen
        .getByRole("link", { name: "store.openInApp" })
        .getAttribute("href"),
    ).toBe("agentnative-app://store/mod/" + mod);
    expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe(app);
    expect(screen.queryByText(/stale/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "store.seeAllMods" }));
    expect(
      screen
        .getByRole("link", { name: "store.openInApp" })
        .getAttribute("href"),
    ).toBe("agentnative-app://store/?tab=mods");
  },
);

it.each(["excalidraw", "posthog", "figcraft", "mail"])(
  "prioritizes Agent-Native and offers a localized Mac download for %s",
  (id) => {
    const app = storeApps.find((app) => app.id === id);
    if (!app) throw new Error("Missing Store listing");
    render(
      <MemoryRouter>
        <AppDetail app={app} />
      </MemoryRouter>,
    );
    const source = screen.getByRole("link", { name: "store.source" });
    expect(source.getAttribute("href")).toBe(app.source);
    expect(source.parentElement).toBe(
      screen.getByRole("link", { name: "store.all" }).parentElement,
    );
    const open = screen.getByRole("link", { name: "store.openInAgentNative" });
    expect(open.getAttribute("href")).toBe("agentnative-app://store/app/" + id);
    const download = screen.getByRole("link", { name: "store.download" });
    expect(download.getAttribute("href")).toBe("/fr-fr/download/");
    expect(open.nextElementSibling).toBe(download);
    expect(screen.queryByText(/store\.(web|desktop|project)\b/)).toBeNull();
    expect(screen.queryByRole("link", { name: "store.open" })).toBeNull();
  },
);

it("resolves an incoming search and strips unknown parameters before returning to the app", () => {
  render(
    <MemoryRouter
      initialEntries={[
        "/apps/?tab=apps&category=develop&q=T3%20Code&install=true&mod=wrong",
      ]}
    >
      <StoreApps />
    </MemoryRouter>,
  );
  expect(screen.getByRole("searchbox").getAttribute("value")).toBe("T3 Code");
  expect(
    screen.getByRole("link", { name: "store.openInApp" }).getAttribute("href"),
  ).toBe("agentnative-app://store/?tab=apps&category=develop&q=T3+Code");
  expect(screen.getByText("T3 Code")).toBeTruthy();
  expect(screen.queryByText("FigCraft")).toBeNull();
});

it.each(["tab=apps&category=media", "tab=mods&app=t3"])(
  "keeps %s when the encoded query exceeds the Desktop URL limit",
  (filter) => {
    const base = "agentnative-app://store/?" + filter;
    const query = "図".repeat(256);
    render(
      <MemoryRouter
        initialEntries={[
          "/apps/?" + filter + "&q=" + encodeURIComponent(query),
        ]}
      >
        <StoreApps />
      </MemoryRouter>,
    );
    expect(
      screen
        .getByRole("link", { name: "store.openInApp" })
        .getAttribute("href"),
    ).toBe(base);
  },
);

it("never forwards an unrecognized mod or invokes an action", () => {
  render(
    <MemoryRouter
      initialEntries={["/apps/?tab=mods&mod=..%2Finstall&app=t3&run=yes"]}
    >
      <StoreApps />
    </MemoryRouter>,
  );
  expect(
    screen.getByRole("link", { name: "store.openInApp" }).getAttribute("href"),
  ).toBe("agentnative-app://store/?tab=mods&app=t3");
});

it("uses the selected mod for the link preview and ignores arbitrary query text", () => {
  const meta = storeAppsMeta("?tab=mods&mod=excalidraw-dark&q=private-text");
  expect(meta).toContainEqual({
    property: "og:title",
    content: "Fixed Dark Mode · Agent-Native",
  });
  expect(JSON.stringify(meta)).not.toContain("private-text");
  expect(storeAppsMeta("?tab=mods&mod=unknown")).toEqual(STORE_META.apps);
  expect(storeAppsMeta("?tab=apps&mod=excalidraw-dark")).toEqual(
    STORE_META.apps,
  );
});

it.each(["chat", "readest"])(
  "keeps retired %s links accessible without a Desktop action",
  (id) => {
    const retired = apps.find((app) => app.id === id);
    if (!retired) throw new Error("Missing legacy listing");
    render(
      <MemoryRouter>
        <AppDetail app={retired} />
      </MemoryRouter>,
    );
    expect(document.querySelector('a[href^="agentnative-app:"]')).toBeNull();
    expect(
      screen
        .getByRole("link", {
          name: id === "chat" ? "store.view" : "store.open",
        })
        .getAttribute("href"),
    ).toBe(id === "chat" ? "/fr-fr/apps/chat/" : retired.url);
  },
);

it("opens a link-only listing without exposing an empty source link", () => {
  const listing = apps.find((app) => app.id === "chat");
  if (!listing) throw new Error("Missing unlisted app fixture");
  render(
    <MemoryRouter>
      <AppDetail
        app={{
          ...listing,
          id: "docs",
          name: "Docs",
          linkOnly: true,
          source: "",
          url: "",
        }}
      />
    </MemoryRouter>,
  );
  expect(screen.queryByRole("link", { name: "store.source" })).toBeNull();
  expect(
    screen
      .getByRole("link", { name: "store.openInAgentNative" })
      .getAttribute("href"),
  ).toBe("agentnative-app://store/app/docs");
});
