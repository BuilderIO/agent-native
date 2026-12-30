import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  classifyDesktopAsset,
  DESKTOP_RELEASE_CACHE_HEADERS,
  getDesktopDownloadManifest,
  isDesktopUpdateMetadataAsset,
  isDesktopUpdaterAsset,
  resetDesktopDownloadManifestCacheForTests,
} from "../../../lib/desktop-releases";

describe("classifyDesktopAsset", () => {
  it("recognizes Agent-Native desktop installers", () => {
    expect(classifyDesktopAsset("Agent-Native-arm64.dmg")).toBe("mac-arm64");
    expect(classifyDesktopAsset("Agent-Native-x64.dmg")).toBe("mac-x64");
    expect(classifyDesktopAsset("Agent Native-x64.dmg")).toBe("mac-x64");
    expect(classifyDesktopAsset("Agent Native Nightly-arm64.dmg")).toBe(
      "mac-arm64",
    );
    expect(classifyDesktopAsset("Agent-Native-x64.exe")).toBe("windows-x64");
    expect(classifyDesktopAsset("Agent-Native-arm64.exe")).toBe(
      "windows-arm64",
    );
    expect(classifyDesktopAsset("Agent-Native-x64.tar.xz")).toBe(
      "linux-tar-x64",
    );
    expect(classifyDesktopAsset("Agent-Native-x86_64.AppImage")).toBe(
      "linux-appimage-x64",
    );
    expect(classifyDesktopAsset("Agent-Native-arm64.deb")).toBe(
      "linux-deb-arm64",
    );
  });

  it("ignores package releases and update metadata", () => {
    expect(classifyDesktopAsset("agent-native-core-0.8.2.tgz")).toBe("unknown");
    expect(classifyDesktopAsset("latest-mac.yml")).toBe("unknown");
  });

  it("recognizes updater metadata and blockmaps for the filtered feed", () => {
    expect(isDesktopUpdateMetadataAsset("latest-mac.yml")).toBe(true);
    expect(isDesktopUpdateMetadataAsset("latest.yml")).toBe(true);
    expect(isDesktopUpdaterAsset("latest-linux-arm64.yml")).toBe(true);
    expect(isDesktopUpdaterAsset("Agent.Native-0.1.7-85-arm64-mac.zip")).toBe(
      true,
    );
    expect(isDesktopUpdaterAsset("Agent-Native-x64.exe.blockmap")).toBe(true);
    expect(
      isDesktopUpdaterAsset("Agent.Native-0.1.7-85-arm64-mac.zip.blockmap"),
    ).toBe(true);
    expect(isDesktopUpdaterAsset("agent-native-core-0.8.2.tgz")).toBe(false);
  });
});

function release(
  tag: string,
  publishedAt: string,
  options: { assetName?: string; prerelease?: boolean } = {},
) {
  return {
    tag_name: tag,
    name: tag,
    published_at: publishedAt,
    draft: false,
    prerelease: options.prerelease ?? false,
    assets: [
      {
        name: options.assetName ?? "Agent-Native-arm64.dmg",
        browser_download_url: `https://example.com/${tag}.dmg`,
        size: 123,
      },
    ],
  };
}

function jsonResponse(json: unknown): Response {
  return {
    ok: true,
    status: 200,
    json: async () => json,
  } as Response;
}

async function flushPromises() {
  for (let i = 0; i < 10; i++) {
    await Promise.resolve();
  }
}

