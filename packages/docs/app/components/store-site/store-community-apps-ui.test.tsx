// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import enUS from "../../i18n/en-US";
import { clientLoader, loader, meta } from "../../routes/apps.store.$slug";
import { SnackbarProvider } from "../website-redesign/ds/snackbar";
import { StoreApps } from "./store-apps-catalog";
import {
  CommunityAppDetail,
  StoreCommunityAppDetailPage,
} from "./store-community-app-detail";
import {
  parseCommunityApps,
  resetCommunityAppsCache,
} from "./store-community-apps";
import { loadCommunityMods } from "./store-community-mods";

const page = vi.hoisted(() => ({ locale: "en-US" }));
vi.mock("@agent-native/core/client/i18n", async (original) => ({
  ...(await original<typeof import("@agent-native/core/client/i18n")>()),
  useLocale: () => page,
  useOptionalLocale: () => page,
  useT: () => (key: string, options?: Record<string, unknown>) => {
    const catalog = key
      .split(".")
      .reduce<unknown>(
        (entry, part) =>
          typeof entry === "object" && entry !== null
            ? (entry as Record<string, unknown>)[part]
            : undefined,
        enUS,
      );
    let text =
      (typeof catalog === "string" ? catalog : undefined) ??
      (options?.defaultValue as string | undefined) ??
      key;
    for (const [name, value] of Object.entries(options ?? {})) {
      if (name !== "defaultValue") {
        text = text.replaceAll("{{" + name + "}}", String(value));
      }
    }
    return text;
  },
}));

const png =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
const shaA = "a".repeat(40);
const shaB = "b".repeat(40);
const shaMod = "c".repeat(40);

export const communityAppsFixturePayload = {
  apps: [
    {
      id: "community-app-focus",
      repo: "maya/focus-timer",
      revision: shaA,
      name: "Focus Timer",
      description: "Distraction-free interval timer with local session logs.",
      icon: png,
      tiles: [png, png],
      recipe: "pnpm install && pnpm build",
      stars: 128,
      featured: true,
    },
    {
      id: "community-app-scratch",
      repo: "alex/scratch-ledger",
      revision: shaB,
      name: "Scratch Ledger",
      description: "Plain-text expense tracker stored in your folder.",
      stars: 24,
    },
  ],
};

export const communityModsFixturePayload = {
  mods: [
    {
      id: "review-approval-inbox",
      repo: "maya/agent-native-mods",
      revision: shaMod,
      path: "mods/approval-inbox",
      checks: { basic: "passed", aiScan: "not_run" },
      installable: false,
      mod: {
        version: 1,
        app: "t3",
        base: "d".repeat(40),
        name: "Approval Inbox",
        instructions: "Group waiting chats at the top.",
        patch: "diff --git a/x b/x",
        author: "Maya",
      },
      listing: {
        title: "Approval Inbox",
        summary: "See chats waiting for approval at the top.",
        tags: ["sidebar"],
        screenshots: [png],
        extras: { icon: "📥" },
      },
    },
  ],
};

function stubDirectories({
  appsPayload = communityAppsFixturePayload,
  modsPayload = communityModsFixturePayload,
  appsStatus = 200,
  reportStatus = 200,
}: {
  appsPayload?: unknown;
  modsPayload?: unknown;
  appsStatus?: number;
  reportStatus?: number;
} = {}) {
  const spy = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    if (url.endsWith("/community-apps/report") && init?.method === "POST") {
      return new Response(
        JSON.stringify(
          reportStatus === 200 ? { status: "reported" } : { error: "failed" },
        ),
        { status: reportStatus },
      );
    }
    if (url.includes("/community-apps")) {
      return new Response(JSON.stringify(appsPayload), { status: appsStatus });
    }
    if (url.includes("/community-mod-review")) {
      return new Response(JSON.stringify(modsPayload), { status: 200 });
    }
    return new Response("not found", { status: 404 });
  });
  vi.stubGlobal("fetch", spy);
  return spy;
}

beforeEach(() => {
  HTMLElement.prototype.scrollIntoView = vi.fn();
  resetCommunityAppsCache();
});

afterEach(() => {
  cleanup();
  resetCommunityAppsCache();
  vi.unstubAllGlobals();
});

