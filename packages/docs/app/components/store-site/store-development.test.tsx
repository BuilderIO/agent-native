// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import projects from "../../../scripts/store-evidence/activity/repos.json";
import {
  activityPeriod,
  development,
  developmentMarkdown,
  months,
  newSince,
  releaseScore,
  releaseSummary,
} from "./store-development";
import { Development } from "./store-development-chart";

afterEach(cleanup);

function required(name: string) {
  const item = development(name);
  if (!item) throw new Error("No development record for " + name);
  return item;
}

// oracle-change: Development grades now count months with a public release instead of weeks with commits.
// oracle-change: Unknown months may not change the letter. Short records still need proof of updates.
it("grades fully checked months, and short records only with proof of updates", () => {
  expect(releaseScore({ counted: 12, released: 9 })).toBe(75);
  expect(releaseScore({ counted: 5, released: 5 })).toBeNull();
  const short = { first: "2026-08-02", counted: 3, released: 3 };
  const updates = ["2026-08-04", "2026-08-18"];
  expect(releaseScore({ ...short, updates })).toBe(100);
  expect(releaseScore({ ...short, released: 1, updates })).toBeCloseTo(33.3, 1);
  expect(
    releaseScore({ ...short, released: 2, unknown: 1, updates }),
  ).toBeNull();
  // One update, two updates 13 days apart, or the first release itself prove too little.
  expect(releaseScore({ ...short, updates: ["2026-08-04"] })).toBeNull();
  expect(
    releaseScore({ ...short, updates: ["2026-08-04", "2026-08-17"] }),
  ).toBeNull();
  expect(
    releaseScore({ ...short, updates: ["2026-08-02", "2026-08-18"] }),
  ).toBeNull();
  // No full month, no division by zero.
  expect(
    releaseScore({ ...short, counted: 0, released: 0, updates }),
  ).toBeNull();
  expect(releaseScore({ counted: 6, released: 6 })).toBe(100);
  expect(releaseScore({ counted: 12, released: 0 })).toBe(0);
  expect(releaseScore({ counted: 0, released: 0 })).toBeNull();
  // oracle-change: Both ends of the possible range earn A.
  expect(releaseScore({ counted: 12, released: 11, unknown: 1 })).toBeCloseTo(
    91.67,
    2,
  );
  expect(releaseScore({ counted: 12, released: 7, unknown: 1 })).toBeCloseTo(
    58.33,
    2,
  );
  expect(releaseScore({ counted: 12, released: 10, unknown: 2 })).toBeNull();
  expect(releaseScore({ counted: 12, released: 9, unknown: 3 })).toBeNull();
});

it("shows the verified minimum when missing months could change the letter", () => {
  expect(required("Miro").score).toBeCloseTo(91.67, 2);
  expect(releaseSummary(required("Miro"))).toContain(
    "At least 11 of the last 12 months",
  );
  // oracle-change: Manus now has eleven confirmed months and one unknown, like Miro.
  expect(required("Manus").score).toBeCloseTo(91.67, 2);
  // oracle-change: Graphviz Online is open source with a stable change in March, so two active months now read B.
  expect(required("Graphviz Online").score).toBe(75);
  expect(required("Gemini").score).toBe(100);
  // oracle-change: The editor deployed to GitHub Pages in January through November.
  expect(required("Mermaid Live Editor").score).toBeCloseTo((100 * 11) / 12, 2);
  // oracle-change: Production deployments confirm the three previously unknown Studio months.
  expect(required("openDAW").score).toBe(100);
});

