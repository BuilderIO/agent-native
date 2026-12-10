// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { appPathMock, WorkspaceAppMountResolutionError } = vi.hoisted(() => ({
  appPathMock: vi.fn((path: string) => `/clips${path}`),
  WorkspaceAppMountResolutionError: class extends Error {},
}));

vi.mock("@agent-native/core/client/api-path", () => ({
  appPath: appPathMock,
  WorkspaceAppMountResolutionError,
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, options?: { platform: string }) => {
    const translations: Record<string, string> = {
      "captureInstall.desktopTitle": "Agent-Native desktop app",
      "downloadRoute.backToLibrary": "Back to library",
      "downloadRoute.downloadFor": "Download for {{platform}}",
      "downloadRoute.installChrome": "Install Chrome extension",
    };
    return (translations[key] ?? key).replace(
      "{{platform}}",
      options?.platform ?? "",
    );
  },
}));

vi.mock("@/lib/capture-install-options", () => ({
  clipsChromeExtensionUrl: "https://chromewebstore.google.com/detail/example",
  useClipsChromeExtensionEnabled: () => true,
}));

import DownloadPage from "./download";

describe("Clips download page", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    appPathMock.mockReset();
    appPathMock.mockImplementation((path) => `/clips${path}`);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  // oracle-change: A direct DMG replaces release-channel selection and browser manifest caching.
  it("offers the Agent-Native DMG and retains the Chrome extension and library links", async () => {
    await act(async () => root.render(<DownloadPage />));

    expect(container.querySelector("h1")?.textContent).toBe(
      "Agent-Native desktop app",
    );
    expect(
      Array.from(container.querySelectorAll("a"), (link) =>
        link.getAttribute("href"),
      ),
    ).toEqual(
      expect.arrayContaining([
        "https://github.com/BuilderIO/agent-native-desktop-releases/releases/latest/download/Agent-Native-arm64.dmg",
        "https://chromewebstore.google.com/detail/example",
        "/clips/library",
      ]),
    );
  });

  it("keeps the installer available when the workspace mount is unknown", async () => {
    appPathMock.mockImplementation(() => {
      throw new WorkspaceAppMountResolutionError();
    });

    await act(async () => root.render(<DownloadPage />));

    expect(
      container.querySelector('a[href$="/Agent-Native-arm64.dmg"]'),
    ).toBeTruthy();
    expect(container.textContent).not.toContain("Back to library");
  });
});
