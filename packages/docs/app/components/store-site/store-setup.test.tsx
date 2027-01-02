// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { SnackbarProvider } from "../website-redesign/ds/snackbar";
import { storeDestination } from "./store-destination";
import { modName } from "./store-mods-copy";
import { isReleasedMod, mods } from "./store-mods-data";
import { StoreActions, MakeModAction } from "./store-open";

vi.mock("@agent-native/core/client/analytics", () => ({ trackEvent: vi.fn() }));
const release = {
  tag: "v1.2.3",
  version: "1.2.3",
  pub_date: null,
  assets: ["mac-arm64", "mac-x64", "linux-appimage-x64"].map((kind) => ({
    kind,
    name: kind,
    size: 123,
    url:
      "https://github.com/BuilderIO/agent-native-desktop-releases/releases/download/v1.2.3/" +
      kind,
  })),
};
function renderStore(ua: string, content: ReactElement) {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(ua);
  return render(content, {
    wrapper: ({ children }) => (
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <SnackbarProvider>
          <MemoryRouter>{children}</MemoryRouter>
        </SnackbarProvider>
      </AgentNativeI18nProvider>
    ),
  });
}

function show(
  ua: string,
  id = "filmcraft",
  type: "app" | "mod" = "app",
  options: { hidePublisherLink?: boolean; align?: "start" | "end" } = {},
) {
  renderStore(ua, <StoreActions type={type} id={id} {...options} />);
}
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});
// oracle-change: A RAW export failure must not disable installation.
it.each([
  ["app", "lightcraft"],
  ["mod", "lightcraft-focus-peaking"],
  ["mod", "lightcraft-blink-compare"],
] as const)("keeps the %s download for %s available", (type, id) => {
  show("Macintosh; Intel Mac OS X", id, type);
  expect(screen.getByRole("link", { name: /^Get/ }).getAttribute("href")).toBe(
    "/download/#store=" + type + "/" + id,
  );
});
// oracle-change: the Get dialog now names Agent-Native before download and opens the selected listing after installation.
it("keeps FilmCraft selected from the installer chooser through the Desktop link", async () => {
  const fetch = vi.fn(async () => Response.json(release));
  vi.stubGlobal("fetch", (url: string) =>
    url.includes("auth/session") ? Promise.resolve(Response.json({})) : fetch(),
  );
  show("Macintosh; Intel Mac OS X");
  const get = screen.getByRole("link", { name: "Get FilmCraft" });
  expect(fetch).not.toHaveBeenCalled();
  expect(get.getAttribute("href")).toMatch(/download\/#store=app\/filmcraft$/);
  fireEvent.click(get);
  const dialog = within(screen.getByRole("dialog"));
  fireEvent.click(
    await dialog.findByRole("button", { name: "Get via Agent-Native" }),
  );
  const arm = await dialog.findByRole("link", {
    name: "Download for Apple Silicon",
  });
  expect(arm.getAttribute("href")).toBe(release.assets.at(0)?.url);
  expect(
    dialog
      .getByRole("link", { name: "Download for Intel" })
      .getAttribute("href"),
  ).toBe(release.assets.at(1)?.url);
  fireEvent.click(arm);
  expect(
    dialog
      .getByRole("link", { name: "Open FilmCraft in Agent-Native" })
      .getAttribute("href"),
  ).toBe("agentnative-app://store/app/filmcraft");
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(get);
  fireEvent.click(
    await screen.findByRole("button", { name: "Get via Agent-Native" }),
  );
  expect(
    await screen.findByRole("link", { name: "Download for Intel" }),
  ).toBeDefined();
  expect(screen.queryByText("Continue with FilmCraft")).toBeNull();
});
it("recovers from an unavailable release without losing PhotoCraft", async () => {
  vi.stubGlobal("fetch", async (url: string, options?: RequestInit) =>
    url.includes("auth/session")
      ? Response.json({})
      : options?.cache === "reload"
        ? Response.json(release)
        : new Response(null, { status: 503 }),
  );
  show("Linux x86_64", "photocraft");
  fireEvent.click(screen.getByRole("link", { name: "Get PhotoCraft" }));
  fireEvent.click(await screen.findByRole("button", { name: "Retry" }));
  const linux = await screen.findByRole("link", {
    name: "Get via Agent-Native",
  });
  expect(linux.getAttribute("href")).toBe(release.assets.at(2)?.url);
  fireEvent.click(linux);
  expect(
    screen
      .getByRole("link", { name: "Open PhotoCraft in Agent-Native" })
      .getAttribute("href"),
  ).toBe("agentnative-app://store/app/photocraft");
});
it.each([
  ["app", "immich", 1],
  ["mod", "immich-compare-details", 1],
  ["app", "photocraft", 0],
  ["mod", "photocraft-darkroom", 0],
] as const)("marks Linux-only listings by Get: %s %s", (type, id, count) => {
  vi.stubGlobal("fetch", async () => Response.json(release));
  show("Macintosh; Intel Mac OS X", id, type);
  expect(screen.getAllByRole("link", { name: /^Get / })).toHaveLength(1);
  expect(screen.queryAllByText("Linux only")).toHaveLength(count);
  cleanup();
  show("iPhone", id, type);
  expect(screen.queryAllByText("Linux only")).toHaveLength(count);
  fireEvent.click(screen.getByRole("button", { name: /^Get / }));
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.queryAllByText("Linux only")).toHaveLength(count);
  expect(dialog.queryAllByText("macOS")).toHaveLength(1 - count);
});
it("says when Get offers a saved installer and replaces it on retry", async () => {
  const saved = {
    ...release,
    tag: "v1.0.0",
    version: "1.0.0",
    assets: release.assets.map((asset) => ({
      ...asset,
      url: asset.url.replace("v1.2.3", "v1.0.0"),
    })),
  };
  localStorage.setItem(
    "agent-native-desktop-download-manifest-v2-production",
    JSON.stringify(saved),
  );
  vi.stubGlobal("fetch", async (url: string, options?: RequestInit) =>
    !url.includes("desktop-latest")
      ? Response.json({})
      : options?.cache === "reload"
        ? Response.json(release)
        : new Response(null, { status: 503 }),
  );
  show("Linux x86_64", "photocraft");
  fireEvent.click(screen.getByRole("link", { name: "Get PhotoCraft" }));
  const href = () =>
    screen
      .getByRole("link", { name: "Get via Agent-Native" })
      .getAttribute("href");
  expect((await screen.findByRole("alert")).textContent).toContain("1.0.0");
  expect(href()).toBe(saved.assets[2]?.url);
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await waitFor(() => expect(href()).toBe(release.assets[2]?.url));
  expect(screen.queryByRole("alert")).toBeNull();
});
it("does not offer Mac binaries to Windows visitors", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json(release)),
  );
  show("Windows NT");
  fireEvent.click(screen.getByRole("link", { name: "Get FilmCraft" }));
  expect(
    await screen.findByText("Installer unavailable for this platform"),
  ).toBeDefined();
  expect(screen.queryByRole("link", { name: "Download for Intel" })).toBeNull();
  expect(
    screen.getByRole("link", { name: "Other downloads" }).getAttribute("href"),
  ).toContain("#store=app/filmcraft");
});

