// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { docsI18nCatalog, loadDocsMessages } from "../../i18n";
import { GhosttyThemes } from "./ghostty-themes";
import {
  GHOSTTY_DOTFILES_SAMPLE,
  GHOSTTY_THEME_DEFAULT_COUNT,
  GHOSTTY_THEME_VARIANTS,
  GhosttyThemeExplorer,
} from "./ghostty-themes-gallery";

afterEach(cleanup);
function renderExplorer() {
  render(
    <AgentNativeI18nProvider
      catalog={docsI18nCatalog}
      initialLocale="en-US"
      initialPreference="en-US"
      persistPreference={false}
    >
      <GhosttyThemeExplorer />
    </AgentNativeI18nProvider>,
  );
}

describe("GhosttyThemeExplorer", () => {
  it("lists top dark and light variants by default and expands to all 50 verified built-ins", () => {
    renderExplorer();

    const initialOptions = screen.getAllByRole("option");
    expect(initialOptions).toHaveLength(GHOSTTY_THEME_DEFAULT_COUNT);
    expect(initialOptions[0]?.textContent).toContain("Catppuccin Mocha");
    expect(initialOptions[0]?.textContent).toContain("20.1%");
    expect(initialOptions[1]?.textContent).toContain("Catppuccin Latte");
    expect(initialOptions[1]?.textContent).toContain("Light");

    const previewImg = screen.getByRole("img", {
      name: /Ghostty 1\.4\.0 running git status and git diff in Catppuccin Mocha/i,
    });
    expect(previewImg.getAttribute("loading")).toBe("lazy");

    const expandButton = screen.getByRole("button", { name: "Show more" });
    expect(expandButton.getAttribute("aria-expanded")).toBe("false");
    expect(expandButton.getAttribute("aria-controls")).toBe(
      "popular-themes-list",
    );
    fireEvent.click(expandButton);

    const collapseButton = screen.getByRole("button", { name: "Show less" });
    expect(collapseButton.getAttribute("aria-expanded")).toBe("true");

    const allOptions = screen.getAllByRole("option");
    expect(allOptions).toHaveLength(GHOSTTY_THEME_VARIANTS.length);
    expect(allOptions[14]?.textContent).toContain("Kanagawa Wave");
    expect(allOptions[49]?.textContent).toContain("Xcode Dark");

    fireEvent.click(collapseButton);
    expect(screen.getAllByRole("option")).toHaveLength(
      GHOSTTY_THEME_DEFAULT_COUNT,
    );
    expect(
      screen
        .getByRole("button", { name: "Show more" })
        .getAttribute("aria-expanded"),
    ).toBe("false");
  });

  it("switches to OS auto-switch pair mode and copies via icon-only accessible button", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    renderExplorer();

    fireEvent.click(screen.getByRole("button", { name: "Auto dark + light" }));
    expect(
      screen.getByText("theme = dark:Catppuccin Mocha,light:Catppuccin Latte"),
    ).toBeTruthy();
    expect(
      screen.getByText(/Auto-switch follows your OS appearance/i),
    ).toBeTruthy();

    const copyBtn = screen.getByRole("button", {
      name: /Copy theme = dark:Catppuccin Mocha,light:Catppuccin Latte/i,
    });
    expect(copyBtn.textContent.trim()).toBe("");
    fireEvent.click(copyBtn);
    expect(writeText).toHaveBeenCalledWith(
      "theme = dark:Catppuccin Mocha,light:Catppuccin Latte",
    );
  });

  it("keeps theme syntax in English when copying from Arabic controls", async () => {
    const messages = await loadDocsMessages("ar-SA");
    if (!messages) throw new Error("Arabic catalog is missing");
    const labels = messages.store.howto.ghosttyThemes;
    render(
      <AgentNativeI18nProvider
        catalog={docsI18nCatalog}
        initialLocale="ar-SA"
        initialPreference="ar-SA"
        initialMessages={messages}
        persistPreference={false}
      >
        <GhosttyThemeExplorer />
      </AgentNativeI18nProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: labels.auto }));
    const command = "theme = dark:Catppuccin Mocha,light:Catppuccin Latte";
    expect(screen.getByText(command).dir).toBe("ltr");
    const button = screen.getByRole("button", {
      name: labels.copy.replace("{{name}}", command),
    });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    fireEvent.click(button);
    expect(writeText).toHaveBeenCalledWith(command);
    expect(
      await screen.findByRole("button", {
        name: labels.copied.replace("{{name}}", command),
      }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: labels.single }));
    expect(
      screen.getByRole("button", {
        name: labels.copy.replace("{{name}}", "theme = Catppuccin Mocha"),
      }),
    ).toBeTruthy();
  });

  it("supports keyboard arrow navigation and renders real-palette previews for unfilmed built-ins", () => {
    renderExplorer();

    const listbox = screen.getByRole("listbox", {
      name: /Most popular Ghostty theme variants/i,
    });
    fireEvent.keyDown(listbox, { key: "ArrowDown" });
    expect(screen.getByText("theme = Catppuccin Latte")).toBeTruthy();

    fireEvent.keyDown(listbox, { key: "ArrowDown" });
    expect(screen.getByText("theme = Catppuccin Macchiato")).toBeTruthy();
    expect(screen.getByText(/Built-in Ghostty palette preview/i)).toBeTruthy();
    expect(
      screen.getByText(
        new RegExp(
          `n = ${GHOSTTY_DOTFILES_SAMPLE.uniqueOwners} unique GitHub owners`,
        ),
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(/602 of 701 owner configs match 164 distinct built-in/i),
    ).toBeTruthy();
    expect(
      screen.getByText(/does not guarantee the exact built-in palette/i),
    ).toBeTruthy();
    expect(screen.getByText(/not active daily terminal usage/i)).toBeTruthy();
  });

  it("links from the Ghostty review themes section into the gallery guide", () => {
    render(<GhosttyThemes />);

    const link = screen.getByRole("link", {
      name: /Browse our Ghostty themes gallery/i,
    });
    expect(link.getAttribute("href")).toBe("/apps/guides/ghostty-themes/");
  });
});
