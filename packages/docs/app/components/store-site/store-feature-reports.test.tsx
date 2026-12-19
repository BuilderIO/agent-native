// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { fireEvent, render, cleanup } from "@testing-library/react";
import { it, expect, afterEach } from "vitest";
import { groupReport } from "./store-group-report-data";
import { GroupReport } from "./store-group-report";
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
        if (!url) expect(row.values[i]).toBe("Unverified");
        else expect(new URL(url).protocol).toBe("https:");
      });
    }
    const view = render(<GroupReport guide={guide} report={report} />);
    const picker = view.getByRole("combobox");
    fireEvent.change(picker, { target: { value: "2" } });
    expect(
      view.getByRole("columnheader", { name: report.apps[2] }).className,
    ).not.toContain("hidden");
    fireEvent.click(view.getByText("See the full report"));
    expect(view.getByText(report.rows[0]!.note)).toBeTruthy();
    fireEvent.click(view.getByText("Show summary"));
    expect(view.queryByText(report.rows[0]!.note)).toBeNull();
  },
);
it.each(["figma", "photoshop"])(
  "opens every %s note and collapses one without losing the others",
  (slug) => {
    const view = render(<FeatureReport slug={slug} />);
    fireEvent.click(view.getByText("See the full report"));
    const buttons = view.container.querySelectorAll(
      "tbody button[aria-expanded=true]",
    );
    expect(buttons.length).toBeGreaterThan(5);
    fireEvent.click(buttons[0]!);
    expect(
      view.container.querySelectorAll("tbody button[aria-expanded=true]"),
    ).toHaveLength(buttons.length - 1);
  },
);
it("shows the median of successful SVG exports after the warmup", () => {
  const { runs } = JSON.parse(
    readFileSync("public/store-preview/samples/diagram-export.json", "utf8"),
  ) as {
    runs: {
      tool: string;
      ms: number;
      valid: boolean;
      labels: number;
      warmup: boolean;
    }[];
  };
  const view = render(<DiagramTiming />);
  for (const app of ["Mermaid", "Excalidraw"]) {
    const times = runs
      .filter((x) => !x.warmup && x.tool === app)
      .map((x) => {
        expect(x.valid).toBe(true);
        expect(x.labels).toBe(127);
        return x.ms;
      })
      .sort((a, b) => a - b);
    expect(times).toHaveLength(11);
    expect(view.getByText(Math.round(times[5]!) + " ms")).toBeTruthy();
  }
});
