// @vitest-environment jsdom

import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { StoreModDetail } from "./store-mod-detail";
import {
  hasModDetail,
  isModIndexable,
  modArtwork,
  modDetail,
} from "./store-mod-details";
import { ModRail } from "./store-mods";
import { mods } from "./store-mods-data";

vi.mock("@agent-native/core/client/i18n", async (original) => ({
  ...(await original<typeof import("@agent-native/core/client/i18n")>()),
  useLocale: () => ({ locale: "en-US" }),
  useT: () => (key: string, options?: { defaultValue?: string }) =>
    options?.defaultValue ?? key,
}));
afterEach(cleanup);

it.each(mods.filter(hasModDetail))(
  "links $id to its host and exact Desktop entry",
  (mod) => {
    const { container } = render(
      <MemoryRouter>
        <StoreModDetail mod={mod} />
      </MemoryRouter>,
    );
    expect(
      container.querySelector(`a[href="/apps/store/${mod.app}/"]`),
    ).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "store.openInApp" })
        .getAttribute("href"),
    ).toBe("agentnative-app://store/mod/" + mod.id);
    expect(!!screen.queryByText("store.modDetail.narrationExample")).toBe(
      mod.id === "hyperframes-linked-narration",
    );
  },
);

it("compares the selected mod and hands its public ID to Desktop", () => {
  const mod = mods.find(({ id }) => id === "figcraft-classic-tools")!;
  render(
    <MemoryRouter
      initialEntries={[
        "/apps/mods/figcraft-classic-tools/?install=true&app=mail",
      ]}
    >
      <StoreModDetail mod={mod} />
    </MemoryRouter>,
  );
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "Classic UI",
  );
  expect(
    screen.getByRole("link", { name: "store.openInApp" }).getAttribute("href"),
  ).toBe("agentnative-app://store/mod/figcraft-classic-tools");
  expect(screen.getByText(/View → Panels/)).toBeTruthy();
  const shots = () =>
    screen.getAllByRole("img").map((img) => img.getAttribute("src"));
  const afterShots = [
    "/store-preview/mods/figcraft-classic-tools-light-after.webp",
    "/store-preview/mods/figcraft-classic-tools-dark-after.webp",
  ];
  expect(shots()).toEqual(afterShots);
  const before = screen.getByRole("tab", { name: "store.modDetail.before" });
  const after = screen.getByRole("tab", { name: "store.modDetail.after" });
  const panel = screen.getByRole("tabpanel");
  expect(before.tabIndex).toBe(-1);
  expect(after.getAttribute("aria-controls")).toBe(panel.id);
  fireEvent.click(before);
  expect(before.tabIndex).toBe(0);
  expect(panel.getAttribute("aria-labelledby")).toBe(before.id);
  expect(shots()).toEqual([
    "/store-preview/mods/figcraft-classic-tools-light-before.webp",
    "/store-preview/mods/figcraft-classic-tools-dark-before.webp",
  ]);
  fireEvent.keyDown(before, { key: "ArrowRight" });
  expect(document.activeElement).toBe(after);
  expect(panel.getAttribute("aria-labelledby")).toBe(after.id);
  expect(shots()).toEqual(afterShots);
});

it("keeps unillustrated listings and single-theme captures out of search", () => {
  const iconOnly = mods.find(({ id }) => id === "appflowy-assistant")!;
  expect(hasModDetail(iconOnly)).toBe(false);
  const illustrated = mods.filter(hasModDetail);
  expect(illustrated.map((mod) => mod.id)).toEqual(
    expect.arrayContaining([
      "figcraft-classic-tools",
      "pdfcraft-compare-ocr",
      "hyperframes-linked-narration",
    ]),
  );
  for (const mod of illustrated) {
    const detail = modDetail(mod)!;
    const images = [detail.before, detail.screenshot];
    if (detail.otherTheme)
      images.push(detail.otherTheme.before, detail.otherTheme.screenshot);
    expect(new Set(images).size).toBe(images.length);
    for (const image of images) {
      expect(
        existsSync(resolve(import.meta.dirname, "../../../public" + image)),
        image,
      ).toBe(true);
    }
    expect(isModIndexable(mod)).toBe(
      !!detail.verifiedInApp && images.length === 4,
    );
  }
  expect(
    isModIndexable(
      mods.find((mod) => mod.id === "hyperframes-linked-narration")!,
    ),
  ).toBe(false);
});

it("frames feature close-ups within the original Store captures", () => {
  const featured = mods.filter((mod) => modArtwork(mod));
  expect(featured.length).toBeGreaterThanOrEqual(7);
  const { container } = render(
    <MemoryRouter>
      <ModRail list={featured} />
    </MemoryRouter>,
  );
  for (const mod of featured) {
    const { focus, width, height, screenshot } = modArtwork(mod)!;
    if ("closeUps" in focus) {
      expect(
        container.querySelector(`img[src="${focus.closeUps.after}"]`),
      ).toBeTruthy();
      for (const image of [focus.closeUps.before, focus.closeUps.after]) {
        expect(
          existsSync(resolve(import.meta.dirname, "../../../public" + image)),
          image,
        ).toBe(true);
      }
      continue;
    }
    for (const [x, y] of [focus.after, focus.before ?? focus.after]) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(x + focus.width).toBeLessThanOrEqual(width);
      expect(y + focus.height).toBeLessThanOrEqual(height);
    }
    expect(container.querySelector(`img[src="${screenshot}"]`)).toBeTruthy();
    expect(
      existsSync(resolve(import.meta.dirname, "../../../public" + screenshot)),
      screenshot,
    ).toBe(true);
  }
});
