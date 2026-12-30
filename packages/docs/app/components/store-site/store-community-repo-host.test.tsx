// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import enUS from "../../i18n/en-US";
import { SnackbarProvider } from "../website-redesign/ds/snackbar";
import { StoreCommunityModDetailPage } from "./store-community-detail";
import {
  loadCommunityMods,
  parseCommunityMods,
  type CommunityMod,
} from "./store-community-mods";
import { StoreModDetail } from "./store-mod-detail";
import { ModsBrowser } from "./store-mods";

vi.mock("@agent-native/core/client/i18n", async (original) => ({
  ...(await original<typeof import("@agent-native/core/client/i18n")>()),
  useLocale: () => ({ locale: "en-US" }),
  useOptionalLocale: () => ({ locale: "en-US" }),
  useT: () => (key: string, options?: Record<string, unknown>) => {
    if (key === "store.modDetail.forApp" && typeof options?.app === "string")
      return enUS.store.modDetail.forApp.replace("{{app}}", options.app);
    let text = (options?.defaultValue as string | undefined) ?? key;
    for (const [name, value] of Object.entries(options ?? {}))
      if (name !== "defaultValue")
        text = text.replaceAll("{{" + name + "}}", String(value));
    return text;
  },
}));

const sha = "d".repeat(40);

function entry(
  id: string,
  title: string,
  app: string,
  targetRepo: string | undefined,
  icon = "layout",
) {
  return {
    id,
    repo: "maya/agent-native-mods",
    revision: sha,
    path: "mods/" + id,
    checks: { basic: "passed", aiScan: "not_run" },
    installable: false,
    mod: {
      version: 1,
      app,
      base: "a".repeat(40),
      name: title,
      instructions: "",
      patch: "diff --git a/x b/x",
      author: "Maya",
      ...(targetRepo ? { target: { repo: targetRepo, subdir: "." } } : {}),
    },
    listing: {
      title,
      summary: "Makes " + title.toLowerCase() + " nicer.",
      tags: [],
      screenshots: [],
      extras: { icon },
    },
  };
}

const feed = {
  mods: [
    entry("wide-cursor", "Wide Cursor", "bigapp", "acme/photocraft"),
    entry("dark-rails", "Dark Rails", "bigapp", "Acme/PhotoCraft"),
    entry(
      "tidy-tabs",
      "Tidy Tabs",
      "browser",
      "zeta/browser",
      "https://x.test/i.png",
    ),
    entry("approval-inbox", "Approval Inbox", "t3", "pingdotgg/t3code"),
    entry("fake-t3", "Fake T3", "t3", "evil/t3code"),
    entry("no-target", "Mystery", "bigapp", undefined),
  ],
};

async function loaded(): Promise<CommunityMod[]> {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(feed))),
  );
  const result = await loadCommunityMods(true);
  if (result.status !== "ready") throw new Error("feed did not load");
  return result.mods;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function browser(term = "", query = "origin=community") {
  return render(
    <MemoryRouter initialEntries={["/apps/mods?" + query]}>
      <ModsBrowser term={term} appId="all" />
    </MemoryRouter>,
  );
}

describe("community mods for apps without an official page", () => {
  it("groups them by target repository after official hosts, with a mark and no broken icons", async () => {
    await loaded();
    const { container } = browser();
    await screen.findByText(/Wide Cursor/);
    const headings = screen
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);
    // One group for acme/photocraft however its owner is cased; unlisted
    // packages without a target and the spoofing package stay out of T3's group.
    expect(headings).toEqual(
      ["T3 Code", "acme/photocraft", "evil/t3code", "zeta/browser"].map(
        (name) => expect.stringContaining(name),
      ),
    );
    const photocraft = screen
      .getByRole("heading", { name: "acme/photocraft" })
      .closest("section");
    expect(
      within(photocraft as HTMLElement).getByText(/Wide Cursor/),
    ).toBeTruthy();
    expect(
      within(photocraft as HTMLElement).getByText(/Dark Rails/),
    ).toBeTruthy();
    const t3 = screen
      .getByRole("heading", { name: "T3 Code" })
      .closest("section");
    expect(within(t3 as HTMLElement).getByText(/Approval Inbox/)).toBeTruthy();
    expect(within(t3 as HTMLElement).queryByText(/Fake T3/)).toBeNull();
    expect(screen.queryByText(/Mystery/)).toBeNull();
    for (const img of container.querySelectorAll("img"))
      expect(img.getAttribute("src")).toMatch(/^(https:|\/|data:)/);
    // A repository group links nowhere official.
    expect(
      [...container.querySelectorAll("a")].some((link) =>
        link.getAttribute("href")?.includes("/apps/store/acme"),
      ),
    ).toBe(false);
  });

  it("finds them by target repository, owner or repo name", async () => {
    await loaded();
    for (const term of ["acme/photocraft", "acme", "photocraft"]) {
      cleanup();
      browser(term, "origin=community&q=" + term);
      expect(await screen.findByText(/Wide Cursor/)).toBeTruthy();
      expect(screen.getByText(/Dark Rails/)).toBeTruthy();
      expect(screen.getAllByText(/acme\/photocraft/).length).toBeGreaterThan(0);
    }
  });

  it("finds a mod on an official host by its target repository too", async () => {
    await loaded();
    browser("pingdotgg", "origin=community&q=pingdotgg");
    expect(await screen.findByText(/Approval Inbox/)).toBeTruthy();
    expect(screen.queryByText(/Wide Cursor/)).toBeNull();
  });

  it("does not match the author's package repository as the app", async () => {
    await loaded();
    browser("evil", "origin=community&q=evil");
    expect(await screen.findByText(/Fake T3/)).toBeTruthy();
    expect(screen.queryByText(/Approval Inbox/)).toBeNull();
  });
});

