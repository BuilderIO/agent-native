// @vitest-environment happy-dom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, render, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { versusReport } from "../../lib/store-versus.server";
import { openCodeVsCodex } from "./guides/versus/opencode-vs-codex";
import { OpenCodeCodexPlans } from "./opencode-codex-plans";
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

it("scores both OpenCode and Codex with verified feedback, development and feature grades", () => {
  const { apps } = versusReport(openCodeVsCodex);
  const openCode = apps.find(({ id }) => id === "opencode");
  const codex = apps.find(({ id }) => id === "codex");
  if (!openCode || !codex) throw new Error("Missing OpenCode or Codex report");

  expect(openCode.score.features).not.toBeNull();
  expect(codex.score.features).not.toBeNull();
  expect(openCode.score.performance).not.toBeNull();
  expect(codex.score.performance).not.toBeNull();
  expect(codex.score.feedback).not.toBeNull();
  expect(codex.score.reports).toBe(31);
  expect(codex.score.reasons).toEqual({});
});

it("highlights ChatGPT sign-in parity, Plan mode on both sides and verified official links", () => {
  const container = renderOpenCodeVsCodex();
  const text = container.textContent ?? "";
  expect(text).toContain("ChatGPT Plus and Pro work in both OpenCode and Codex");
  expect(text).toContain("ChatGPT desktop app");
  expect(text).toContain("/plan");
  expect(text).not.toContain("We haven’t counted what people say about Codex");
  expect(text).not.toContain("We haven’t checked Codex’s recent changes");

  const html = container.innerHTML;
  for (const url of [
    "https://marketplace.visualstudio.com/items?itemName=sst-dev.opencode-v2",
    "https://marketplace.visualstudio.com/items?itemName=openai.chatgpt",
    "https://learn.chatgpt.com/docs/app",
    "https://learn.chatgpt.com/docs/sandboxing",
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
