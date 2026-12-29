// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SnackbarProvider } from "../website-redesign/ds/snackbar";
import { AppDetail } from "./store-app-detail";
import type { CommunityMod } from "./store-community-mods";
import { apps } from "./store-content";
import {
  communityStoreInstallItem,
  fetchStoreInstallCount,
  officialStoreInstallItem,
  parseStoreInstallCount,
  resetStoreInstallCountCacheForTest,
  StoreInstallCount,
} from "./store-install-count";
import { StoreModDetail } from "./store-mod-detail";
import { mods } from "./store-mods-data";

const page = vi.hoisted(() => ({ locale: "en-US" }));
vi.mock("@agent-native/core/client/i18n", () => ({
  DEFAULT_LOCALE: "en-US",
  LOCALE_METADATA: {
    "en-US": { nativeName: "English" },
    "es-ES": { nativeName: "Español" },
    "fr-FR": { nativeName: "Français" },
    "de-DE": { nativeName: "Deutsch" },
    "pt-BR": { nativeName: "Português" },
    "zh-CN": { nativeName: "简体中文" },
    "zh-TW": { nativeName: "繁體中文" },
    "ja-JP": { nativeName: "日本語" },
    "ko-KR": { nativeName: "한국어" },
    "hi-IN": { nativeName: "हिन्दी" },
    "ar-SA": { nativeName: "العربية" },
  },
  localeDirection: (locale: string) =>
    locale.startsWith("ar") ? "rtl" : "ltr",
  normalizeLocaleCode: (locale: string) => locale,
  useLocale: () => page,
  useOptionalLocale: () => page,
  useT:
    () =>
    (
      key: string,
      options?: Record<string, string | number | undefined> & {
        defaultValue?: string;
      },
    ) => {
      const template = options?.defaultValue ?? key;
      return template.replace(/\{\{(\w+)\}\}/g, (_, token: string) =>
        String(options?.[token] ?? ""),
      );
    },
}));

const COMMUNITY_UUID = "123e4567-e89b-42d3-a456-426614174000";

const sampleCommunityMod: CommunityMod = {
  id: COMMUNITY_UUID,
  slug: "community-sample-mod",
  app: "t3",
  name: "Sample Community Mod",
  summary: "A verified community mod for testing.",
  tags: [],
  creator: "alice",
  repo: "alice/agent-native-mods",
  revision: "a".repeat(40),
  path: "mods/sample-mod",
  sourceUrl: `https://github.com/alice/agent-native-mods/tree/${"a".repeat(40)}/mods/sample-mod`,
  baseRevision: "b".repeat(40),
  instructions: "",
  featured: false,
  checks: { basic: "passed", aiScan: "passed" },
  blocked: false,
  revoked: false,
  installable: true,
  screenshots: [],
  access: [],
};

afterEach(() => {
  cleanup();
  resetStoreInstallCountCacheForTest();
  vi.restoreAllMocks();
});