it.each([
  ["arm", "Apple Silicon"],
  ["x86", "Intel"],
])(
  "prefers the %s Mac installer and preloads on focus",
  async (architecture, label) => {
    const fetch = vi.fn(async () => Response.json(release));
    vi.stubGlobal("fetch", (url: string) =>
      !url.includes("desktop-latest")
        ? Promise.resolve(Response.json({}))
        : fetch(),
    );
    Object.defineProperty(navigator, "userAgentData", {
      configurable: true,
      value: { getHighEntropyValues: async () => ({ architecture }) },
    });
    try {
      show("Macintosh; Intel Mac OS X");
      const get = screen.getByRole("link", { name: "Get FilmCraft" });
      fireEvent.focus(get);
      expect(fetch).toHaveBeenCalledTimes(1);
      fireEvent.click(get);
      const options = await within(screen.getByRole("dialog")).findAllByRole(
        "link",
        { name: "Get via Agent-Native" },
      );
      expect(options).toHaveLength(1);
      expect(options[0]?.getAttribute("title")).toContain(label);
      expect(options[0]?.getAttribute("href")).toBe(
        release.assets[architecture === "arm" ? 0 : 1]?.url,
      );
      expect(screen.queryByRole("link", { name: /Download for/ })).toBeNull();
      expect(fetch).toHaveBeenCalledTimes(1);
    } finally {
      Reflect.deleteProperty(navigator, "userAgentData");
    }
  },
);