describe("community detail for a GitHub app", () => {
  it("names the app by its GitHub repository and shows the canonical command", async () => {
    const mods = await loaded();
    const mod = mods.find((item) => item.id === "wide-cursor");
    if (!mod) throw new Error("missing fixture");
    const { container } = render(
      <MemoryRouter>
        <SnackbarProvider>
          <StoreModDetail community={mod} />
        </SnackbarProvider>
      </MemoryRouter>,
    );
    const repo = screen.getByRole("link", { name: "for acme/photocraft" });
    expect(repo.getAttribute("href")).toBe(
      "https://github.com/acme/photocraft",
    );
    expect(repo.getAttribute("target")).toBe("_blank");
    expect(
      [...container.querySelectorAll("a")].some((link) =>
        link.getAttribute("href")?.startsWith("/apps/store/"),
      ),
    ).toBe(false);
    for (const img of container.querySelectorAll("img"))
      expect(img.getAttribute("src")).toBeTruthy();
    // The terminal is the one way in: Desktop can't list an app it doesn't know.
    expect(container.querySelector('a[href^="agentnative-app://"]')).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /inspect/i }));
    expect(
      await screen.findByText(
        `npx an-mod@latest acme/photocraft https://github.com/maya/agent-native-mods/tree/${sha}/mods/wide-cursor --plan`,
      ),
    ).toBeTruthy();
  });

  it("does not show an official host's page or mods for a package that only borrows its id", async () => {
    await loaded();
    const { container } = render(
      <MemoryRouter>
        <SnackbarProvider>
          <StoreCommunityModDetailPage slug="fake-t3" />
        </SnackbarProvider>
      </MemoryRouter>,
    );
    expect(await screen.findByRole("heading", { level: 1 })).toBeTruthy();
    expect(screen.getByRole("link", { name: "for evil/t3code" })).toBeTruthy();
    expect(screen.queryByText(/T3 Code/)).toBeNull();
    expect(container.querySelector('a[href*="/apps/store/t3"]')).toBeNull();
    expect(container.querySelector("#mods")).toBeNull();
  });

  it("resolves the route for a mod on an unknown app", async () => {
    await loaded();
    render(
      <MemoryRouter>
        <SnackbarProvider>
          <StoreCommunityModDetailPage slug="tidy-tabs" />
        </SnackbarProvider>
      </MemoryRouter>,
    );
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe(
      "Tidy Tabs",
    );
    expect(screen.getByRole("link", { name: "for zeta/browser" })).toBeTruthy();
  });

  it("keeps the pinned official host for its own repository", async () => {
    const mods = await loaded();
    expect(
      parseCommunityMods(feed).find((mod) => mod.id === "approval-inbox")?.app,
    ).toBe("t3");
    const mod = mods.find((item) => item.id === "approval-inbox");
    if (!mod) throw new Error("missing fixture");
    render(
      <MemoryRouter>
        <SnackbarProvider>
          <StoreModDetail community={mod} />
        </SnackbarProvider>
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("link", {
        name: /Open in Agent-Native|openInAgentNative/,
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "for T3 Code" }).getAttribute("href"),
    ).toBe("/apps/store/t3/");
  });
});
