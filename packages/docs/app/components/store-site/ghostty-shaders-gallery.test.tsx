// @vitest-environment jsdom
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { GHOSTTY_SHADERS, GHOSTTY_SHADERS_DIR } from "./ghostty-shaders-data";
import { GhosttyShaderExplorer } from "./ghostty-shaders-gallery";
import GhosttyThemesGuide from "./ghostty-theme-guide";
import { snippets } from "./task-snippets";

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
  it("renders all 8 shaders without filter pills or card license chrome and supports keyboard switching", () => {
    render(<GhosttyShaderExplorer />);

    const options = screen.getAllByRole("option");
    expect(options).toHaveLength(8);
    expect(options[0]?.getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("heading", { level: 3 }).textContent).toBe(
      "Cursor Warp",
    );
    expect(screen.queryByRole("group")).toBeNull();
    expect(screen.queryByText(/MIT license/i)).toBeNull();
    expect(screen.queryByText(/Recording setup/i)).toBeNull();

    const sourceLink = screen.getByRole("link", { name: "Source ↗" });
    expect(sourceLink.getAttribute("href")).toBe(
      "https://github.com/sahaj-b/cursor-shaders/blob/main/ghostty/cursor_warp.glsl",
    );
    expect(
      screen
        .getByRole("link", { name: "cursor_warp.glsl" })
        .getAttribute("href"),
    ).toBe(
      "https://raw.githubusercontent.com/sahaj-b/cursor-shaders/main/ghostty/cursor_warp.glsl",
    );

    const listbox = screen.getByRole("listbox", { name: "Ghostty shaders" });
    fireEvent.keyDown(listbox, { key: "ArrowDown" });
    expect(screen.getByRole("heading", { level: 3 }).textContent).toBe(
      "Cursor Blaze",
    );
    expect(
      screen.getByRole("link", { name: "Source ↗" }).getAttribute("href"),
    ).toBe(
      "https://github.com/KroneCorylus/ghostty-shader-playground/blob/main/public/shaders/cursor_blaze_tapered.glsl",
    );

    fireEvent.keyDown(listbox, { key: "ArrowDown" });
    expect(screen.getByRole("heading", { level: 3 }).textContent).toBe(
      "Cursor Ripple",
    );
    expect(
      screen
        .getByRole("link", { name: "cursor-ripple.glsl" })
        .getAttribute("href"),
    ).toBe("/store-preview/guides/ghostty-shaders/cursor-ripple.glsl");

    fireEvent.keyDown(listbox, { key: "End" });
    expect(screen.getByRole("heading", { level: 3 }).textContent).toBe(
      "Phosphor Sweep",
    );
    expect(
      screen.getByRole("link", { name: "Source ↗" }).getAttribute("href"),
    ).toBe(
      "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/public/store-preview/guides/ghostty-shaders/phosphor-sweep.glsl",
    );
  });

  it("ships 8 real MP4s, matched-size WebP posters, exact saved paths, and MIT shaders", () => {
    const publicRoot = resolve(import.meta.dirname, "../../../public");
    const communityShaders = GHOSTTY_SHADERS.filter(
      (shader) => shader.origin === "community",
    );
    const originalShaders = GHOSTTY_SHADERS.filter(
      (shader) => shader.origin === "original",
    );
    expect(GHOSTTY_SHADERS).toHaveLength(8);
    expect(communityShaders).toHaveLength(2);
    expect(originalShaders).toHaveLength(6);

    for (const shader of GHOSTTY_SHADERS) {
      expect(shader.license).toBe("MIT");
      expect(shader.author.length).toBeGreaterThan(0);
      expect(shader.sourceHref.startsWith("https://github.com/")).toBe(true);
      expect(shader.configLine).toBe(
        `custom-shader = ${GHOSTTY_SHADERS_DIR}/${shader.fileName}`,
      );

      const mp4 = resolve(publicRoot, "." + shader.mediaBase + ".mp4");
      const webp = resolve(publicRoot, "." + shader.mediaBase + ".webp");
      expect(existsSync(mp4)).toBe(true);
      expect(existsSync(webp)).toBe(true);

      const size = readWebpSize(webp);
      expect(size).toEqual({ width: shader.width, height: shader.height });
    }

    for (const shader of communityShaders) {
      expect(
        shader.downloadHref.startsWith("https://raw.githubusercontent.com/"),
      ).toBe(true);
      expect(shader.downloadHref.endsWith("/" + shader.fileName)).toBe(true);
    }

    for (const shader of originalShaders) {
      expect(shader.downloadHref).toBe(
        `/store-preview/guides/ghostty-shaders/${shader.fileName}`,
      );
      const glsl = resolve(publicRoot, "." + shader.downloadHref);
      expect(existsSync(glsl)).toBe(true);
      const src = readFileSync(glsl, "utf8");
      expect(src).toContain("void mainImage");
      expect(src).toContain("MIT License");
    }

    expect(snippets.shaderFolder.code).toContain(
      `-o ${GHOSTTY_SHADERS_DIR}/cursor_warp.glsl`,
    );
    expect(snippets.shaderConfig.code).toBe(
      `custom-shader = ${GHOSTTY_SHADERS_DIR}/cursor_warp.glsl`,
    );
    expect(snippets.shaderChain.code).toContain(
      `custom-shader = ${GHOSTTY_SHADERS_DIR}/cursor_warp.glsl`,
    );
    expect(snippets.shaderChain.code).toContain(
      `custom-shader = ${GHOSTTY_SHADERS_DIR}/subtle-bloom.glsl`,
    );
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
