// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { benchmarkRows } from "../../lib/store-report.server";
import { StoreBenchmarks } from "./store-benchmarks";
import { StorePhotoshopBenchmark } from "./store-photoshop-benchmark";

afterEach(cleanup);

function show(page: React.ReactElement) {
  return render(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>{page}</MemoryRouter>
    </AgentNativeI18nProvider>,
  );
}

it("keeps the coding pilot and the file handoffs discoverable separately", () => {
  const view = show(<StoreBenchmarks rows={benchmarkRows()} />);
  expect(
    view
      .getByRole("link", { name: /Open Photoshop benchmark/ })
      .getAttribute("href"),
  ).toBe("/oss-benchmarks/photoshop/");
  fireEvent.click(view.getByRole("button", { name: "Coding tools" }));
  expect(view.getByText(/Can OpenCode and T3 Code recover/)).toBeTruthy();
  expect(view.getByText(/median reload times differed by 42 ms/)).toBeTruthy();
  expect(view.queryByText(/Office files after editing/)).toBeNull();
  fireEvent.click(view.getByRole("button", { name: "Office" }));
  expect(view.getByText(/Office files after editing/)).toBeTruthy();
  expect(view.queryByText(/Can OpenCode and T3 Code recover/)).toBeNull();
});

it("opens the study on the layered photo and keeps the diagnostic and source data accessible", () => {
  const view = show(<StorePhotoshopBenchmark />);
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
});

it("updates the ranking without inventing scores for apps with no weighted evidence", () => {
  const rows = benchmarkRows();
  expect(rows).toHaveLength(14);
  // oracle-change: DBeaver now has 48 eligible Hacker News reports.
  expect(rows.filter((r) => r.feedback !== null)).toHaveLength(5);
  expect(rows.find((r) => r.app === "DBeaver")).toMatchObject({
    reports: 48,
    feedback: 64,
  });
  const view = show(<StoreBenchmarks rows={rows} />);
  const slider = view.getByRole("slider", { name: "User sentiment" });
  fireEvent.change(slider, { target: { value: "100" } });
  const photo = rows.find((r) => r.app === "PhotoCraft");
  if (!photo) throw Error("PhotoCraft missing");
  expect(
    view.container.querySelector("#fit-photocraft")?.textContent,
  ).toContain(String(photo.feedback));
  expect(
    view.container.querySelector("#fit-gridcraft strong")?.textContent,
  ).toBe("—");
  fireEvent.click(view.getByRole("button", { name: "Reset" }));
  expect(
    view.container.querySelector("#fit-gridcraft strong")?.textContent,
  ).not.toBe("—");
  fireEvent.click(
    view.getByRole("button", { name: /PhotoCraft, Adobe Photoshop, Score/ }),
  );
  expect(
    view.getByRole("link", { name: "View benchmarks" }).getAttribute("href"),
  ).toBe("#photoshop-psd");
  expect(
    view.getByRole("link", { name: "How we score apps" }).getAttribute("href"),
  ).toBe("/oss-benchmarks/methodology/");
});

it("opens the linked app’s score breakdown on a direct visit", () => {
  const url = window.location.href;
  try {
    window.history.replaceState(null, "", "#fit-figcraft");
    const view = show(<StoreBenchmarks rows={benchmarkRows()} />);
    expect(
      view.container
        .querySelector("#fit-figcraft")
        ?.getAttribute("aria-expanded"),
    ).toBe("true");
    expect(
      view.getByRole("link", { name: "View benchmarks" }).getAttribute("href"),
    ).toBe("#figma-fidelity");
  } finally {
    window.history.replaceState(null, "", url);
  }
});

it("keeps each editor icon with its results when changing import samples", () => {
  const view = show(<StoreBenchmarks rows={benchmarkRows()} />);
  function icons(selector: string) {
    return Array.from(view.container.querySelectorAll(selector), (image) => [
      image.getAttribute("src"),
      image.getAttribute("alt"),
    ]);
  }
  const designIcons = [
    ["/store-preview/icons/figcraft.png", ""],
    ["/store-preview/icons/openpencil.svg", ""],
  ];
  expect(icons("#figma-fidelity [role=group] + div figcaption img")).toEqual(
    designIcons,
  );
  fireEvent.click(view.getByRole("button", { name: "Shield" }));
  expect(icons("#figma-fidelity [role=group] + div figcaption img")).toEqual(
    designIcons,
  );
  expect(icons("#photoshop-psd [role=group] + div figcaption img")).toEqual([
    ["/store-preview/brands/photoshop.png", ""],
    ["/store-preview/icons/photocraft.png", ""],
  ]);
});
