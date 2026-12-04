import { describe, expect, it } from "vitest";

import { classifyDesktopAsset } from "./desktop-release.js";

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