it.each([
  ["gridcraft", "agentnative-app://store/?tab=mods&app=gridcraft"],
  ["univer", "agentnative-app://store/?tab=mods&app=univer"],
  ["all", "agentnative-app://store/?tab=mods"],
  ["codeedit", "agentnative-app://store/?tab=mods"],
])(
  "opens mod creation from %s without starting an install",
  async (appId, href) => {
    vi.stubGlobal("fetch", async () => Response.json(release));
    renderStore("Macintosh; Intel Mac OS X", <MakeModAction appId={appId} />);
    const trigger = screen.getByRole("link", { name: "Make your own mod" });
    // oracle-change: This button leads to Get Agent-Native instead of the docs.
    expect(trigger.getAttribute("href")).toMatch(
      /^\/download\/(#store=app\/|$)/,
    );
    fireEvent.click(trigger);
    const modal = within(
      screen.getByRole("dialog", { name: "Make your own mod" }),
    );
    expect(modal.getAllByRole("listitem")).toHaveLength(3);
    const open = () =>
      modal.getByRole("link", { name: "Open Mods" }).getAttribute("href");
    expect(open()).toBe(href);
    const install = await modal.findByRole("link", {
      name: "Download for Apple Silicon",
    });
    fireEvent.click(install);
    expect(open()).toBe(href);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  },
);

it("keeps both Agent-Native paths without the publisher download on a Store listing", async () => {
  vi.stubGlobal("fetch", async () => Response.json(release));
  show("Linux x86_64", "ghostty", "app", { hidePublisherLink: true });
  fireEvent.click(screen.getByRole("link", { name: "Get Ghostty" }));
  const modal = within(screen.getByRole("dialog"));
  await modal.findByRole("link", { name: "Get via Agent-Native" });
  expect(
    modal.queryByRole("link", { name: "Download from ghostty.org" }),
  ).toBeNull();
  expect(
    modal
      .getByRole("link", { name: "Open Ghostty’s listing" })
      .getAttribute("href"),
  ).toBe("agentnative-app://store/app/ghostty");
});

it("offers the official Ghostty download separately from the installer and returns to the same app", async () => {
  vi.stubGlobal("fetch", async () => Response.json(release));
  show("Linux x86_64", "ghostty");
  fireEvent.click(screen.getByRole("link", { name: "Get Ghostty" }));
  const modal = within(screen.getByRole("dialog", { name: "Get Ghostty" }));
  const publisher = modal.getByRole("link", {
    name: "Download from ghostty.org",
  });
  expect(publisher.getAttribute("href")).toBe("https://ghostty.org/download");
  expect(publisher.querySelector("img,svg")).toBeNull();
  const desktop = "agentnative-app://store/app/ghostty";
  expect(
    modal
      .getByRole("link", { name: "Open Ghostty’s listing" })
      .getAttribute("href"),
  ).toBe(desktop);
  const install = await modal.findByRole("link", {
    name: "Get via Agent-Native",
  });
  expect(install.getAttribute("href")).toBe(release.assets[2]?.url);
  fireEvent.click(install);
  expect(
    modal.getByRole("heading", { name: "Downloading Agent-Native" }),
  ).toBeDefined();
  expect(modal.getAllByRole("listitem")).toHaveLength(2);
  expect(
    modal
      .getByRole("link", { name: "Open Ghostty in Agent-Native" })
      .getAttribute("href"),
  ).toBe(desktop);
  expect(
    modal
      .getByRole("link", { name: /Try downloading again/ })
      .getAttribute("href"),
  ).toBe(install.getAttribute("href"));
});

it.each(["drawio", "handy", "hex", "meetily", "openwhispr"] as const)(
  "opens the %s search without changing the download link or label",
  async (id) => {
    vi.stubGlobal("fetch", async () => Response.json(release));
    renderStore("Linux", <StoreActions type="app" id={id} guide />);
    const get = screen.getByRole("link", { name: /^Get / });
    expect(get.getAttribute("href")).toBe("/download/#store=app/" + id);
    fireEvent.click(get);
    fireEvent.click(
      await screen.findByRole("button", { name: /Get via Agent-Native/ }),
    );
    const open = await screen.findByRole("link", {
      name: "Open in Agent-Native",
    });
    expect(open.getAttribute("href")).toBe(
      "agentnative-app://store/?tab=apps&q=" + id,
    );
  },
);

// oracle-change: public Desktop 0.2.2600 opens draw.io mods directly on their own mod pages.
it("opens draw.io mods directly in Desktop", () => {
  for (const id of ["drawio-loose-connectors", "drawio-compare-revisions"])
    expect(storeDestination({ type: "mod", id })?.desktop).toBe(
      "agentnative-app://store/mod/" + id,
    );
});

it("keeps the search destination for apps without a detail route", async () => {
  vi.stubGlobal("fetch", async () => Response.json(release));
  show("Linux x86_64", "codeedit");
  fireEvent.click(screen.getByRole("link", { name: "Get CodeEdit" }));
  const find = () =>
    screen
      .getByRole("link", { name: "Find CodeEdit in Apps & Mods" })
      .getAttribute("href");
  expect(find()).toBe("agentnative-app://store/?tab=apps&q=codeedit");
  fireEvent.click(
    await screen.findByRole("link", { name: "Get via Agent-Native" }),
  );
  expect(find()).toBe("agentnative-app://store/?tab=apps&q=codeedit");
});

// oracle-change: mod setup opens directly in Desktop via "Open in Agent-Native" at both steps without listing instructions or Other downloads, and keeps retry.
const direct = [
  "figcraft-classic-tools",
  "mail-split-pane",
  "ghostty-toggle-tabs",
  "ghostty-fix-this-error",
  "helio-custom-scale",
];
it.each([
  ...direct.map((id) => [
    id,
    "Open in Agent-Native",
    "agentnative-app://store/mod/" + id,
  ]),
  [
    "dbeaver-query-studio",
    "Open in Agent-Native",
    "agentnative-app://store/app/dbeaver",
  ],
])(
  "keeps %s selected before and after the download starts",
  async (id, label, desktop) => {
    vi.stubGlobal("fetch", async () => Response.json(release));
    show("Linux x86_64", id, "mod", { hidePublisherLink: false });
    const get = screen.getByRole("link", { name: "Get this mod" });
    expect(get.getAttribute("href")).toBe("/download/#store=mod/" + id);
    expect(document.querySelector('a[href^="agentnative-app:"]')).toBeNull();
    fireEvent.click(get);
    const modal = within(
      screen.getByRole("dialog", { name: "Get " + modName(id) }),
    );
    const open = () =>
      modal.getByRole("link", { name: label }).getAttribute("href");
    expect(open()).toBe(desktop);
    expect(modal.queryByText(/standard version|^Download from/)).toBeNull();
    expect(modal.queryByText(/listing, choose .* under Mods/)).toBeNull();
    expect(modal.queryByRole("link", { name: "Other downloads" })).toBeNull();
    const install = await modal.findByRole("link", {
      name: "Download Agent-Native",
    });
    expect(install.getAttribute("href")).toBe(release.assets[2]?.url);
    expect(
      install.closest<HTMLElement>("[data-store-mod]")?.dataset.storeMod,
    ).toBe(id);
    fireEvent.click(install);
    expect(open()).toBe(desktop);
    expect(modal.queryByText(/^Choose Get on the/)).toBeNull();
    expect(modal.queryByText(/listing, choose .* under Mods/)).toBeNull();
    expect(modal.queryByRole("link", { name: "Other downloads" })).toBeNull();
    expect(
      modal
        .getByRole("link", { name: /Try downloading again/ })
        .getAttribute("href"),
    ).toBe(release.assets[2]?.url);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(get));
  },
);

