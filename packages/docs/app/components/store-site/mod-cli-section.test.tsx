// @vitest-environment jsdom

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { copyText } from "../website-redesign/ds/clipboard";
import { SnackbarProvider } from "../website-redesign/ds/snackbar";
import { ModCliSection } from "./mod-cli-section";

vi.mock("../website-redesign/ds/clipboard", () => ({ copyText: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function showSection(reduced = false) {
  vi.stubGlobal("matchMedia", () => ({
    matches: reduced,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 600, 400),
  );

  render(
    <MemoryRouter>
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <SnackbarProvider>
          <ModCliSection />
        </SnackbarProvider>
      </AgentNativeI18nProvider>
    </MemoryRouter>,
  );
}

// oracle-change(packages/docs/app/components/store-site/mod-cli-section.test.tsx): each terminal example now searches for the same mod as the skill.
it("copies executable lines without shell prompts and separately copies the skill command", async () => {
  const clipboard = vi
    .mocked(copyText)
    .mockResolvedValueOnce(true)
    .mockResolvedValueOnce(false);
  showSection();
  expect(
    screen.getByRole("heading", { name: "Use the CLI or agent skills" }),
  ).toBeDefined();
  expect(screen.getByRole("link").getAttribute("href")).toBe("/docs/mod-cli/");
  fireEvent.click(screen.getByRole("button", { name: "Copy code" }));
  await waitFor(() =>
    expect(screen.getByRole("status").textContent).toContain("Copied"),
  );
  expect(clipboard).toHaveBeenCalledWith('npx an-mod search "paste table"');
  fireEvent.click(screen.getByRole("button", { name: "Copy prompt" }));
  await waitFor(() =>
    expect(screen.getByRole("status").textContent).toContain("Copy failed"),
  );
  expect(clipboard).toHaveBeenLastCalledWith("/an-mod-search paste table");
});

async function tick(ms = 9000) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

const button = (name: string) => screen.getByRole("button", { name });
const activeExample = () =>
  screen
    .getByRole("heading", { name: "Terminal" })
    .closest(".mod-cli-example")
    ?.querySelector("code")?.textContent;

it("rotates only while visible and stops for hover, focus and copy", async () => {
  vi.useFakeTimers();
  vi.mocked(copyText).mockResolvedValue(true);
  showSection();
  await tick(20);
  const section = screen.getByRole("region");
  fireEvent.mouseEnter(section);
  await tick();
  expect(activeExample()).toContain('npx an-mod search "paste table"');
  fireEvent.focus(button("Copy code"));
  fireEvent.mouseLeave(section);
  await tick();
  expect(activeExample()).toContain('npx an-mod search "paste table"');
  fireEvent.blur(button("Copy code"));
  await tick();
  expect(activeExample()).toContain('npx an-mod search "vertical tabs"');
  await tick(8000);
  fireEvent.click(button("Copy code"));
  await tick(2000);
  expect(activeExample()).toContain('npx an-mod search "vertical tabs"');
  expect(copyText).toHaveBeenLastCalledWith(
    'npx an-mod search "vertical tabs"',
  );
  await tick(7000);
  expect(activeExample()).toContain('npx an-mod search "compare syntax"');
});

it("keeps the quickstart still with reduced motion and exposes only copy buttons", async () => {
  vi.useFakeTimers();
  vi.mocked(copyText).mockResolvedValue(true);
  showSection(true);
  await tick(20);
  await tick(27000);
  expect(activeExample()).toContain('npx an-mod search "paste table"');
  expect(screen.getAllByRole("button")).toEqual([
    button("Copy code"),
    button("Copy prompt"),
  ]);
});

it("pairs each catalog entry with a query for the installed skill", async () => {
  vi.useFakeTimers();
  vi.mocked(copyText).mockResolvedValue(true);
  showSection();
  await tick(20);
  const catalog: {
    mods: Array<{ id: string; app: string; title: string }>;
  } = JSON.parse(
    readFileSync(
      resolve(import.meta.dirname, "../../../public/mods/index.json"),
      "utf8",
    ),
  );
  for (const [repo, id, mod] of [
    ["code-server", "code-server-vertical-tabs", "Vertical Tabs"],
    ["zed", "zed-compare-syntax", "Compare syntax"],
    ["ghostty", "ghostty-natural-language-terminal", "Suggest commands"],
    ["opencode", "opencode-diff-bookmarks", "Diff bookmarks"],
    ["excalidraw", "excalidraw-paste-table", "Paste table"],
  ] as const) {
    await tick();
    expect(activeExample()).toContain(
      `npx an-mod search "${mod.toLowerCase()}"`,
    );
    fireEvent.click(button("Copy code"));
    const listing = catalog.mods.find((entry) => entry.id === id);
    expect(listing).toMatchObject({ app: repo, title: mod });
    const text = vi.mocked(copyText).mock.lastCall?.[0];
    expect(text).toBe(`npx an-mod search "${mod.toLowerCase()}"`);
    expect(text).not.toContain("--repo");
    fireEvent.click(button("Copy prompt"));
    const skill = `/an-mod-search ${mod.toLowerCase()}`;
    expect(screen.getByText(skill).closest("[inert]")).toBeNull();
    expect(copyText).toHaveBeenLastCalledWith(skill);
  }
});
