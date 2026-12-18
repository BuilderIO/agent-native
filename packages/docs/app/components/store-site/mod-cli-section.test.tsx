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

it("copies executable lines without shell prompts and separately copies the agent request", async () => {
  const clipboard = vi
    .mocked(copyText)
    .mockResolvedValueOnce(true)
    .mockResolvedValueOnce(false);
  showSection();
  expect(screen.getByRole("link").getAttribute("href")).toBe("/docs/mod-cli/");
  fireEvent.click(screen.getByRole("button", { name: "Copy code" }));
  await waitFor(() =>
    expect(screen.getByRole("status").textContent).toContain("Copied"),
  );
  expect(clipboard).toHaveBeenCalledWith(
    [
      "npx an-mod install excalidraw --dock",
      "npx an-mod add excalidraw-paste-table --repo excalidraw",
      "npx an-mod open excalidraw",
    ].join("\n"),
  );
  fireEvent.click(screen.getByRole("button", { name: "Copy prompt" }));
  await waitFor(() =>
    expect(screen.getByRole("status").textContent).toContain("Copy failed"),
  );
  expect(clipboard).toHaveBeenLastCalledWith(
    screen.getByText(/Set up my own copy of Excalidraw/).textContent,
  );
});

async function tick(ms = 9000) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

const button = (name: string) => screen.getByRole("button", { name });
const headline = (app: string) =>
  screen.getByRole("heading", { name: `Customize your own ${app}` });

it("rotates only while visible and stops for hover, focus and copy", async () => {
  vi.useFakeTimers();
  vi.mocked(copyText).mockResolvedValue(true);
  showSection();
  await tick(20);
  const section = screen.getByRole("region");
  fireEvent.mouseEnter(section);
  await tick();
  expect(headline("Excalidraw")).toBeDefined();
  fireEvent.focus(button("Copy code"));
  fireEvent.mouseLeave(section);
  await tick();
  expect(headline("Excalidraw")).toBeDefined();
  fireEvent.blur(button("Copy code"));
  await tick();
  expect(headline("VS Code")).toBeDefined();
  await tick(8000);
  fireEvent.click(button("Copy code"));
  await tick(2000);
  expect(headline("VS Code")).toBeDefined();
  expect(copyText).toHaveBeenLastCalledWith(
    'npx an-mod find "Vertical Tabs" --repo code-server\nnpx an-mod info code-server-vertical-tabs',
  );
  await tick(7000);
  expect(headline("Zed")).toBeDefined();
});

it("keeps the quickstart still with reduced motion and exposes only copy buttons", async () => {
  vi.useFakeTimers();
  vi.mocked(copyText).mockResolvedValue(true);
  showSection(true);
  await tick(20);
  await tick(27000);
  expect(headline("Excalidraw")).toBeDefined();
  expect(screen.getAllByRole("button")).toEqual([
    button("Copy code"),
    button("Copy prompt"),
  ]);
});

it("rotates commands and prompts together using the catalog’s source availability", async () => {
  vi.useFakeTimers();
  vi.mocked(copyText).mockResolvedValue(true);
  showSection();
  await tick(20);
  const catalog: {
    mods: Array<{ id: string; app: string; title: string; source?: unknown }>;
  } = JSON.parse(
    readFileSync(
      resolve(import.meta.dirname, "../../../public/mods/index.json"),
      "utf8",
    ),
  );
  for (const [app, repo, id, mod] of [
    ["VS Code", "code-server", "code-server-vertical-tabs", "Vertical Tabs"],
    ["Zed", "zed", "zed-compare-syntax", "Compare syntax"],
    [
      "Ghostty",
      "ghostty",
      "ghostty-natural-language-terminal",
      "Suggest commands",
    ],
    ["OpenCode", "opencode", "opencode-diff-bookmarks", "Diff bookmarks"],
    ["Excalidraw", "excalidraw", "excalidraw-paste-table", "Paste table"],
  ] as const) {
    await tick();
    expect(headline(app)).toBeDefined();
    fireEvent.click(button("Copy code"));
    const listing = catalog.mods.find((entry) => entry.id === id);
    expect(listing).toMatchObject({ app: repo, title: mod });
    const source = Boolean(listing?.source);
    const text = vi.mocked(copyText).mock.lastCall?.[0];
    expect(text).toContain(
      source ? `npx an-mod add ${id} --repo ${repo}` : `npx an-mod info ${id}`,
    );
    expect(text?.includes("--dock")).toBe(source);
    fireEvent.click(button("Copy prompt"));
    expect(copyText).toHaveBeenLastCalledWith(expect.stringContaining(app));
    expect(copyText).toHaveBeenLastCalledWith(expect.stringContaining(mod));
  }
});
