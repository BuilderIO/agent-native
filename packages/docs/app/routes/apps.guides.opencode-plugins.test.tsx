// @vitest-environment jsdom

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { opencode } from "../components/store-site/guides/apps/opencode";
import {
  opencodePluginsGuide,
  piGuide,
  taskGuides,
} from "../components/store-site/task-pages";
import { snippets } from "../components/store-site/task-snippets";
import Page from "./apps.guides.opencode-plugins";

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

describe("OpenCode plugins guide", () => {
  it("leads with the three jobs, compact 4-column table with qualified server scopes, and clean copy", () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/apps/guides/opencode-plugins/"]}>
        <Page />
      </MemoryRouter>,
    );
    const text = container.textContent;
    const lead = container.querySelector("header p")?.textContent ?? "";

    expect(lead).toContain("visual plan and diff review");
    expect(lead).toContain("compress oversized sessions");
    expect(lead).toContain("specialist agents");
    expect(lead).not.toContain("already handles");

    const tables = [...container.querySelectorAll("table")];
    expect(tables.length).toBe(2);
    const topTable = tables.at(0);
    if (!topTable) {
      throw new Error("Expected top OpenCode plugins table");
    }

    const topHeaders = [...topTable.querySelectorAll("th")].map((th) =>
      th.textContent.trim(),
    );
    expect(topHeaders).toEqual([
      "Everyday job",
      "Plugin",
      "Scope",
      "GitHub stars",
    ]);

    const topRows = [...topTable.querySelectorAll("tbody tr")];
    expect(topRows.length).toBe(3);
    const topScopes = topRows.map((row) => {
      const scopeCell = row.querySelector("td:nth-child(3)");
      if (!scopeCell) {
        throw new Error("Expected Scope cell in top OpenCode plugins table");
      }
      return scopeCell.textContent.trim();
    });
    expect(topScopes).toEqual([
      "Server + browser UI",
      "Server + TUI panel",
      "Server (CLI, Web, Desktop)",
    ]);

    const topLinks = [...topTable.querySelectorAll("a")].map((a) =>
      a.getAttribute("href"),
    );
    expect(topLinks).toEqual([
      "#plannotator",
      "https://github.com/backnotprop/plannotator",
      "#dcp",
      "https://github.com/Tarquinen/opencode-dynamic-context-pruning",
      "#oh-my-opencode-slim",
      "https://github.com/alvinunreal/oh-my-opencode-slim",
    ]);

    expect(text).toContain("Plannotator");
    expect(text).toContain("Dynamic Context Pruning");
    expect(text).toContain("Oh My OpenCode Slim");
    expect(text).toContain("Sleev");
    expect(text).toContain("prompt cache");
    expect(text).not.toContain(
      "A successful install does not prove a plugin loaded",
    );
    expect(text).not.toContain("Verify, pin, update, and remove plugins");
    expect(text).not.toContain("Verified result:");
    expect(text).not.toContain("115 active built-in plugins");
    expect(text).not.toContain("Optional");
    expect(container.querySelectorAll(".task-window .truncate").length).toBe(0);
    expect(text).not.toContain("\u2014");
  });

  it("embeds workflow MP4 video clips, authentic sourced quotes, framed copyable install blocks without generic labels, and external destinations", () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/apps/guides/opencode-plugins/"]}>
        <Page />
      </MemoryRouter>,
    );
    const videos = [...container.querySelectorAll("video")];
    expect(videos.length).toBe(3);
    expect(videos.map((video) => video.getAttribute("poster"))).toEqual([
      "/store-preview/guides/opencode-plugins/plannotator-review.webp",
      "/store-preview/guides/opencode-plugins/dcp-compress.webp",
      "/store-preview/guides/opencode-plugins/slim-orchestrator.webp",
    ]);

    const codeWindows = [...container.querySelectorAll(".task-window")];
    expect(codeWindows.length).toBe(3);
    for (const win of codeWindows) {
      expect(win.querySelector("button[aria-label]")).not.toBeNull();
      expect(win.textContent).not.toContain("Terminal");
    }

    const captions = [...container.querySelectorAll("figcaption")].map((el) =>
      el.textContent.trim(),
    );
    expect(captions.at(0)).toContain("/plannotator-review");
    expect(captions.at(1)).toContain("/dcp-compress");
    expect(captions.at(2)).toContain("Orchestrator");

    const quoteLinks = [...container.querySelectorAll("blockquote a")].map(
      (a) => a.getAttribute("href"),
    );
    expect(quoteLinks).toEqual([
      "https://news.ycombinator.com/item?id=49852821",
      "https://news.ycombinator.com/item?id=48883538",
      "https://github.com/alvinunreal/oh-my-opencode-slim/issues/19",
    ]);

    const allHrefs = [...container.querySelectorAll("a")].map((a) =>
      a.getAttribute("href"),
    );
    expect(allHrefs).toContain(
      "https://docs.plannotator.ai/open-source/start/installation",
    );
    expect(allHrefs).toContain("https://sleev.ai");
    expect(allHrefs).toContain(
      "https://github.com/alvinunreal/oh-my-opencode-slim/blob/master/docs/configuration.md",
    );
    expect(allHrefs).toContain("/apps/reviews/opencode/");
    expect(allHrefs).toContain("/apps/guides/opencode-vs-pi/");
    expect(allHrefs).toContain("https://opencode.ai/docs/plugins/");
  });

  it("renders the existing Store mod grid with an Agent-Native link and example mod prompt before the plugin layers table", () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/apps/guides/opencode-plugins/"]}>
        <Page />
      </MemoryRouter>,
    );
    const modsSection = container.querySelector("#mods");
    const layersSection = container.querySelector("#layers");

    expect(modsSection).not.toBeNull();
    expect(layersSection).not.toBeNull();
    expect(
      modsSection?.querySelector('a[href*="?app=opencode"]'),
    ).not.toBeNull();
    expect(modsSection?.textContent).toContain("Review progress");
    expect(modsSection?.textContent).toContain("Diff bookmarks");
    expect(modsSection?.textContent).toContain(
      "Add a sidebar badge in OpenCode showing loaded plugins",
    );
    expect(layersSection?.querySelectorAll("tbody tr").length).toBe(4);
    expect(
      Boolean(
        modsSection &&
        layersSection &&
        modsSection.compareDocumentPosition(layersSection) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);
  });

  it("keeps copyable install commands clean and separate from update, removal, and telemetry", () => {
    expect(snippets.opencodePluginInstallPlannotator.code).toBe(
      "opencode plugin add @plannotator/opencode",
    );
    expect(snippets.opencodePluginInstallDcp.code).toBe(
      "opencode plugin add @tarquinen/opencode-dcp",
    );
    expect(snippets.opencodePluginInstallSlim.code).toBe(
      "npx oh-my-opencode-slim@latest install",
    );
    for (const code of [
      snippets.opencodePluginInstallPlannotator.code,
      snippets.opencodePluginInstallDcp.code,
      snippets.opencodePluginInstallSlim.code,
    ]) {
      expect(code).not.toContain("remove");
      expect(code).not.toContain("OPENCODE_ENABLE_TELEMETRY");
    }
  });

  it("registers opencodePluginsGuide right after piGuide and preserves both OpenCode review links", () => {
    const piIdx = taskGuides.indexOf(piGuide);
    const pluginsIdx = taskGuides.indexOf(opencodePluginsGuide);
    expect(piIdx).toBeGreaterThanOrEqual(0);
    expect(pluginsIdx).toBe(piIdx + 1);

    const serialized = JSON.stringify(opencode.stories ?? []);
    expect(serialized).toContain("/apps/guides/opencode-plugins/");
    expect(serialized).toContain("/apps/guides/opencode-vs-pi/");
  });

  it("documents the core-job, clean-start, and maintainer-replacement rules in store-editorial SKILL.md", () => {
    const skillPath = resolve(
      process.cwd(),
      ".agents/skills/store-editorial/SKILL.md",
    );
    const skill = readFileSync(skillPath, "utf8");
    expect(skill).toContain("## Best-of lists");
    expect(skill).toContain("maintainer-recommended replacements");
    expect(skill).toContain("perform its core job");
    expect(skill).toContain("clean start");
    expect(skill).toContain("last frame");
    expect(skill).not.toContain("\u2014");
  });
});
