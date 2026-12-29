// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { snippets } from "../components/store-site/task-snippets";
import howto from "../i18n/guides/en-US/howto.json";
import Page from "./apps.guides.claude-md";

vi.mock("react-router", async (original) => ({
  ...(await original<typeof import("react-router")>()),
  useLoaderData: () => true,
}));

vi.mock("@agent-native/core/client/i18n", async (original) => ({
  ...(await original<typeof import("@agent-native/core/client/i18n")>()),
  useLocale: () => ({ locale: "en-US" }),
  useOptionalLocale: () => ({ locale: "en-US" }),
  useT: () => (key: string) =>
    key
      .split(".")
      .reduce<unknown>(
        (value, name) =>
          value && typeof value === "object" && name in value
            ? (value as Record<string, unknown>)[name]
            : undefined,
        { store: { howto } },
      ) ?? key,
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("orders starter, real repo excerpts, cut/keep table, helpful tips, and troubleshooting", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });

  const { container } = render(
    <MemoryRouter>
      <Page />
    </MemoryRouter>,
  );

  const headings = [...container.querySelectorAll("h2")].map((h) =>
    h.textContent.trim(),
  );
  const starterIndex = headings.findIndex((h) =>
    h.includes("Start with project-specific instructions"),
  );
  const reposIndex = headings.findIndex((h) =>
    h.includes("Real CLAUDE.md files worth learning from"),
  );
  const cutKeepIndex = headings.findIndex((h) =>
    h.includes("What to cut and what to keep"),
  );
  const tipsIndex = headings.findIndex((h) => h.includes("Helpful tips"));
  const troubleshootingIndex = headings.findIndex((h) =>
    h.includes("Troubleshooting: check which instructions loaded"),
  );
  expect(starterIndex).toBe(0);
  expect(reposIndex).toBe(1);
  expect(cutKeepIndex).toBe(2);
  expect(tipsIndex).toBe(3);
  expect(troubleshootingIndex).toBe(4);

  const copyButtons = screen.getAllByRole("button", { name: "Copy" });
  expect(copyButtons.length).toBeGreaterThanOrEqual(7);
  const initCopy = copyButtons.at(0);
  if (!initCopy) throw new Error("Missing quick start copy button");
  fireEvent.click(initCopy);
  await waitFor(() => {
    expect(writeText).toHaveBeenCalledWith("claude");
  });

  const starterCopy = copyButtons.at(1);
  if (!starterCopy) throw new Error("Missing starter CLAUDE.md copy button");
  fireEvent.click(starterCopy);
  await waitFor(() => {
    expect(writeText).toHaveBeenCalledWith(snippets.claudeStarter.code);
  });
});

it("renders real repo icons, source/license links, and contextual Agent-Native OpenCode links", () => {
  const { container } = render(
    <MemoryRouter>
      <Page />
    </MemoryRouter>,
  );

  for (const iconSrc of [
    "/store-preview/brands/bun.png",
    "/store-preview/brands/sentry.png",
    "/store-preview/brands/claude-code.png",
  ]) {
    const img = container.querySelector<HTMLImageElement>(
      `img[src="${iconSrc}"]`,
    );
    expect(img, `Missing icon ${iconSrc}`).not.toBeNull();
    expect(img?.getAttribute("loading")).toBe("lazy");
    expect(img?.getAttribute("decoding")).toBe("async");
  }

  for (const internalHref of [
    "/apps/store/opencode/",
    "/apps/mods/opencode-review/",
    "/apps/mods/opencode-diff-bookmarks/",
    "/apps/alternatives/claude-code/",
  ]) {
    expect(
      container.querySelector(`a[href="${internalHref}"]`),
      `Missing internal link ${internalHref}`,
    ).not.toBeNull();
  }

  const externalHrefs = [
    "https://github.com/oven-sh/bun/blob/main/CLAUDE.md",
    "https://github.com/oven-sh/bun/blob/main/LICENSE.md",
    "https://github.com/getsentry/sentry/blob/master/CLAUDE.md",
    "https://github.com/getsentry/sentry/blob/master/AGENTS.md",
    "https://github.com/getsentry/sentry/blob/master/LICENSE.md",
    "https://github.com/anthropics/claude-code-action/blob/main/CLAUDE.md",
    "https://github.com/anthropics/claude-code-action/blob/main/LICENSE",
    "https://www.builder.io/blog/agents-md",
    "https://code.claude.com/docs/en/memory",
    "https://code.claude.com/docs/en/features-overview",
    "https://claude.dev/blog/rethinking-claude-code-best-practices/",
  ];
  for (const href of externalHrefs) {
    const link = container.querySelector<HTMLAnchorElement>(
      `a[href="${href}"]`,
    );
    expect(link, `Missing link to ${href}`).not.toBeNull();
    expect(link?.getAttribute("target")).toBe("_blank");
    expect(link?.getAttribute("rel")).toContain("noopener");
  }

  const text = container.textContent;
  expect(text).not.toContain("CLAUDE_CODE_NEW_INIT");
  expect(text).toContain("Copy the CLAUDE.md starter");
  expect(text).toContain("Run /doctor for a quick checkup");
  expect(text).toContain("/doctor prompt-audit");
  expect(text).not.toContain("3 findings");
  expect(text).toContain("bun bd test");
  expect(text).toContain(".artifacts/dev.log");
  expect(text).toContain("src/entrypoints/run.ts");
  expect(text).toContain("/doctor prompt-audit");
  expect(text).toContain("claude-md-and-agents-md");
  expect(text).toContain("/context all");
  expect(text).not.toContain("\u2014");
});
