import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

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

const modernReleaseUrl =
  "https://github.com/BuilderIO/agent-native-desktop-releases/releases/download/v0.2.1563";

// A published modern release (appId com.agentnative.app) that a legacy client must never receive.
function stubModernRelease(): ReturnType<typeof vi.fn> {
  const fetchMock = vi.fn(async () =>
    Response.json([
      {
        tag_name: "v0.2.1563",
        published_at: "2026-12-17T00:00:00Z",
        draft: false,
        prerelease: false,
        assets: [
          "Agent-Native-0.2.1563-arm64.dmg",
          "Agent-Native-0.2.1563-arm64.zip",
          "Agent-Native-0.2.1563-arm64.zip.blockmap",
          "Agent-Native-0.2.1563-x64.zip",
          "latest-mac.yml",
        ].map((name) => ({
          name,
          browser_download_url: `${modernReleaseUrl}/${name}`,
          size: 123,
        })),
      },
    ]),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function versionParts(version: string): number[] {
  return version.split(".").map(Number);
}

function isNewer(candidate: string, current: string): boolean {
  const a = versionParts(candidate);
  const b = versionParts(current);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const delta = (a[i] ?? 0) - (b[i] ?? 0);
    if (delta !== 0) return delta > 0;
  }
  return false;
}

describe("legacy desktop update feed", () => {
  beforeEach(() => {
    resetDesktopDownloadManifestCacheForTests();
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

  // oracle-change: legacy updater route now returns fixed no-update manifest and 404 for archives instead of redirecting to modern 0.2.x releases
  it.each([
    "latest-mac.yml",
    "nightly/latest-mac.yml",
    "latest.yml",
    "latest-linux.yml",
    "latest-linux-arm64.yml",
  ])(
    "tells an old updater there is no update at %s without reading GitHub",
    async (asset) => {
      const fetchMock = stubModernRelease();
      const event = createEvent(asset);

      const body = await handle(event);

      expect(typeof body).toBe("string");
      expect(event.headers["content-type"]).toBe("text/yaml; charset=utf-8");
      const version = /^version: (\S+)$/m.exec(String(body))?.[1] ?? "";
      // The last legacy line was 0.1.x; electron-updater reports "not available" for <= current.
      expect(isNewer(version, "0.1.150")).toBe(false);
      expect(isNewer(version, "0.0.1")).toBe(false);
      expect(String(body)).not.toMatch(/0\.2\.|com\.agentnative\.app/);
      expect(fetchMock).not.toHaveBeenCalled();
      expect(mockSendRedirect).not.toHaveBeenCalled();
    },
  );

  it.each([
    "Agent-Native-0.2.1563-arm64.zip",
    "Agent-Native-0.2.1563-x64.zip",
    "Agent.Native-0.2.1563-arm64.zip",
    "Agent-Native-0.2.1563-arm64.zip.blockmap",
    "Agent.Native-0.2.1563-arm64.zip.blockmap",
    "Agent-Native-0.2.1563-arm64.dmg",
    "nightly/Agent-Native-0.2.1563-arm64.zip",
  ])(
    "never redirects an old ARM or Intel updater to the modern bundle %s",
    async (asset) => {
      stubModernRelease();
      const event = createEvent(asset);

      await expect(handle(event)).resolves.toMatchObject({
        error: { code: "desktop_update_asset_not_found" },
      });

      expect(event.status).toBe(404);
      expect(mockSendRedirect).not.toHaveBeenCalled();
    },
  );

  it("rejects unsafe asset paths", async () => {
    const event = createEvent("../secrets");

    await expect(handle(event)).resolves.toMatchObject({
      error: { code: "invalid_desktop_update_asset" },
    });

    expect(event.status).toBe(400);
  });

  it("leaves both apps' separate user-data directories untouched", async () => {
    const root = await mkdtemp(join(tmpdir(), "legacy-feed-"));
    try {
      const sentinels = await Promise.all(
        ["com.agentnative.desktop", "com.agentnative.app"].map(async (name) => {
          const file = join(root, name);
          await writeFile(file, `sentinel:${name}`);
          return file;
        }),
      );

      for (const asset of [
        "latest-mac.yml",
        "Agent-Native-0.2.1563-arm64.zip",
      ]) {
        await handle(createEvent(asset));
      }

      expect(
        await Promise.all(sentinels.map((file) => readFile(file, "utf8"))),
      ).toEqual([
        "sentinel:com.agentnative.desktop",
        "sentinel:com.agentnative.app",
      ]);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
