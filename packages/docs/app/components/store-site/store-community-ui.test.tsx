// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import enUS from "../../i18n/en-US";
import { SnackbarProvider } from "../website-redesign/ds/snackbar";
import { parseCommunityMods, type CommunityMod } from "./store-community-mods";
import { StoreModDetail } from "./store-mod-detail";
import {
  DiscoverMods,
  ModListingRows,
  communityModListing,
} from "./store-mod-rows";
import { ModsBrowser } from "./store-mods";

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

const png = "data:image/png;base64,iVBORw0KGgo=";

function fixtureMod(
  overrides: {
    id?: string;
    title?: string;
    creator?: string;
    basic?: string;
    featured?: string;
  } = {},
): CommunityMod {
  const mod = parseCommunityMods({
    mods: [
      {
        id: overrides.id ?? "review-approval-inbox",
        repo: "maya/agent-native-mods",
        revision: "c".repeat(40),
        path:
          "mods/" +
          (overrides.title ?? "Approval Inbox")
            .toLowerCase()
            .replaceAll(" ", "-"),
        checks: { basic: overrides.basic ?? "passed", aiScan: "not_run" },
        installable: false,
        mod: {
          version: 1,
          app: "t3",
          base: "a".repeat(40),
          name: overrides.title ?? "Approval Inbox",
          instructions: "Group waiting chats at the top.",
          patch: "diff --git a/x b/x",
          author: overrides.creator ?? "Maya",
        },
        listing: {
          title: overrides.title ?? "Approval Inbox",
          summary: "See chats waiting for approval at the top.",
          tags: ["sidebar"],
          screenshots: [png, png + "AAA"],
          extras: {
            icon: "📥",
            ...(overrides.featured ? { featured: overrides.featured } : {}),
          },
        },
      },
    ],
  }).at(0);
  if (!mod) throw new Error("fixture did not parse");
  return mod;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function stubFeed(mods: CommunityMod[]) {
  const payload = {
    mods: mods.map((mod) => ({
      id: mod.id,
      repo: mod.repo,
      revision: mod.revision,
      path: mod.path,
      checks: mod.checks,
      installable: mod.installable,
      mod: {
        version: 1,
        app: mod.app,
        base: mod.baseRevision,
        name: mod.name,
        instructions: mod.instructions,
        patch: "diff",
        author: mod.creator,
      },
      listing: {
        title: mod.name,
        summary: mod.summary,
        tags: mod.tags,
        screenshots: mod.screenshots,
        extras: {
          icon: "📥",
          ...(mod.featured ? { featured: "true" } : {}),
        },
      },
    })),
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (String(url).endsWith("/report") && init?.method === "POST") {
        return new Response(JSON.stringify({ status: "reported" }));
      }
      return new Response(JSON.stringify(payload));
    }),
  );
}

describe("community listings in the shared row template", () => {
  it("shows creator and origin separately from the benefit", () => {
    const mod = fixtureMod();
    const t = ((key: string, options?: Record<string, unknown>) => {
      let text = (options?.defaultValue as string | undefined) ?? key;
      for (const [name, value] of Object.entries(options ?? {})) {
        if (name !== "defaultValue")
          text = text.replaceAll("{{" + name + "}}", String(value));
      }
      return text;
    }) as never;
    const path = ((value: string) => value) as never;
    render(
      <MemoryRouter>
        <ModListingRows
          listings={[communityModListing(mod, t, path)]}
          showApp
        />
      </MemoryRouter>,
    );
    expect(screen.getByText(/Approval Inbox/)).toBeTruthy();
    expect(screen.getByText(/By Maya · Community/)).toBeTruthy();
    const link = screen.getByRole("link", { name: /Approval Inbox/ });
    expect(link.getAttribute("href")).toBe("/apps/mods/approval-inbox/");
  });

  it("features checked community mods on Discover only when curated", () => {
    const submission = fixtureMod({
      featured: "true",
      creator: "Someone else",
    });
    expect(submission.featured).toBe(false);
    expect(submission.creator).toBe("maya");
    const featured = { ...submission, featured: true };
    render(
      <MemoryRouter>
        <DiscoverMods community={[featured]} />
      </MemoryRouter>,
    );
    expect(screen.getByText(/Approval Inbox/)).toBeTruthy();
    expect(featured.featured).toBe(true);
  });
});

