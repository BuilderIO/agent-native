// @vitest-environment happy-dom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../../../../i18n";
import { versusReport } from "../../../../lib/store-versus.server";
import { StoreVersus } from "../../store-versus";
import { ghosttyVsIterm2 } from "./ghostty-vs-iterm2";

afterEach(cleanup);

it("grades Ghostty and iTerm2 from matched features, timings, feedback and development", () => {
  const report = versusReport(ghosttyVsIterm2);
  expect(report.apps).toHaveLength(2);
  const [ghostty, iterm2] = report.apps;
  expect(ghostty?.review).toBe("/apps/reviews/ghostty/");
  expect(ghostty?.score.performance).toBe(100);
  expect(ghostty?.score.feedback).toBeGreaterThan(0);
  expect(iterm2?.review).toBeUndefined();
  expect(iterm2?.score.features).toBeGreaterThan(ghostty?.score.features ?? 0);
  expect(iterm2?.score.performance).toBeLessThan(100);
  expect(iterm2?.score.feedback).toBeGreaterThan(0);
  expect(report.trials).toHaveLength(1);
});

it("renders matched interfaces, extension docs, balanced feedback and Ghostty links", () => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    })),
  );
  const { container } = render(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>
        <StoreVersus {...versusReport(ghosttyVsIterm2)} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "Ghostty vs iTerm2",
  );
  const workflows = container.querySelector<HTMLElement>("#workflows");
  expect(workflows).not.toBeNull();
  if (workflows) {
    expect(
      within(workflows)
        .getAllByRole("heading", { level: 3 })
        .map((h) => h.textContent),
    ).toEqual(["Ghostty", "iTerm2"]);
  }
  expect(container.querySelector("#option-ghostty")).not.toBeNull();
  expect(container.querySelector("#option-iterm2")).not.toBeNull();
  expect(container.querySelector("#performance")).not.toBeNull();
  expect(container.querySelector("#development")).not.toBeNull();
  const hrefs = [...container.querySelectorAll("a")].map((a) =>
    a.getAttribute("href"),
  );
  expect(hrefs).toContain("/apps/guides/ghostty-themes/");
  expect(hrefs).toContain("/apps/guides/ghostty-split-panes/");
  expect(hrefs).toContain("/apps/reviews/ghostty/");
});
