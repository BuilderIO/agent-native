// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";

const { appBasePathMock, WorkspaceAppMountResolutionError } = vi.hoisted(() => {
  class WorkspaceAppMountResolutionError extends Error {}
  const appBasePathMock = vi.fn((): string => {
    throw new WorkspaceAppMountResolutionError("Workspace mount is unknown");
  });
  return { appBasePathMock, WorkspaceAppMountResolutionError };
});

vi.mock("@agent-native/core/client/api-path", () => ({
  appBasePath: appBasePathMock,
  agentNativePath: (path: string) => appBasePathMock() + path,
  WorkspaceAppMountResolutionError,
}));

vi.mock("@agent-native/core/client/i18n", async (original) => ({
  ...(await original<typeof import("@agent-native/core/client/i18n")>()),
  useLocale: () => ({ locale: "en-US" }),
  useT:
    () =>
    (
      key: string,
      options?: { defaultValue?: string; app?: string; version?: string },
    ) => {
      const messages: Partial<Record<string, string>> = {
        "downloadPage.title": "Download Agent-Native",
        "downloadPage.body": "All your apps in one desktop shell.",
        "downloadPage.downloadInstaller": "Download installer",
        "downloadPage.downloadStarted": "Download started",
        "downloadPage.installMac":
          "Open the disk image and drag Agent-Native to Applications.",
        "downloadPage.downloadAgain": "Didn't work? Try downloading again",
        "downloadPage.checkingRelease":
          "Checking the latest desktop release...",
        "downloadPage.loadError":
          "Could not load the latest desktop installer.",
        "downloadPage.mountError":
          "The desktop download page could not find its workspace path. Ask your workspace admin to check the app mount configuration.",
        "downloadPage.retry": "Retry",
        "downloadPage.otherDownloads": "Other downloads",
        "downloadPage.unavailable": "Installer unavailable for this platform",
        "downloadPage.allPlatforms": "All platforms",
        "downloadPage.stable": "Stable",
        "downloadPage.nightly": "Nightly",
        "downloadPage.runFromSource": "Or run from source",
        "downloadPage.runFromSourceBody": "Run locally.",
        "downloadPage.bodyWithIntel":
          "Available for Mac with Apple silicon or Intel.",
        "downloadPage.bodyWithLinux": "Available for Mac and Linux.",
        "downloadPage.windowsEdgeWarning": enUS.downloadPage.windowsEdgeWarning,
        "downloadPage.installWindows": "Open the downloaded .exe file.",
        "downloadPage.platforms.windows.primary": "Download for Windows (x64)",
        "downloadPage.platforms.windows.primaryArm64":
          "Download for Windows (arm64)",
        "downloadPage.installLinux":
          "Make the downloaded .AppImage file executable with chmod +x, then run it.",
        "downloadPage.platforms.linux.primary": "Download for Linux (x64)",
        "downloadPage.platforms.linux.primaryArm64":
          "Download for Linux (arm64)",
        "downloadPage.platforms.linux.gridPrimary": "x64",
        "downloadPage.platforms.linux.gridAlternative": "arm64",
        "downloadPage.platforms.mac.primary": "Download for Apple Silicon",
        "downloadPage.platforms.mac.primaryIntel": "Download for Intel",
        "downloadPage.platforms.mac.gridPrimary": "Apple Silicon",
        "downloadPage.platforms.mac.gridAlternative": "Intel",
        "buildFromScratch.joinWaitlist": "Join waitlist",
        "buildFromScratch.emailLabel": "Email",
        "buildFromScratch.submitError": "Please try again",
        "downloadPage.getNotified": "Get notified",
        "downloadPage.joined": "You're on the waitlist.",
        "downloadPage.comingSoon": "Coming soon",
        "common.copyCommand": "Copy command",
        "common.copied": "Copied",
      };
      if (key === "store.open") return "Open " + options?.app;
      if (key === "downloadPage.cached")
        return "Saved version " + options?.version;
      return messages[key] ?? options?.defaultValue ?? key;
    },
}));

const { trackEvent } = vi.hoisted(() => ({ trackEvent: vi.fn() }));
vi.mock("./TemplateCard", () => ({ trackEvent }));

import { MemoryRouter } from "react-router";

import enUS from "../i18n/en-US";
import Page from "../routes/download";
import { useDesktopRelease } from "./desktop-download";
import { DesktopLinkDialog } from "./store-site/desktop-link";

function DownloadPage({ hash = "" }: { hash?: string }) {
  return (
    <MemoryRouter initialEntries={["/download/" + hash]}>
      <Page />
    </MemoryRouter>
  );
}

const productionManifest = {
  version: "1.2.3",
  tag: "v1.2.3",
  pub_date: "2026-08-20T00:00:00Z",
  assets: [
    {
      name: "Agent-Native-arm64.dmg",
      url: "https://downloads.example.com/production.dmg",
      size: 123,
      kind: "mac-arm64",
    },
  ],
};

const linuxManifest = {
  ...productionManifest,
  assets: [
    ...productionManifest.assets,
    {
      name: "Agent-Native-1.2.3-x64.AppImage",
      url: "https://downloads.example.com/v1.2.3/Agent-Native-1.2.3-x64.AppImage",
      size: 123,
      kind: "linux-appimage-x64",
    },
    {
      name: "Agent-Native-1.2.3-arm64.AppImage",
      url: "https://downloads.example.com/v1.2.3/Agent-Native-1.2.3-arm64.AppImage",
      size: 123,
      kind: "linux-appimage-arm64",
    },
  ],
};

