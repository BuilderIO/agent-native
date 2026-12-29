// @vitest-environment happy-dom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, render, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { versusReport } from "../../lib/store-versus.server";
import { openCodeVsPi } from "./guides/versus/opencode-vs-pi";
import { letterGrade } from "./store-grade";
import { StoreVersus } from "./store-versus";

afterEach(cleanup);

function renderOpenCodeVsPi() {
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
        <StoreVersus {...versusReport(openCodeVsPi)} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  ).container;
}

it("credits Pi extensions as partial support and recomputes features grades from the rubric", () => {
  const { apps } = versusReport(openCodeVsPi);
  const openCode = apps.find(({ id }) => id === "opencode");
  const pi = apps.find(({ id }) => id === "pi");
  if (!openCode || !pi) throw new Error("Missing OpenCode or Pi report");
  if (openCode.score.features === null || pi.score.features === null) {
    throw new Error("Missing Features score");
  }
  expect(openCode.score.features).toBe(100);
  expect(letterGrade(openCode.score.features)).toBe("A");
  expect(pi.score.supported).toBe(5);
  expect(pi.score.partial).toBe(4);
  expect(pi.score.missing).toBe(0);
  expect(pi.score.features).toBeCloseTo((7 * 100) / 9, 5);
  expect(letterGrade(pi.score.features)).toBe("B");
});

it("highlights the central choice in the lead and clarifies CLI plus OpenCode desktop", () => {
  const container = renderOpenCodeVsPi();
  const header = container.querySelector("header");
  if (!header) throw new Error("Missing header");
  const strongs = [...header.querySelectorAll("p strong")].map(
    (el) => el.textContent,
  );
  expect(strongs).toEqual([
    "OpenCode gives you a ready-made workflow",
    "Pi starts small and lets you build your own",
  ]);
  expect(header.textContent).toContain("terminal CLI");
  expect(header.textContent).toContain("desktop app");
});

it("links exact extension and plugin docs in customization, stories and partial feature rows", () => {
  const container = renderOpenCodeVsPi();
  const customization = container.querySelector<HTMLElement>("#customization");
  if (!customization) throw new Error("Missing #customization");
  expect(
    within(customization)
      .getByRole("link", { name: "Pi extension docs" })
      .getAttribute("href"),
  ).toBe("https://docs.earendil.com/pi/latest/extensions");
  expect(
    within(customization)
      .getByRole("link", { name: "OpenCode plugin docs" })
      .getAttribute("href"),
  ).toBe("https://opencode.ai/docs/plugins/");

  const story = container.querySelector<HTMLElement>("#extensions");
  if (!story) throw new Error("Missing #extensions");
  expect(
    within(story)
      .getByRole("link", { name: "TypeScript extension" })
      .getAttribute("href"),
  ).toBe("https://docs.earendil.com/pi/latest/extensions");
  expect(
    within(story)
      .getByRole("link", { name: "OpenCode plugins" })
      .getAttribute("href"),
  ).toBe("https://opencode.ai/docs/plugins/");

  const html = container.innerHTML;
  for (const url of [
    "https://github.com/earendil-works/pi-review-loop",
    "https://github.com/earendil-works/pi/tree/main/packages/coding-agent/examples/extensions/plan-mode",
    "https://github.com/earendil-works/pi/tree/main/packages/coding-agent/examples/extensions/subagent",
    "https://github.com/earendil-works/pi/blob/main/packages/coding-agent/examples/extensions/git-checkpoint.ts",
  ]) {
    expect(html).toContain(url);
  }
});
