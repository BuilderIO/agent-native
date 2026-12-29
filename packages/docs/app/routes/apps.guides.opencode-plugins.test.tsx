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
  it("leads with the 3 exercised V2 picks, Key tradeoff column, and built-ins up front", () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/apps/guides/opencode-plugins/"]}>
        <Page />
      </MemoryRouter>,
    );
    const text = container.textContent;

    expect(text).toContain("@plannotator/opencode");
    expect(text).toContain("oh-my-opencode-slim");
    expect(text).toContain("@tarquinen/opencode-dcp");
    expect(text).toContain("Key tradeoff");
    expect(text).not.toContain("What we checked");
    expect(text).toContain("Sleev");
    expect(text).toContain("prompt cache");
    expect(text).toContain("12,191 tokens to 7,652 tokens");
    expect(text).toContain("115 active built-in plugins");
    expect(text).toContain("opencode plugin list");
    expect(text).toContain("Customize OpenCode further");
    expect(text).toContain("your own agent");
    expect(text).not.toContain("Verified result:");
    expect(text).not.toContain("Claude Code or Codex");
    expect(text).not.toContain("Optional");
    expect(text).not.toContain("fork-notice");
    expect(text).not.toContain("\u2014");
  });

  it("uses real in-use outcome visuals and zero slash-command picker assets", () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/apps/guides/opencode-plugins/"]}>
        <Page />
      </MemoryRouter>,
    );
    const guideImgs = [...container.querySelectorAll("img")]
      .map((img) => img.getAttribute("src") ?? "")
      .filter((src) => src.includes("/guides/opencode-plugins/"));

    expect(guideImgs).toEqual([
      "/store-preview/guides/opencode-plugins/plannotator-diff-review.webp",
      "/store-preview/guides/opencode-plugins/dcp-compress.webp",
      "/store-preview/guides/opencode-plugins/slim-orchestrator.webp",
    ]);
    for (const src of guideImgs) {
      expect(src).not.toContain("-commands.webp");
    }
  });

  it("keeps copyable install commands separate from update, removal, and telemetry, with no unexplained fork-notice disable", () => {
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
    expect(snippets.opencodePluginRemove.code).toBe(
      "opencode plugin remove @plannotator/opencode",
    );
    expect(snippets.opencodePluginVerifyAndUpdate.code).not.toContain("remove");
    expect(snippets.opencodePluginProjectJson.code).not.toContain(
      "fork-notice",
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
