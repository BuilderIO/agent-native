// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, render, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { ExtensionCatalog } from "./store-extension-catalog";
import { SwitchingAnswer } from "./store-switching";
import { TaskCode, TaskCustomization } from "./task-guide";

function show(ui: ReactElement) {
  return render(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>{ui}</MemoryRouter>
    </AgentNativeI18nProvider>,
  );
}

afterEach(cleanup);

it("themes framed TaskCode windows with semantic brand surfaces", () => {
  const { container } = show(
    <TaskCode name="singleTheme" label="config.ghostty" />,
  );
  const frame = container.querySelector(".task-window");
  expect(frame).toBeTruthy();
  expect(frame?.className).toContain("bg-[var(--b-bg-raised)]");
  expect(frame?.className).not.toContain("bg-[#0d1117]");
  expect(frame?.innerHTML).not.toContain("text-slate-300");
});

it("renders two featured mods above a compact grid in TaskCustomization and keeps picker actions", () => {
  const view = show(
    <TaskCustomization
      title="Customize Excalidraw further"
      src="/store-preview/mods/excalidraw-tidy-diagram"
      width={1280}
      height={800}
      caption="Tidy diagram aligns spacing."
      app="Excalidraw"
      id="excalidraw"
      mods={["excalidraw-paste-table", "excalidraw-tidy-diagram"]}
      prompt="Turn pasted spreadsheet rows into an editable table."
    />,
  );
  const large = view.container.querySelector<HTMLElement>(
    '[data-mods="large"]',
  );
  expect(large).toBeTruthy();
  const featured = large?.querySelectorAll("article") ?? [];
  expect([...featured].map((el) => el.id)).toEqual([
    "mod-excalidraw-paste-table",
    "mod-excalidraw-tidy-diagram",
  ]);
  for (const card of featured) {
    expect(
      within(card as HTMLElement).getByRole("link", { name: "Get this mod" }),
    ).toBeTruthy();
  }
  const rows = view.container.querySelector<HTMLElement>('[data-mods="rows"]');
  expect(rows).toBeTruthy();
  expect(rows?.querySelector("h3")?.textContent).toBe("More mods");
  expect(
    rows?.querySelectorAll('[id^="mod-excalidraw-"]').length,
  ).toBeGreaterThan(0);
  expect(
    view.getByRole("link", { name: "See all mods" }).getAttribute("href"),
  ).toBe("/apps/mods/?app=excalidraw");
  expect(
    view
      .getByRole("link", { name: "Get Excalidraw with Agent-Native" })
      .getAttribute("href"),
  ).toBe("/download/#store=app/excalidraw");
});

it("omits the extra grid in TaskCustomization when an app only has two mods", () => {
  const view = show(
    <TaskCustomization
      title="Customize Audacity further"
      src="/store-preview/mods/audacity-detect-plosives-result.webp"
      alt="Audacity plosives"
      width={1280}
      height={800}
      app="Audacity"
      id="audacity"
      mods={["audacity-detect-plosives", "audacity-tame-sibilance"]}
      prompt="Flag clipped peaks automatically."
    />,
  );
  const featured = view.container.querySelectorAll(
    '[data-mods="large"] article',
  );
  expect([...featured].map((el) => el.id)).toEqual([
    "mod-audacity-detect-plosives",
    "mod-audacity-tame-sibilance",
  ]);
  expect(view.container.querySelector('[data-mods="rows"]')).toBeNull();
  expect(
    view.container.querySelector(
      'a[href="/apps/mods/audacity-detect-plosives/"]',
    ),
  ).toBeTruthy();
  expect(
    view.container.querySelector(
      'a[href="/apps/mods/audacity-tame-sibilance/"]',
    ),
  ).toBeTruthy();
});

it("uses site chevrons without native markers in shared disclosures", () => {
  const switching = show(
    <SwitchingAnswer
      switching={{
        from: "Sample",
        names: ["Opens"],
        heading: "Will files survive?",
        table: {
          rowLabel: "App",
          takeaway: "Most files open.",
          columns: ["Opens"],
          rows: [{ app: "App", cells: ["Yes"] }],
        },
        unlettered: undefined,
        rest: undefined,
        notes: [["Tested on sample files."]],
      }}
    />,
  );
  const switchingSummary =
    switching.container.querySelector("details > summary");
  expect(switchingSummary?.className).toContain("list-none");
  expect(switchingSummary?.querySelector("svg")).toBeTruthy();
  cleanup();

  const catalog = show(<ExtensionCatalog />);
  const catalogSummary = catalog.container.querySelector("details > summary");
  expect(catalogSummary?.className).toContain("list-none");
  expect(catalogSummary?.querySelector("svg")).toBeTruthy();
});
