// @vitest-environment happy-dom
import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { openCodeVsClaudeCode } from "../components/store-site/guides/versus/opencode-vs-claude-code";
import { StoreVersus } from "../components/store-site/store-versus";
import { docsI18nCatalog } from "../i18n";
import { versusReport } from "../lib/store-versus.server";
import { SameModelBenchmark } from "./apps.guides.opencode-vs-claude-code";

afterEach(cleanup);

it("grades both agents with verified feedback and development, and keeps no-model timings ungraded", () => {
  const report = versusReport(openCodeVsClaudeCode);
  const opencode = report.apps.find((app) => app.id === "opencode");
  const claude = report.apps.find((app) => app.id === "claude-code");
  if (!opencode) throw new Error("Missing OpenCode app in versusReport");
  if (!claude) throw new Error("Missing Claude Code app in versusReport");
  expect(opencode.review).toBe("/apps/reviews/opencode/");
  expect(claude.review).toBeUndefined();
  expect(opencode.score.features).toBeGreaterThan(80);
  expect(claude.score.features).toBeGreaterThan(80);
  // Old no-model scripted timings stay ungraded as interface overhead.
  expect(opencode.score.performance).toBeNull();
  expect(claude.score.performance).toBeNull();
  // Both apps carry verified feedback counts matching feedback-counts.json and the method copy.
  expect(opencode.score.feedback).toBeGreaterThan(0);
  expect(claude.score.feedback).toBeCloseTo(74.8, 1);
  expect(opencode.score.reports).toBe(58);
  expect(opencode.reports?.sources).toHaveLength(8);
  expect(claude.score.reports).toBe(125);
  expect(claude.reports?.sources).toHaveLength(29);
  expect(report.trials).toHaveLength(1);
});

it("uses absolute resolved paths for related guide icons and existing media assets", () => {
  const publicDir = resolve(import.meta.dirname, "../../public");
  for (const item of openCodeVsClaudeCode.related) {
    expect(item.icon.startsWith("/store-preview/")).toBe(true);
    expect(existsSync(resolve(publicDir, "." + item.icon))).toBe(true);
  }
  const mediaItems = openCodeVsClaudeCode.apps.flatMap((app) =>
    [app.opening, app.interfaceClip, app.text.clip].filter(
      (media) => media !== undefined,
    ),
  );
  for (const media of mediaItems) {
    expect(existsSync(resolve(publicDir, "." + media.src))).toBe(true);
    expect(existsSync(resolve(publicDir, "." + media.poster))).toBe(true);
  }
  const outsideIcons = openCodeVsClaudeCode.apps.flatMap((app) =>
    app.outside ? [app.outside.icon] : [],
  );
  expect(outsideIcons).toHaveLength(1);
  for (const icon of outsideIcons) {
    expect(
      existsSync(resolve(publicDir, "./store-preview/icons/" + icon)),
    ).toBe(true);
  }
});

it("renders paired CLI clips, standard feedback bars, and clean benchmark disclosure", () => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    })),
  );
  const report = versusReport(openCodeVsClaudeCode);
  const { container } = render(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>
        <StoreVersus {...report} afterFeatures={<SameModelBenchmark />} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "OpenCode vs Claude Code: Which Fits Your Workflow?",
  );
  const html = container.innerHTML;
  expect(html).toContain("https://opencode.ai/docs/plugins/");
  expect(html).toContain("https://code.claude.com/docs/en/hooks-guide");
  expect(html).toContain("https://code.claude.com/docs/en/plugins/overview");
  expect(html).toContain("https://opencode.ai/docs/claude-agent/");
  expect(html).toContain("/apps/alternatives/claude-code/");
  expect(html).toContain("/apps/reviews/opencode/");

  // Both apps render the standard segmented FeedbackBar.
  const feedbackBars = container.querySelectorAll(
    '[role="img"][aria-label*="positive"]',
  );
  expect(feedbackBars.length).toBeGreaterThanOrEqual(2);

  // Benchmark table omits ± SE and keeps method details tucked inside a closed disclosure.
  const benchmark = container.querySelector("#same-model-benchmark");
  if (!benchmark) throw new Error("Missing #same-model-benchmark section");
  const tableText = benchmark.querySelector("table")?.textContent ?? "";
  expect(tableText).toContain("60.75%");
  expect(tableText).toContain("58.63%");
  expect(tableText).not.toContain("±");
  expect(tableText).not.toContain("SE");
  const details = benchmark.querySelector("details");
  if (!details) throw new Error("Missing benchmark method disclosure");
  expect(details.open).toBe(false);
  expect(details.textContent).toContain("Vals AI harness benchmark");
  expect(details.textContent).toContain("± 3.26%");
});
