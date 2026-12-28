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

it("copies executable lines without shell prompts and separately copies the skill command", async () => {
  const clipboard = vi
    .mocked(copyText)
    .mockResolvedValueOnce(true)
    .mockResolvedValueOnce(false);
  showSection();
  expect(
    screen.getByRole("heading", { name: "Three ways to mod an app" }),
  ).toBeDefined();
  // oracle-change: Desktop now offers the installer independently of the rotating commands.
  expect(
    screen.getByRole("link", { name: /^Download/ }).getAttribute("href"),
  ).toBe("/download/");
  expect(
    screen
      .getByRole("link", { name: "Read the skill and CLI guide" })
      .getAttribute("href"),
  ).toBe("/docs/skills/");
  expect(screen.getByRole("region").textContent).toContain(
    "npx an-mod@latest t3-code simple-sidebar",
  );
  fireEvent.click(screen.getByRole("button", { name: "Copy code" }));
  await waitFor(() =>
    expect(screen.getByRole("status").textContent).toContain("Copied"),
  );
  expect(clipboard).toHaveBeenCalledWith(
    "npx an-mod@latest t3-code simple-sidebar",
  );
  fireEvent.click(screen.getByRole("button", { name: "Copy prompt" }));
  await waitFor(() =>
    expect(screen.getByRole("status").textContent).toContain("Copy failed"),
  );
  expect(clipboard).toHaveBeenLastCalledWith("/an-mod t3-code simple-sidebar");
});

it.each([
  ["Macintosh; Intel Mac OS X", 0, "Download for Mac"],
  ["Macintosh; Intel Mac OS X", 5, "Download"],
  ["Windows NT 10.0", 0, "Download for Windows"],
  ["Linux x86_64", 0, "Download for Linux"],
  ["Android Linux", 0, "Download"],
] as const)(
  "labels Desktop on %s with %i touch points",
  (userAgent, maxTouchPoints, name) => {
    vi.stubGlobal("navigator", { userAgent, maxTouchPoints });
    showSection();
    expect(screen.getByRole("link", { name }).getAttribute("href")).toBe(
      "/download/",
    );
  },
);

async function tick(ms = 9000) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

const button = (name: string) => screen.getByRole("button", { name });
const activeExample = () =>
  screen
    .getByRole("heading", { name: "Agent Skills" })
    .closest(".mod-cli-example")
    ?.querySelector('[aria-hidden="false"] code')?.textContent;

it("rotates only while visible and stops for hover, focus and copy", async () => {
  vi.useFakeTimers();
  vi.mocked(copyText).mockResolvedValue(true);
  showSection();
  await tick(20);
  const section = screen.getByRole("region");
  fireEvent.mouseEnter(section);
  await tick();
  expect(activeExample()).toContain("/an-mod t3-code simple-sidebar");
  fireEvent.focus(button("Copy code"));
  fireEvent.mouseLeave(section);
  await tick();
  expect(activeExample()).toContain("/an-mod t3-code simple-sidebar");
  fireEvent.blur(button("Copy code"));
  await tick();
  expect(activeExample()).toContain("/an-mod opencode opencode-diff-bookmarks");
  await tick(8000);
  fireEvent.click(button("Copy code"));
  await tick(2000);
  expect(activeExample()).toContain("/an-mod opencode opencode-diff-bookmarks");
  expect(copyText).toHaveBeenLastCalledWith(
    "npx an-mod@latest opencode opencode-diff-bookmarks",
  );
  await tick(7000);
  expect(activeExample()).toContain(
    "/an-mod excalidraw excalidraw-paste-table",
  );
});

it("keeps the quickstart still with reduced motion and exposes only copy buttons", async () => {
  vi.useFakeTimers();
  vi.mocked(copyText).mockResolvedValue(true);
  showSection(true);
  await tick(20);
  await tick(27000);
  expect(activeExample()).toContain("/an-mod t3-code simple-sidebar");
  expect(screen.getAllByRole("button")).toEqual([
    button("Copy code"),
    button("Copy prompt"),
  ]);
});

it("only suggests mods with a source patch for the requested app", async () => {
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
  for (const [repo, id] of [
    ["opencode", "opencode-diff-bookmarks"],
    ["excalidraw", "excalidraw-paste-table"],
    ["t3", "simple-sidebar"],
  ] as const) {
    await tick();
    const skill = `/an-mod ${repo === "t3" ? "t3-code" : repo} ${id}`;
    expect(activeExample()).toContain(skill);
    fireEvent.click(button("Copy code"));
    expect(copyText).toHaveBeenLastCalledWith(
      skill.replace("/an-mod", "npx an-mod@latest"),
    );
    expect(vi.mocked(copyText).mock.lastCall?.[0]).not.toContain("--repo");
    const listing = catalog.mods.find((entry) => entry.id === id);
    expect(listing).toMatchObject({ app: repo, source: { id } });
    fireEvent.click(button("Copy prompt"));
    expect(screen.getByText(skill).closest("[inert]")).toBeNull();
    expect(copyText).toHaveBeenLastCalledWith(skill);
  }
});
