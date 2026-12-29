// @vitest-environment happy-dom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, render, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { versusReport } from "../../lib/store-versus.server";
import { openCodeVsCodex } from "./guides/versus/opencode-vs-codex";
import { OpenCodeCodexPlans } from "./opencode-codex-plans";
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
          afterFeatures={<OpenCodeCodexPlans />}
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
  expect(openCode.score.features).toBeCloseTo((9 * 100) / 11, 5);
  expect(letterGrade(openCode.score.features)).toBe("B");
  expect(codex.score.features).toBeCloseTo((10 * 100) / 11, 5);
  expect(letterGrade(codex.score.features)).toBe("A");
  expect(openCode.score.performance).toBeNull();
  expect(codex.score.performance).toBeNull();
  expect(codex.score.feedback).not.toBeNull();
  expect(codex.score.reports).toBe(31);
  expect(codex.score.reasons).toEqual({});
});

it("highlights ChatGPT sign-in parity, Shift+Tab Plan mode, desktop revert and verified links", () => {
  const container = renderOpenCodeVsCodex();
  const text = container.textContent;
  expect(text).toContain(
    "ChatGPT Plus and Pro work in both OpenCode and Codex",
  );
  expect(text).toContain("ChatGPT desktop app");
  expect(text).toContain("Shift+Tab");
  expect(text).toContain("Revert all, file or hunk");
  expect(text).toContain("ChatGPT credits");
  expect(text).toContain("subject to workspace policy");
  expect(text).not.toContain("We haven’t counted what people say about Codex");
  expect(text).not.toContain("We haven’t checked Codex’s recent changes");

  const html = container.innerHTML;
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
