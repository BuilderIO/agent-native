// @vitest-environment jsdom

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { StoreSeedProvider } from "../../../store-seed";
import { AppPlayer, playerAppsFor } from "../home-media";
import { FILMS } from "./catalog";
import { Film, totalFrames } from "./product-videos/film";
import { icon } from "./product-videos/hero-desktop/ui";
import { paletteFor } from "./product-videos/kit";
import { FilmClockProvider } from "./runtime";

vi.mock("@agent-native/core/client/i18n", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@agent-native/core/client/i18n")>();
  return {
    ...actual,
    useT: () => (key: string) => key,
  };
});

const here = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(here, "../../../../public");
const postersDir = path.join(publicDir, "videos/home");

function mockMatchMedia(reduced: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: reduced && query.includes("reduce"),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
}

beforeEach(() => {
  mockMatchMedia(false);
  globalThis.IntersectionObserver = class {
    observe() {}
    disconnect() {}
    unobserve() {}
  } as unknown as typeof IntersectionObserver;
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
    unobserve() {}
  } as unknown as typeof ResizeObserver;
});

afterEach(() => {
  cleanup();
});

describe("homepage demo films", () => {
  it("keeps distinct lead apps while Zen browser changes are unavailable", () => {
    const changeIds = playerAppsFor("change").map((a) => a.id);
    const modIds = playerAppsFor("mod").map((a) => a.id);

    // oracle-change: ComfyUI leads while the Zen sidebar change is withdrawn.
    expect(changeIds[0]).toBe("comfyui");
    expect(modIds[0]).toBe("photocraft");
    expect(changeIds[0]).not.toBe(modIds[0]);

    const expected = [
      "t3",
      "excalidraw",
      "figcraft",
      "readest",
      "stackedit",
      "photocraft",
      "comfyui",
      "zed",
      "ghostty",
      "openpencil",
      "squoosh",
    ];
    // oracle-change: Get does not install Archive idle tabs in Zen.
    expect([...changeIds].sort()).toEqual([...expected].sort());
    expect([...modIds].sort()).toEqual([...expected].sort());
    expect(FILMS).not.toHaveProperty("mod-zen");
    expect(FILMS).not.toHaveProperty("change-zen");
  });

  it("registers every active homepage film and ships a matching poster image", () => {
    const required = [
      "hero-desktop",
      "one-agent",
      ...playerAppsFor("change").map((a) => `change-${a.id}`),
      ...playerAppsFor("mod").map((a) => `mod-${a.id}`),
    ];

    for (const slug of required) {
      expect(FILMS[slug]).toBeTypeOf("function");
      const poster = path.join(postersDir, `${slug}.jpg`);
      expect(fs.existsSync(poster)).toBe(true);
      expect(fs.statSync(poster).size).toBeGreaterThan(20_000);
    }
  });

  it("resolves shared Store icons and dedicated palettes for new apps", () => {
    for (const id of [
      "zen",
      "photocraft",
      "comfyui",
      "zed",
      "ghostty",
      "openpencil",
      "squoosh",
    ]) {
      const resolvedIcon = icon(id);
      const diskPath = path.join(publicDir, resolvedIcon.replace(/^\//, ""));
      expect(fs.existsSync(diskPath)).toBe(true);
      expect(paletteFor(id)).not.toBe("hero");
    }
  });

  it.each([
    // oracle-change: The unavailable Zen archive film is excluded above.
    ["change-photocraft", "great-wave.jpg •", "Guides"],
    ["mod-photocraft", "great-wave.jpg •", "Before: original"],
    ["change-comfyui", "galaxy-bottle.json", "428910"],
    ["mod-comfyui", "galaxy-bottle.json", "Trace inputs · 3 upstream"],
    ["change-zed", "pricing.ts", "3 passed"],
    ["mod-zed", "pricing.ts", "1 expression changed"],
    ["change-ghostty", "git:(main)", "Memory"],
    ["mod-ghostty", "git:(main)", "Open in Agent-Native to review?"],
    ["change-openpencil", "LAKE KAWAGUCHI", "Night"],
    ["mod-openpencil", "Inter Black", "Georgia Regular"],
    ["change-squoosh", "354 kB", "198 kB"],
    ["mod-squoosh", "354 kB", "156 kB"],
  ])(
    "renders %s cleanly from start frame to settled end frame",
    async (slug, startText, endText) => {
      const loader = FILMS[slug];
      if (!loader) throw new Error(`Missing film ${slug}`);
      const video = await loader();
      expect(video.slug).toBe(slug);
      expect(video.version).toBe("v2");
      const total = totalFrames(video.beats);
      expect(total).toBeGreaterThan(150);

      const start = render(
        <FilmClockProvider
          value={{
            frame: 0,
            fps: 30,
            width: 1920,
            height: 1080,
            durationInFrames: total,
          }}
        >
          <Film video={video} />
        </FilmClockProvider>,
      );
      expect(start.container.textContent).toContain(startText);
      start.unmount();

      const end = render(
        <FilmClockProvider
          value={{
            frame: total - 10,
            fps: 30,
            width: 1920,
            height: 1080,
            durationInFrames: total,
          }}
        >
          <Film video={video} />
        </FilmClockProvider>,
      );
      expect(end.container.textContent).toContain(endText);
      end.unmount();
    },
  );

  it("preserves tab switching, keyboard navigation, and reduced-motion pause in AppPlayer", () => {
    mockMatchMedia(true);
    const { container } = render(
      <StoreSeedProvider value={11}>
        <MemoryRouter>
          <AppPlayer
            kind="change"
            label={(app) => `Change ${app.name}`}
            intro={<h2>Ask your agent</h2>}
            more={{ href: "/apps", label: "Browse all" }}
          />
        </MemoryRouter>
      </StoreSeedProvider>,
    );

    const tabs = screen.getAllByRole("tab");
    // oracle-change: Eleven working demos remain after removing Zen.
    expect(tabs).toHaveLength(11);
    expect(tabs[0]?.getAttribute("aria-selected")).toBe("true");
    expect(tabs[0]?.textContent).toContain("ComfyUI");
    expect(container.querySelector("img.home-video")?.getAttribute("src")).toBe(
      "/videos/home/change-comfyui.jpg",
    );

    const toggle = screen.getByRole("button", { name: "desktopHome.playFilm" });
    expect(toggle.getAttribute("aria-pressed")).toBe("true");

    fireEvent.keyDown(screen.getByRole("tab", { selected: true }), {
      key: "ArrowRight",
    });
    expect(tabs[1]?.getAttribute("aria-selected")).toBe("true");
    expect(tabs[1]?.textContent).toContain("PhotoCraft");

    fireEvent.click(screen.getByRole("tab", { name: "T3 Code" }));
    expect(tabs[2]?.getAttribute("aria-selected")).toBe("true");
    expect(tabs[2]?.textContent).toContain("T3 Code");
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
  });
});