it("gives every released mod the way into Desktop that fits it", () => {
  vi.stubGlobal("fetch", async () => new Response(null, { status: 503 }));
  const terminal: string[] = [];
  const kinds: Record<string, string[]> = {
    mod: [],
    app: [],
    search: [],
    terminal,
    none: [],
  };
  // Load the docs catalog once. A fresh key resets the dialog for each mod.
  const { rerender } = renderStore("Macintosh; Intel Mac OS X", <></>);
  for (const mod of mods.filter(isReleasedMod)) {
    rerender(<StoreActions key={mod.id} type="mod" id={mod.id} />);
    const get = screen.queryByRole("link", { name: "Get this mod" });
    if (get) fireEvent.click(get);
    const links = document.querySelectorAll('a[href^="agentnative-app:"]');
    const found = [...links].map(
      (link) => link.textContent + " " + link.getAttribute("href"),
    );
    const store = " agentnative-app://store/";
    const kind = !get
      ? screen.queryByRole("button", { name: "Use the terminal or your agent" })
        ? "terminal"
        : "none"
      : found.join() === "Open in Agent-Native" + store + "mod/" + mod.id
        ? "mod"
        : found.join() === "Open in Agent-Native" + store + "app/" + mod.app
          ? "app"
          : "wrong " + found.join();
    (kinds[kind] ??= []).push(mod.id);
  }
  // oracle-change: named by app, so a new VS Code mod needs no new count here.
  expect(terminal.sort()).toEqual(
    [
      ...mods
        .filter((mod) => mod.app === "vscode" && isReleasedMod(mod))
        .map((mod) => mod.id),
      "ghostty-tag-agent",
      "zed-test-screenshot",
    ].sort(),
  );
  // oracle-change: Desktop 0.2.2233 opens Smooth brush v2 directly.
  expect(kinds.mod).toContain("photocraft-keep-the-warp");
  expect(kinds.mod).toContain("photocraft-smooth-brush");
  // oracle-change: Desktop 0.2.2527 opens Explode layers directly.
  expect(kinds.mod).toContain("figcraft-explode-layers");
  expect(kinds.mod).toContain("thread-compaction");
  expect(kinds.mod).toEqual(
    expect.arrayContaining([
      "j3-code",
      "foyer",
      "foyer-fleet",
      "foyer-activity",
      "workspace-panel",
      "image-switcher",
      "captains",
      "notecraft-show-backlinks",
      "notecraft-find-broken-links",
      "excalidraw-run-diagram",
    ]),
  );
  expect(
    Object.fromEntries(
      Object.entries(kinds).map(([kind, ids]) => [kind, ids.length]),
    ),
  ).toEqual({
    // oracle-change: excalidraw-dark was retired from the Store catalog, and public Desktop 0.2.2600 opens 25 more mods directly on their own mod pages (including Ghostty, Kdenlive, Audacity, MuseScore, Helio, draw.io, CodeEdit, Compositor, Lapce, RustyFiles, Zed, OpenClaw, code-server, Syncthing).
    // oracle-change: Thread Compaction Mode now has its own T3 mod page.
    // oracle-change: Four existing source packages now have their own Store listings.
    // oracle-change: Four T3 packages now open their own mod pages.
    // oracle-change: PhotoCraft Turbo opens its own mod page.
    // oracle-change: Foyer and its two standalone tools each open a mod page.
    mod: 206,
    app: 4,
    search: 0,
    terminal: terminal.length,
    none: 4,
  });
});

