// @vitest-environment happy-dom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../../../../i18n";
import { versusReport } from "../../../../lib/store-versus.server";
import { guideScore } from "../../store-file-results";
import { StoreVersus } from "../../store-versus";
import { ghosttyVsIterm2 } from "./ghostty-vs-iterm2";

afterEach(cleanup);

it("grades Ghostty and iTerm2 with ungraded alternate-screen stress timings", () => {
  const report = versusReport(ghosttyVsIterm2);
  expect(report.apps).toHaveLength(2);
  const ghostty = report.apps.at(0);
  const iterm2 = report.apps.at(1);
  if (!ghostty || !iterm2) {
    throw new Error("Expected both Ghostty and iTerm2 reports");
  }
  expect(ghostty.review).toBe("/apps/reviews/ghostty/");
  expect(ghostty.score.performance).toBeNull();
  expect(ghostty.score.feedback).toBeGreaterThan(0);
  expect(iterm2.review).toBeUndefined();
  expect(iterm2.score.features).toBeGreaterThan(ghostty.score.features ?? 0);
  expect(iterm2.score.performance).toBeNull();
  expect(iterm2.score.feedback).toBeGreaterThan(0);
  expect(report.trials).toHaveLength(1);
  // Check recomputed overall grades without Performance
  const ghosttyOverall = guideScore(ghostty.score);
  const iterm2Overall = guideScore(iterm2.score);
  expect(ghosttyOverall.score).toBeGreaterThan(0);
  expect(iterm2Overall.score).toBeGreaterThan(0);
  expect(
    Math.abs((ghosttyOverall.score ?? 0) - (iterm2Overall.score ?? 0)),
  ).toBeLessThan(5);
});

it("renders matched interfaces, Ghostty mods, extension docs, feedback and links with no raw backticks", () => {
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
  if (!workflows) {
    throw new Error("Expected #workflows section");
  }
  expect(
    within(workflows)
      .getAllByRole("heading", { level: 3 })
      .map((h) => h.textContent),
  ).toEqual(["Ghostty", "iTerm2"]);
  expect(container.querySelector("#option-ghostty")).not.toBeNull();
  expect(container.querySelector("#option-iterm2")).not.toBeNull();
  expect(container.querySelector("#performance")).not.toBeNull();
  expect(container.querySelector("#development")).not.toBeNull();
  expect(container.querySelector("#editor-mods")).not.toBeNull();
  const mediaUrls = [
    ...container.querySelectorAll("video, video source, img"),
  ].flatMap((el) => [el.getAttribute("src"), el.getAttribute("poster")]);
  expect(mediaUrls).toContain(
    "/store-preview/guides/ghostty-vs-iterm2/iterm2-profile-switch.webp",
  );
  expect(mediaUrls).toContain(
    "/store-preview/guides/ghostty-vs-iterm2/iterm2-dynamic-profile.webp",
  );
  expect(mediaUrls).toContain(
    "/store-preview/guides/ghostty-vs-iterm2/iterm2-session-recovery.webp",
  );
  expect(container.textContent).not.toContain("`");
  const hrefs = [...container.querySelectorAll("a")].map((a) =>
    a.getAttribute("href"),
  );
  expect(hrefs).toContain("/apps/guides/ghostty-themes/");
  expect(hrefs).toContain("/apps/guides/ghostty-split-panes/");
  expect(hrefs).toContain("https://ghostty.org/docs/features/applescript");
  expect(hrefs).toContain("https://iterm2.com/python-api/");
  expect(hrefs).toContain("https://iterm2.com/documentation-restoration.html");
});