it("uses a dated update for supported commercial products without changing the month counts", () => {
  for (const name of [
    "Google Photos",
    "Lucidchart",
    "Granola",
    "Wispr Flow",
    "Pixelmator Pro",
    "TinyPNG",
    "Apple Notes",
    "Finder",
    "tldraw",
    "Midjourney",
    "AutoCAD",
    "Skydive",
    "Ableton Live",
    "Final Cut Pro",
    "Notion",
    "Pitch",
    "Typora",
    "dbdiagram.io",
    "OmniGraffle",
    "Loom",
    "SOLIDWORKS",
    "Sibelius",
    "Google Docs",
    "Google Sheets",
    "Gmail",
    "Google Slides",
    "Google Calendar",
    "Adobe After Effects",
    "Adobe Audition",
    "Premiere Pro",
    "Adobe Illustrator",
    "Adobe InDesign",
    "Adobe Lightroom",
    "Substance 3D Designer",
  ]) {
    const item = required(name);
    expect(item.score).toBe(100);
    expect(item.status).toBeUndefined();
    expect(item.releases?.source).toMatch(/^https:/);
    expect(releaseSummary(item)).toContain(
      name === "Skydive"
        ? "a mode of ChatGPT for Mac"
        : "Established commercial product, still updated regularly.",
    );
  }
  expect(required("Sibelius").releases).toMatchObject({
    released: 8,
    unknown: 4,
  });
  const record = {
    counted: 12,
    released: 4,
    source: "https://example.org",
    commercialRelease: "2026-09-27",
  };
  expect(releaseScore(record)).toBe(100);
  // oracle-change: An established product with continued support can have an annual release.
  expect(releaseScore({ ...record, commercialRelease: "2026-03-25" })).toBe(
    100,
  );
  expect(releaseSummary(required("AutoCAD"))).toContain("March 25, 2026");
  expect(releaseSummary(required("TinyPNG"))).toContain("WordPress plugin");
  expect(releaseSummary(required("Finder"))).toContain("part of macOS");
  expect(required("Midjourney").releases?.unknown).toBe(9);
  expect(releaseScore({ ...record, discontinued: true })).toBeCloseTo(33.33, 2);
  expect(releaseScore({ ...record, source: "" })).toBeCloseTo(33.33, 2);
});

it("grades originals and alternatives by the same rule, under either name", () => {
  expect(required("Adobe Photoshop")).toEqual(required("Photoshop"));
  // oracle-change: Adobe dates its December 2025 and March 2026 releases, so only September has none and Photoshop has a grade.
  expect(required("Photoshop").score).toBeCloseTo(91.7, 1);
  // oracle-change: The dated stable Mac versions cover all twelve months.
  for (const name of [
    "Adobe Acrobat",
    "Microsoft Excel",
    "Microsoft Word",
    "Microsoft PowerPoint",
    "Microsoft OneNote",
    "Microsoft Outlook",
  ])
    expect(required(name).score).toBe(100);
  expect(required("Adobe InDesign").releases?.released).toBe(10);
  expect(required("Adobe Illustrator").releases?.released).toBe(9);
  // oracle-change: Only dated app releases count, and one rule applies to every maker.
  expect(required("SVG-Edit").score).toBe(0);
  // oracle-change: Eleven public deployments and November’s 1.9.0 release cover the whole year.
  expect(required("drawDB").score).toBe(100);
  // oracle-change: Helio is open source with a stable release in the past year, so it gets at least a B.
  expect(required("Helio").score).toBe(75);
  // oracle-change: Dated stable versions cover CapCut in all twelve months.
  expect(required("CapCut").score).toBe(100);
  // oracle-change: Sibelius has a verified commercial update in November.
  expect(required("Sibelius").releases?.commercialRelease).toBe("2026-11-19");
  // oracle-change: Arc shipped in all twelve months before it shut down.
  expect(required("Arc").score).toBe(100);
  // oracle-change: Cursor also has dated stable versions in all twelve months.
  expect(required("Cursor").score).toBe(100);
  // oracle-change: Successful production deployments show changes to the editor in all twelve months.
  expect(required("Excalidraw").score).toBe(100);
  expect(releaseSummary(required("Excalidraw"))).toBe(
    "a public release in each of the last 12 months",
  );
  // oracle-change: A newer app with proof of updates has a grade, and its summary says how short the record is.
  expect(releaseSummary(required("GridCraft"))).toBe(
    "public releases in 1 of 1 full month, November 2026",
  );
  expect(releaseSummary(required("MaterialCraft"))).toBe("New");
  expect(releaseSummary(required("OpenPencil"))).toBe(
    "public releases in 7 of its 9 full months, March to November 2026",
  );
  // oracle-change: Three full months with proof of updates earn a grade now.
  expect(releaseSummary(required("GenOffice Sheets"))).toBe(
    "public releases in 3 of 3 full months, September to November 2026",
  );
  expect(releaseSummary(required("LibreOffice Calc"))).toBe(
    "public releases in 11 of the last 12 months",
  );
  expect(releaseSummary(required("Photoshop"))).toBe(
    "public releases in 11 of the last 12 months. Adobe calls 27.11 its September release, but it came out on October 5.",
  );
  // oracle-change: Notion’s December update qualifies without changing the historical count.
  expect(required("Notion").releases?.released).toBe(10);
});

