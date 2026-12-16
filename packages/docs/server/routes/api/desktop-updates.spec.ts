import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockCreateError = vi.hoisted(() => vi.fn());
const mockSetResponseHeaders = vi.hoisted(() => vi.fn());
const mockSetResponseStatus = vi.hoisted(() => vi.fn());
const mockSendRedirect = vi.hoisted(() => vi.fn());

vi.mock("h3", () => ({
  createError: mockCreateError,
  defineEventHandler: (handler: unknown) => handler,
  getRouterParam: (
    event: { context?: { params?: Record<string, string> } },
    name: string,
  ) => event.context?.params?.[name],
  sendRedirect: mockSendRedirect,
  setResponseHeaders: mockSetResponseHeaders,
  setResponseStatus: mockSetResponseStatus,
}));

import { resetDesktopDownloadManifestCacheForTests } from "../../../lib/desktop-releases";
import handler from "./desktop-updates/[...asset].get";

function createEvent(asset: string): {
  context: { params: { asset: string } };
  headers: Record<string, string>;
  status: number;
  statusMessage: string;
} {
  return {
    context: { params: { asset } },
    headers: {},
    status: 200,
    statusMessage: "",
  };
}

function handle(event: ReturnType<typeof createEvent>) {
  return handler(event as unknown as Parameters<typeof handler>[0]);
}

const releaseUrl =
  "https://github.com/BuilderIO/agent-native-desktop-releases/releases/download/v0.2.786";

function mockProductionRelease(...assetNames: string[]) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      Response.json([
        {
          tag_name: "v0.2.786",
          published_at: "2026-12-09T00:00:00Z",
          draft: false,
          prerelease: false,
          assets: ["Agent-Native-0.2.786-arm64.dmg", ...assetNames].map(
            (name) => ({
              name,
              browser_download_url: `${releaseUrl}/${name}`,
              size: 123,
            }),
          ),
        },
      ]),
    ),
  );
}

const latestReleaseUrl =
  "https://github.com/BuilderIO/agent-native-desktop-releases/releases/download/v1.4.1";
const taggedReleaseUrl =
  "https://github.com/BuilderIO/agent-native-desktop-releases/releases/download/v1.4.0";

function ghAssets(base: string, names: string[]) {
  return names.map((name) => ({
    name,
    browser_download_url: `${base}/${name}`,
    size: 123,
  }));
}

