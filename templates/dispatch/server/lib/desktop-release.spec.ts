import { afterEach, describe, expect, it, vi } from "vitest";

import {
  classifyDesktopAsset,
  DesktopReleaseError,
  resetDesktopReleaseCache,
  resolveDesktopAssetDownloadUrl,
} from "./desktop-release.js";

describe("classifyDesktopAsset", () => {
  it("recognizes installers", () => {
    expect(classifyDesktopAsset("Agent-Native-arm64.dmg")).toBe("mac-arm64");
    expect(classifyDesktopAsset("Agent-Native-x64.dmg")).toBe("mac-x64");
    expect(classifyDesktopAsset("Agent-Native-universal.dmg")).toBe(
      "mac-universal",
    );
    expect(classifyDesktopAsset("Agent-Native-Setup-0.2.653.exe")).toBe(
      "windows-exe",
    );
    expect(classifyDesktopAsset("Agent-Native-0.2.653.AppImage")).toBe(
      "linux-appimage",
    );
  });

  it("ignores updater payloads", () => {
    expect(classifyDesktopAsset("Agent-Native-0.2.653-arm64.zip")).toBe(
      "unknown",
    );
    expect(
      classifyDesktopAsset("Agent-Native-0.2.653-arm64.dmg.blockmap"),
    ).toBe("unknown");
    expect(classifyDesktopAsset("latest-mac.yml")).toBe("unknown");
  });
});

describe("resolveDesktopAssetDownloadUrl", () => {
  afterEach(() => {
    resetDesktopReleaseCache();
    vi.restoreAllMocks();
  });

  const sampleRelease = {
    tag_name: "v0.2.682",
    published_at: "2026-12-04T03:43:54Z",
    draft: false,
    prerelease: false,
    assets: [
      {
        name: "Agent-Native-0.2.682-arm64.dmg",
        browser_download_url:
          "https://github.com/BuilderIO/agent-native-desktop-releases/releases/download/v0.2.682/Agent-Native-0.2.682-arm64.dmg",
        size: 253227543,
      },
    ],
  };

  it("resolves directly to the signed githubusercontent binary URL so browsers skip github.com", async () => {
    const signedUrl =
      "https://release-assets.githubusercontent.com/github-production-release-asset/123/asset?response-content-disposition=attachment";
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify(sampleRelease), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(null, {
          status: 302,
          headers: { location: signedUrl },
        }),
      );

    const url = await resolveDesktopAssetDownloadUrl(
      "Agent-Native-0.2.682-arm64.dmg",
    );
    expect(url).toBe(signedUrl);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1]?.[1]?.redirect).toBe("manual");
  });

  it("retries once when GitHub returns 502 on the HEAD redirect lookup", async () => {
    const signedUrl =
      "https://objects.githubusercontent.com/github-production-release-asset/123/asset";
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify(sampleRelease), { status: 200 }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 502 }))
      .mockResolvedValueOnce(
        new Response(null, {
          status: 302,
          headers: { location: signedUrl },
        }),
      );

    const url = await resolveDesktopAssetDownloadUrl(
      "Agent-Native-0.2.682-arm64.dmg",
    );
    expect(url).toBe(signedUrl);
  });

  it("rejects unknown asset names with 404", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(sampleRelease), { status: 200 }),
    );

    await expect(
      resolveDesktopAssetDownloadUrl("evil.dmg"),
    ).rejects.toThrowError(DesktopReleaseError);
  });

  it("falls back to the release asset URL if redirect points outside githubusercontent", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify(sampleRelease), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(null, {
          status: 302,
          headers: { location: "https://github.com/orgs/BuilderIO/sso" },
        }),
      );

    const url = await resolveDesktopAssetDownloadUrl(
      "Agent-Native-0.2.682-arm64.dmg",
    );
    expect(url).toBe(sampleRelease.assets[0]?.browser_download_url);
  });
});
