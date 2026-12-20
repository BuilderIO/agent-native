// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it } from "vitest";

import { docsI18nCatalog } from "../../i18n";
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
  const view = show(<StoreBenchmarks />);
  expect(
    view
      .getByRole("link", { name: /Open Photoshop benchmark/ })
      .getAttribute("href"),
  ).toBe("/oss-benchmarks/photoshop/");
  fireEvent.click(view.getByRole("button", { name: "Coding tools" }));
  expect(view.getByText(/OpenCode and T3 Code startup/)).toBeTruthy();
  expect(view.getByText(/median reload times differed by 42 ms/)).toBeTruthy();
  expect(view.queryByText(/Office files after editing/)).toBeNull();
  fireEvent.click(view.getByRole("button", { name: "Office" }));
  expect(view.getByText(/Office files after editing/)).toBeTruthy();
  expect(view.queryByText(/OpenCode and T3 Code startup/)).toBeNull();
});

it("opens the study on the visible discrepancy and exposes the source data", () => {
  const view = show(<StorePhotoshopBenchmark />);
  expect(
    view.container
      .querySelector("#psd-blend-and-clipping")
      ?.getAttribute("aria-pressed"),
  ).toBe("true");
  expect(
    view.container.querySelector('a[href$="/psd/results.csv"]'),
  ).toBeTruthy();
  expect(view.container.textContent).toContain("blank layer");
});