describe("getDesktopDownloadManifest", () => {
  beforeEach(() => {
    resetDesktopDownloadManifestCacheForTests();
  });

  afterEach(() => {
    resetDesktopDownloadManifestCacheForTests();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("serves stale manifests immediately while revalidating in the background", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    fetchMock.mockResolvedValueOnce(
      jsonResponse([release("v1.0.0", "2026-01-01T00:00:00Z")]),
    );
    await expect(getDesktopDownloadManifest()).resolves.toMatchObject({
      version: "1.0.0",
    });

    vi.setSystemTime(new Date("2026-01-01T00:06:00Z"));

    let resolveRefresh!: (response: Response) => void;
    fetchMock.mockReturnValueOnce(
      new Promise<Response>((resolve) => {
        resolveRefresh = resolve;
      }),
    );

    await expect(getDesktopDownloadManifest()).resolves.toMatchObject({
      version: "1.0.0",
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    resolveRefresh(jsonResponse([release("v1.1.0", "2026-01-01T00:06:00Z")]));
    await flushPromises();

    await expect(getDesktopDownloadManifest()).resolves.toMatchObject({
      version: "1.1.0",
    });
  });

  it("marks the saved manifest stale across a failed refresh until recovery", async () => {
    vi.useFakeTimers();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse([release("v1.0.0", "2026-01-01T00:00:00Z")]),
      )
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(
        jsonResponse([release("v1.1.0", "2026-01-01T00:06:00Z")]),
      );
    vi.stubGlobal("fetch", fetchMock);
    await getDesktopDownloadManifest();
    vi.advanceTimersByTime(360000);
    for (let i = 0; i < 2; i++) {
      await expect(getDesktopDownloadManifest()).resolves.toMatchObject({
        version: "1.0.0",
        stale: true,
      });
      await flushPromises();
    }
    const current = await getDesktopDownloadManifest();
    expect(current.version).toBe("1.1.0");
    expect(current.stale).toBeUndefined();
  });

  it("keeps Nightly releases out of production and serves them separately", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse([
          release("v2.0.0-nightly.4", "2026-01-02T00:00:00Z", {
            assetName: "Agent-Native Nightly-arm64.dmg",
            prerelease: true,
          }),
          release("v1.0.0", "2026-01-01T00:00:00Z"),
        ]),
      ),
    );

    await expect(getDesktopDownloadManifest()).resolves.toMatchObject({
      version: "1.0.0",
      tag: "v1.0.0",
    });
    await expect(getDesktopDownloadManifest("nightly")).resolves.toMatchObject({
      version: "2.0.0-nightly.4",
      tag: "v2.0.0-nightly.4",
    });
  });

  it("offers the newest older Intel installer until the latest release has its own", async () => {
    const withIntel = (tag: string, publishedAt: string) => {
      const dual = release(tag, publishedAt);
      dual.assets.push({
        name: `Agent-Native-${tag.slice(1)}-x64.dmg`,
        browser_download_url: `https://example.com/${tag}-x64.dmg`,
        size: 123,
      });
      return dual;
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse([
          release("v1.3.0", "2026-01-04T00:00:00Z"),
          release("v1.2.0", "2026-01-03T00:00:00Z"),
          withIntel("v1.0.0", "2026-01-01T00:00:00Z"),
          withIntel("v1.1.0", "2026-01-02T00:00:00Z"),
        ]),
      )
      .mockResolvedValueOnce(
        jsonResponse([
          withIntel("v1.3.0", "2026-01-04T00:00:00Z"),
          withIntel("v1.1.0", "2026-01-02T00:00:00Z"),
        ]),
      );
    vi.stubGlobal("fetch", fetchMock);

    const waiting = await getDesktopDownloadManifest();
    expect(waiting.version).toBe("1.3.0");
    expect(waiting.assets).toEqual([
      expect.objectContaining({ kind: "mac-arm64" }),
      expect.objectContaining({
        kind: "mac-x64",
        url: "https://example.com/v1.1.0-x64.dmg",
        version: "1.1.0",
      }),
    ]);

    resetDesktopDownloadManifestCacheForTests();
    const complete = await getDesktopDownloadManifest();
    const intel = complete.assets.filter((asset) => asset.kind === "mac-x64");
    expect(intel).toHaveLength(1);
    expect(intel[0]?.url).toBe("https://example.com/v1.3.0-x64.dmg");
    expect(intel[0]?.version).toBeUndefined();
  });

  it("keeps older Windows and Linux installers until the latest release has its own", async () => {
    const complete = (tag: string, publishedAt: string) => {
      const all = release(tag, publishedAt);
      const version = tag.slice(1);
      for (const name of [
        `Agent-Native-${version}-x64.exe`,
        `Agent-Native-${version}-x64.AppImage`,
        `Agent-Native-${version}-arm64.AppImage`,
      ]) {
        all.assets.push({
          name,
          browser_download_url: `https://example.com/${name}`,
          size: 123,
        });
      }
      return all;
    };
    const latestWithLinux = complete("v1.3.0", "2026-01-04T00:00:00Z");
    latestWithLinux.assets = latestWithLinux.assets.filter(
      (asset) => !asset.name.endsWith(".exe"),
    );
    const older = complete("v1.2.0", "2026-01-03T00:00:00Z");
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(jsonResponse([latestWithLinux, older]))
        .mockResolvedValueOnce(
          jsonResponse([release("v1.3.0", "2026-01-04T00:00:00Z"), older]),
        )
        .mockResolvedValueOnce(
          jsonResponse([complete("v1.3.0", "2026-01-04T00:00:00Z"), older]),
        ),
    );
    const installers = async () => {
      resetDesktopDownloadManifestCacheForTests();
      const manifest = await getDesktopDownloadManifest();
      return manifest.assets
        .filter((asset) => asset.kind !== "mac-arm64")
        .map((asset) => [asset.kind, asset.version]);
    };

    expect(await installers()).toEqual([
      ["linux-appimage-x64", undefined],
      ["linux-appimage-arm64", undefined],
      ["windows-x64", "1.2.0"],
    ]);
    expect(await installers()).toEqual([
      ["windows-x64", "1.2.0"],
      ["linux-appimage-x64", "1.2.0"],
      ["linux-appimage-arm64", "1.2.0"],
    ]);
    expect(await installers()).toEqual([
      ["windows-x64", undefined],
      ["linux-appimage-x64", undefined],
      ["linux-appimage-arm64", undefined],
    ]);
  });

  it("does not walk older release pages after finding a desktop release", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        jsonResponse([release("v1.0.0", "2026-01-01T00:00:00Z")]),
      );
    vi.stubGlobal("fetch", fetchMock);

    await expect(getDesktopDownloadManifest()).resolves.toMatchObject({
      version: "1.0.0",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toContain("page=1");
  });

  it("bounds the fallback scan at GitHub's supported release pages", async () => {
    const fetchMock = vi.fn(async (input: unknown) => {
      const page = Number(new URL(String(input)).searchParams.get("page"));
      return jsonResponse(
        Array.from({ length: 100 }, (_, index) =>
          release(`unrelated-${page}-${index}`, "2026-01-01T00:00:00Z"),
        ),
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(getDesktopDownloadManifest()).rejects.toMatchObject({
      statusCode: 404,
    });

    expect(fetchMock).toHaveBeenCalledTimes(10);
  });

  it("exposes durable stale-while-revalidate headers for the public endpoint", () => {
    expect(DESKTOP_RELEASE_CACHE_HEADERS).toEqual({
      "cache-control":
        "public, max-age=300, stale-while-revalidate=86400, stale-if-error=86400",
      "cdn-cache-control":
        "public, max-age=300, stale-while-revalidate=86400, stale-if-error=86400",
      "netlify-cdn-cache-control":
        "public, durable, s-maxage=300, stale-while-revalidate=86400, stale-if-error=86400",
    });
  });
});
