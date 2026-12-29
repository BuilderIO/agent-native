// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  VSCODE_CONFIG_SAMPLE,
  VSCODE_THEME_DEFAULT_COUNT,
  VSCODE_THEME_VARIANTS,
  VsCodeThemeExplorer,
  vsCodeMarketplaceUrl,
} from "./vscode-themes-explorer";

describe("VsCodeThemeExplorer", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders top 8 verified dark and light variants and expands to the full verified list", () => {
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
    ).toBe(false);

    const expandButton = screen.getByRole("button", {
      name: /^Show more$/,
    });
    expect(expandButton.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(expandButton);

    const expandedOptions = screen.getAllByRole("option");
    expect(expandButton.getAttribute("aria-expanded")).toBe("true");
    expect(expandedOptions).toHaveLength(VSCODE_THEME_VARIANTS.length);
    expect(
      expandedOptions.some((el) => el.textContent.includes("Light Modern")),
    ).toBe(true);
    expect(
      expandedOptions.some((el) =>
        el.textContent.includes("Dracula Theme Soft"),
      ),
    ).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: /^Show less$/ }));
    expect(screen.getAllByRole("option")).toHaveLength(
      VSCODE_THEME_DEFAULT_COUNT,
    );
    expect(
      screen
        .getAllByRole("option")
        .some((el) => el.textContent.includes("Light Modern")),
    ).toBe(false);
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
    expect(img.getAttribute("decoding")).toBe("async");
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

  it("links directly to VS Marketplace for extension themes, updates destination across packs, and removes the link for built-ins", () => {
    render(<VsCodeThemeExplorer />);

    expect(
      screen.queryByRole("link", { name: /Install from VS Marketplace/i }),
    ).toBeNull();
    expect(screen.getByText(/Built into VS Code/i)).toBeTruthy();

    const githubDark = screen
      .getAllByRole("option")
      .find((el) => el.textContent.includes("GitHub Dark Default"));
    if (!githubDark) throw new Error("GitHub Dark Default option missing");
    fireEvent.click(githubDark);

    const githubLink = screen.getByRole("link", {
      name: /Install from VS Marketplace/i,
    });
    expect(githubLink.getAttribute("href")).toBe(
      vsCodeMarketplaceUrl("GitHub.github-vscode-theme"),
    );
    expect(githubLink.getAttribute("target")).toBe("_blank");
    expect(screen.getByText(/Command\+K Command\+T/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /^Show more$/ }));
    const catppuccin = screen
      .getAllByRole("option")
      .find((el) => el.textContent.includes("Catppuccin Mocha"));
    if (!catppuccin) throw new Error("Catppuccin Mocha option missing");
    fireEvent.click(catppuccin);

    expect(
      screen.getByRole("heading", { level: 2, name: "Catppuccin Mocha" }),
    ).toBeTruthy();
    const catppuccinLink = screen.getByRole("link", {
      name: /Install from VS Marketplace/i,
    });
    expect(catppuccinLink.getAttribute("href")).toBe(
      vsCodeMarketplaceUrl("Catppuccin.catppuccin-vsc"),
    );

    const darkPlus = screen
      .getAllByRole("option")
      .find((el) => el.textContent.includes("Dark+"));
    if (!darkPlus) throw new Error("Dark+ option missing");
    fireEvent.click(darkPlus);

    expect(
      screen.queryByRole("link", { name: /Install from VS Marketplace/i }),
    ).toBeNull();
    expect(screen.getByText(/Built into VS Code/i)).toBeTruthy();
  });

  it("keeps methodology, sampling limits, Dracula rename, and Marketplace pack totals in collapsed disclosure", () => {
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