it("says when an app with a short record came out", () => {
  // oracle-change: The line gives the full date and says how short the record is.
  expect(newSince(required("GridCraft"))).toBe(
    "First released on October 8, 2026. It had a public update in its only full month so far.",
  );
  expect(newSince(required("Compositor"))).toBe(
    "First released on September 16, 2026. It had public updates in both of its full months so far.",
  );
  expect(newSince(required("GenOffice Sheets"))).toBe(
    "First released on August 2, 2026. It had public updates in all 3 of its full months so far.",
  );
  expect(newSince(required("MaterialCraft"))).toBe(
    "First released on November 3, 2026. It has no full month on record yet.",
  );
  expect(newSince(required("Open Slide"))).toBeUndefined();
  expect(newSince(required("Univer Sheets"))).toBeUndefined();
  expect(newSince(required("Adobe Illustrator"))).toBeUndefined();
});

it("has six months of activity for every listed repository", () => {
  expect(months).toHaveLength(6);
  for (const { name } of projects)
    for (const count of required(name).changes?.commits ?? [])
      expect(Number.isSafeInteger(count) && count >= 0).toBe(true);
});

it("starts each chart in the month the project began and keeps later zeros", () => {
  const labels = (name: string) => required(name).changes?.labels;
  expect(labels("GridCraft")).toEqual(["Oct", "Nov"]);
  // Its repository dates from 2018, so a quiet month counts.
  expect(required("Lapce").changes?.commits).toEqual([0, 0, 0, 17, 0, 7]);
  // Its repository was made on the last day of July, before it had any code.
  expect(labels("GenOffice Sheets")?.[0]).toBe("Aug");
  const { changes } = required("MaterialCraft");
  expect(changes?.period).toBe("November 2026");
  const view = render(<Development names={["MaterialCraft"]} />);
  // oracle-change: One month is no line, so its number is written out instead.
  expect(view.queryByRole("img")).toBeNull();
  expect(view.getByText(/changes in November 2026/).textContent).toBe(
    changes?.commits[0]?.toLocaleString("en-US") + " changes in November 2026",
  );
  expect(view.queryByText(/per month|same scale/)).toBeNull();
  view.rerender(<Development names={["MaterialCraft", "GridCraft"]} />);
  expect(view.getAllByRole("img")).toHaveLength(1);
  expect(view.getByText("Monthly changes to public code.")).toBeTruthy();
  view.rerender(
    <Development names={["MaterialCraft", "GridCraft", "Univer Sheets"]} />,
  );
  expect(view.getByText(/All line charts use the same scale/)).toBeTruthy();
});

it("names only the months a lone project has, and the shared months for several", () => {
  const lone = "October to November 2026";
  const names = ["Microsoft Excel", "GridCraft"];
  const view = render(<Development names={names} />);
  expect(
    view.getByText(`Changes to its public code per month, ${lone}.`),
  ).toBeTruthy();
  expect(view.queryByText("Since October")).toBeNull();
  // A chart of its own fills the width.
  const points = () =>
    view
      .getAllByRole("img")
      .at(0)
      ?.querySelector("polyline")
      ?.getAttribute("points");
  expect(points()).toMatch(/^2\.0,.* 198\.0,/);
  expect(developmentMarkdown(names)).toContain(
    `Changes to public code per month, ${lone}:`,
  );

  const several = [...names, "Univer Sheets"];
  view.rerender(<Development names={several} />);
  expect(
    view.getByText(
      `Changes to each project’s public code per month, ${activityPeriod}, all on the same scale.`,
    ),
  ).toBeTruthy();
  expect(view.getByText("Since October")).toBeTruthy();
  expect(points()).not.toMatch(/^2\.0,/);
  expect(developmentMarkdown(several)).toContain(
    `Changes to public code per month, ${activityPeriod}:`,
  );
  expect(activityPeriod).toBe("June to November 2026");
});

