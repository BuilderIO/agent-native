// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { benchmarkDetail } from "../../lib/store-benchmark-detail.server";
import { benchmarkRows } from "../../lib/store-report.server";
import { StoreBenchmarkDetail } from "./store-benchmark-detail";
import { StoreBenchmarks } from "./store-benchmarks";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function show(page: React.ReactElement) {
  return render(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>{page}</MemoryRouter>
    </AgentNativeI18nProvider>,
  );
}

// oracle-change: Both chart and ranking now link to full studies instead of expanding hash targets.
it.each([390, 1440])(
  "links each bar and row directly to its study at %ipx",
  (width) => {
    vi.stubGlobal("innerWidth", width);
    const view = show(<StoreBenchmarks rows={benchmarkRows()} />);
    expect(
      view
        .getByRole("link", { name: "Test files and scoring criteria" })
        .getAttribute("href"),
    ).toBe("/oss-benchmarks/methodology/#evidence");
    const clicks: boolean[] = [];
    // Observe native navigation after React handlers, then keep jsdom on this page.
    view.container.addEventListener("click", (event) => {
      clicks.push(event.defaultPrevented);
      event.preventDefault();
    });
    for (const [bar, row, href] of [
      [
        /^VS Code \(OSS\) · /,
        /^VS Code \(OSS\), /,
        "/oss-benchmarks/vs-code-oss/",
      ],
      [
        /^PhotoCraft · /,
        /^PhotoCraft, Adobe Photoshop, Score /,
        "/oss-benchmarks/photoshop/",
      ],
      [/^FigCraft · /, /^FigCraft, /, "/oss-benchmarks/figcraft/"],
    ] as const) {
      for (const name of [bar, row]) {
        const link = view.getByRole("link", { name });
        expect(link.getAttribute("href")).toBe(href);
        expect(link.tabIndex).toBe(0);
        link.focus();
        expect(document.activeElement).toBe(link);
        expect(link.hasAttribute("aria-expanded")).toBe(false);
        fireEvent.click(link);
        fireEvent.click(link, { metaKey: true });
        expect(clicks.splice(0)).toEqual([false, false]);
      }
    }
  },
);

// oracle-change: Category filters narrow the chart and rows. The studies have their own pages.
it("filters both rankings and links to the coding comparison and methodology", () => {
  const view = show(<StoreBenchmarks rows={benchmarkRows()} />);
  expect(
    view.getByRole("link", { name: "How we score apps" }).getAttribute("href"),
  ).toBe("/oss-benchmarks/methodology/");
  fireEvent.click(view.getByRole("button", { name: "Coding tools" }));
  expect(
    view
      .getByRole("link", { name: /OpenCode vs\. T3 Code/ })
      .getAttribute("href"),
  ).toBe("/oss-benchmarks/opencode-vs-t3-code/");
  expect(view.getAllByRole("link", { name: /^VS Code \(OSS\)/ })).toHaveLength(
    2,
  );
  expect(view.queryByRole("link", { name: /^GridCraft/ })).toBeNull();
  fireEvent.click(view.getByRole("button", { name: "Office" }));
  expect(view.getAllByRole("link", { name: /^GridCraft/ })).toHaveLength(2);
  expect(view.queryByRole("link", { name: /^VS Code \(OSS\)/ })).toBeNull();
  fireEvent.click(view.getByRole("button", { name: "Creative" }));
  expect(view.getAllByRole("link", { name: /^PhotoCraft/ })).toHaveLength(2);
  expect(view.queryByRole("link", { name: /^GridCraft/ })).toBeNull();
});

it("opens the study on the layered photo and keeps the diagnostic and source data accessible", () => {
  const detail = benchmarkDetail("photocraft");
  if (!detail) throw Error("Missing PhotoCraft page");
  const view = show(<StoreBenchmarkDetail detail={detail} />);
  expect(
    view.container.querySelector("#psd-summit")?.getAttribute("aria-pressed"),
  ).toBe("true");
  expect(
    view.container
      .querySelector("#psd-blend-and-clipping")
      ?.getAttribute("aria-pressed"),
  ).toBe("false");
  expect(
    view.container.querySelector('a[href$="/psd/results.csv"]'),
  ).toBeTruthy();
  expect(view.container.textContent).toContain("blank layer");
  // oracle-change: The full Photoshop study owns the PSD sample captions.
  expect(
    Array.from(
      view.container.querySelectorAll(
        "#file-compatibility [role=group] + div figcaption img",
      ),
      (image) => [image.getAttribute("src"), image.getAttribute("alt")],
    ),
  ).toEqual([
    ["/store-preview/brands/photoshop.png", ""],
    ["/store-preview/icons/photocraft.png", ""],
  ]);
});

it("updates the ranking without inventing scores for apps with no weighted evidence", () => {
  const rows = benchmarkRows();
  // oracle-change: add Brave and OpenCode with repeated matched workloads.
  expect(rows).toHaveLength(16);
  // oracle-change: DBeaver now has 48 eligible Hacker News reports.
  expect(rows.filter((r) => r.feedback !== null)).toHaveLength(7);
  expect(rows.find((r) => r.app === "DBeaver")).toMatchObject({
    reports: 48,
    feedback: 64,
  });
  const view = show(<StoreBenchmarks rows={rows} />);
  const weights = () =>
    view
      .getAllByRole("slider")
      .map((slider) => (slider as HTMLInputElement).valueAsNumber);
  const score = (app: string) =>
    view
      .getByRole("link", { name: new RegExp("^" + app + ", ") })
      .querySelector("strong")?.textContent;
  expect(weights()).toEqual([40, 20, 20, 10, 10]);
  const gridScore = score("GridCraft");
  expect(gridScore).toMatch(/^\d/);
  fireEvent.change(view.getByRole("slider", { name: "User sentiment" }), {
    target: { value: "100" },
  });
  expect(weights()).toEqual([0, 0, 0, 0, 100]);
  const photo = rows.find((r) => r.app === "PhotoCraft");
  if (!photo) throw Error("PhotoCraft missing");
  expect(score("PhotoCraft")).toBe(String(photo.feedback));
  expect(score("GridCraft")).toBe("—");
  fireEvent.change(view.getByRole("slider", { name: "Compatibility" }), {
    target: { value: "100" },
  });
  expect(score("FigCraft")).toBe("81");
  expect(score("Compositor")).toBe("—");
  fireEvent.change(view.getByRole("slider", { name: "Performance" }), {
    target: { value: "100" },
  });
  expect(score("FigCraft")).toBe("—");
  expect(score("Brave")).toBe("96");
  fireEvent.click(view.getByRole("button", { name: "Reset" }));
  expect(weights()).toEqual([40, 20, 20, 10, 10]);
  expect(score("GridCraft")).toBe(gridScore);
});