describe("Apps page community apps and mods integration", () => {
  it("keeps Discover and All clean when no community entries exist", async () => {
    stubDirectories({ appsPayload: { apps: [] }, modsPayload: { mods: [] } });
    await loadCommunityMods(true);
    render(
      <MemoryRouter initialEntries={["/apps/"]}>
        <StoreApps />
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(screen.queryByRole("link", { name: "Community" })).toBeNull();
    });
    expect(
      screen.queryByRole("heading", { name: "Community apps" }),
    ).toBeNull();
  });

  it("shows quiet Community filter and only featured community apps on Discover", async () => {
    stubDirectories();
    await loadCommunityMods(true);
    render(
      <MemoryRouter initialEntries={["/apps/"]}>
        <StoreApps />
      </MemoryRouter>,
    );

    const filter = await screen.findByRole("link", { name: "Community" });
    expect(filter.getAttribute("href")).toBe(
      "/apps/?tab=apps&category=community",
    );

    const shelf = await screen.findByRole("region", { name: "Community apps" });
    expect(within(shelf).getByText("Focus Timer")).toBeTruthy();
    expect(within(shelf).getByText(/By @maya · Community/)).toBeTruthy();
    // Unfeatured community app must not appear on Discover.
    expect(within(shelf).queryByText("Scratch Ledger")).toBeNull();
  });

  it("includes both community apps and community mods on the All apps view", async () => {
    stubDirectories();
    await loadCommunityMods(true);
    render(
      <MemoryRouter initialEntries={["/apps/?tab=apps"]}>
        <StoreApps />
      </MemoryRouter>,
    );

    const appsShelf = await screen.findByRole("region", {
      name: "Community apps",
    });
    expect(within(appsShelf).getByText("Focus Timer")).toBeTruthy();
    expect(within(appsShelf).getByText("Scratch Ledger")).toBeTruthy();
    expect(within(appsShelf).getByText(/By @alex · Community/)).toBeTruthy();

    const modsShelf = await screen.findByRole("region", {
      name: "Community mods",
    });
    expect(within(modsShelf).getByText("Approval Inbox")).toBeTruthy();
    const modLink = within(modsShelf).getByRole("link", {
      name: /Approval Inbox/,
    });
    expect(modLink.getAttribute("href")).toBe("/apps/mods/approval-inbox/");

    // Sorting by name reorders community apps too.
    fireEvent.change(screen.getByRole("combobox", { name: "Sort by" }), {
      target: { value: "name" },
    });
    const links = within(appsShelf).getAllByRole("link");
    expect(links.map((el) => el.getAttribute("href"))).toEqual([
      "/apps/store/community-maya-focus-timer/",
      "/apps/store/community-alex-scratch-ledger/",
    ]);
  });

  it("includes both community apps and community mods in Apps page search", async () => {
    stubDirectories();
    await loadCommunityMods(true);
    render(
      <MemoryRouter initialEntries={["/apps/?q=maya"]}>
        <StoreApps />
      </MemoryRouter>,
    );

    const appsShelf = await screen.findByRole("region", {
      name: "Community apps",
    });
    expect(within(appsShelf).getByText("Focus Timer")).toBeTruthy();
    expect(
      within(appsShelf)
        .getByRole("link", { name: /Focus Timer/ })
        .getAttribute("href"),
    ).toBe("/apps/store/community-maya-focus-timer/");

    const modsShelf = await screen.findByRole("region", {
      name: "Community mods",
    });
    expect(within(modsShelf).getByText("Approval Inbox")).toBeTruthy();
  });

  it("shows error and retry on explicit Community filter when directory fails", async () => {
    stubDirectories({ appsStatus: 503 });
    render(
      <MemoryRouter initialEntries={["/apps/?tab=apps&category=community"]}>
        <StoreApps />
      </MemoryRouter>,
    );

    expect(
      await screen.findByText(
        "Community apps aren’t loading right now. Official apps still work.",
      ),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });
});

