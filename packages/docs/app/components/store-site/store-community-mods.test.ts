import { afterEach, describe, expect, it, vi } from "vitest";

import {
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