describe("Website StoreInstallCount", () => {
  it("validates official slugs and community UUIDs strictly", () => {
    expect(officialStoreInstallItem("excalidraw")).toBe("official/excalidraw");
    expect(officialStoreInstallItem("bad slug!")).toBeUndefined();
    expect(communityStoreInstallItem(COMMUNITY_UUID.toUpperCase())).toBe(
      `community/${COMMUNITY_UUID}`,
    );
    expect(communityStoreInstallItem("not-a-uuid")).toBeUndefined();

    expect(parseStoreInstallCount({})).toBeNull();
    expect(parseStoreInstallCount({ installs: 0 })).toBeNull();
    expect(parseStoreInstallCount({ installs: -1 })).toBeNull();
    expect(parseStoreInstallCount({ installs: 1.5 })).toBeNull();
    expect(parseStoreInstallCount({ installs: 7 })).toBe(7);
  });

  it("caches GET responses and skips invalid items without calling fetch", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ installs: 99 }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    );

    expect(
      await fetchStoreInstallCount("app", "official/bad slug!", {
        fetchImpl: fetchMock,
      }),
    ).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();

    const first = await fetchStoreInstallCount("app", "official/excalidraw", {
      fetchImpl: fetchMock,
    });
    const second = await fetchStoreInstallCount("app", "official/excalidraw", {
      fetchImpl: fetchMock,
    });
    expect(first).toBe(99);
    expect(second).toBe(99);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://labs.agent-native.com/dispatch/_agent-native/store-installs?kind=app&item=official%2Fexcalidraw",
      expect.objectContaining({ method: "GET", credentials: "omit" }),
    );
  });

  it("renders nothing when the endpoint returns {} (hidden by default) or fails", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("{}", { status: 200 }));

    const { container } = render(
      <StoreInstallCount kind="app" item="official/excalidraw" />,
    );

    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));
    expect(container.innerHTML).toBe("");
  });

  it("renders compact and accessible count when the endpoint returns positive installs", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ installs: 1234 }), { status: 200 }),
    );

    render(<StoreInstallCount kind="app" item="official/excalidraw" />);

    const badge = await screen.findByLabelText("1,234 installs");
    expect(badge.textContent).toContain("1.2K installs");
  });

  it("shows install count in AppDetail only when enabled, and stays hidden on {}", async () => {
    const excalidraw = apps.find((entry) => entry.id === "excalidraw");
    if (!excalidraw) throw new Error("Missing fixture excalidraw");
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("{}", { status: 200 }));

    const firstRender = render(
      <MemoryRouter>
        <SnackbarProvider>
          <AppDetail app={excalidraw} />
        </SnackbarProvider>
      </MemoryRouter>,
    );

    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));
    expect(
      firstRender.container.querySelector("[data-store-install-count]"),
    ).toBeNull();
    firstRender.unmount();

    resetStoreInstallCountCacheForTest();
    fetchSpy.mockResolvedValue(
      new Response(JSON.stringify({ installs: 512 }), { status: 200 }),
    );

    render(
      <MemoryRouter>
        <SnackbarProvider>
          <AppDetail app={excalidraw} />
        </SnackbarProvider>
      </MemoryRouter>,
    );

    const badge = await screen.findByLabelText("512 installs");
    expect(badge.textContent).toContain("512 installs");
  });

  it("shows install count in StoreModDetail for both official and community mods when enabled", async () => {
    const officialMod = mods.find((entry) => entry.id === "simple-sidebar");
    if (!officialMod) throw new Error("Missing fixture officialMod");
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) => {
        const url = String(input);
        if (url.includes("official%2Fsimple-sidebar")) {
          return new Response(JSON.stringify({ installs: 1 }), { status: 200 });
        }
        if (url.includes(`community%2F${COMMUNITY_UUID}`)) {
          return new Response(JSON.stringify({ installs: 88 }), {
            status: 200,
          });
        }
        return new Response("{}", { status: 200 });
      });

    const officialRender = render(
      <MemoryRouter>
        <SnackbarProvider>
          <StoreModDetail mod={officialMod} />
        </SnackbarProvider>
      </MemoryRouter>,
    );

    const single = await screen.findByLabelText("1 install");
    expect(single.textContent).toContain("1 install");
    officialRender.unmount();

    render(
      <MemoryRouter>
        <SnackbarProvider>
          <StoreModDetail community={sampleCommunityMod} />
        </SnackbarProvider>
      </MemoryRouter>,
    );

    const communityBadge = await screen.findByLabelText("88 installs");
    expect(communityBadge.textContent).toContain("88 installs");
    expect(fetchSpy).toHaveBeenCalledWith(
      `https://labs.agent-native.com/dispatch/_agent-native/store-installs?kind=mod&item=community%2F${COMMUNITY_UUID}`,
      expect.anything(),
    );
  });
});
