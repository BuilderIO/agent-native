// @vitest-environment jsdom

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
  it("leads with an outcome hook, compact 4-column table, sourced quotes, mod grid, and layers below", () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/apps/guides/opencode-plugins/"]}>
        <Page />
      </MemoryRouter>,
    );
    const text = container.textContent;

    const firstTable = container.querySelector("table");
    expect(firstTable).not.toBeNull();
    const firstTableHeaders = firstTable
      ? [...firstTable.querySelectorAll("th")].map((th) =>
          th.textContent.trim(),
        )
      : [];
    expect(firstTableHeaders).toEqual([
      "Everyday job",
      "Plugin",
      "Scope",
      "GitHub stars",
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
    expect(text).not.toContain("12,191 tokens");
    expect(text).not.toContain("Optional");
    expect(text).not.toContain("\u2014");

    const blockquotes = container.querySelectorAll("blockquote");
    expect(blockquotes.length).toBeGreaterThanOrEqual(3);

    const modsSection = container.querySelector("#mods");
    const layersSection = container.querySelector("#layers");
    expect(modsSection).not.toBeNull();
    expect(layersSection).not.toBeNull();
    expect(
      Boolean(
        modsSection &&
        layersSection &&
        modsSection.compareDocumentPosition(layersSection) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);
  });

  it("embeds workflow MP4 video clips with WebP posters for all three plugins", () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/apps/guides/opencode-plugins/"]}>
        <Page />
      </MemoryRouter>,
    );
    const guidePosters = [...container.querySelectorAll("video")]
      .map((video) => video.getAttribute("poster") ?? "")
      .filter((src) => src.includes("/guides/opencode-plugins/"));

    expect(guidePosters).toEqual([
      "/store-preview/guides/opencode-plugins/plannotator-review.webp",
      "/store-preview/guides/opencode-plugins/dcp-compress.webp",
      "/store-preview/guides/opencode-plugins/slim-orchestrator.webp",
    ]);
  });

  it("keeps copyable install commands clean and focused per pick", () => {
    expect(snippets.opencodePluginInstallPlannotator.code).toBe(
      "opencode plugin add @plannotator/opencode",
    );
    expect(snippets.opencodePluginInstallDcp.code).toBe(
      "opencode plugin add @tarquinen/opencode-dcp",
    );
    expect(snippets.opencodePluginInstallSlim.code).toBe(
      "npx oh-my-opencode-slim@latest install",
    );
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
});
