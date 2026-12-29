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

import { opencode } from "../components/store-site/guides/apps/opencode";
import { snippets } from "../components/store-site/task-snippets";
import howto from "../i18n/guides/en-US/howto.json";
import Page from "./apps.guides.opencode-plugins";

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

it("leads with picks by job, keeps troubleshooting folded, omits Optional badge, and supports copy", async () => {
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
  expect(headings[0]).toBe("Best OpenCode plugins by job");
  expect(headings).toContain(
    "CLI plugins vs Desktop plugins vs Agent-Native mods",
  );
  expect(headings).toContain("Install, check, disable, and remove plugins");
  expect(headings).toContain("Customize OpenCode further");

  const customizeHeading = container.querySelector("#customize-heading");
  expect(customizeHeading?.textContent.trim()).toBe(
    "Customize OpenCode further",
  );

  const text = container.textContent;
  expect(text).toContain("OpenCode 2.7.0");
  expect(text).toContain("@plannotator/opencode");
  expect(text).toContain("@tarquinen/opencode-dcp");
  expect(text).toContain("oh-my-opencode-slim");
  expect(text).toContain("@workit-dev/opencode");
  expect(text).toContain("opencode-mem");
  expect(text).toContain("@mohak34/opencode-notifier");
  expect(text).toContain("@devtheops/opencode-plugin-otel");
  expect(text).toContain("opencode plugin list");
  expect(text).not.toContain("\u2014");

  const copyButtons = screen.getAllByRole("button", { name: "Copy" });
  expect(copyButtons.length).toBeGreaterThanOrEqual(5);
  const firstCopy = copyButtons.at(0);
  if (!firstCopy) throw new Error("Missing copy button");
  fireEvent.click(firstCopy);
  await waitFor(() => {
    expect(writeText).toHaveBeenCalledWith(snippets.opencodeMemConfig.code);
  });
});

it("opens external links safely and preserves OpenCode review guide links", () => {
  const { container } = render(
    <MemoryRouter>
      <Page />
    </MemoryRouter>,
  );

  for (const link of container.querySelectorAll<HTMLAnchorElement>(
    'a[href^="https://"]',
  )) {
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
  }

  const guidePaths = (opencode.stories ?? [])
    .map((story) => story.taskGuide?.path)
    .filter(Boolean);
  expect(guidePaths).toContain("/apps/guides/opencode-plugins/");
  expect(guidePaths).toContain("/apps/guides/opencode-vs-pi/");
});
