// @vitest-environment jsdom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import {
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
afterEach(cleanup);

it("copies executable lines without shell prompts and separately copies the agent request", async () => {
  const clipboard = vi
    .mocked(copyText)
    .mockResolvedValueOnce(true)
    .mockResolvedValueOnce(false);
  render(
    <MemoryRouter>
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <SnackbarProvider>
          <ModCliSection />
        </SnackbarProvider>
      </AgentNativeI18nProvider>
    </MemoryRouter>,
  );
  expect(screen.getByRole("link").getAttribute("href")).toBe("/docs/mod-cli/");
  fireEvent.click(screen.getByRole("button", { name: "Copy code" }));
  await waitFor(() =>
    expect(screen.getByRole("status").textContent).toContain("Copied"),
  );
  expect(clipboard).toHaveBeenCalledWith(
    [
      "an-mods install excalidraw --dock",
      "an-mods add excalidraw-paste-table --repo excalidraw",
      "an-mods open excalidraw",
    ].join("\n"),
  );
  fireEvent.click(screen.getByRole("button", { name: "Copy prompt" }));
  await waitFor(() =>
    expect(screen.getByRole("status").textContent).toContain("Copy failed"),
  );
  expect(clipboard).toHaveBeenLastCalledWith(
    screen.getByText(/Set up my own copy/).textContent,
  );
});
