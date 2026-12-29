// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { GhosttyThemes } from "./ghostty-themes";
import {
  GHOSTTY_DOTFILES_SAMPLE,
  GHOSTTY_THEMES,
  GHOSTTY_THEME_RANKINGS,
  GhosttyRankingTable,
  GhosttyThemeGallery,
} from "./ghostty-themes-gallery";

vi.mock("@agent-native/core/client/i18n", async (original) => ({
  ...(await original<typeof import("@agent-native/core/client/i18n")>()),
  useLocale: () => ({ locale: "en-US" }),
  useOptionalLocale: () => ({ locale: "en-US" }),
  useT: () => (key: string) => key,
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("compares built-in themes side by side and updates the auto dark/light pair", async () => {
  const writeText = vi.fn(() => Promise.resolve());
  vi.stubGlobal("navigator", {
    ...navigator,
    clipboard: { writeText },
  });

  render(<GhosttyThemeGallery />);

  expect(GHOSTTY_THEMES).toHaveLength(8);
  expect(screen.getAllByRole("article")).toHaveLength(8);

  // Switch to the Rose Pine dark/light preset and verify the generated pair line.
  fireEvent.click(
    screen.getByRole("button", { name: "Rose Pine dark / light" }),
  );
  expect(
    screen.getByText("theme = dark:Rose Pine,light:Rose Pine Dawn"),
  ).toBeTruthy();

  fireEvent.click(
    screen.getByRole("button", {
      name: "Copy auto pair Rose Pine and Rose Pine Dawn",
    }),
  );
  await waitFor(() =>
    expect(writeText).toHaveBeenCalledWith(
      "theme = dark:Rose Pine,light:Rose Pine Dawn",
    ),
  );

  // Filter gallery to light themes only.
  fireEvent.click(screen.getByRole("button", { name: "Light (2)" }));
  expect(screen.getAllByRole("article")).toHaveLength(2);

  // Copy a single theme config line.
  const copyLatte = screen
    .getAllByRole("button", { name: "Copy Catppuccin Latte config" })
    .at(0);
  if (!copyLatte) throw new Error("Missing Catppuccin Latte copy button");
  fireEvent.click(copyLatte);
  await waitFor(() =>
    expect(writeText).toHaveBeenCalledWith("theme = Catppuccin Latte"),
  );
});

it("renders the verified dotfiles popularity table and methodology limits", () => {
  render(<GhosttyRankingTable />);

  expect(GHOSTTY_DOTFILES_SAMPLE.uniqueOwners).toBe(701);
  expect(GHOSTTY_DOTFILES_SAMPLE.autoPairOwners).toBe(112);
  expect(GHOSTTY_THEME_RANKINGS[0]?.family).toBe("Catppuccin");
  expect(GHOSTTY_THEME_RANKINGS[0]?.owners).toBe(202);

  expect(screen.getByText("Catppuccin")).toBeTruthy();
  expect(screen.getByText("TokyoNight")).toBeTruthy();
  expect(screen.getByText("Rose Pine")).toBeTruthy();
  expect(screen.getByText("Share (n = 701 owners)")).toBeTruthy();
  expect(screen.queryByText(/Full corpus/i)).toBeNull();
  expect(screen.getByText("Methodology and sample limits")).toBeTruthy();
});

it("links from the Ghostty review themes section into the gallery guide", () => {
  render(<GhosttyThemes />);

  const link = screen.getByRole("link", {
    name: "Browse our Ghostty themes gallery",
  });
  expect(link.getAttribute("href")).toBe("/apps/guides/ghostty-themes/");
});