describe("community mod detail in the shared template", () => {
  it("only reports a clean AI result when the code check passed", () => {
    stubFeed([]);
    const mod = fixtureMod();
    render(
      <MemoryRouter>
        <SnackbarProvider>
          <StoreModDetail
            community={{ ...mod, checks: { ...mod.checks, aiScan: "passed" } }}
          />
        </SnackbarProvider>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Security checks" }));
    expect(
      screen
        .getByText("AI found no obvious security issues in the code.")
        .closest("[hidden]"),
    ).toBeNull();
  });

  it("shows the host warning, checks, source path link, and Report", async () => {
    stubFeed([]);
    const mod = fixtureMod();
    render(
      <MemoryRouter>
        <SnackbarProvider>
          <StoreModDetail community={mod} />
        </SnackbarProvider>
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Approval Inbox",
    );
    const author = screen.getByRole("link", { name: "@Maya" });
    expect(author.getAttribute("target")).toBe("_blank");
    expect(author.getAttribute("href")?.toLowerCase()).toBe(
      "https://github.com/maya",
    );
    expect(author.closest("p")?.textContent).toMatch(
      /Only install if you trust @Maya.*independently reviewed/i,
    );
    const access = screen.getByRole("button", {
      name: "What can this code do?",
    });
    fireEvent.click(access);
    expect(screen.getByText(/read your files, run commands/)).toBeTruthy();
    fireEvent.click(access);
    expect(screen.getByText(/Basic checks passed/)).toBeTruthy();
    expect(screen.queryByText(/AI review|AI scan|AI found/i)).toBeNull();
    const checks = screen.getByRole("button", { name: "Security checks" });
    expect(checks.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(checks);
    expect(checks.getAttribute("aria-expanded")).toBe("true");
    expect(
      screen
        .getByText(
          /This mod can access your chats, files and agent tools in T3 Code/,
        )
        .closest("[hidden]"),
    ).toBeNull();
    expect(
      screen.getByText(/Basic checks passed/).closest("[hidden]"),
    ).toBeNull();
    fireEvent.click(checks);
    expect(screen.getByRole("button", { name: "Copy link" })).toBeTruthy();
    const creator = screen.getByRole("link", { name: /By .Maya/ });
    expect(creator.getAttribute("href")?.toLowerCase()).toBe(
      "https://github.com/maya",
    );
    expect(creator.getAttribute("target")).toBe("_blank");
    expect(
      screen
        .getByRole("link", { name: /Open in Agent-Native/ })
        .getAttribute("href"),
    ).toBe("agentnative-app://store/?tab=mods&q=Approval+Inbox");
    const source = screen.getByRole("link", { name: /View source/ });
    expect(source.getAttribute("href")).toBe(
      `https://github.com/maya/agent-native-mods/tree/${"c".repeat(40)}/mods/approval-inbox`,
    );
    expect(
      screen.queryByRole("link", { name: /Get it in Agent-Native/ }),
    ).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Report" }));
    const field = await screen.findByLabelText("What’s wrong?");
    fireEvent.change(field, { target: { value: "It hid my pinned chats." } });
    fireEvent.click(screen.getByRole("button", { name: "Send report" }));
    expect(await screen.findByText("Thanks for reporting")).toBeTruthy();
    const calls = vi.mocked(fetch).mock.calls;
    const reportCall = calls.find(
      ([url]) => typeof url === "string" && url.endsWith("/report"),
    );
    expect(reportCall).toBeDefined();
    const body = reportCall?.[1]?.body;
    if (typeof body !== "string") throw new Error("missing report");
    expect(JSON.parse(body)).toEqual({
      id: mod.id,
      revision: mod.revision,
      reason: "It hid my pinned chats.",
    });
  });

  it("loads just the pinned change when opened and keeps the rendered viewport bounded", async () => {
    const mod = fixtureMod();
    const patch = "-<script>sample()</script>\n" + "+line\n".repeat(100_000);
    const fetchPatch = vi.fn(async () => new Response(patch));
    vi.stubGlobal("fetch", fetchPatch);
    render(
      <MemoryRouter>
        <SnackbarProvider>
          <StoreModDetail community={mod} />
        </SnackbarProvider>
      </MemoryRouter>,
    );
    const source = screen.getByRole("link", { name: "View source on GitHub" });
    expect(source.getAttribute("target")).toBe("_blank");
    expect(source.getAttribute("href")).toBe(mod.sourceUrl);
    expect(fetchPatch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "View code changes" }));
    const dialog = await screen.findByRole("dialog", { name: mod.name });
    await waitFor(
      () =>
        expect(dialog.querySelector(".cm-line")?.textContent).toContain(
          "sample()",
        ),
      { timeout: 4000 },
    );
    expect(fetchPatch).toHaveBeenCalledWith(
      mod.patchUrl,
      expect.objectContaining({ credentials: "omit", redirect: "error" }),
    );
    expect(dialog.querySelectorAll(".cm-line").length).toBeLessThan(250);
    expect(dialog.querySelector("script")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("rejects oversized streamed patches and retries without reloading the listing", async () => {
    const mod = fixtureMod();
    const fetchPatch = vi
      .fn()
      .mockResolvedValueOnce(new Response("x".repeat(2 * 1024 * 1024 + 1)))
      .mockResolvedValueOnce(new Response("+ok"));
    vi.stubGlobal("fetch", fetchPatch);
    render(
      <MemoryRouter>
        <SnackbarProvider>
          <StoreModDetail community={mod} />
        </SnackbarProvider>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: "View code changes" }));
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    await screen.findByText("+ok");
    expect(fetchPatch).toHaveBeenCalledTimes(2);
  });

  it("keeps an unchecked revision unavailable with no install or report", () => {
    const mod = fixtureMod({ basic: "unchecked" });
    render(
      <MemoryRouter>
        <SnackbarProvider>
          <StoreModDetail community={mod} />
        </SnackbarProvider>
      </MemoryRouter>,
    );
    expect(
      screen.getAllByText(/isn’t available to install right now/).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: "Report" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "View code changes" }),
    ).toBeNull();
    expect(screen.queryByText(/This mod can access/)).toBeNull();
  });
});

describe("community origin filter", () => {
  it("shows community rows without the official catalog", async () => {
    const mod = fixtureMod();
    stubFeed([mod]);
    render(
      <MemoryRouter initialEntries={["/apps/mods?origin=community"]}>
        <ModsBrowser term="" appId="all" />
      </MemoryRouter>,
    );
    expect(await screen.findByText(/Approval Inbox/)).toBeTruthy();
    await waitFor(() => expect(screen.queryByText(/Paste table/)).toBeNull());
  });
});