const nightlyManifest = {
  version: "1.2.4-nightly.1",
  tag: "v1.2.4-nightly.1",
  pub_date: "2026-08-20T00:00:00Z",
  assets: [
    {
      name: "Agent-Native Nightly-arm64.dmg",
      url: "https://downloads.example.com/nightly.dmg",
      size: 123,
      kind: "mac-arm64",
    },
  ],
};

describe("DownloadPage", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    appBasePathMock.mockReturnValue("");
    window.localStorage.clear();
    Object.defineProperty(window.navigator, "userAgent", {
      configurable: true,
      value: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)",
    });
    fetchMock = vi.fn(async (input: string) => ({
      ok: true,
      json: async () =>
        input.includes("channel=nightly")
          ? nightlyManifest
          : productionManifest,
    }));
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it.each([
    [
      "mod/excalidraw-code-window",
      "Open Code window",
      "mod/excalidraw-code-window",
      "/apps/mods/excalidraw-code-window/",
    ],
    [
      "mod/excalidraw-agent-mentions",
      "Open Agent mentions",
      "mod/excalidraw-agent-mentions",
      "/apps/mods/excalidraw-agent-mentions/",
    ],
    // oracle-change: public Desktop 0.2.2600 opens Ghostty Toggle tabs directly on its own mod page.
    [
      "mod/ghostty-toggle-tabs",
      "Open Toggle tabs",
      "mod/ghostty-toggle-tabs",
      "/apps/mods/ghostty-toggle-tabs/",
    ],
    [
      "app/excalidraw",
      "Open Excalidraw",
      "app/excalidraw",
      "/apps/store/excalidraw/",
    ],
  ])(
    "keeps %s through download and retry without starting a Get",
    async (target, label, desktop, listing) => {
      fetchMock.mockRejectedValueOnce(new Error("offline"));
      const { container } = render(<DownloadPage hash={"#store=" + target} />);
      const retry = await screen.findByRole("button", { name: "Retry" });
      expect(
        Array.from(container.querySelectorAll("a"), (a) =>
          a.getAttribute("href"),
        ),
      ).toContain(listing);
      expect(
        screen.getByRole("link", { name: label }).getAttribute("href"),
      ).toBe("agentnative-app://store/" + desktop);
      fireEvent.click(retry);
      fireEvent.click(
        await screen.findByRole("link", { name: "Download for Apple Silicon" }),
      );
      expect(
        screen.getByRole("link", { name: label }).getAttribute("href"),
      ).toBe("agentnative-app://store/" + desktop);
      expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
        "/api/desktop-latest.json",
        "/api/desktop-latest.json",
      ]);
      expect(JSON.stringify(trackEvent.mock.calls)).not.toContain(target);
      expect(JSON.stringify(localStorage)).not.toContain(target);
    },
  );

  it.each([
    "app/chat",
    "app/unknown",
    "mod/ghostty",
    "app/../mail",
    "app/mail?install=1",
    "mod/excalidraw-code-window&get=true",
    "https://example.com",
    "app/mail#store=app/design",
    "app/%6Dail",
  ])("ignores invalid Store fragment %s", async (value) => {
    const { container } = render(<DownloadPage hash={"#store=" + value} />);
    await screen.findByRole("link", { name: "Download for Apple Silicon" });
    expect(container.querySelector('a[href^="agentnative"]')).toBeNull();
    expect(container.textContent).not.toContain(value);
  });

  it.each(["iPhone", "Linux Android"])(
    "requests a desktop email only after submission on %s",
    async (ua) => {
      Object.defineProperty(navigator, "userAgent", {
        configurable: true,
        value: ua,
      });
      fetchMock.mockResolvedValueOnce(
        Response.json({ ...productionManifest, desktopLinkEmail: true }),
      );
      const { container } = render(
        <DownloadPage hash="#store=mod/ghostty-toggle-tabs" />,
      );
      // oracle-change: Mobile now posts a selected destination to the transactional email route.
      expect(
        fetchMock.mock.calls.some(([url]) => url === "/api/desktop-link"),
      ).toBe(false);
      const field = await screen.findByRole("textbox", {
        name: "downloadPage.emailAddress",
      });
      fetchMock.mockResolvedValueOnce(Response.json({ ok: true }));
      fireEvent.change(field, { target: { value: "tester@example.org" } });
      fireEvent.click(
        screen.getByRole("button", { name: "downloadPage.emailSend" }),
      );
      expect((await screen.findByRole("status")).textContent).toContain(
        "downloadPage.emailSent",
      );
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/desktop-link",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            email: "tester@example.org",
            hash: "#store=mod/ghostty-toggle-tabs",
            locale: "en-US",
          }),
        }),
      );
      expect(
        container.querySelector(
          'a[href^="agentnative"],a[href^="mailto:"],a[href$=".dmg"]',
        ),
      ).toBeNull();
    },
  );

  it.each([
    ["Macintosh; Intel Mac OS X 14_0", "link", "Download for Apple Silicon"],
    ["iPhone", "button", "siteContent.copyLink"],
  ])("marks Linux-only listings on %s", async (ua, role, name) => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => linuxManifest });
    Object.defineProperty(navigator, "userAgent", {
      configurable: true,
      value: ua,
    });
    for (const [target, count] of [
      ["app/immich", 1],
      ["mod/immich-compare-details", 1],
      ["app/photocraft", 0],
    ] as const) {
      render(<DownloadPage hash={"#store=" + target} />);
      // oracle-change: A shared Immich link must not offer a Mac installer.
      const linuxOnly = count === 1 && role === "link";
      await screen.findByRole(role, {
        name: linuxOnly ? "Download for Linux (x64)" : name,
      });
      expect(screen.queryAllByRole("link", { name })).toHaveLength(
        role === "link" && !linuxOnly ? 1 : 0,
      );
      expect(screen.queryAllByRole("link", { name: /arm64/ })).toHaveLength(
        role === "link" && !linuxOnly ? 1 : 0,
      );
      expect(screen.queryAllByText("store.linuxOnly")).toHaveLength(count);
      cleanup();
    }
  });

  it("identifies the mod and host before copying the exact mobile handoff link", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    try {
      render(
        <DesktopLinkDialog
          hash="#store=mod/excalidraw-paste-table"
          label="Get"
        />,
      );
      fireEvent.click(screen.getByRole("button", { name: "Get" }));
      expect(
        await screen.findByRole("dialog", { name: /Paste table · Excalidraw/ }),
      ).toBeTruthy();
      const button = await screen.findByRole("button", {
        name: "siteContent.copyLink",
      });
      expect(writeText).not.toHaveBeenCalled();
      fireEvent.click(button);
      await screen.findByText("siteContent.copied");
      expect(writeText).toHaveBeenCalledWith(
        "https://www.agent-native.com/download/#store=mod/excalidraw-paste-table",
      );
    } finally {
      Reflect.deleteProperty(navigator, "clipboard");
    }
  });

  it("offers the full selectable link if clipboard access is unavailable", async () => {
    render(<DesktopLinkDialog hash="#store=app/photocraft" label="Get" />);
    fireEvent.click(screen.getByRole("button", { name: "Get" }));
    await screen.findByRole("dialog", { name: /PhotoCraft/ });
    fireEvent.click(
      await screen.findByRole("button", { name: "siteContent.copyLink" }),
    );
    expect(
      await screen.findByDisplayValue(
        "https://www.agent-native.com/download/#store=app/photocraft",
      ),
    ).toBeTruthy();
  });

  it("preserves the selected app in native sharing when no mailer is available", async () => {
    Object.defineProperty(navigator, "userAgent", {
      configurable: true,
      value: "iPhone",
    });
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: share,
    });
    try {
      render(<DownloadPage hash="#store=app/openpencil" />);
      fireEvent.click(
        await screen.findByRole("button", {
          name: "downloadPage.shareDesktop",
        }),
      );
      expect(share).toHaveBeenCalledWith({
        title: "Agent-Native",
        url: "https://www.agent-native.com/download/#store=app/openpencil",
      });
      expect(screen.queryByRole("textbox")).toBeNull();
    } finally {
      Reflect.deleteProperty(navigator, "share");
    }
  });

  it("keeps both stable Mac links on the cached release tagged URLs when the refresh fails", async () => {
    const releases =
      "https://github.com/BuilderIO/agent-native-desktop-releases/releases";
    const base = releases + "/download/" + productionManifest.tag + "/";
    const assets = [
      "Agent-Native-1.2.3-arm64.dmg",
      "Agent-Native-arm64.dmg",
    ].map((name) => ({
      ...productionManifest.assets[0],
      name,
      url: base + name,
    }));
    window.localStorage.setItem(
      "agent-native-desktop-download-manifest-v2-production",
      JSON.stringify({ ...productionManifest, assets }),
    );
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    const { container } = render(<DownloadPage />);
    await waitFor(() =>
      expect(
        container.querySelectorAll(
          'a[href="' +
            releases +
            '/download/v1.2.3/Agent-Native-1.2.3-arm64.dmg"]',
        ),
      ).toHaveLength(2),
    );
  });

  it("switches the title and direct installer links between stable and Nightly", async () => {
    appBasePathMock.mockReturnValue("/docs");
    render(<DownloadPage />);

    await waitFor(() => {
      expect(
        screen
          .getByRole("link", { name: "Download for Apple Silicon" })
          .getAttribute("href"),
      ).toBe(productionManifest.assets[0].url);
    });

    expect(screen.getByText("alpha").previousElementSibling).toBe(
      screen.getByRole("heading", { name: "Download Agent-Native" }),
    );
    expect(screen.queryByText(productionManifest.version)).toBeNull();
    expect(screen.queryByText(nightlyManifest.version)).toBeNull();
    expect(screen.queryByRole("link", { name: /GitHub/i })).toBeNull();
    expect(
      screen
        .getByRole("radio", { name: "Stable" })
        .getAttribute("aria-checked"),
    ).toBe("true");

    fireEvent.click(screen.getByRole("radio", { name: "Nightly" }));

    expect(screen.getByText("alpha").previousElementSibling).toBe(
      screen.getByRole("heading", { name: "Download Agent-Native Nightly" }),
    );
    expect(
      screen
        .getByRole("heading", { name: "Download Agent-Native Nightly" })
        .querySelector("span"),
    ).toBeNull();
    expect(
      screen
        .getByRole("radio", { name: "Nightly" })
        .getAttribute("aria-checked"),
    ).toBe("true");
    await waitFor(() => {
      expect(
        screen
          .getByRole("link", { name: "Download for Apple Silicon" })
          .getAttribute("href"),
      ).toBe(nightlyManifest.assets[0].url);
    });
    expect(fetchMock).toHaveBeenLastCalledWith(
      "/docs/api/desktop-latest.json?channel=nightly",
    );

    fireEvent.click(screen.getByRole("radio", { name: "Stable" }));

    expect(
      screen.getByRole("heading", { name: "Download Agent-Native" }),
    ).toBeTruthy();
    await waitFor(() => {
      expect(
        screen
          .getByRole("link", { name: "Download for Apple Silicon" })
          .getAttribute("href"),
      ).toBe(productionManifest.assets[0].url);
    });
  });

  it("offers only the Apple Silicon download to visitors on other platforms", async () => {
    Object.defineProperty(window.navigator, "userAgent", {
      configurable: true,
      value: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
    });
    render(<DownloadPage />);

    await waitFor(() =>
      expect(
        screen
          .getByRole("link", { name: /^Apple Silicon/ })
          .getAttribute("href"),
      ).toBe(productionManifest.assets[0]?.url),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Windows · Get notified" }),
    );
    const email = await screen.findByRole("textbox", {
      name: "Windows · Email",
    });
    await waitFor(() => expect(document.activeElement).toBe(email));
    fireEvent.keyDown(email, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(
      screen
        .getAllByRole("link")
        .map((link) => link.getAttribute("href"))
        .filter(Boolean),
    ).toEqual([productionManifest.assets[0]?.url]);
    expect(screen.getAllByText("downloadPage.notAvailable")).toHaveLength(1);
  });

  it.each(["Windows", "Linux"])(
    "records the chosen platform for %s only after a confirmed response",
    async (platform) => {
      render(<DownloadPage />);
      await screen.findByRole("link", { name: "Download for Apple Silicon" });
      expect(screen.queryByRole("textbox")).toBeNull();
      const trigger = screen.getByRole("button", {
        name: "Get notified · " + platform,
      });
      fireEvent.click(trigger);
      expect(screen.getAllByRole("textbox")).toHaveLength(1);
      const input = screen.getByRole("textbox", {
        name: platform + " · Email",
      });
      fireEvent.change(input, { target: { value: "reader@example.com" } });
      const form = screen.getByRole("form", { name: platform });
      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ok: true, formSubmitted: false }),
      });
      fireEvent.submit(form);
      await screen.findByRole("alert");
      expect(screen.queryByText("You're on the waitlist.")).toBeNull();
      expect(input).toHaveProperty("value", "reader@example.com");
      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ok: true, formSubmitted: true }),
      });
      fireEvent.submit(form);
      const lastCall = fetchMock.mock.calls.at(-1);
      if (!lastCall) throw new Error("expected a waitlist fetch call");
      const [path, options] = lastCall;
      expect(path).toBe("/_agent-native/builder/branch-waitlist");
      expect(options.method).toBe("POST");
      const body = JSON.parse(options.body);
      expect(body).toMatchObject({
        email: "reader@example.com",
        source: "desktop_" + platform.toLowerCase() + "_waitlist",
      });
      expect(body).not.toHaveProperty("template");
      await screen.findByText("You're on the waitlist.");
      expect(screen.queryByRole("textbox")).toBeNull();
      fireEvent.click(trigger);
      fireEvent.click(trigger);
      await screen.findByText("You're on the waitlist.");
      expect(JSON.stringify(trackEvent.mock.calls)).not.toContain(
        "reader@example.com",
      );
    },
  );

  it("shows a non-retryable error when workspace mount details are unavailable", async () => {
    appBasePathMock.mockImplementation(() => {
      throw new WorkspaceAppMountResolutionError("Workspace mount is unknown");
    });
    render(<DownloadPage />);

    const error = await screen.findByRole("alert");
    expect(error.textContent).toContain(
      "Ask your workspace admin to check the app mount configuration.",
    );
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows a confirmed state and retry link after starting a download", async () => {
    render(<DownloadPage />);

    const download = await screen.findByRole("link", {
      name: "Download for Apple Silicon",
    });
    expect(download.getAttribute("target")).toBe("_blank");

    fireEvent.click(download);

    expect(
      screen
        .getByRole("link", { name: "Download started" })
        .getAttribute("href"),
    ).toBe(productionManifest.assets[0].url);
    expect(
      screen
        .getByRole("link", {
          name: "Didn't work? Try downloading again",
        })
        .getAttribute("href"),
    ).toBe(productionManifest.assets[0].url);
  });

  it("shows install and retry steps by the grid download and clears them when switching channels", async () => {
    render(<DownloadPage />);
    const gridLink = await screen.findByRole("link", {
      name: /^Apple Silicon/,
    });
    fireEvent.click(gridLink);
    const retry = screen.getByRole("link", {
      name: "Didn't work? Try downloading again",
    });
    expect(retry.getAttribute("href")).toBe(productionManifest.assets[0]?.url);
    expect(gridLink.nextElementSibling?.contains(retry)).toBe(true);
    expect(screen.getByText(/Open the disk image/)).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "Nightly" }));
    expect(screen.queryByText(/Open the disk image/)).toBeNull();
    expect(screen.queryByText(/Try downloading again/)).toBeNull();
    await screen.findByRole("link", { name: "Download for Apple Silicon" });
  });

  it("keeps the download button fixed while the channel manifest loads", async () => {
    let resolveManifest!: (response: {
      ok: boolean;
      json: () => Promise<typeof productionManifest>;
    }) => void;
    fetchMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveManifest = resolve;
        }),
    );

    render(<DownloadPage />);

    const loadingButton = screen.getByRole("button", {
      name: "Checking the latest desktop release...",
    });
    expect((loadingButton as HTMLButtonElement).disabled).toBe(true);
    expect(loadingButton.getAttribute("aria-busy")).toBe("true");
    expect(loadingButton.className).toContain("max-w-[18rem]");
    expect(loadingButton.textContent).not.toContain(
      "Checking the latest desktop release...",
    );

    resolveManifest({
      ok: true,
      json: async () => productionManifest,
    });

    await waitFor(() => {
      expect(
        screen.getByRole("link", { name: "Download for Apple Silicon" }),
      ).toBeTruthy();
    });
  });

  it("offers a retry action when the manifest request fails", async () => {
    fetchMock.mockRejectedValueOnce(new Error("temporary failure"));

    render(<DownloadPage />);

    const retry = await screen.findByRole("button", { name: "Retry" });
    expect((retry as HTMLButtonElement).disabled).toBe(false);
    expect(retry.getAttribute("aria-busy")).toBe("false");

    fireEvent.click(retry);

    await waitFor(() => {
      expect(
        screen
          .getByRole("link", { name: "Download for Apple Silicon" })
          .getAttribute("href"),
      ).toBe(productionManifest.assets[0].url);
    });
  });

  const releases =
    "https://github.com/BuilderIO/agent-native-desktop-releases/releases";

  it("links the releases page while the release list can't load", async () => {
    fetchMock
      .mockRejectedValueOnce(new Error("offline"))
      .mockRejectedValueOnce(new Error("offline"));
    render(<DownloadPage />);
    const link = () => screen.findByRole("link", { name: "Other downloads" });
    expect((await link()).getAttribute("href")).toBe(releases + "/latest");
    fireEvent.click(screen.getByRole("radio", { name: "Nightly" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect((await link()).getAttribute("href")).toBe(releases);
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByRole("link", { name: "Download for Apple Silicon" });
    expect(screen.queryByRole("link", { name: "Other downloads" })).toBeNull();
  });

  const bothMacManifest = {
    version: "1.2.3",
    tag: "v1.2.3",
    pub_date: "2026-08-20T00:00:00Z",
    assets: [
      {
        name: "Agent-Native-1.2.3-arm64.dmg",
        url: releases + "/download/v1.2.3/Agent-Native-1.2.3-arm64.dmg",
        size: 123,
        kind: "mac-arm64",
      },
      {
        name: "Agent-Native-arm64.dmg",
        url: releases + "/download/v1.2.3/Agent-Native-arm64.dmg",
        size: 123,
        kind: "mac-arm64",
      },
      {
        name: "Agent-Native-1.2.3-x64.dmg",
        url: releases + "/download/v1.2.3/Agent-Native-1.2.3-x64.dmg",
        size: 123,
        kind: "mac-x64",
      },
      {
        name: "Agent-Native-x64.dmg",
        url: releases + "/download/v1.2.3/Agent-Native-x64.dmg",
        size: 123,
        kind: "mac-x64",
      },
    ],
  };

  it("shows an explicit Apple silicon and Intel choice when both Mac installers exist, even for Safari UAs that report Intel", async () => {
    Object.defineProperty(window.navigator, "userAgent", {
      configurable: true,
      value:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15",
    });
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => bothMacManifest,
    });
    render(<DownloadPage />);

    const apple = await screen.findByRole("link", {
      name: "Download for Apple Silicon",
    });
    const intel = screen.getByRole("link", { name: "Download for Intel" });
    expect(apple.getAttribute("href")).toBe(
      releases + "/download/v1.2.3/Agent-Native-1.2.3-arm64.dmg",
    );
    expect(intel.getAttribute("href")).toBe(
      releases + "/download/v1.2.3/Agent-Native-1.2.3-x64.dmg",
    );
    expect(
      screen.getByText("Available for Mac with Apple silicon or Intel."),
    ).toBeTruthy();
    expect(screen.queryByText("Coming soon")).toBeNull();
    expect(screen.queryByText("downloadPage.notAvailable")).toBeNull();
    expect(
      screen
        .getAllByRole("link", { name: /Intel/ })
        .map((link) => link.getAttribute("href")),
    ).toEqual([
      releases + "/download/v1.2.3/Agent-Native-1.2.3-x64.dmg",
      releases + "/download/v1.2.3/Agent-Native-1.2.3-x64.dmg",
    ]);

    fireEvent.click(intel);
    expect(
      screen
        .getByRole("link", { name: "Download started" })
        .getAttribute("href"),
    ).toBe(releases + "/download/v1.2.3/Agent-Native-1.2.3-x64.dmg");
  });

  it("links Intel to the nightly installer without the stable latest alias", async () => {
    const nightlyBothManifest = {
      ...nightlyManifest,
      assets: [
        ...nightlyManifest.assets,
        {
          name: "Agent-Native Nightly-x64.dmg",
          url: "https://downloads.example.com/nightly-intel.dmg",
          size: 123,
          kind: "mac-x64",
        },
      ],
    };
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => productionManifest,
    });
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => nightlyBothManifest,
    });
    render(<DownloadPage />);
    await screen.findByRole("link", { name: "Download for Apple Silicon" });
    fireEvent.click(screen.getByRole("radio", { name: "Nightly" }));
    await waitFor(() =>
      expect(
        screen
          .getByRole("link", { name: "Download for Intel" })
          .getAttribute("href"),
      ).toBe("https://downloads.example.com/nightly-intel.dmg"),
    );
  });

  it("shows Intel as unavailable with no download link when the release has no Intel installer", async () => {
    render(<DownloadPage />);
    await screen.findByRole("link", { name: "Download for Apple Silicon" });
    expect(screen.queryByRole("link", { name: /Intel/ })).toBeNull();
    expect(screen.getAllByText("downloadPage.notAvailable")).toHaveLength(1);
    expect(screen.getByText("Intel")).toBeTruthy();
  });

  it("names the version of an older Intel installer and keeps it when offline", async () => {
    const olderIntel = releases + "/download/v1.2.2/Agent-Native-1.2.2-x64.dmg";
    const manifest = {
      ...bothMacManifest,
      assets: [
        bothMacManifest.assets[0],
        {
          name: "Agent-Native-1.2.2-x64.dmg",
          url: olderIntel,
          size: 123,
          kind: "mac-x64",
          version: "1.2.2",
        },
      ],
    };
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => manifest });
    render(<DownloadPage />);
    const intel = await screen.findByRole("link", {
      name: "Download for Intel (1.2.2)",
    });
    expect(intel.getAttribute("href")).toBe(olderIntel);
    expect(screen.getByText("Intel (1.2.2)")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Download for Apple Silicon" }),
    ).toBeTruthy();

    cleanup();
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    render(<DownloadPage />);
    const saved = await screen.findByRole("link", {
      name: "Download for Intel (1.2.2)",
    });
    expect(saved.getAttribute("href")).toBe(olderIntel);
  });

  it("offers no Mac download link when the release has no Mac installer", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ ...productionManifest, assets: [] }),
    });
    const { container } = render(<DownloadPage />);
    await screen.findByRole("button", {
      name: "Installer unavailable for this platform",
    });
    expect(container.querySelectorAll('a[href$=".dmg"]')).toHaveLength(0);
    expect(screen.queryByRole("link", { name: /Download for/ })).toBeNull();
  });

  it.each([
    "https://example.com/file.dmg",
    releases + "/latest/download/Agent-Native-x64.dmg",
  ])("rejects unpinned or external cached installers (%s)", async (url) => {
    window.localStorage.setItem(
      "agent-native-desktop-download-manifest-v2-production",
      JSON.stringify({
        ...bothMacManifest,
        assets: [{ ...bothMacManifest.assets[2], url }],
      }),
    );
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    render(<DownloadPage hash="#store=app/excalidraw" />);
    await screen.findByRole("button", { name: "Retry" });
    expect(screen.queryByRole("link", { name: /Intel/ })).toBeNull();
    expect(screen.getByRole("link", { name: "Open Excalidraw" })).toBeTruthy();
  });

  it("keeps the Intel link on the cached dual release tagged URL when the refresh fails", async () => {
    window.localStorage.setItem(
      "agent-native-desktop-download-manifest-v2-production",
      JSON.stringify(bothMacManifest),
    );
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    const { container } = render(
      <DownloadPage hash="#store=mod/ghostty-toggle-tabs" />,
    );
    await screen.findByText("Saved version 1.2.3");
    await waitFor(() =>
      expect(
        screen
          .getByRole("link", { name: "Download for Intel" })
          .getAttribute("href"),
      ).toBe(releases + "/download/v1.2.3/Agent-Native-1.2.3-x64.dmg"),
    );
    expect(
      container.querySelectorAll('a[href*="/latest/download/"]'),
    ).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: /Intel/ })).toBeNull(),
    );
    expect(screen.queryByText("Saved version 1.2.3")).toBeNull();
    // oracle-change: Ghostty Toggle tabs now links directly to its mod page.
    expect(screen.getByRole("link", { name: "Open Toggle tabs" })).toBeTruthy();
  });

  it("waits for the live release before linking an installer", async () => {
    window.localStorage.setItem(
      "agent-native-desktop-download-manifest-v2-production",
      JSON.stringify(bothMacManifest),
    );
    let respond!: (value: Response) => void;
    fetchMock.mockReturnValueOnce(
      new Promise<Response>((resolve) => {
        respond = resolve;
      }),
    );
    const { result } = renderHook(() => useDesktopRelease(true));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(result.current.downloadOptions).toEqual([]);
    respond(Response.json(productionManifest));
    await waitFor(() => expect(result.current.downloadOptions).toHaveLength(1));
    expect(result.current.manifestError).toBe(false);
  });

  it("offers the saved release when the live one is slow, then replaces it", async () => {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
    window.localStorage.setItem(
      "agent-native-desktop-download-manifest-v2-production",
      JSON.stringify(bothMacManifest),
    );
    let respond!: (value: Response) => void;
    fetchMock.mockReturnValueOnce(
      new Promise<Response>((resolve) => {
        respond = resolve;
      }),
    );
    const { result } = renderHook(() => useDesktopRelease(true));
    act(() => {
      vi.advanceTimersByTime(7999);
    });
    expect(result.current.downloadOptions).toEqual([]);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.downloadOptions).toHaveLength(2);
    expect(result.current.manifestError).toBe(true);
    await act(async () => {
      respond(Response.json(productionManifest));
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.downloadOptions).toHaveLength(1);
    expect(result.current.manifestError).toBe(false);
  });

  it("drops the Intel choice when a cached dual manifest refreshes to an ARM-only release", async () => {
    window.localStorage.setItem(
      "agent-native-desktop-download-manifest-v2-production",
      JSON.stringify(bothMacManifest),
    );
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => productionManifest,
    });
    render(<DownloadPage />);
    await waitFor(() =>
      expect(screen.getAllByText("downloadPage.notAvailable")).toHaveLength(1),
    );
    expect(screen.queryByRole("link", { name: /Intel/ })).toBeNull();
    expect(screen.getByText("Intel")).toBeTruthy();
  });

  describe("Windows installer availability", () => {
    function installer(
      arch: string,
      name = "Agent-Native-1.2.3-" + arch + ".exe",
    ) {
      return {
        name,
        kind: "windows-" + arch,
        size: 123,
        url: releases + "/download/v1.2.3/" + name,
      };
    }
    beforeEach(() => {
      Object.defineProperty(navigator, "userAgent", {
        configurable: true,
        value: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
      });
    });

    it("waits for a current manifest before showing the Windows status on mobile", async () => {
      const windows = { ...productionManifest, assets: [installer("arm64")] };
      window.localStorage.setItem(
        "agent-native-desktop-download-manifest-v2-production",
        JSON.stringify(windows),
      );
      let respond!: (value: Response) => void;
      fetchMock.mockReturnValueOnce(
        new Promise<Response>((resolve) => {
          respond = resolve;
        }),
      );
      const { result, rerender, unmount } = renderHook(
        (open) => useDesktopRelease(open).windowsAvailable,
        { initialProps: false },
      );
      expect(result.current).toBeNull();
      expect(fetchMock).not.toHaveBeenCalled();
      rerender(true);
      expect(result.current).toBeNull();
      respond(Response.json(productionManifest));
      await waitFor(() => expect(result.current).toBe(false));
      unmount();
      fetchMock.mockResolvedValueOnce(Response.json(windows));
      const reopened = renderHook(
        () => useDesktopRelease(true).windowsAvailable,
      );
      await waitFor(() => expect(reopened.result.current).toBe(true));
    });

    it("offers the exact published Windows architectures, then switches to a nightly waitlist without losing the listing", async () => {
      const x64 = installer("x64");
      const arm = installer("arm64");
      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ...linuxManifest,
          assets: [
            ...linuxManifest.assets,
            installer("x64", "Agent-Native-x64.exe"),
            x64,
            arm,
          ],
        }),
      });
      render(<DownloadPage hash="#store=app/excalidraw" />);
      expect(
        screen.queryByRole("button", { name: /Windows.*notified/ }),
      ).toBeNull();
      const primary = await screen.findByRole("link", {
        name: "Download for Windows (x64)",
      });
      expect(primary.getAttribute("href")).toBe(x64.url);
      expect(
        screen
          .getByRole("link", { name: "Download for Windows (arm64)" })
          .getAttribute("href"),
      ).toBe(arm.url);
      expect(
        screen.getByRole("link", { name: /^arm64 exe/ }).getAttribute("href"),
      ).toBe(arm.url);
      expect(screen.queryByRole("button", { name: /notified/ })).toBeNull();
      expect(screen.queryByText(/Keep anyway/)).toBeNull();
      fireEvent.click(primary);
      expect(screen.getByText(/Keep anyway/)).toBeTruthy();
      expect(screen.getByText("Open the downloaded .exe file.")).toBeTruthy();
      expect(trackEvent).toHaveBeenCalledWith(
        "desktop download",
        expect.objectContaining({ platform: "windows", arch: "windows-x64" }),
      );
      fireEvent.click(screen.getByRole("radio", { name: "Nightly" }));
      expect(
        await screen.findByRole("button", { name: "Windows · Get notified" }),
      ).toBeTruthy();
      expect(screen.queryByRole("link", { name: /Windows|exe/ })).toBeNull();
      expect(
        screen
          .getByRole("link", { name: "Open Excalidraw" })
          .getAttribute("href"),
      ).toBe("agentnative-app://store/app/excalidraw");
    });

    it("offers an older Windows installer with its version, also when offline", async () => {
      const name = "Agent-Native-1.2.2-x64.exe";
      const older = {
        ...installer("x64", name),
        url: releases + "/download/v1.2.2/" + name,
        version: "1.2.2",
      };
      const mismatched = { ...older, version: "1.2.1" };
      fetchMock.mockResolvedValueOnce(
        Response.json({ ...bothMacManifest, assets: [mismatched, older] }),
      );
      render(<DownloadPage />);
      const primary = await screen.findByRole("link", {
        name: "Download for Windows (x64) (1.2.2)",
      });
      expect(primary.getAttribute("href")).toBe(older.url);
      expect(
        screen.getByText(/\(1\.2\.2\)/, {
          selector: "a[href] > span:first-child",
        }),
      ).toBeTruthy();
      expect(
        screen.queryByRole("button", {
          name: /notified.*Windows|Windows.*notified/,
        }),
      ).toBeNull();

      cleanup();
      fetchMock.mockResolvedValueOnce(
        Response.json({ ...bothMacManifest, assets: [older] }),
      );
      render(<DownloadPage />);
      await screen.findByRole("link", { name: /Windows.*1\.2\.2/ });
      cleanup();
      fetchMock.mockRejectedValueOnce(new Error("offline"));
      render(<DownloadPage />);
      const saved = await screen.findByRole("link", {
        name: /Windows.*1\.2\.2/,
      });
      expect(saved.getAttribute("href")).toBe(older.url);
    });

    it("omits Edge guidance when a Mac visitor downloads the Windows installer", async () => {
      Object.defineProperty(navigator, "userAgent", {
        configurable: true,
        value: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)",
      });
      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ...productionManifest,
          assets: [installer("arm64")],
        }),
      });
      render(<DownloadPage />);
      fireEvent.click(await screen.findByRole("link", { name: /^arm64 exe/ }));
      expect(screen.getByText("Open the downloaded .exe file.")).toBeTruthy();
      expect(screen.queryByText(/Keep anyway/)).toBeNull();
    });

    it("refuses untrusted paths, wrong architectures, empty files and links for a different release", async () => {
      const file = installer("x64");
      const assets = [
        { ...file, url: "https://example.org/" + file.name },
        { ...file, url: file.url.replace("v1.2.3", "v1.2.2") },
        { ...file, size: 0 },
        installer("arm64", file.name),
        installer("x64", "Agent-Native-1.2.3-x64.exe.blockmap"),
      ];
      fetchMock.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ...productionManifest, assets }),
      });
      render(<DownloadPage />);
      expect(
        await screen.findByRole("button", { name: "Windows · Get notified" }),
      ).toBeTruthy();
      expect(screen.queryByRole("link", { name: /Windows|exe/ })).toBeNull();
    });
  });
  describe("Linux AppImage", () => {
    const linuxUserAgent = "Mozilla/5.0 (X11; Linux x86_64)";

    function serve(manifest: typeof productionManifest) {
      fetchMock.mockResolvedValue({ ok: true, json: async () => manifest });
    }

    it("lists live x64 and arm64 AppImage downloads and leaves only Windows on the waitlist", async () => {
      serve(linuxManifest);
      render(<DownloadPage />);
      const x64 = await screen.findByRole("link", { name: /^x64/ });
      expect(x64.getAttribute("href")).toBe(linuxManifest.assets[1]?.url);
      expect(
        screen.getByRole("link", { name: /^arm64/ }).getAttribute("href"),
      ).toBe(linuxManifest.assets[2]?.url);
      expect(screen.getByText("Available for Mac and Linux.")).toBeTruthy();
      expect(
        screen.getByRole("button", { name: "Get notified · Windows" }),
      ).toBeTruthy();
      expect(
        screen.queryByRole("button", { name: "Get notified · Linux" }),
      ).toBeNull();
      // oracle-change: Missing Intel has no promised release date.
      expect(screen.getAllByText("downloadPage.notAvailable")).toHaveLength(1);
      fireEvent.click(x64);
      expect(await screen.findByText(/chmod \+x, then run it\./)).toBeTruthy();
      expect(trackEvent).toHaveBeenCalledWith(
        "desktop download",
        expect.objectContaining({
          platform: "linux",
          arch: "linux-appimage-x64",
        }),
      );
    });

    it("makes the AppImage the hero download for Linux visitors", async () => {
      Object.defineProperty(window.navigator, "userAgent", {
        configurable: true,
        value: linuxUserAgent,
      });
      serve(linuxManifest);
      render(<DownloadPage />);
      expect(
        (
          await screen.findByRole("link", {
            name: "Download for Linux (x64)",
          })
        ).getAttribute("href"),
      ).toBe(linuxManifest.assets[1]?.url);
      expect(
        screen.getByRole("link", { name: "Download for Linux (arm64)" }),
      ).toBeTruthy();
      expect(
        screen.queryByRole("link", { name: "Download for Apple Silicon" }),
      ).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Linux · Get notified" }),
      ).toBeNull();
    });

    it("omits the arm64 row when the release only carries an x64 AppImage", async () => {
      serve({
        ...linuxManifest,
        assets: linuxManifest.assets.slice(0, 2),
      });
      render(<DownloadPage />);
      await screen.findByRole("link", { name: /^x64/ });
      expect(screen.queryByRole("link", { name: /^arm64/ })).toBeNull();
    });

    it("falls back to the Linux waitlist when the release has no AppImage", async () => {
      Object.defineProperty(window.navigator, "userAgent", {
        configurable: true,
        value: linuxUserAgent,
      });
      render(<DownloadPage />);
      expect(
        await screen.findByRole("button", { name: "Linux · Get notified" }),
      ).toBeTruthy();
      expect(
        screen.getByRole("button", { name: "Get notified · Linux" }),
      ).toBeTruthy();
      expect(screen.queryByRole("link", { name: /AppImage|x64/ })).toBeNull();
      expect(screen.queryByText("Available for Mac and Linux.")).toBeNull();
    });
  });
});
