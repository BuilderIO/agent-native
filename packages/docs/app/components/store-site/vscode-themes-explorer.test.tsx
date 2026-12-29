// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  VSCODE_CONFIG_SAMPLE,
  VSCODE_THEME_DEFAULT_COUNT,
  VSCODE_THEME_VARIANTS,
  VsCodeThemeExplorer,
  vsCodeThemeSetting,
} from "./vscode-themes-explorer";

describe("VsCodeThemeExplorer", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders top 14 verified dark and light variants and expands to the full verified list", () => {
    render(<VsCodeThemeExplorer />);

    const initialOptions = screen.getAllByRole("option");
    expect(initialOptions).toHaveLength(VSCODE_THEME_DEFAULT_COUNT);
    expect(initialOptions[0].getAttribute("aria-selected")).toBe("true");
    expect(initialOptions[0].textContent).toContain("Default Dark+");
    expect(initialOptions[0].textContent).toContain("10.1%");

    expect(
      initialOptions.some((el) => el.textContent.includes("Default Light+")),
    ).toBe(true);
    expect(
      initialOptions.some((el) =>
        el.textContent.includes("Default Light Modern"),
      ),
    ).toBe(true);

    const expandButton = screen.getByRole("button", {
      name: /^Show more$/,
    });
    expect(expandButton.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(expandButton);

    expect(expandButton.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getAllByRole("option")).toHaveLength(
      VSCODE_THEME_VARIANTS.length,
    );
  });

  it("switches preview stills, renders verified palette previews for expanded variants, and supports arrow navigation", () => {
    render(<VsCodeThemeExplorer />);

    const listbox = screen.getByRole("listbox");
    fireEvent.keyDown(listbox, { key: "ArrowDown" });

    const options = screen.getAllByRole("option");
    expect(options[1].getAttribute("aria-selected")).toBe("true");
    expect(
      screen.getByRole("heading", { level: 2, name: "Default Dark Modern" }),
    ).toBeTruthy();

    const img = screen.getByRole("img");
    expect(img.getAttribute("loading")).toBe("lazy");
    expect(img.getAttribute("src")).toContain("default-dark-modern.webp");

    fireEvent.click(
      screen.getByRole("button", {
        name: /^Show more$/,
      }),
    );
    const monokaiPro = screen
      .getAllByRole("option")
      .find((el) => el.textContent.includes("Monokai Pro"));
    if (!monokaiPro) throw new Error("Monokai Pro option missing");
    fireEvent.click(monokaiPro);

    expect(screen.getByText(/Verified theme palette preview/i)).toBeTruthy();
  });

  it("uses an icon-only accessible copy button for settings.json lines", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    render(<VsCodeThemeExplorer />);

    const expected = vsCodeThemeSetting("Default Dark+");
    const copyButton = screen.getByRole("button", {
      name: `Copy ${expected}`,
    });
    expect(copyButton.textContent.trim()).toBe("");
    fireEvent.click(copyButton);
    expect(writeText).toHaveBeenCalledWith(expected);

    expect(
      await screen.findByRole("button", { name: `Copied ${expected}` }),
    ).toBeTruthy();
  });

  it("keeps sampling limits, Dracula non-merge note, and Marketplace pack totals in collapsed methodology", () => {
    render(<VsCodeThemeExplorer />);

    expect(
      screen.getByText(
        new RegExp(
          `n = ${VSCODE_CONFIG_SAMPLE.uniqueOwners} public VS Code configs`,
        ),
      ),
    ).toBeTruthy();
    expect(screen.getByText(/GitHub\.github-vscode-theme/)).toBeTruthy();
    expect(
      screen.getByText(/public config snapshots, not live usage/i),
    ).toBeTruthy();
  });
});
