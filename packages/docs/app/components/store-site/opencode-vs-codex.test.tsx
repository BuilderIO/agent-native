// @vitest-environment happy-dom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { versusReport } from "../../lib/store-versus.server";
import { HarnessBenchmark } from "../../routes/apps.guides.opencode-vs-codex";
import { openCodeVsCodex } from "./guides/versus/opencode-vs-codex";
import { letterGrade } from "./store-grade";
import { StoreVersus } from "./store-versus";

afterEach(cleanup);

function renderOpenCodeVsCodex() {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    })),
  );
  return render(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>
        <StoreVersus
          {...versusReport(openCodeVsCodex)}
          afterPerformance={<HarnessBenchmark />}
        />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  ).container;
}

it("keeps scripted no-model performance ungraded and credits Codex desktop revert as partial", () => {
  const { apps } = versusReport(openCodeVsCodex);
  const openCode = apps.find(({ id }) => id === "opencode");
  const codex = apps.find(({ id }) => id === "codex");
  if (!openCode || !codex) throw new Error("Missing OpenCode or Codex report");

  if (openCode.score.features === null || codex.score.features === null) {
    throw new Error("Missing Features score");
  }
  expect(openCode.score.features).toBeCloseTo((8.5 * 100) / 11, 5);
  expect(letterGrade(openCode.score.features)).toBe("B");
  expect(codex.score.features).toBeCloseTo((10 * 100) / 11, 5);
  expect(letterGrade(codex.score.features)).toBe("A");
  expect(openCode.score.performance).toBeNull();
  expect(codex.score.performance).toBeNull();
  expect(codex.score.feedback).not.toBeNull();
  expect(codex.score.reports).toBe(31);
  expect(codex.score.reasons).toEqual({});
});

it("leads with desktop clips, switches between Desktop and Terminal, and hides benchmark methodology in details", () => {
  const container = renderOpenCodeVsCodex();
  const html = container.innerHTML;
  const text = container.textContent;

  // Hero & symmetric app sections use real desktop MP4 clips + WebP posters
  expect(openCodeVsCodex.apps[0].opening.src).toContain(
    "opencode-desktop-fix.mp4",
  );
  expect(openCodeVsCodex.apps[1].opening.src).toContain(
    "codex-desktop-fix.mp4",
  );
  expect(openCodeVsCodex.apps[0].text.clip?.src).toContain(
    "opencode-desktop-review.mp4",
  );
  expect(openCodeVsCodex.apps[1].text.clip?.src).toContain(
    "codex-desktop-review.mp4",
  );
  expect(html).toContain("opencode-desktop-fix.webp");
  expect(html).toContain("codex-desktop-fix.webp");
  expect(html).toContain("opencode-desktop-review.webp");
  expect(html).toContain("codex-desktop-review.webp");

  // Desktop / Terminal toggle in #workflows preserves paired CLI clips
  const workflows = container.querySelector<HTMLElement>("#workflows");
  if (!workflows) throw new Error("Missing #workflows");
  const desktopTab = within(workflows).getByRole("tab", { name: "Desktop" });
  const terminalTab = within(workflows).getByRole("tab", { name: "Terminal" });
  expect(desktopTab.getAttribute("aria-selected")).toBe("true");
  expect(workflows.innerHTML).toContain("opencode-desktop-models.webp");
  expect(workflows.innerHTML).toContain("codex-desktop-models.webp");
  expect(workflows.innerHTML).not.toContain("opencode-desktop-review.webp");
  expect(workflows.innerHTML).not.toContain("codex-desktop-review.webp");

  fireEvent.click(terminalTab);
  expect(terminalTab.getAttribute("aria-selected")).toBe("true");
  expect(workflows.innerHTML).toContain("opencode-fix.webp");
  expect(workflows.innerHTML).toContain("codex-fix.webp");

  // Benchmarks drop ± SE and tuck methodology into a <details> chevron
  expect(text).not.toContain("±");
  expect(text).not.toContain("standard error");
  const summary = Array.from(
    container.querySelectorAll("details summary"),
  ).find((el) => el.textContent.includes("How Vals AI tested this"));
  expect(summary).toBeDefined();

  // Concise plans in #prices, verified links, shared feedback & customization
  expect(text).toContain("ChatGPT Plus ($20 a month) and Pro");
  expect(text).toContain("Codex also takes ChatGPT Business");
  expect(text).toContain("you can buy credits when you hit a limit");
  expect(text).toContain("Shift+Tab");
  expect(text).toContain("Commit anything you can’t lose");
  expect(text).not.toContain("We haven’t counted what people say about Codex");
  expect(text).not.toContain("We haven’t checked Codex’s recent changes");

  for (const url of [
    "https://marketplace.visualstudio.com/items?itemName=sst-dev.opencode-v2",
    "https://marketplace.visualstudio.com/items?itemName=openai.chatgpt",
    "https://learn.chatgpt.com/docs/app",
    "https://learn.chatgpt.com/docs/sandboxing",
    "https://learn.chatgpt.com/docs/code-review",
    "https://opencode.ai/docs/providers/",
    "https://opencode.ai/docs/permissions/",
  ]) {
    expect(html).toContain(url);
  }

  const customization = container.querySelector<HTMLElement>("#customization");
  if (!customization) throw new Error("Missing #customization");
  expect(
    within(customization)
      .getByRole("link", { name: "Codex plugin docs" })
      .getAttribute("href"),
  ).toBe("https://learn.chatgpt.com/docs/plugins");
});
