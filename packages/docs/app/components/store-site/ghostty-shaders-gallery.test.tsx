// @vitest-environment jsdom
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { GHOSTTY_SHADERS } from "./ghostty-shaders-data";
import { GhosttyShaderExplorer } from "./ghostty-shaders-gallery";
import GhosttyThemesGuide from "./ghostty-theme-guide";

afterEach(cleanup);

function readWebpSize(filePath: string) {
  const bytes = readFileSync(filePath);
  const chunk = bytes.toString("latin1", 12, 16);
  if (bytes.toString("latin1", 8, 12) !== "WEBP")
    throw new Error("Not a WebP file: " + filePath);
  if (chunk === "VP8X") {
    return {
      width: bytes.readUIntLE(24, 3) + 1,
      height: bytes.readUIntLE(27, 3) + 1,
    };
  }
  if (chunk === "VP8L") {
    const bits = bytes.readUInt32LE(21);
    return {
      width: (bits & 0x3fff) + 1,
      height: ((bits >> 14) & 0x3fff) + 1,
    };
  }
  if (chunk === "VP8 ") {
    return {
      width: bytes.readUInt16LE(26) & 0x3fff,
      height: bytes.readUInt16LE(28) & 0x3fff,
    };
  }
  throw new Error("Unsupported WebP chunk " + chunk + " in " + filePath);
}

describe("GhosttyShaderExplorer", () => {
  it("renders all 6 shaders, filters by category, and supports keyboard switching", () => {
    render(<GhosttyShaderExplorer />);

    const options = screen.getAllByRole("option");
    expect(options).toHaveLength(6);
    expect(options[0]?.getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("heading", { level: 3 }).textContent).toBe(
      "Cursor Warp",
    );
    expect(screen.getAllByText(/Sahaj Bhatt/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole("link", { name: "MIT license" })).toBeTruthy();

    const listbox = screen.getByRole("listbox", { name: "Ghostty shaders" });
    fireEvent.keyDown(listbox, { key: "ArrowDown" });
    expect(screen.getByRole("heading", { level: 3 }).textContent).toBe(
      "Cursor Blaze",
    );

    fireEvent.click(screen.getByRole("button", { name: "Retro & CRT (2)" }));
    expect(screen.getAllByRole("option")).toHaveLength(2);
    expect(screen.getByRole("heading", { level: 3 }).textContent).toBe(
      "Legible CRT",
    );
    expect(
      screen.getByRole("link", { name: "Download .glsl" }).getAttribute("href"),
    ).toBe("/store-preview/guides/ghostty-shaders/legible-crt.glsl");
  });

  it("ships real MP4s, matched-size WebP posters, and downloadable MIT shaders on disk", () => {
    const publicRoot = resolve(import.meta.dirname, "../../../public");
    for (const shader of GHOSTTY_SHADERS) {
      expect(shader.license).toBe("MIT");
      expect(shader.author.length).toBeGreaterThan(0);
      expect(shader.sourceHref.startsWith("https://github.com/")).toBe(true);

      const mp4 = resolve(publicRoot, "." + shader.mediaBase + ".mp4");
      const webp = resolve(publicRoot, "." + shader.mediaBase + ".webp");
      expect(existsSync(mp4)).toBe(true);
      expect(existsSync(webp)).toBe(true);

      const size = readWebpSize(webp);
      expect(size).toEqual({ width: shader.width, height: shader.height });

      if (shader.downloadHref) {
        const glsl = resolve(publicRoot, "." + shader.downloadHref);
        expect(existsSync(glsl)).toBe(true);
        const src = readFileSync(glsl, "utf8");
        expect(src).toContain("void mainImage");
        expect(src).toContain("MIT License");
      }
    }
  });

  it("links naturally from the Ghostty themes guide to /apps/guides/ghostty-shaders/", () => {
    render(
      <MemoryRouter initialEntries={["/apps/guides/ghostty-themes/"]}>
        <AgentNativeI18nProvider
          catalog={docsI18nCatalog}
          initialLocale="en-US"
        >
          <GhosttyThemesGuide />
        </AgentNativeI18nProvider>
      </MemoryRouter>,
    );
    const link = screen.getByRole("link", { name: "Ghostty shaders" });
    expect(link.getAttribute("href")).toBe("/apps/guides/ghostty-shaders/");
  });
});
