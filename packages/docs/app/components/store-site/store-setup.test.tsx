// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../../i18n";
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
function show(ua: string, id = "filmcraft") {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(ua);
  render(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>
        <StoreActions type="app" id={id} />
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
      .getByRole("link", { name: "Continue with FilmCraft" })
      .getAttribute("href"),
  ).toBe("agentnative-app://store/app/filmcraft");
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(get);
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
    name: "Download for Linux (x64)",
  });
  fireEvent.click(linux);
  expect(
    screen
      .getByRole("link", { name: "Continue with PhotoCraft" })
      .getAttribute("href"),
  ).toBe("agentnative-app://store/app/photocraft");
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
        { name: /Download for/ },
      );
      expect(options).toHaveLength(1);
      expect(options[0]?.textContent).toContain(label);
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
    expect(trigger.getAttribute("href")).toBe("/docs/mods/#make-your-own-mod");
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
