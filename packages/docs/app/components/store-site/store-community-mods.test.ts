import { afterEach, describe, expect, it, vi } from "vitest";

import {
  communityInstallCommand,
  isRepoHostMod,
  loadCommunityMods,
  isInstallableCommunityMod,
  isListableCommunityMod,
  parseCommunityMods,
  reportCommunityMod,
  type CommunityMod,
} from "./store-community-mods";

const host = (appId: string) => appId === "t3";
const png = "data:image/png;base64,iVBORw0KGgo=";

function item(overrides: Record<string, unknown> = {}) {
  const {
    mod: modOverrides,
    listing: listingOverrides,
    ...rest
  } = overrides as {
    mod?: Record<string, unknown>;
    listing?: Record<string, unknown>;
    [key: string]: unknown;
  };
  return {
    id: "review-1",
    repo: "maya/agent-native-mods",
    revision: "c".repeat(40),
    checks: { basic: "passed", aiScan: "not_run" },
    installable: false,
    ...rest,
    mod: {
      version: 1,
      app: "t3",
      base: "a".repeat(40),
      name: "Approval Inbox",
      instructions: "Group waiting chats at the top.",
      patch: "diff --git a/x b/x",
      author: "Maya",
      ...modOverrides,
    },
    listing: {
      title: "Approval Inbox",
      summary: "See chats waiting for approval at the top.",
      tags: ["sidebar"],
      screenshots: [png, png],
      extras: { icon: "layout" },
      ...listingOverrides,
    },
  };
}

function payload(overrides: Record<string, unknown> = {}) {
  return { mods: [item(overrides)] };
}

function requireMod(mod: CommunityMod | undefined): CommunityMod {
  if (!mod) throw new Error("expected a parsed community mod");
  return mod;
}

function parsed(input: unknown): CommunityMod {
  return requireMod(parseCommunityMods(input)[0]);
}

