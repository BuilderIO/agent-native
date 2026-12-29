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
  GHOSTTY_THEME_FAMILIES,
  GhosttyThemeExplorer,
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

it("lets readers browse the ranked Ghostty theme families with clicks and arrow keys and copy configs", async () => {
  const writeText = vi.fn(() => Promise.resolve());
  vi.stubGlobal("navigator", {
    ...navigator,
    clipboard: { writeText },
  });

  render(<GhosttyThemeExplorer />);

  expect(GHOSTTY_DOTFILES_SAMPLE.uniqueOwners).toBe(701);
  expect(GHOSTTY_DOTFILES_SAMPLE.autoPairOwners).toBe(112);
  expect(GHOSTTY_THEME_FAMILIES).toHaveLength(10);

  const listbox = screen.getByRole("listbox", {
    name: "Most popular Ghostty theme families",
  });
  expect(screen.getAllByRole("option")).toHaveLength(10);

  // Starts on #1 Catppuccin Mocha with its real Ghostty 1.4.0 still.
  expect(screen.getByText("theme = Catppuccin Mocha")).toBeTruthy();
  expect(
    screen.getByAltText(
      "Ghostty 1.4.0 running git status and git diff in Catppuccin Mocha.",
    ),
  ).toBeTruthy();

  // Switch Catppuccin to its Dark + Light auto pair and copy.
  fireEvent.click(screen.getByRole("button", { name: "Dark + Light" }));
  expect(
    screen.getByText("theme = dark:Catppuccin Mocha,light:Catppuccin Latte"),
  ).toBeTruthy();

  fireEvent.click(
    screen.getByRole("button", {
      name: "Copy Catppuccin Mocha and Catppuccin Latte auto pair",
    }),
  );
  await waitFor(() =>
    expect(writeText).toHaveBeenCalledWith(
      "theme = dark:Catppuccin Mocha,light:Catppuccin Latte",
    ),
  );

  // ArrowDown moves cleanly to #2 TokyoNight.
  fireEvent.keyDown(listbox, { key: "ArrowDown" });
  expect(screen.getByText("theme = TokyoNight")).toBeTruthy();

  // Clicking GitHub shows the clearly labeled built-in palette preview.
  fireEvent.click(screen.getByRole("option", { name: /GitHub/ }));
  expect(
    screen.getByText("Built-in palette preview (exact Ghostty colors)"),
  ).toBeTruthy();
  expect(screen.getByText("theme = GitHub Dark")).toBeTruthy();

  // Methodology & sample limits stay available.
  expect(
    screen.getByText(
      "Methodology and sample limits (n = 701 unique GitHub owners)",
    ),
  ).toBeTruthy();
});

it("links from the Ghostty review themes section into the gallery guide", () => {
  render(<GhosttyThemes />);

  const link = screen.getByRole("link", {
    name: "Browse our Ghostty themes gallery",
  });
  expect(link.getAttribute("href")).toBe("/apps/guides/ghostty-themes/");
});
