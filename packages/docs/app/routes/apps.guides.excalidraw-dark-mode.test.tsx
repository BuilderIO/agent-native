// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { excalidraw } from "../components/store-site/guides/apps/excalidraw";
import {
  excalidrawDarkModeGuide,
  taskGuides,
} from "../components/store-site/task-pages";
import { docsI18nCatalog } from "../i18n";
import Page from "./apps.guides.excalidraw-dark-mode";

vi.mock("react-router", async (original) => ({
  ...(await original<typeof import("react-router")>()),
  useLoaderData: () => true,
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("leads with the dark mode shortcut, measured distinctions, and interactive 3-build switcher", () => {
  const { container } = render(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter initialEntries={["/apps/guides/excalidraw-dark-mode/"]}>
        <Page />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "How to Use Excalidraw Dark Mode Without Color Issues",
  );
  expect(container.textContent).toContain("Shift+Alt+D");
  expect(container.textContent).toContain("Option+Shift+D");
  expect(container.textContent).toContain("#121212");
  expect(container.textContent).toContain("#000000");
  expect(container.textContent).toContain("#65a3ff");
  expect(container.textContent).toContain("#2b69c5");
  expect(container.textContent).toContain("#2b69c6");
  expect(container.textContent).toContain("#ac3f3f");
  expect(container.textContent).toContain("#ff9292");
  expect(container.textContent).toContain("across light and dark modes");
  expect(container.textContent).toContain("PNG and JPEG");
  expect(container.textContent).toContain("Background");
  expect(container.textContent).toContain("unmodified");

  // Default side-by-side compares current excalidraw.com (Dark) and Store 0.18.1 + Fixed Dark Mode.
  const leftGroup = screen.getByRole("group", {
    name: "Choose left comparison mode",
  });
  const storeBtn = [...leftGroup.querySelectorAll("button")].find((btn) =>
    btn.textContent.includes("Store 0.18.1"),
  );
  expect(storeBtn).toBeTruthy();
  if (storeBtn) fireEvent.click(storeBtn);
  expect(container.textContent).toContain("Pinned Store build 0.18.1 (Dark):");

  // Picker toggle switches cleanly to saturated red gamut clamp evidence.
  const redBtn = screen.getByRole("button", {
    name: "Saturated red gamut clamp",
  });
  fireEvent.click(redBtn);
  expect(container.textContent).toContain("ff0000");
  expect(container.textContent).toContain("#ac3f3f");

  // Section ordering: built-in steps -> Fixed Dark Mode -> picker split -> Obsidian -> Customize.
  const headings = [...container.querySelectorAll("h2")].map((h) =>
    h.textContent.trim(),
  );
  const step1 = headings.findIndex((h) =>
    h.startsWith("1. Use built-in dark mode"),
  );
  const step2 = headings.findIndex((h) => h.startsWith("2. Add true black"));
  const obsidian = headings.findIndex((h) =>
    h.includes("Using Excalidraw inside Obsidian?"),
  );
  const customize = headings.findIndex((h) =>
    h.startsWith("Customize Excalidraw further"),
  );
  expect(step1).toBeGreaterThan(-1);
  expect(step2).toBeGreaterThan(step1);
  expect(obsidian).toBeGreaterThan(step2);
  expect(customize).toBeGreaterThan(obsidian);

  // Uses reader's own agent wording and includes direct excalidraw-dark mod and app controls.
  expect(container.textContent).toContain(
    "With Agent-Native, you can use your agent to customize Excalidraw any way you want.",
  );
  expect(container.textContent).toContain("Get this mod");
  expect(container.textContent).toContain("Get Excalidraw with Agent-Native");
  expect(
    container.querySelector('video[poster*="fixed-dark-demo.webp"]'),
  ).toBeTruthy();
});

it("registers the guide in taskPages and links contextually from the Excalidraw review", () => {
  expect(taskGuides).toContain(excalidrawDarkModeGuide);
  const linked = excalidraw.stories?.some(
    (story) =>
      "taskGuide" in story &&
      story.taskGuide?.path === "/apps/guides/excalidraw-dark-mode/",
  );
  expect(linked).toBe(true);
});
