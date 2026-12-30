// @vitest-environment happy-dom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../../../../i18n";
import { versusReport } from "../../../../lib/store-versus.server";
import { StoreVersus } from "../../store-versus";
import { zedVsVsCode } from "./zed-vs-vs-code";

afterEach(cleanup);

it("grades Zed and VS Code symmetrically without inherited Compatibility", () => {
  const report = versusReport(zedVsVsCode);
  expect(report.apps).toHaveLength(2);
  const zed = report.apps.at(0);
  const vscode = report.apps.at(1);
  if (!zed || !vscode) {
    throw new Error("Expected both Zed and VS Code reports");
  }
  expect(zed.review).toBe("/apps/reviews/zed/");
  expect(vscode.review).toBeUndefined();
  expect(zed.score.slug).toBe("zed-vs-vs-code");
  expect(vscode.score.slug).toBe("zed-vs-vs-code");
  expect(zed.score.performance).toBe(100);
  expect(vscode.score.performance).toBeLessThan(100);
  expect(zed.score.feedback).toBeGreaterThan(0);
  expect(vscode.score.feedback).toBeGreaterThan(0);
  expect(report.trials).toHaveLength(1);
});

it("renders matched agent clips, shared Zed and VS Code mods, pricing, and clean links", () => {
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
        <StoreVersus {...versusReport(zedVsVsCode)} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "Zed vs VS Code",
  );
  const workflows = container.querySelector<HTMLElement>("#workflows");
  if (!workflows) throw new Error("Expected #workflows section");
  expect(
    within(workflows)
      .getAllByRole("heading", { level: 3 })
      .map((h) => h.textContent),
  ).toEqual(["Zed", "VS Code"]);
  expect(container.querySelector("#option-zed")).not.toBeNull();
  expect(container.querySelector("#option-vscode")).not.toBeNull();
  expect(container.querySelector("#performance")).not.toBeNull();
  expect(container.querySelector("#prices")).not.toBeNull();
  expect(container.querySelector("#development")).not.toBeNull();

  const modsSection = container
    .querySelector("#editor-mods")
    ?.closest("section");
  expect(modsSection).not.toBeNull();
  expect(modsSection?.querySelector('[id^="mod-zed-"]')).not.toBeNull();
  expect(modsSection?.querySelector('[id^="mod-vscode-"]')).not.toBeNull();

  const mediaUrls = [
    ...container.querySelectorAll("video, video source, img"),
  ].flatMap((el) => [el.getAttribute("src"), el.getAttribute("poster")]);
  for (const name of [
    "zed-daily-edit",
    "vscode-daily-edit",
    "zed-agent-edit",
    "vscode-agent-edit",
    "zed-split-diff",
    "vscode-merge-editor",
  ]) {
    expect(mediaUrls).toContain(
      `/store-preview/guides/zed-vs-vs-code/${name}.webp`,
    );
  }
  expect(container.textContent).not.toContain("`");
  expect(container.textContent).not.toContain("\u2014");
});
