import { afterEach, describe, expect, it, vi } from "vitest";

import {
  communityAppInstallCommand,
  communityAppPath,
  loadCommunityApps,
  parseCommunityApps,
  reportCommunityApp,
  resetCommunityAppsCache,
  type CommunityAppListing,
} from "./store-community-apps";

const png =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
const sha = "a".repeat(40);

function rawApp(overrides: Record<string, unknown> = {}) {
  return {
    id: "app-focus-timer",
    repo: "maya/focus-timer",
    revision: sha,
    name: "Focus Timer",
    description: "Minimal Pomodoro timer with local session log.",
    icon: png,
    tiles: [png, png],
    recipe: "pnpm install && pnpm build",
    stars: 42,
    ...overrides,
  };
}

function first(payload: unknown): CommunityAppListing {
  const list = parseCommunityApps(payload);
  const entry = list.at(0);
  if (!entry) throw new Error("expected a parsed community app");
  return entry;
}

afterEach(() => {
  resetCommunityAppsCache();
  vi.unstubAllGlobals();
});

describe("community app listings", () => {
  it("parses a valid directory entry with explicit repo owner and pinned GitHub URL", () => {
    const app = first({ apps: [rawApp()] });
    expect(app.id).toBe("app-focus-timer");
    expect(app.repo).toBe("maya/focus-timer");
    expect(app.owner).toBe("maya");
    expect(app.ownerUrl).toBe("https://github.com/maya");
    expect(app.revision).toBe(sha);
    expect(app.sourceUrl).toBe(
      `https://github.com/maya/focus-timer/tree/${sha}`,
    );
    expect(app.slug).toBe("community-maya-focus-timer");
    expect(communityAppPath(app)).toBe(
      "/apps/store/community-maya-focus-timer/",
    );
    expect(app.icon).toBe(png);
    expect(app.tiles).toHaveLength(2);
    expect(app.stars).toBe(42);
    expect(app.featured).toBe(false);
    expect(communityAppInstallCommand(app)).toBe(
      `npx an-mod app maya/focus-timer@${sha}`,
    );
  });

  it("accepts entries when optional icon, tiles, recipe, and description are absent", () => {
    const app = first({
      apps: [
        {
          id: "app-minimal",
          repo: "alex/note-pad",
          revision: "B".repeat(40),
          name: "Note Pad",
          stars: 0,
        },
      ],
    });
    expect(app.owner).toBe("alex");
    expect(app.revision).toBe("b".repeat(40));
    expect(app.description).toBe("");
    expect(app.icon).toBeUndefined();
    expect(app.tiles).toEqual([]);
    expect(app.recipe).toBeUndefined();
    expect(app.featured).toBe(false);
  });

  it("supports featuring only from the trusted boolean featured field", () => {
    expect(first({ apps: [rawApp({ featured: true })] }).featured).toBe(true);
    expect(first({ apps: [rawApp({ featured: false })] }).featured).toBe(false);
    expect(first({ apps: [rawApp({ featured: "true" })] }).featured).toBe(
      false,
    );
    expect(first({ apps: [rawApp({ featured: 1 })] }).featured).toBe(false);
    expect(
      first({ apps: [rawApp({ extras: { featured: true } })] }).featured,
    ).toBe(false);
  });

  it("drops invalid repos, non-40-char revisions, and unsafe asset URLs", () => {
    const bad = [
      rawApp({ repo: "not-a-repo" }),
      rawApp({ repo: "owner/.." }),
      rawApp({ repo: "owner/repo.git" }),
      rawApp({ revision: "abc123" }),
      rawApp({ revision: "g".repeat(40) }),
      rawApp({ name: "" }),
      rawApp({ id: "" }),
    ];
    expect(parseCommunityApps({ apps: bad })).toEqual([]);

    const stripped = first({
      apps: [
        rawApp({
          icon: "https://evil.example/icon.png",
          tiles: [
            "javascript:alert(1)",
            "data:image/svg+xml;base64,PHN2Zz4=",
            png,
          ],
        }),
      ],
    });
    expect(stripped.icon).toBeUndefined();
    expect(stripped.tiles).toEqual([png]);
  });

  it("avoids slug collisions with official apps and duplicate community entries", () => {
    const list = parseCommunityApps({
      apps: [
        rawApp({ id: "one", repo: "code/server", name: "Code Server Fork" }),
        rawApp({ id: "two", repo: "maya/focus-timer", name: "Focus Timer A" }),
        rawApp({
          id: "three",
          repo: "maya/focus-timer",
          name: "Focus Timer B",
        }),
      ],
    });
    expect(list[0]?.slug).toBe("community-code-server");
    expect(list[0]?.slug).not.toBe("code-server");
    expect(new Set(list.map((entry) => entry.slug)).size).toBe(3);
  });

  it("distinguishes feed ready from HTTP, network, and shape errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ apps: [rawApp()] }))),
    );
    const ready = await loadCommunityApps(true);
    expect(ready.status).toBe("ready");
    if (ready.status !== "ready") throw new Error("expected ready apps");
    expect(ready.apps).toHaveLength(1);

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("server error", { status: 503 })),
    );
    expect(await loadCommunityApps(true)).toEqual({ status: "error" });

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ unexpected: true }))),
    );
    expect(await loadCommunityApps(true)).toEqual({ status: "error" });

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("offline");
      }),
    );
    expect(await loadCommunityApps(true)).toEqual({ status: "error" });
  });

  it("posts only {id, revision, reason} to the community-apps report endpoint", async () => {
    const fetchSpy = vi.fn(
      async () => new Response(JSON.stringify({ status: "reported" })),
    );
    vi.stubGlobal("fetch", fetchSpy);

    const ok = await reportCommunityApp({
      id: "app-focus-timer",
      revision: sha.toUpperCase(),
      reason: "Suspicious install script",
    });
    expect(ok).toBe("ok");
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://labs.agent-native.com/dispatch/_agent-native/community-apps/report",
      expect.objectContaining({
        method: "POST",
        credentials: "omit",
        redirect: "error",
        body: JSON.stringify({
          id: "app-focus-timer",
          revision: sha,
          reason: "Suspicious install script",
        }),
      }),
    );

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("rate limited", { status: 429 })),
    );
    expect(
      await reportCommunityApp({
        id: "app-focus-timer",
        revision: sha,
        reason: "Too many requests test",
      }),
    ).toBe("limit");

    const shortSpy = vi.fn();
    vi.stubGlobal("fetch", shortSpy);
    expect(
      await reportCommunityApp({
        id: "app-focus-timer",
        revision: sha,
        reason: "no",
      }),
    ).toBe("error");
    expect(shortSpy).not.toHaveBeenCalled();
  });
});