it("puts the terminal icon before a right-aligned Get and after a left-aligned one", () => {
  const order = () =>
    [...document.querySelectorAll("a, button")].map((control) => [
      control.textContent || control.getAttribute("aria-label"),
      control.parentElement?.className,
    ]);
  show("Macintosh; Intel Mac OS X", "figcraft-classic-tools", "mod");
  const get = "Get this mod";
  const terminal = "Use the terminal or your agent";
  expect(order().map(([name]) => name)).toEqual([terminal, get, terminal]);
  expect(order()[0]?.[1]).toBe("max-sm:hidden");
  expect(order()[2]?.[1]).toBe("sm:hidden");
  cleanup();
  show("Macintosh; Intel Mac OS X", "figcraft-classic-tools", "mod", {
    align: "start",
  });
  expect(order().map(([name]) => name)).toEqual([get, terminal]);
});

it("goes straight to setup when the publisher only has source code", async () => {
  vi.stubGlobal("fetch", async () => Response.json(release));
  renderStore("Linux", <StoreActions type="app" id="storybook" guide />);
  fireEvent.click(screen.getByRole("link", { name: /^Get / }));
  const setup = within(await screen.findByRole("dialog"));
  expect(
    setup.getByRole("link", { name: "View source" }).getAttribute("href"),
  ).toBe("https://github.com/storybookjs/storybook");
  expect(
    setup.getByRole("link", { name: /Open Storybook/ }).getAttribute("href"),
  ).toBe("agentnative-app://store/app/storybook");
});

