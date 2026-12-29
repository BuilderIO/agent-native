// @vitest-environment jsdom

import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  freeSvgEditorsGuide,
  rawGuide,
  taskGuides,
} from "../components/store-site/task-pages";
import Page from "./apps.guides.best-free-svg-editors";

vi.mock("react-router", async (original) => ({
  ...(await original<typeof import("react-router")>()),
  useLoaderData: () => true,
}));

vi.mock("@agent-native/core/client/i18n", async (original) => ({
  ...(await original<typeof import("@agent-native/core/client/i18n")>()),
  useLocale: () => ({ locale: "en-US" }),
}));

afterEach(() => {
  cleanup();
});

describe("Best free SVG editors guide", () => {
  it("ranks only genuinely free SVG editors and separates trial or Pro-only tools", () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/apps/guides/best-free-svg-editors/"]}>
        <Page />
      </MemoryRouter>,
    );
    const text = container.textContent;

    const firstTable = container.querySelector("table");
    const firstTableText = firstTable?.textContent ?? "";
    expect(firstTableText).toContain("Inkscape");
    expect(firstTableText).toContain("Figma");
    expect(firstTableText).toContain("Vectorpea");
    expect(firstTableText).toContain("VectorCraft");
    expect(firstTableText).toContain("SVG-Edit");
    expect(firstTableText).not.toContain("Boxy SVG");
    expect(firstTableText).not.toContain("Canva");

    expect(text).toContain("Boxy SVG");
    expect(text).toContain("15-day free trial");
    expect(text).toContain("Canva Pro");

    expect(text).toContain("3,833 B");
    expect(text).toContain("2,444 B");
    expect(text).toContain("2,587 B");
    expect(text).toContain("2,798 B");
    expect(text).toContain("2,111 B");
    expect(text).toContain("viewBox");
    expect(text).not.toContain("\u2014");

    const quoteLinks = [...container.querySelectorAll("blockquote a")].map(
      (a) => a.getAttribute("href"),
    );
    expect(quoteLinks).toHaveLength(5);
    for (const href of quoteLinks) {
      expect(href).toMatch(/^https:\/\/news\.ycombinator\.com\/item\?id=\d+$/);
    }
  });

  it("includes real workflow MP4s, posters, and comparison stills that exist on disk", () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/apps/guides/best-free-svg-editors/"]}>
        <Page />
      </MemoryRouter>,
    );

    const publicDir = resolve(process.cwd(), "public");
    const expectedFiles = [
      "/store-preview/guides/best-free-svg-editors/inkscape-edit.mp4",
      "/store-preview/guides/best-free-svg-editors/inkscape-edit.webp",
      "/store-preview/guides/best-free-svg-editors/vectorpea-edit.mp4",
      "/store-preview/guides/best-free-svg-editors/vectorpea-edit.webp",
      "/store-preview/guides/best-free-svg-editors/vectorcraft-edit.mp4",
      "/store-preview/guides/best-free-svg-editors/vectorcraft-edit.webp",
      "/store-preview/guides/best-free-svg-editors/svgedit-edit.mp4",
      "/store-preview/guides/best-free-svg-editors/svgedit-edit.webp",
      "/store-preview/guides/best-free-svg-editors/figma-export.webp",
      "/store-preview/guides/best-free-svg-editors/inline-export-comparison.webp",
    ];
    for (const rel of expectedFiles) {
      expect(existsSync(resolve(publicDir, rel.slice(1)))).toBe(true);
    }

    const posters = [...container.querySelectorAll("video")].map((v) =>
      v.getAttribute("poster"),
    );
    expect(posters).toEqual(
      expect.arrayContaining([
        "/store-preview/guides/best-free-svg-editors/inkscape-edit.webp",
        "/store-preview/guides/best-free-svg-editors/vectorpea-edit.webp",
        "/store-preview/guides/best-free-svg-editors/vectorcraft-edit.webp",
        "/store-preview/guides/best-free-svg-editors/svgedit-edit.webp",
      ]),
    );

    const modSection = container.querySelector("#mods");
    expect(modSection).not.toBeNull();
    expect(modSection?.textContent).not.toContain("Optional");
  });

  it("registers freeSvgEditorsGuide right next to rawGuide", () => {
    const rawIdx = taskGuides.indexOf(rawGuide);
    const svgIdx = taskGuides.indexOf(freeSvgEditorsGuide);
    expect(rawIdx).toBeGreaterThanOrEqual(0);
    expect(svgIdx).toBe(rawIdx + 1);
  });
});