it("shows a grade beside an app that has no chart", () => {
  const view = render(<Development names={["FigCraft", "Figma"]} />);
  const figma = view.getByRole("link", { name: "Figma" }).closest("li");
  expect(figma?.textContent).toBe(
    "Figma A100: a public release in each of the last 12 months",
  );
});

it("draws public projects on one scale and leaves out private code", () => {
  const names = ["Microsoft Excel", "GridCraft", "Univer Sheets"];
  const view = render(<Development names={names} />);
  const charts = view.getAllByRole("img");
  expect(charts.map((chart) => chart.getAttribute("aria-label"))).toEqual([
    expect.stringMatching(
      /^Changes to GridCraft’s .* October to November 2026: Oct [\d,]+, Nov [\d,]+$/,
    ),
    expect.stringMatching(/^Changes to Univer Sheets’s .*Nov \d+$/),
  ]);
  const top = (chart: HTMLElement) =>
    Math.min(
      ...(chart.querySelector("polyline")?.getAttribute("points") ?? "")
        .split(" ")
        .map((point) => Number(point.split(",")[1])),
    );
  const [gridcraft, univer] = charts.map(top);
  expect(gridcraft).toBe(2);
  expect(univer).toBeGreaterThan(40);
  expect(view.getByText(/all on the same scale/)).toBeTruthy();
  // oracle-change: Excel now links to its dated stable versions.
  expect(
    view.getByRole("link", { name: "Microsoft Excel" }).getAttribute("href"),
  ).toBe(
    "https://github.com/Homebrew/homebrew-cask/commits/main/Casks/m/microsoft-excel.rb",
  );
});

it("shows the evidence straight away when there is nothing to chart", () => {
  const view = render(<Development names={["Microsoft Excel"]} />);
  expect(view.queryByRole("img")).toBeNull();
  // oracle-change: The releases stand on their own now, and the grading rule stays closed.
  expect(view.getByRole("group").hasAttribute("open")).toBe(false);
  expect(
    view.getByRole("link", { name: "Microsoft Excel" }).closest("details"),
  ).toBeNull();
  expect(render(<Development names={["Unknown"]} />).container.innerHTML).toBe(
    "",
  );
});

it("gives the reason for a missing grade in place of the status, on the page and in Markdown", () => {
  // oracle-change: MaterialCraft has no full month of releases yet.
  const name = "MaterialCraft";
  const reason =
    "MaterialCraft first came out in November 2026, so it has no full month of releases to check yet.";
  const reasons = new Map([[name, reason]]);
  expect(development(name)?.score).toBeNull();
  const view = render(<Development names={[name]} reasons={reasons} />);
  const line = view.getByText(new RegExp(reason));
  expect(line.closest("details")).toBeNull();
  const markdown = developmentMarkdown([name], reasons).join("\n");
  expect(markdown).toContain(reason);
  for (const text of [line.textContent, markdown])
    expect(text).not.toContain("Couldn’t check");
});

it("puts the grades and the charts in Markdown", () => {
  // oracle-change: Brave and Excel both have a complete year of releases.
  const text = developmentMarkdown([
    "Brave",
    "Microsoft Excel",
    "GridCraft",
  ]).join("\n");
  expect(text).toContain(
    "A (100) · a public release in each of the last 12 months",
  );
  expect(text).toContain(
    "[Microsoft Excel](https://github.com/Homebrew/homebrew-cask/commits/main/Casks/m/microsoft-excel.rb) · A (100) · a public release in each of the last 12 months",
  );
  // oracle-change: GridCraft has a grade now, with its first release and its short record beside it.
  expect(text).toContain(
    "A (100) · public releases in 1 of 1 full month, November 2026 · First released on October 8, 2026. It had a public update in its only full month so far.",
  );
  expect(text).toMatch(
    /\[GridCraft\]\(https:\/\/github\.com\S+\): Oct [\d,]+, Nov/,
  );
});

it("shows no letter for a shut-down app’s releases", () => {
  const view = render(<Development names={["Arc"]} />);
  expect(view.container.textContent).toContain(
    "It shut down on December 22, 2026.",
  );
  expect(view.container.textContent).not.toMatch(/A\s*100/);
  expect(developmentMarkdown(["Arc"]).join("\n")).toContain(
    "No longer available",
  );
  expect(developmentMarkdown(["Arc"]).join("\n")).not.toContain("A (100)");
});