it("opens the web editor for the draw.io walkthrough", async () => {
  renderStore(
    "Macintosh",
    <StoreActions type="app" id="drawio" guide="task" />,
  );
  fireEvent.click(screen.getByRole("link", { name: "Get draw.io" }));
  const link = within(await screen.findByRole("dialog")).getByRole("link", {
    name: /Open standard draw.io/,
  });
  expect(link.getAttribute("href")).toBe("https://app.diagrams.net/");
  expect(link.getAttribute("target")).toBe("_blank");
});

it.each([
  [
    "drawio",
    "App only",
    "Download draw.io Desktop without Agent-Native’s customization tools.",
    "https://github.com/jgraph/drawio-desktop/releases/latest",
  ],
  [
    "squoosh",
    "Open standard Squoosh",
    "Use Squoosh in your browser without Agent-Native’s customization tools.",
    "https://squoosh.app/",
  ],
  [
    "actual-budget",
    "App only",
    "Download Actual Budget without Agent-Native’s customization tools.",
    "https://github.com/actualbudget/actual/releases/latest",
  ],
  [
    "lapce",
    "App only",
    "Download Lapce without Agent-Native’s customization tools.",
    "https://github.com/lapce/lapce/releases/latest",
  ],
  [
    "meetily",
    "App only",
    "Download Meetily Community without Agent-Native’s customization tools.",
    "https://github.com/Zackriya-Solutions/meetily/releases/latest",
  ],
  [
    "dbeaver",
    "App only",
    "Download DBeaver without Agent-Native’s customization tools.",
    "https://dbeaver.io/download/",
  ],
  [
    "hyperframes",
    "App only",
    "Download HyperFrames without Agent-Native’s customization tools.",
    "https://hyperframes.studio/download",
  ],
] as const)(
  "describes the publisher destination for %s",
  async (id, title, note, href) => {
    renderStore("iPhone", <StoreActions type="app" id={id} guide />);
    fireEvent.click(screen.getByRole("link", { name: /^Get / }));
    const menu = within(await screen.findByRole("dialog"));
    expect(
      menu.getByRole("button", { name: /Get via Agent-Native Recommended/ }),
    ).toBeTruthy();
    const link = menu.getByRole("link");
    expect(link.getAttribute("href")).toBe(href);
    expect(within(link).getByText(title)).toBeTruthy();
    expect(within(link).getByText(note)).toBeTruthy();
  },
);

it.each([false, true])(
  "shows the Get HyperFrames picker with Agent-Native and standalone download (link %s)",
  async (link) => {
    vi.stubGlobal("fetch", async () => Response.json(release));
    renderStore(
      "Linux",
      <StoreActions type="app" id="hyperframes" guide link={link} />,
    );
    const get = screen.getByRole("link", { name: "Get HyperFrames" });
    expect(get.querySelector("svg")).toBeTruthy();
    fireEvent.click(get);
    const choice = within(
      await screen.findByRole("dialog", { name: "Get HyperFrames" }),
    );
    expect(
      choice.getByRole("button", { name: /Get via Agent-Native Recommended/ }),
    ).toBeTruthy();
    expect(
      choice.getByRole("link", { name: /App only/ }).getAttribute("href"),
    ).toBe("https://hyperframes.studio/download");
  },
);

