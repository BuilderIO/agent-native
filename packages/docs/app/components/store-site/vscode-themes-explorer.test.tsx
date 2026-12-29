// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  VSCODE_CONFIG_SAMPLE,
  VSCODE_THEME_DEFAULT_COUNT,
  VSCODE_THEME_VARIANTS,
  VsCodeThemeExplorer,
  vsCodeInstallCommand,
  vsCodeMarketplaceUrl,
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
    const firstOption = initialOptions.at(0);
    if (!firstOption) throw new Error("First theme option missing");
    expect(firstOption.getAttribute("aria-selected")).toBe("true");
    expect(firstOption.textContent).toContain("Dark+");
    expect(firstOption.textContent).toContain("10.1%");

    expect(
      initialOptions.some((el) => el.textContent.includes("Dracula Theme")),
    ).toBe(true);
    expect(initialOptions.some((el) => el.textContent.includes("Light+"))).toBe(
      true,
    );
    expect(
      initialOptions.some((el) => el.textContent.includes("Light Modern")),
    ).toBe(true);

    const expandButton = screen.getByRole("button", {
      name: /^Show more$/,
    });
    expect(expandButton.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(expandButton);

    const expandedOptions = screen.getAllByRole("option");
    expect(expandButton.getAttribute("aria-expanded")).toBe("true");
    expect(expandedOptions).toHaveLength(VSCODE_THEME_VARIANTS.length);
    expect(
      expandedOptions.some((el) =>
        el.textContent.includes("Dracula Theme Soft"),
      ),
    ).toBe(true);
  });

  it("switches preview stills, renders verified palette previews for expanded variants, and supports arrow navigation", () => {
    render(<VsCodeThemeExplorer />);

    const listbox = screen.getByRole("listbox");
    fireEvent.keyDown(listbox, { key: "ArrowDown" });

    const options = screen.getAllByRole("option");
    const secondOption = options.at(1);
    if (!secondOption) throw new Error("Second theme option missing");
    expect(secondOption.getAttribute("aria-selected")).toBe("true");
    expect(
      screen.getByRole("heading", { level: 2, name: "Dark Modern" }),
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

  it("uses an icon-only accessible copy button for current built-in settings.json lines", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    render(<VsCodeThemeExplorer />);

    const expected = vsCodeThemeSetting("Dark+");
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

  it("shows a Marketplace link and copyable single-extension install command for extension themes only", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    render(<VsCodeThemeExplorer />);
    expect(screen.queryByRole("link", { name: /VS Marketplace/ })).toBeNull();

    const catppuccin = screen
      .getAllByRole("option")
      .find((el) => el.textContent.includes("Catppuccin Mocha"));
    if (!catppuccin) throw new Error("Catppuccin Mocha option missing");
    fireEvent.click(catppuccin);

    const link = screen.getByRole("link", { name: /VS Marketplace/ });
    expect(link.getAttribute("href")).toBe(
      vsCodeMarketplaceUrl("Catppuccin.catppuccin-vsc"),
    );

    const installCmd = vsCodeInstallCommand("Catppuccin.catppuccin-vsc");
    const installCopyBtn = screen.getByRole("button", {
      name: `Copy ${installCmd}`,
    });
    fireEvent.click(installCopyBtn);
    expect(writeText).toHaveBeenCalledWith(installCmd);
    expect(screen.getByText(/Command\+Shift\+X/i)).toBeTruthy();
  });

  it("documents nonrandom cap, workspace boilerplate, verified Dracula rename, and Marketplace pack totals in methodology", () => {
    render(<VsCodeThemeExplorer />);

    expect(
      screen.getByText(
        new RegExp(
          `n = ${VSCODE_CONFIG_SAMPLE.uniqueOwners} public VS Code configs`,
        ),
      ),
    ).toBeTruthy();
    expect(screen.getByText(/GitHub\.github-vscode-theme/)).toBeTruthy();
    expect(screen.getAllByText(/nonrandom/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/boilerplate/i)).toBeTruthy();
    expect(screen.getByText(/ca5a2c45/)).toBeTruthy();
    expect(
      screen.getByText(/public config snapshots, not live usage/i),
    ).toBeTruthy();
  });
});
