// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { fireEvent, render, cleanup } from "@testing-library/react";
import { it, expect, afterEach } from "vitest";
import { groupReport } from "./store-group-report-data";

import { alternatives } from "./store-alternatives-data";
import { FeatureReport } from "./store-photo-report";
import { DiagramTiming } from "./store-diagram-timing";

afterEach(cleanup);
it.each(["vs-code", "miro"])(
  "keeps the %s comparison aligned with its sources",
  (slug) => {
    const report = groupReport(slug)!;
    const guide = alternatives.find((x) => x.slug === slug)!;
    expect(report.apps.slice(1).sort()).toEqual(
      guide.apps.map((x) => x.name).sort(),
    );
    for (const row of report.rows) {
      expect(row.values).toHaveLength(report.apps.length);
      expect(row.sources).toHaveLength(report.apps.length);
      row.sources.forEach((url, i) => {
        if (!url) expect(row.values[i]).toBe("unknown");
        else
          expect(new URL(url, "https://www.agent-native.com").protocol).toBe(
            "https:",
          );
      });
    }
    const view = render(<FeatureReport slug={slug} guide={guide} />);
    expect(view.queryByRole("combobox")).toBeNull();
    for (const name of report.apps)
      expect(view.getByRole("columnheader", { name })).toBeTruthy();
    if (slug === "miro")
      expect(
        view.getByRole("link", { name: /Tidy diagram/ }).getAttribute("href"),
      ).toBe("/apps/mods/excalidraw-tidy-diagram/");
    expect(view.getByRole("region").className).toContain("overflow-x-auto");
    const row = view.getByText(report.rows[0]!.note).closest("tr")!;
    expect(row.hidden).toBe(true);
    fireEvent.click(view.getByText("See the full report"));
    expect(row.hidden).toBe(false);
    fireEvent.click(view.getByText("Show summary"));
    expect(row.hidden).toBe(true);
  },
);
it.each(["figma", "photoshop"])(
  "opens every %s note and collapses one without losing the others",
  (slug) => {
    const view = render(<FeatureReport slug={slug} />);
    fireEvent.click(view.getByText("See the full report"));
    const buttons = view.container.querySelectorAll(
      "tbody th button[aria-expanded=true]",
    );
    expect(buttons.length).toBeGreaterThan(5);
    fireEvent.click(buttons[0]!);
    expect(
      view.container.querySelectorAll("tbody th button[aria-expanded=true]"),
    ).toHaveLength(buttons.length - 1);
  },
);
it("shows the median of successful SVG exports after the warmup", () => {
  const { tests } = JSON.parse(
    readFileSync("public/store-preview/samples/diagram-export.json", "utf8"),
  ) as {
    tests: {
      count: number;
      edit: boolean;
      runs: {
        tool: string;
        warmup: boolean;
        valid: boolean;
        labels: number;
        colored?: number;
        ms: number;
      }[];
    }[];
  };
  const view = render(<DiagramTiming />);
  expect(tests).toHaveLength(5);
  for (const test of tests)
    for (const app of ["Mermaid", "Excalidraw"]) {
      const times = test.runs
        .filter((x) => !x.warmup && x.tool === app)
        .map((x) => {
          expect(x.valid).toBe(true);
          expect(x.labels).toBe(test.count);
          if (test.edit) expect(x.colored).toBe(test.count);
          return x.ms;
        })
        .sort((a, b) => a - b);
      expect(times).toHaveLength(12);
      expect(
        view.getByText(((times[5]! + times[6]!) / 2).toFixed(1) + " ms"),
      ).toBeTruthy();
    }
});