function parsedAt(mods: CommunityMod[], index: number): CommunityMod {
  return requireMod(mods[index]);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("community mod listings", () => {
  it("reads the nested Labs listing with creator credit", () => {
    const mod = parsed(payload());
    expect(mod.name).toBe("Approval Inbox");
    expect(mod.creator).toBe("Maya");
    expect(mod.creatorUrl).toBe("https://github.com/maya");
    expect(mod.slug).toBe("approval-inbox");
    expect(mod.screenshots).toHaveLength(2);
    expect(isListableCommunityMod(mod, host)).toBe(true);
    // The server sends installable:false; the web must not offer installs.
    expect(isInstallableCommunityMod(mod, host)).toBe(false);
  });

  it("falls back to the repository owner for creator credit", () => {
    const mod = parsed(payload({ mod: { author: undefined } }));
    expect(mod.creator).toBe("maya");
  });

  it("ignores untrusted author extras for creator credit and featuring", () => {
    const mod = parsed(
      payload({
        mod: { author: "Someone Else" },
        listing: {
          extras: {
            author: "evil",
            creator: "evil",
            creatorUrl: "https://evil.example",
            featured: true,
          },
        },
      }),
    );
    expect(mod.creator).toBe("maya");
    expect(mod.creatorUrl).toBe("https://github.com/maya");
    expect(mod.featured).toBe(false);
  });

  it("omits listings without evidence of basic checks", () => {
    const entry = item() as Record<string, unknown>;
    delete entry.checks;
    const [mod] = parseCommunityMods({ mods: [entry] });
    expect(mod).toBeUndefined();
  });

  it("hides unchecked, failed, blocked, revoked, and unsupported-host mods", () => {
    const cases = [
      payload({ checks: { basic: "unchecked", aiScan: "not_run" } }),
      payload({ checks: { basic: "failed", aiScan: "passed" } }),
      payload({ blocked: true }),
      payload({ revoked: true }),
      payload({ mod: { app: "not-a-real-app" } }),
      payload({ checks: { basic: "passed", aiScan: "failed" } }),
      payload({ revision: "" }),
    ];
    for (const input of cases) {
      const mod = parsed(input);
      expect(isListableCommunityMod(mod, host)).toBe(false);
    }
  });

  it("drops malformed items, non-PNG screenshots, and duplicate slugs safely", () => {
    const mods = parseCommunityMods({
      mods: [
        null,
        { id: 42 },
        item({ listing: { screenshots: ["https://example.test/x.png"] } }),
        item(),
      ],
    });
    expect(mods).toHaveLength(2);
    expect(parsedAt(mods, 0).screenshots).toEqual([]);
    // Second Approval Inbox keeps a distinct slug from its review id.
    expect(parsedAt(mods, 1).slug).toContain("approval-inbox-");
    expect(parseCommunityMods({ wrong: [] })).toEqual([]);
    expect(parseCommunityMods(null)).toEqual([]);
  });

  it("opens install only for an explicitly supported revision", () => {
    const mod = parsed(payload({ installable: true }));
    expect(isInstallableCommunityMod(mod, host)).toBe(true);
  });

  it("requests a patch-free catalog and only builds revision-pinned file links", async () => {
    const fetchCatalog = vi.fn(
      async () =>
        new Response(JSON.stringify(payload({ path: "mods/approval-inbox" }))),
    );
    vi.stubGlobal("fetch", fetchCatalog);
    const result = await loadCommunityMods(true);
    expect(fetchCatalog).toHaveBeenCalledWith(
      expect.stringMatching(/\?view=catalog$/),
      expect.anything(),
    );
    if (result.status !== "ready") throw new Error("no catalog");
    expect(result.mods[0]).not.toHaveProperty("patch");
    expect(result.mods[0]?.patchUrl).toBe(
      "https://raw.githubusercontent.com/maya/agent-native-mods/" +
        "c".repeat(40) +
        "/mods/approval-inbox/changes.patch",
    );
    expect(parsed(payload({})).patchUrl).toMatch(/\/change\.patch$/);
    expect(parsed(payload({ revision: "main" })).patchUrl).toBeUndefined();
    expect(parsed(payload({ path: "../wrong" })).patchUrl).toBeUndefined();
  });

  it("preserves the repo revision path on the source link", () => {
    const mod = parsed(payload({ path: "mods/approval-inbox" }));
    expect(mod.path).toBe("mods/approval-inbox");
    expect(mod.sourceUrl).toBe(
      `https://github.com/maya/agent-native-mods/tree/${"c".repeat(40)}/mods/approval-inbox`,
    );
    const other = parsed(payload({ path: "../outside" }));
    expect(other.path).toBeUndefined();
    expect(other.sourceUrl).toBe(
      `https://github.com/maya/agent-native-mods/tree/${"c".repeat(40)}`,
    );
  });

  it("posts only id, revision, and reason to the report endpoint", async () => {
    const fetchMock = vi.fn(
      async () => new Response(JSON.stringify({ ok: true })),
    );
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      reportCommunityMod({
        id: "review-1",
        revision: "c".repeat(40),
        reason: "It broke my pins.",
      }),
    ).resolves.toBe("ok");
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(String(url).endsWith("/report")).toBe(true);
    expect(String(url)).toContain(
      "/dispatch/_agent-native/community-mod-review",
    );
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("omit");
    const body = init.body;
    if (typeof body !== "string")
      throw new Error("expected a JSON string body");
    expect(JSON.parse(body)).toEqual({
      id: "review-1",
      revision: "c".repeat(40),
      reason: "It broke my pins.",
    });
  });

  it("refuses short report reasons without sending", async () => {
    const fetchMock = vi.fn(async () => new Response(null));
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      reportCommunityMod({ id: "review-1", revision: "v1", reason: "no" }),
    ).resolves.toBe("error");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("community mods for any GitHub app", () => {
  const target = (repo: string, subdir: unknown = ".") => ({ repo, subdir });
  const sha = "c".repeat(40);
  const unknown = (overrides: Record<string, unknown> = {}) =>
    item({
      path: "mods/bigger-cursor",
      ...overrides,
      mod: {
        app: "photocraft",
        target: target("acme/photocraft"),
        ...(overrides.mod as Record<string, unknown> | undefined),
      },
    });

  it("lists a validated target on an app with no official host", () => {
    const mod = parsed({ mods: [unknown()] });
    expect(mod.app).toBe("acme/photocraft");
    expect(mod.target).toEqual({ repo: "acme/photocraft" });
    // The author's package repo and the app it changes are different things.
    expect(mod.repo).toBe("maya/agent-native-mods");
    expect(isRepoHostMod(mod)).toBe(true);
    expect(isListableCommunityMod(mod, host)).toBe(true);
    expect(isInstallableCommunityMod(mod, host)).toBe(false);
  });

  it("builds the canonical install command from the target and exact source", () => {
    const mod = parsed({ mods: [unknown()] });
    const source = `https://github.com/maya/agent-native-mods/tree/${sha}/mods/bigger-cursor`;
    expect(mod.sourceUrl).toBe(source);
    expect(communityInstallCommand(mod)).toBe(
      "npx an-mod@latest acme/photocraft " + source,
    );
    expect(communityInstallCommand(mod, true)).toBe(
      "npx an-mod@latest acme/photocraft " + source + " --plan",
    );
    expect(communityInstallCommand({ ...mod, path: undefined })).toBe("");
  });

  it("keeps an official host when the target is that host's repository", () => {
    const mod = parsed({
      mods: [
        unknown({ mod: { app: "t3", target: target("PingDotGG/t3code") } }),
      ],
    });
    expect(mod.app).toBe("t3");
    expect(isRepoHostMod(mod)).toBe(false);
    expect(communityInstallCommand(mod)).toMatch(
      /^npx an-mod@latest add https:\/\/github\.com\/maya\//,
    );
  });

  it("does not let a package borrow an official host by naming its id", () => {
    const mod = parsed({
      mods: [unknown({ mod: { app: "t3", target: target("evil/t3code") } })],
    });
    expect(mod.app).toBe("evil/t3code");
    expect(isRepoHostMod(mod)).toBe(true);
    expect(communityInstallCommand(mod)).toContain("evil/t3code ");
  });

  it("drops an unknown app whose target is not a whole-repo target", () => {
    for (const bad of [
      target("acme/photocraft", "packages/app"),
      target("acme/photocraft", ".."),
      { repo: "acme/photocraft" },
      target("acme/..", "."),
      target("not-a-repo", "."),
      target("https://github.com/acme/photocraft", "."),
      "acme/photocraft",
      null,
    ]) {
      const mod = parseCommunityMods({
        mods: [unknown({ mod: { target: bad } })],
      }).at(0);
      expect(mod && isListableCommunityMod(mod, host)).toBeFalsy();
    }
  });

  it("keeps revocation, blocks and failed checks in force", () => {
    for (const overrides of [
      { revoked: true },
      { status: "revoked" },
      { blocked: true },
      { checks: { basic: "failed", aiScan: "not_run" } },
      { checks: { basic: "passed", aiScan: "failed" } },
      { checks: { basic: "unchecked", aiScan: "not_run" } },
    ]) {
      const mod = parsed({ mods: [unknown(overrides)] });
      expect(isListableCommunityMod(mod, host)).toBe(false);
      expect(isInstallableCommunityMod(mod, host)).toBe(false);
    }
  });

  it("groups one repository under one spelling and keeps slugs apart", () => {
    const mods = parseCommunityMods({
      mods: [
        unknown({ id: "a", mod: { target: target("Acme/PhotoCraft") } }),
        unknown({ id: "b", mod: { target: target("acme/photocraft") } }),
      ],
    });
    expect(mods.map((mod) => mod.app)).toEqual([
      "Acme/PhotoCraft",
      "Acme/PhotoCraft",
    ]);
    expect(new Set(mods.map((mod) => mod.slug)).size).toBe(2);
  });
});