describe("Community app compact detail and reporting", () => {
  it("renders owner attribution, pinned GitHub link with rel, hostWarning, CLI get, and report POST", async () => {
    const fetchSpy = stubDirectories();
    const app = parseCommunityApps(communityAppsFixturePayload).at(0);
    if (!app) throw new Error("expected fixture app");

    render(
      <MemoryRouter
        initialEntries={["/apps/store/community-maya-focus-timer/"]}
      >
        <SnackbarProvider>
          <CommunityAppDetail app={app} />
        </SnackbarProvider>
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: "Focus Timer" })).toBeTruthy();

    // Explicit GitHub repo owner and pinned commit links in new tab with ugc nofollow noopener noreferrer.
    const ownerLink = screen.getByRole("link", { name: "By @maya" });
    expect(ownerLink.getAttribute("href")).toBe("https://github.com/maya");
    expect(ownerLink.getAttribute("target")).toBe("_blank");
    expect(ownerLink.getAttribute("rel")).toBe(
      "ugc nofollow noopener noreferrer",
    );

    const repoLink = screen.getByRole("link", { name: /maya\/focus-timer/ });
    expect(repoLink.getAttribute("href")).toBe(
      `https://github.com/maya/focus-timer/tree/${shaA}`,
    );
    expect(repoLink.getAttribute("target")).toBe("_blank");
    expect(repoLink.getAttribute("rel")).toBe(
      "ugc nofollow noopener noreferrer",
    );

    const sourceLink = screen.getByRole("link", {
      name: "View source on GitHub",
    });
    expect(sourceLink.getAttribute("href")).toBe(
      `https://github.com/maya/focus-timer/tree/${shaA}`,
    );
    expect(sourceLink.getAttribute("rel")).toBe(
      "ugc nofollow noopener noreferrer",
    );

    // Trust note via existing store.community.hostWarning key with creator:@owner.
    expect(
      screen.getByRole("link", { name: "@maya" }).closest("p"),
    ).toBeTruthy();

    // CLI get command via TerminalInstall popover.
    fireEvent.click(
      screen.getByRole("button", { name: "Install from the terminal" }),
    );
    expect(
      await screen.findByText(`npx an-mod app maya/focus-timer@${shaA}`),
    ).toBeTruthy();

    // Reused report dialog posts to /dispatch/_agent-native/community-apps/report.
    fireEvent.click(screen.getByRole("button", { name: "Report" }));
    expect(
      await screen.findByRole("heading", { name: "Report this app" }),
    ).toBeTruthy();
    fireEvent.change(screen.getByLabelText("What’s wrong?"), {
      target: { value: "Broken build recipe" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send report" }));

    expect(
      await screen.findByRole("heading", { name: "Thanks for reporting" }),
    ).toBeTruthy();
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://labs.agent-native.com/dispatch/_agent-native/community-apps/report",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          id: "community-app-focus",
          revision: shaA,
          reason: "Broken build recipe",
        }),
      }),
    );
  });

  it("renders cleanly when assets are absent and resolves slug via route wrapper", async () => {
    stubDirectories();
    render(
      <MemoryRouter
        initialEntries={["/apps/store/community-alex-scratch-ledger/"]}
      >
        <SnackbarProvider>
          <StoreCommunityAppDetailPage slug="community-alex-scratch-ledger" />
        </SnackbarProvider>
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", { name: "Scratch Ledger" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "@alex" }).closest("p"),
    ).toBeTruthy();
    expect(screen.queryAllByRole("img")).toHaveLength(0);
  });

  // oracle-change: a client navigation now loads the page's guides first.
  it("resolves community slugs in apps.store.$slug loader with noindex meta", async () => {
    const req = new Request(
      "https://www.agent-native.com/apps/store/community-maya-focus-timer/",
    );
    const loaded = loader({
      params: { slug: "community-maya-focus-timer" },
      request: req,
    });
    expect(loaded).toEqual({ communitySlug: "community-maya-focus-timer" });
    if (!("communitySlug" in loaded)) {
      throw new Error("expected communitySlug loader data");
    }
    expect(
      meta({
        loaderData: loaded,
        matches: [],
        params: { slug: "community-maya-focus-timer" },
        location: {
          pathname: "/apps/store/community-maya-focus-timer/",
          search: "",
          hash: "",
          state: null,
          key: "default",
        },
      }),
    ).toEqual([{ name: "robots", content: "noindex" }]);

    const bad = await clientLoader({
      params: { slug: "unknown-app" },
      request: new Request(
        "https://www.agent-native.com/apps/store/unknown-app/",
      ),
    });
    expect(bad).toHaveProperty("init.status", 404);
  });
});