function mockLatestAndPinnedRelease(
  pinnedAssetNames: string[],
): ReturnType<typeof vi.fn> {
  const fetchMock = vi.fn(async (input: unknown) => {
    const url = String(input);
    if (url.includes("/releases/tags/")) {
      return Response.json({
        tag_name: "v1.4.0",
        name: "v1.4.0",
        published_at: "2026-12-01T00:00:00Z",
        draft: false,
        prerelease: false,
        assets: ghAssets(taggedReleaseUrl, pinnedAssetNames),
      });
    }
    return Response.json([
      {
        tag_name: "v1.4.1",
        name: "v1.4.1",
        published_at: "2026-12-15T00:00:00Z",
        draft: false,
        prerelease: false,
        assets: ghAssets(latestReleaseUrl, [
          "Agent-Native-1.4.1-arm64.dmg",
          "Agent-Native-1.4.1-arm64.zip",
          "Agent-Native-1.4.1-x64.zip",
          "latest-mac.yml",
        ]),
      },
    ]);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("desktop update asset route", () => {
  beforeEach(() => {
    resetDesktopDownloadManifestCacheForTests();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: false, status: 504 }) as Response),
    );
    mockCreateError.mockImplementation(
      ({
        statusCode,
        statusMessage,
      }: {
        statusCode: number;
        statusMessage?: string;
      }) =>
        Object.assign(new Error(statusMessage ?? String(statusCode)), {
          statusCode,
          statusMessage,
        }),
    );
    mockSetResponseHeaders.mockImplementation(
      (
        event: ReturnType<typeof createEvent>,
        headers: Record<string, string>,
      ) => {
        event.headers = { ...event.headers, ...headers };
      },
    );
    mockSetResponseStatus.mockImplementation(
      (
        event: ReturnType<typeof createEvent>,
        status: number,
        statusMessage?: string,
      ) => {
        event.status = status;
        event.statusMessage = statusMessage ?? "";
      },
    );
  });

  afterEach(() => {
    resetDesktopDownloadManifestCacheForTests();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("returns an explicit error response when the manifest fetch fails", async () => {
    const event = createEvent("latest-mac.yml");

    await expect(handle(event)).resolves.toEqual({
      error: {
        code: "desktop_release_unavailable",
        message: "Desktop release information is temporarily unavailable.",
        resolution:
          "Retry shortly. If the problem persists, check the Agent-Native release page.",
      },
    });

    expect(mockCreateError).not.toHaveBeenCalled();
    expect(mockSetResponseStatus).toHaveBeenCalledWith(
      event,
      504,
      "Desktop release information is temporarily unavailable.",
    );
    expect(mockSetResponseHeaders).toHaveBeenCalledWith(event, {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=30",
    });
    expect(event).toMatchObject({
      status: 504,
      statusMessage: "Desktop release information is temporarily unavailable.",
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "public, max-age=30",
      },
    });
  });

  it("returns structured JSON for invalid and missing assets", async () => {
    const invalid = createEvent("../secrets");
    await expect(handle(invalid)).resolves.toMatchObject({
      error: {
        code: "invalid_desktop_update_asset",
        resolution: expect.any(String),
      },
    });
    expect(invalid).toMatchObject({
      status: 400,
      headers: { "content-type": "application/json; charset=utf-8" },
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          ({
            ok: true,
            status: 200,
            json: async () => [
              {
                tag_name: "v1.0.0",
                name: "v1.0.0",
                published_at: "2026-01-01T00:00:00Z",
                draft: false,
                prerelease: false,
                assets: [],
              },
            ],
          }) as Response,
      ),
    );
    const missing = createEvent("latest-mac.yml");
    await expect(handle(missing)).resolves.toMatchObject({
      error: {
        code: "desktop_update_asset_not_found",
        resolution: expect.any(String),
      },
    });
    expect(missing).toMatchObject({
      status: 404,
      headers: { "content-type": "application/json; charset=utf-8" },
    });
  });

  it.each(["arm64", "x64", "universal", "arm64-mac", "mac"])(
    "redirects the published %s macOS ZIP and blockmap",
    async (suffix) => {
      const zip = `Agent-Native-0.2.786-${suffix}.zip`;
      const blockmap = `${zip}.blockmap`;
      mockProductionRelease(
        zip,
        `Agent.Native-0.2.786-${suffix}.zip.blockmap`,
        blockmap,
      );

      const zipEvent = createEvent(zip);
      await handle(zipEvent);
      expect(mockSendRedirect).toHaveBeenCalledWith(
        zipEvent,
        `${releaseUrl}/${zip}`,
        302,
      );

      const blockmapEvent = createEvent(blockmap);
      await handle(blockmapEvent);
      expect(mockSendRedirect).toHaveBeenCalledWith(
        blockmapEvent,
        `${releaseUrl}/${blockmap}`,
        302,
      );
    },
  );

  it.each(["arm64", "arm64-mac"])(
    "resolves a %s ZIP blockmap published with the dotted product name",
    async (suffix) => {
      const blockmap = `Agent.Native-0.2.786-${suffix}.zip.blockmap`;
      mockProductionRelease(blockmap);
      const event = createEvent(`Agent-Native-0.2.786-${suffix}.zip.blockmap`);

      await handle(event);

      expect(mockSendRedirect).toHaveBeenCalledWith(
        event,
        `${releaseUrl}/${blockmap}`,
        302,
      );
    },
  );

  it.each([
    "Other-0.2.786-arm64.zip",
    "Agent-Native-0.2.786-symbols.zip",
    "Agent-Native-0.2.786-symbols.zip.blockmap",
  ])("rejects the unrelated published asset %s", async (asset) => {
    mockProductionRelease(asset);
    const event = createEvent(asset);

    await expect(handle(event)).resolves.toMatchObject({
      error: { code: "desktop_update_asset_not_found" },
    });
    expect(event.status).toBe(404);
  });

  it("serves Nightly updater metadata from the Nightly release channel", async () => {
    const fetchMock = vi.fn(async (input: unknown) => {
      const url = String(input);
      if (url.includes("api.github.com")) {
        return {
          ok: true,
          status: 200,
          json: async () => [
            {
              tag_name: "v0.1.0-nightly.1",
              name: "Agent-Native Nightly v0.1.0-nightly.1",
              published_at: "2026-01-02T00:00:00Z",
              draft: false,
              prerelease: true,
              assets: [
                {
                  name: "Agent-Native-Nightly-arm64.dmg",
                  browser_download_url: "https://example.com/nightly.dmg",
                  size: 10,
                },
                {
                  name: "latest-mac.yml",
                  browser_download_url: "https://example.com/nightly.yml",
                  size: 20,
                },
              ],
            },
          ],
        } as Response;
      }
      throw new Error(`unexpected fetch: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const event = createEvent("nightly/latest-mac.yml");
    await handle(event);

    expect(event).toMatchObject({
      headers: {
        "cache-control":
          "public, max-age=300, stale-while-revalidate=86400, stale-if-error=86400",
        "cdn-cache-control":
          "public, max-age=300, stale-while-revalidate=86400, stale-if-error=86400",
        "netlify-cdn-cache-control":
          "public, durable, s-maxage=300, stale-while-revalidate=86400, stale-if-error=86400",
      },
    });
    expect(mockSendRedirect).toHaveBeenCalledWith(
      event,
      "https://example.com/nightly.yml",
      302,
    );
  });

  it("redirects updater metadata without proxying the release asset", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [
          {
            tag_name: "v1.0.0",
            name: "v1.0.0",
            published_at: "2026-01-01T00:00:00Z",
            draft: false,
            prerelease: false,
            assets: [
              {
                name: "latest-mac.yml",
                browser_download_url: "https://example.com/latest-mac.yml",
                size: 123,
              },
              {
                name: "Agent-Native-arm64.dmg",
                browser_download_url:
                  "https://example.com/Agent-Native-arm64.dmg",
                size: 123,
              },
            ],
          },
        ],
      }),
    );

    const event = createEvent("latest-mac.yml");

    await handle(event);

    expect(mockSendRedirect).toHaveBeenCalledWith(
      event,
      "https://example.com/latest-mac.yml",
      302,
    );
    expect(fetch).toHaveBeenCalledTimes(1);

    expect(event.headers).toEqual({
      "cache-control":
        "public, max-age=300, stale-while-revalidate=86400, stale-if-error=86400",
      "cdn-cache-control":
        "public, max-age=300, stale-while-revalidate=86400, stale-if-error=86400",
      "netlify-cdn-cache-control":
        "public, durable, s-maxage=300, stale-while-revalidate=86400, stale-if-error=86400",
    });
  });

  it.each(["arm64", "x64"])(
    "resolves the pinned v1.4.0 %s ZIP from its tagged release after latest moves on",
    async (arch) => {
      const fetchMock = mockLatestAndPinnedRelease([
        "Agent-Native-1.4.0-arm64.dmg",
        "Agent-Native-1.4.0-x64.dmg",
        "Agent-Native-1.4.0-arm64.zip",
        "Agent-Native-1.4.0-x64.zip",
      ]);
      const zip = `Agent-Native-1.4.0-${arch}.zip`;
      const event = createEvent(zip);

      await handle(event);

      expect(mockSendRedirect).toHaveBeenCalledWith(
        event,
        `${taggedReleaseUrl}/${zip}`,
        302,
      );
      expect(
        fetchMock.mock.calls.some(([input]) =>
          String(input).includes("/releases/tags/v1.4.0"),
        ),
      ).toBe(true);
    },
  );

  it("does not substitute another architecture from the pinned release", async () => {
    mockLatestAndPinnedRelease([
      "Agent-Native-1.4.0-arm64.dmg",
      "Agent-Native-1.4.0-arm64.zip",
    ]);
    const event = createEvent("Agent-Native-1.4.0-x64.zip");

    await expect(handle(event)).resolves.toMatchObject({
      error: { code: "desktop_update_asset_not_found" },
    });
    expect(event.status).toBe(404);
    expect(mockSendRedirect).not.toHaveBeenCalled();
  });

  it("serves a ZIP in the latest release without a pinned tag fetch", async () => {
    const fetchMock = mockLatestAndPinnedRelease([]);
    const zip = "Agent-Native-1.4.1-arm64.zip";
    const event = createEvent(zip);

    await handle(event);

    expect(mockSendRedirect).toHaveBeenCalledWith(
      event,
      `${latestReleaseUrl}/${zip}`,
      302,
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
