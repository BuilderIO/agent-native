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
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../../i18n";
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
function show(
  ua: string,
  id = "filmcraft",
  type: "app" | "mod" = "app",
  options: { hidePublisherLink?: boolean; align?: "start" | "end" } = {},
) {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(ua);
  render(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>
        <StoreActions type={type} id={id} {...options} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
}
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});
it.each([
  ["app", "lightcraft", "a crash with RAW photos"],
  ["mod", "lightcraft-focus-peaking", "a crash with RAW photos"],
  ["app", "opendaw", "saving in the Mac app"],
  ["mod", "opendaw-select-alternates", "saving in the Mac app"],
  ["mod", "opendaw-strip-silence", "saving in the Mac app"],
  ["app", "svgedit", "saving in the Mac app"],
  ["mod", "svgedit-merge-shades", "saving in the Mac app"],
  ["mod", "svgedit-select-matching-paint", "saving in the Mac app"],
] as const)("says why Get is paused on the %s page of %s", (type, id, fix) => {
  show("Macintosh; Intel Mac OS X", id, type);
  expect(screen.getByText(`Get is paused while we fix ${fix}.`)).toBeTruthy();
  expect(screen.queryByRole("link")).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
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
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(
      "Macintosh; Intel Mac OS X",
    );
    vi.stubGlobal("fetch", async () => Response.json(release));
    render(
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <MemoryRouter>
          <MakeModAction appId={appId} />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );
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

const direct = ["figcraft-classic-tools", "mail-split-pane"];
it.each([
  ...direct.map((id) => [
    id,
    "Open in Agent-Native",
    "agentnative-app://store/mod/" + id,
  ]),
  [
    "ghostty-fix-this-error",
    "Open Ghostty",
    "agentnative-app://store/app/ghostty",
  ],
  [
    "helio-custom-scale",
    "Find Helio in Apps & Mods",
    "agentnative-app://store/?tab=apps&q=helio",
  ],
])(
  "keeps %s selected before and after the download starts",
  async (id, label, desktop) => {
    vi.stubGlobal("fetch", async () => Response.json(release));
    show("Linux x86_64", id, "mod", { hidePublisherLink: false });
    const get = screen.getByRole("link", { name: "Get it in Agent-Native" });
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
    const install = await modal.findByRole("link", {
      name: "Get via Agent-Native",
    });
    expect(install.getAttribute("href")).toBe(release.assets[2]?.url);
    expect(
      install.closest<HTMLElement>("[data-store-mod]")?.dataset.storeMod,
    ).toBe(id);
    fireEvent.click(install);
    expect(open()).toBe(desktop);
    expect(modal.queryByText(/^Choose Get on the/)).toBeNull();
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
  for (const mod of mods.filter(isReleasedMod)) {
    show("Macintosh; Intel Mac OS X", mod.id, "mod");
    const get = screen.queryByRole("link", { name: "Get it in Agent-Native" });
    if (get) fireEvent.click(get);
    const links = document.querySelectorAll('a[href^="agentnative-app:"]');
    const found = [...links].map(
      (link) => link.textContent + " " + link.getAttribute("href"),
    );
    const store = " agentnative-app://store/";
    const kind = !get
      ? screen.queryByRole("button", { name: "Install from the terminal" })
        ? "terminal"
        : "none"
      : found.join() === "Open in Agent-Native" + store + "mod/" + mod.id
        ? "mod"
        : /^Open [^,]+ agentnative-app:\/\/store\/app\/([a-z0-9-]+)$/.exec(
              found.join(),
            )?.[1] === mod.app
          ? "app"
          : /^Find [^,]+ in Apps & Mods agentnative-app:\/\/store\/\?tab=apps&q=([a-z0-9-]+)$/.exec(
                found.join(),
              )?.[1] === mod.app
            ? "search"
            : "wrong " + found.join();
    (kinds[kind] ??= []).push(mod.id);
    cleanup();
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
  // oracle-change: Both PhotoCraft guides open their own Desktop mod page.
  expect(kinds.mod).toEqual(
    expect.arrayContaining([
      "photocraft-keep-the-warp",
      "photocraft-smooth-brush",
    ]),
  );
  expect(
    Object.fromEntries(
      Object.entries(kinds).map(([kind, ids]) => [kind, ids.length]),
    ),
  ).toEqual({
    // oracle-change: Keep the warp adds one direct mod link alongside Smooth brush.
    mod: 156,
    app: 27,
    search: 6,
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
  const get = "Get it in Agent-Native";
  const terminal = "Install from the terminal";
  expect(order().map(([name]) => name)).toEqual([terminal, get, terminal]);
  expect(order()[0]?.[1]).toBe("max-sm:hidden");
  expect(order()[2]?.[1]).toBe("sm:hidden");
  cleanup();
  show("Macintosh; Intel Mac OS X", "figcraft-classic-tools", "mod", {
    align: "start",
  });
  expect(order().map(([name]) => name)).toEqual([get, terminal]);
});