it.each([false, true])(
  "offers the publisher before guide setup (price row %s)",
  async (outline) => {
    vi.stubGlobal("fetch", async () => Response.json(release));
    renderStore(
      "Linux",
      <StoreActions type="app" id="dbeaver" guide outline={outline} />,
    );
    const get = screen.getByRole("link", { name: "Get DBeaver" });
    fireEvent.click(get);
    const choice = within(
      await screen.findByRole("dialog", { name: "Get DBeaver" }),
    );
    expect(
      choice.getByRole("link", { name: /App only/ }).getAttribute("href"),
    ).toBe("https://dbeaver.io/download/");
    const primary = choice.getByRole("button", {
      name: /Get via Agent-Native Recommended/,
    });
    expect(primary.contains(choice.getByText("Recommended"))).toBe(true);
    fireEvent.click(primary);
    const setup = within(
      await screen.findByRole("dialog", {
        name: "Get DBeaver via Agent-Native",
      }),
    );
    expect(
      setup
        .getByRole("link", { name: "Open in Agent-Native" })
        .getAttribute("href"),
    ).toBe("agentnative-app://store/app/dbeaver");
    fireEvent.click(
      await setup.findByRole("link", { name: /Download for Linux/ }),
    );
    expect(await screen.findByText("Finish setting up DBeaver")).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "Open in Agent-Native" })
        .getAttribute("href"),
    ).toBe("agentnative-app://store/app/dbeaver");
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(document.activeElement).toBe(get));
  },
);
it("keeps App only on phones and opens desktop sharing for Agent-Native", async () => {
  vi.stubGlobal("fetch", async () => Response.json(release));
  renderStore("iPhone", <StoreActions type="app" id="dbeaver" guide />);
  fireEvent.click(screen.getByRole("link", { name: "Get DBeaver" }));
  expect(
    screen.getByRole("link", { name: /App only/ }).getAttribute("href"),
  ).toBe("https://dbeaver.io/download/");
  fireEvent.click(screen.getByRole("button", { name: /Get via Agent-Native/ }));
  expect(await screen.findByText(/Get Agent.Native for desktop/)).toBeTruthy();

  const mail = await screen.findByRole("link", {
    name: "Email the link with your mail app",
  });
  const draft = new URL(mail.getAttribute("href") ?? "");
  expect(draft.protocol).toBe("mailto:");
  expect(draft.searchParams.get("body")).toBe(
    "https://www.agent-native.com/download/#store=app/dbeaver",
  );
});
it.each([502, 429])(
  "keeps the app link available after email returns %s",
  async (status) => {
    vi.stubGlobal("fetch", async (url: string) =>
      url === "/api/desktop-link"
        ? Response.json({ ok: false }, { status })
        : Response.json({ ...release, desktopLinkEmail: true }),
    );
    renderStore("iPhone", <StoreActions type="app" id="dbeaver" guide />);
    fireEvent.click(screen.getByRole("link", { name: "Get DBeaver" }));
    fireEvent.click(
      screen.getByRole("button", { name: /Get via Agent-Native/ }),
    );
    fireEvent.change(await screen.findByRole("textbox"), {
      target: { value: "tester@example.org" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Email me the link" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(
      (await screen.findByRole("link", { name: /your mail app/ })).getAttribute(
        "href",
      ),
    ).toContain("%23store%3Dapp%2Fdbeaver");
  },
);

it("keeps the mobile dialog readable when the browser reports a tiny viewport", async () => {
  vi.stubGlobal("fetch", async () =>
    Response.json({ ...release, desktopLinkEmail: true }),
  );
  renderStore("iPhone", <StoreActions type="app" id="dbeaver" guide />);
  fireEvent.click(screen.getByRole("link", { name: "Get DBeaver" }));
  fireEvent.click(screen.getByRole("button", { name: /Get via Agent-Native/ }));
  const dialog = await screen.findByRole("dialog");
  // In-app browsers such as X's report a 90dvh of only a few dozen pixels, which
  // collapsed this dialog to its title row. The height needs a floor.
  expect(dialog.className).toContain("max-h-[max(90dvh,");
  expect(
    within(dialog).getByRole("button", { name: "Email me the link" }),
  ).toBeTruthy();
});

it.each([
  ["app", "anarlog", "Anarlog"],
  ["app", "yogurt", "Yogurt"],
  ["app", "kdenlive", "Kdenlive"],
  ["mod", "kdenlive-cut-pauses", "Kdenlive"],
  ["mod", "kdenlive-vertical-copy", "Kdenlive"],
] as const)(
  "opens the %s %s listing for %s on Apple silicon",
  async (type, id, name) => {
    vi.stubGlobal("fetch", async () => Response.json(release));
    show("Macintosh; Intel Mac OS X", id, type);
    const get = screen.getByRole("link", { name: /^Get/ });
    expect(get.getAttribute("href")).toBe(
      "/download/#store=" + type + "/" + id,
    );
    fireEvent.click(get);
    const dialog = within(screen.getByRole("dialog"));
    const arm = await dialog.findByTitle("Download for Apple Silicon");
    expect(arm.getAttribute("href")).toBe(release.assets.at(0)?.url);
    expect(dialog.queryByText(/Download for Intel|npx/)).toBeNull();
    fireEvent.click(arm);
    // oracle-change: kdenlive mods now open their mod page directly via Open in Agent-Native.
    expect(
      dialog
        .getByRole("link", {
          name:
            type === "mod"
              ? "Open in Agent-Native"
              : new RegExp("Open " + name),
        })
        .getAttribute("href"),
    ).toBe(
      type === "mod"
        ? "agentnative-app://store/mod/" + id
        : "agentnative-app://store/app/" + name.toLowerCase(),
    );
  },
);

// oracle-change: A customization link chooses Agent-Native in a single click.
it.each([
  ["excalidraw", "Excalidraw"],
  ["open-webui", "Open WebUI"],
])("opens Agent-Native setup directly for %s", async (id, name) => {
  vi.stubGlobal("fetch", async () => Response.json(release));
  const label = "Get " + name + " with Agent-Native";
  renderStore(
    "Macintosh; Intel Mac OS X",
    <StoreActions type="app" id={id} guide="task" agentNativeLabel={label} />,
  );
  const get = screen.getByRole("link", { name: label });
  expect(get.textContent).toBe("Download");
  expect(get.querySelector("svg")).toBeTruthy();
  expect(screen.getByText(label)).toBeTruthy();
  expect(get.getAttribute("href")).toBe("/download/#store=app/" + id);
  fireEvent.click(get);
  const dialog = within(screen.getByRole("dialog"));
  expect(
    dialog
      .getByRole("link", { name: "Open in Agent-Native" })
      .getAttribute("href"),
  ).toBe("agentnative-app://store/app/" + id);
  expect(
    await dialog.findByRole("button", { name: "Choose an installer" }),
  ).toBeTruthy();
  expect(
    dialog.getByRole("heading", { name: "Get " + name + " via Agent-Native" }),
  ).toBeTruthy();
});

it("keeps Ghostty CLI mod terminal-only without any Desktop deep link", () => {
  show("Macintosh; Intel Mac OS X", "ghostty-tag-agent", "mod");
  expect(screen.queryByRole("link", { name: "Get this mod" })).toBeNull();
  expect(document.querySelector('a[href^="agentnative-app:"]')).toBeNull();
  const terminal = screen.getByRole("button", {
    name: "Use the terminal or your agent",
  });
  fireEvent.click(terminal);
  expect(
    screen.getByText("npx an-mod@latest ghostty ghostty-tag-agent"),
  ).toBeTruthy();
});

it("keeps Retry and omits Other downloads on mod manifest failure", async () => {
  vi.stubGlobal("fetch", async (url: string, options?: RequestInit) =>
    url.includes("auth/session")
      ? Response.json({})
      : options?.cache === "reload"
        ? Response.json(release)
        : new Response(null, { status: 503 }),
  );
  show("Linux x86_64", "ghostty-toggle-tabs", "mod");
  fireEvent.click(screen.getByRole("link", { name: "Get this mod" }));
  const modal = within(screen.getByRole("dialog"));
  const retry = await modal.findByRole("button", { name: "Retry" });
  expect(modal.queryByRole("link", { name: "Other downloads" })).toBeNull();
  expect(
    modal
      .getByRole("link", { name: "Open in Agent-Native" })
      .getAttribute("href"),
  ).toBe("agentnative-app://store/mod/ghostty-toggle-tabs");
  fireEvent.click(retry);
  expect(
    await modal.findByRole("link", { name: "Download Agent-Native" }),
  ).toBeTruthy();
});
