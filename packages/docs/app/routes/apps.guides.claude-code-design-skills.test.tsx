// @vitest-environment happy-dom
import { existsSync } from "node:fs";
import path from "node:path";

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  claudeCodeDesignSkillsGuide,
  taskGuides,
  vsCodeThemesGuide,
} from "../components/store-site/task-pages";
import Page from "./apps.guides.claude-code-design-skills";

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

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/apps/guides/claude-code-design-skills/"]}>
      <Page />
    </MemoryRouter>,
  );
}

describe("Claude Code design skills guide", () => {
  it("leads with the findings without cluttering the hero, and puts one official install command in its section", () => {
    const { container } = renderPage();
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: claudeCodeDesignSkillsGuide.title,
      }),
    ).toBeTruthy();

    const header = container.querySelector("header");
    if (!header) throw new Error("Expected TaskHero header");
    expect(header.querySelector(".task-code")).toBeNull();
    expect(header.textContent).toContain(
      "Plain Claude Code already builds a solid billing page on its own.",
    );

    const officialSection = document.getElementById("frontend-design");
    if (!officialSection) throw new Error("Expected #frontend-design section");
    const githubLink = [...officialSection.querySelectorAll("a")].find(
      (link) =>
        link.getAttribute("href") ===
        "https://github.com/anthropics/claude-plugins-official/tree/main/plugins/frontend-design",
    );
    expect(githubLink).toBeTruthy();
    expect(officialSection.querySelectorAll(".task-code").length).toBe(1);
    expect(
      officialSection.textContent.includes(
        "/plugin install frontend-design@claude-plugins-official",
      ),
    ).toBe(true);
    expect(
      officialSection.textContent.includes(
        "how easy it is to identify websites",
      ),
    ).toBe(true);
  });

  it("renders a 3-column summary table clarifying Anthropic repo stars", () => {
    const { container } = renderPage();
    const table = container.querySelector("#summary table");
    if (!table) throw new Error("Expected summary table");
    const headers = [...table.querySelectorAll("thead th")].map((th) =>
      th.textContent.trim(),
    );
    expect(headers).toEqual(["Skill", "Best for", "GitHub stars"]);

    const rows = [...table.querySelectorAll("tbody tr")];
    expect(rows.length).toBe(3);
    const hrefs = rows.map((row) =>
      row.querySelector("td a")?.getAttribute("href"),
    );
    expect(hrefs).toEqual([
      "#frontend-design",
      "#impeccable",
      "#ui-ux-pro-max",
    ]);
    const firstRow = rows.at(0);
    if (!firstRow) throw new Error("Expected first summary row");
    expect(firstRow.textContent).toContain("shared plugin repo");
  });

  it("switches full-size desktop and phone examples with single-run disclosure", () => {
    renderPage();
    const switcher = document.getElementById("compare");
    if (!switcher) throw new Error("Expected #compare section");
    expect(switcher.textContent).toContain("one unmodified example run");

    const img = switcher.querySelector("img");
    if (!img) throw new Error("Expected comparison preview image");
    expect(img.getAttribute("src")).toBe(
      "/store-preview/guides/claude-code-design-skills/frontend-design-desktop.webp",
    );

    fireEvent.click(screen.getByRole("tab", { name: "Phone" }));
    expect(img.getAttribute("src")).toBe(
      "/store-preview/guides/claude-code-design-skills/frontend-design-phone.webp",
    );

    fireEvent.click(screen.getByRole("tab", { name: "Impeccable" }));
    expect(img.getAttribute("src")).toBe(
      "/store-preview/guides/claude-code-design-skills/impeccable-phone.webp",
    );
    expect(switcher.textContent).toContain("Past due");
  });

  it("backs every MP4 and WebP asset on disk", () => {
    const publicDir = path.resolve(
      process.cwd(),
      "public/store-preview/guides/claude-code-design-skills",
    );
    const expectedFiles = [
      "hero-bakeoff.mp4",
      "hero-bakeoff.webp",
      "frontend-design-flow.mp4",
      "frontend-design-flow.webp",
      "impeccable-refine.mp4",
      "impeccable-refine.webp",
      "ui-ux-pro-max-flow.mp4",
      "ui-ux-pro-max-flow.webp",
      "baseline-desktop.webp",
      "baseline-phone.webp",
      "frontend-design-desktop.webp",
      "frontend-design-phone.webp",
      "impeccable-desktop.webp",
      "impeccable-phone.webp",
      "ui-ux-pro-max-desktop.webp",
      "ui-ux-pro-max-phone.webp",
    ];
    for (const file of expectedFiles) {
      expect(existsSync(path.join(publicDir, file)), `Missing ${file}`).toBe(
        true,
      );
    }
  });

  it("keeps designer tips concise, host-accurate, and links Builder.io roundup", () => {
    renderPage();
    const workflows = document.getElementById("designer-workflows");
    if (!workflows) throw new Error("Expected #designer-workflows section");

    expect(workflows.textContent).toContain("OpenDesign");
    expect(workflows.textContent).toContain("@Claude");
    expect(workflows.textContent).toContain("FigCraft");
    expect(workflows.textContent).toContain("separate from Figma");
    expect(workflows.textContent).toContain("35%");

    const builderLink = screen.getByRole("link", {
      name: /5 Best Claude Skills for Designers/i,
    });
    expect(builderLink.getAttribute("href")).toBe(
      "https://www.builder.io/blog/claude-skills-for-designers",
    );
  });

  it("registers claudeCodeDesignSkillsGuide right after vsCodeThemesGuide", () => {
    const vsIdx = taskGuides.indexOf(vsCodeThemesGuide);
    const ccIdx = taskGuides.indexOf(claudeCodeDesignSkillsGuide);
    expect(vsIdx).toBeGreaterThan(-1);
    expect(ccIdx).toBe(vsIdx + 1);
  });
});
