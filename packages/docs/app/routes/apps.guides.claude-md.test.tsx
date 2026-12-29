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
import Page from "./apps.guides.claude-md";

vi.mock("react-router", async (original) => ({
  ...(await original<typeof import("react-router")>()),
  useLoaderData: () => ({ enabled: true }),
}));

vi.mock("@agent-native/core/client/i18n", async (original) => ({
  ...(await original<typeof import("@agent-native/core/client/i18n")>()),
  useLocale: () => ({ locale: "en-US" }),
  useOptionalLocale: () => ({ locale: "en-US" }),
  useT: () => (key: string) =>
    (
      ({
        "store.howto.reading": "Further reading",
        "store.howto.copy": "Copy",
        "store.howto.copied": "Copied",
        "store.howto.select": "Select text to copy",
        "store.howto.play": "Play",
        "store.howto.pause": "Pause",
        "store.howto.replay": "Replay",
      }) as Record<string, string>
    )[key] ?? key,
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("leads with a copyable project-specific CLAUDE.md before /context verification", async () => {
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
    h.includes("Start with a project-specific CLAUDE.md"),
  );
  const contextIndex = headings.findIndex((h) =>
    h.includes("Check which instructions loaded"),
  );
  expect(starterIndex).toBe(0);
  expect(contextIndex).toBeGreaterThan(starterIndex);

  const copyButtons = screen.getAllByRole("button", { name: "Copy" });
  expect(copyButtons.length).toBeGreaterThanOrEqual(3);
  const firstCopy = copyButtons.at(0);
  if (!firstCopy) throw new Error("Missing starter CLAUDE.md copy button");
  fireEvent.click(firstCopy);
  await waitFor(() => {
    expect(writeText).toHaveBeenCalledWith(snippets.claudeStarter.code);
  });
});

it("links real CLAUDE.md examples, current Anthropic docs, and Builder.io AGENTS.md guidance", () => {
  const { container } = render(
    <MemoryRouter>
      <Page />
    </MemoryRouter>,
  );

  const externalHrefs = [
    "https://github.com/oven-sh/bun/blob/main/CLAUDE.md",
    "https://github.com/getsentry/sentry/blob/master/CLAUDE.md",
    "https://github.com/getsentry/sentry/blob/master/AGENTS.md",
    "https://github.com/anthropics/claude-code-action/blob/main/CLAUDE.md",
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
  expect(text).toContain("/doctor prompt-audit");
  expect(text).toContain("claude-md-and-agents-md");
  expect(text).toContain("/context all");
  expect(text).not.toContain("\u2014");
});
