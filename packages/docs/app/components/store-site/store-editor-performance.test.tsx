// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { fireEvent, render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { buildAlternativesPages } from "../../lib/alternatives-pages.server";
import { storeFieldwork } from "../../lib/store-fieldwork.server";
import { buildReviewPages } from "../../lib/store-review.server";
import {
  abletonLivePerformance,
  abletonLiveTrial,
} from "./guides/ableton-live-performance";
import { cloudPerformance, cloudTrial } from "./guides/amplitude-cloud";
import { finalCutProPerformance } from "./guides/final-cut-pro-performance";
import {
  onenoteOpenTrial,
  onenotePerformance,
  onenoteTrial,
} from "./guides/onenote-performance";
import { photoshopPerformance } from "./guides/photoshop-performance";
import {
  solidworksPerformance,
  solidworksTrial,
} from "./guides/solidworks-performance";
import {
  genOfficeDocsTrial,
  wordPerformance,
  wordTrial,
} from "./guides/word-performance";
import { EditorLabel } from "./store-editor-label";
import { EditorPerformance } from "./store-editor-performance";
import { TimingChart, timingColors } from "./store-editor-timing";
import { guideScore } from "./store-file-results";
import { taskTimes } from "./store-performance-reading";

it("keeps the cloud test setup in How we timed it", () => {
  const view = render(
    <MemoryRouter>
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <EditorPerformance
          trial={cloudTrial}
          extras={[]}
          slug="posthog"
          text={cloudPerformance}
          summary={cloudPerformance.summary}
        />
      </AgentNativeI18nProvider>
    </MemoryRouter>,
  );
  const how = view.getByText("How we timed it").closest("details");
  expect(how).not.toBeNull();
  expect(view.getByText(/We opened saved/).closest("details")).toBe(how);
  expect(view.getByText(/PostHog Cloud opened/).closest("details")).toBeNull();
  view.unmount();
});

it("shows the NoteCraft paste result once alongside the AFFiNE result", () => {
  const view = render(
    <MemoryRouter>
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <EditorPerformance
          trial={onenoteTrial}
          extras={[onenoteOpenTrial]}
          slug="notecraft"
          text={onenotePerformance}
          summary={onenotePerformance.summary}
        />
      </AgentNativeI18nProvider>
    </MemoryRouter>,
  );
  expect(view.getAllByText(/NoteCraft pasted/)).toHaveLength(1);
  // oracle-change: The older open-and-export test is times only, so its summary no longer shows.
  expect(view.queryByText(/NoteCraft opened/)).toBeNull();
  view.unmount();
});

it("shows Word document sizes as secondary text and keeps setup in expanded timings", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <EditorPerformance
          trial={wordTrial}
          extras={[genOfficeDocsTrial]}
          slug="word"
          text={wordPerformance}
          summary={wordPerformance.summary}
        />
      </AgentNativeI18nProvider>
    </MemoryRouter>,
  );
  // oracle-change: Keep workload sizes visible but reserve setup details for expanded timings.
  // oracle-change: How it was timed is its own section under all the timings.
  const [chart = "", ...rest] = html.split("</summary>");
  const [timings = "", how = "", below = ""] = rest
    .join("</summary>")
    .split("</details>");
  const expanded = timings + how;
  expect(chart).toContain("Open an illustrated document");
  for (const size of [
    "836,000 words · 49 images",
    // oracle-change: All three jobs now use the same 836,000-word document.
    "836,000 words",
  ])
    expect(chart).toContain(`text-[var(--b-text-secondary)]">${size}</span>`);
  // oracle-change: The older long-document test is times only, so no second grade shows beside the summary.
  expect(chart).not.toContain("earned a D");
  expect(expanded).toContain("Replace 2,743 matches");
  expect(expanded).toContain(genOfficeDocsTrial.source);
  // oracle-change: A times-only test shows its times and record link, not its old method text.
  expect(expanded).not.toContain("GenOffice split one line");
  expect(chart).not.toContain(wordPerformance.note);
  expect(expanded).toContain(wordPerformance.note);
  expect(below).not.toContain(wordPerformance.note);
});

it("keeps timed-version notes inside Show all timings without losing them", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <EditorPerformance
          trial={solidworksTrial}
          extras={[]}
          slug="solidcraft"
          text={solidworksPerformance}
          summary={solidworksPerformance.summary}
        />
      </AgentNativeI18nProvider>
    </MemoryRouter>,
  );
  const [visible = "", details = ""] = html.split("Show all timings");
  for (const version of ["0.71.0", "0.69.1", "26.3.0"]) {
    expect(visible).not.toContain(version);
    expect(details).toContain(version);
  }
  expect(details).toContain(
    "We timed SolidCraft 0.71.0 on Windows. Most other checks on this page come from its 0.69.1 documentation.",
  );
  expect(details).toContain(
    "We timed FreeCAD 26.3.0 on Windows. Most other checks on this page used 26.3.0 on Linux.",
  );
});

it("keeps grade caveats visible while moving version numbers inside Show all timings", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <EditorPerformance
          trial={abletonLiveTrial}
          extras={[]}
          slug="helio"
          text={abletonLivePerformance}
          summary={abletonLivePerformance.summary}
        />
      </AgentNativeI18nProvider>
    </MemoryRouter>,
  );
  const [visible = "", details = ""] = html.split("Show all timings");
  // oracle-change: One three-app session needs no grade note; what counts is in the method.
  expect(visible).toContain("Get installs a different edition");
  expect(visible).not.toContain("on Linux without a graphics card");
  expect(visible).not.toContain("3.18");
  expect(visible).not.toContain("159.0.8154.113");
  // oracle-change: Ableton Live, Helio and openDAW were timed together on December 28.
  expect(details).toContain("on a Mac, on the same MIDI file");
  expect(details).toContain("3.18");
  expect(details).toContain("159.0.8154.113");
});

it("keeps timed-version details in the method/how-we-tested blocks of Markdown pages", () => {
  const reviewMd = buildReviewPages(
    guideScore,
    "https://agent-native.com",
  ).find((page) => page.path === "/apps/reviews/solidcraft/")?.markdown;
  expect(reviewMd).toBeDefined();
  const perfSection =
    reviewMd?.split("## Performance").at(1)?.split("\n## ").at(0) ?? "";
  expect(perfSection).not.toContain("0.71.0");
  expect(perfSection).not.toContain("26.3.0");
  const howTested = reviewMd?.split("## How we tested").at(1) ?? "";
  expect(howTested).toContain(
    "We timed SolidCraft 0.71.0 on Windows. Most other checks on this page come from its 0.69.1 documentation.",
  );
  expect(howTested).toContain(
    "We timed FreeCAD 26.3.0 on Windows. Most other checks on this page used 26.3.0 on Linux.",
  );

  const comparisonMd = buildAlternativesPages("true").find(
    (page) => page.path === "/apps/alternatives/solidworks/",
  )?.markdown;
  expect(comparisonMd).toBeDefined();
  const compPerf =
    comparisonMd?.split("## Performance").at(1)?.split("\n## ").at(0) ?? "";
  const firstRow = compPerf.indexOf("- Open a model with 4,000 parts");
  expect(firstRow).toBeGreaterThan(0);
  const beforeRows = compPerf.slice(0, firstRow);
  const afterRows = compPerf.slice(firstRow);
  expect(beforeRows).not.toContain("0.71.0");
  expect(beforeRows).not.toContain("26.3.0");
  expect(afterRows).toContain(
    "We timed SolidCraft 0.71.0 on Windows. Most other checks on this page come from its 0.69.1 documentation.",
  );
  expect(afterRows).toContain(
    "We timed FreeCAD 26.3.0 on Windows. Most other checks on this page used 26.3.0 on Linux.",
  );
});

// A bar is elapsed time: 1.8 s is shorter than 3.3 s, and each bar says what it is.
it("draws shorter bars for faster times and names each one", () => {
  const view = render(
    <TimingChart
      names={["Fast", "Slow"]}
      rows={[{ task: "Open the file", values: [1800, 3300] }]}
    />,
  );
  const [fast, slow] = view.getAllByRole("button") as [
    HTMLElement,
    HTMLElement,
  ];
  expect(fast.getAttribute("aria-label")).toBe("Open the file, Fast: 1.80 s");
  expect(slow.getAttribute("aria-label")).toBe("Open the file, Slow: 3.30 s");
  const width = (bar: HTMLElement) =>
    Number.parseFloat(
      (bar.querySelector("[style*='%']") as HTMLElement).style.width,
    );
  expect(width(slow)).toBe(100);
  expect(width(fast)).toBeCloseTo((100 * 1800) / 3300);
  fireEvent.click(fast);
  expect(document.activeElement).toBe(fast);
  const tip = () => view.queryByRole("tooltip", { hidden: true })?.textContent;
  expect(tip()).toBe("Open the fileFast1.80 s");
  fireEvent.keyDown(fast, { key: "ArrowDown" });
  expect(document.activeElement).toBe(slow);
  expect(tip()).toBe("Open the fileSlow3.30 s");
  // oracle-change: Escape closes the tooltip and leaves the focus where it was.
  fireEvent.keyDown(slow, { key: "Escape" });
  expect(tip()).toBeUndefined();
  expect(document.activeElement).toBe(slow);
});

// oracle-change: Colors now belong to the whole comparison, not to each chart in it.
it("keeps an app’s color when a chart reorders the apps or adds one", () => {
  const legend = ["Photoshop", "Compositor", "PhotoCraft", "GIMP"];
  const photoshop = timingColors(legend, ["GIMP", "PhotoCraft"]);
  expect(legend.map(photoshop)).toEqual([
    "bg-sky-300",
    "bg-amber-200",
    "bg-emerald-300",
    "bg-violet-300",
  ]);
  // Apps the legend leaves out take the colors it doesn’t use.
  const added = ["Compositor", "D", "E"];
  const six = ["A", "B", "C", ...added];
  const color = timingColors(six.slice(0, 3), ["B", ...added]);
  expect(six.slice(0, 3).map(color)).toEqual(
    six.slice(0, 3).map(timingColors(six.slice(0, 3))),
  );
  expect(new Set(six.map(color)).size).toBe(6);
});

it("gives each app one color in the legend, the summary and all timings", () => {
  for (const [slug, text] of [
    ["photoshop", photoshopPerformance],
    ["final-cut-pro", finalCutProPerformance],
  ] as const) {
    const data = storeFieldwork("en-US", slug);
    if (!data?.trial) throw new Error("Missing timings: " + slug);
    const extras = data.additionalTrials ?? [];
    const view = render(
      <MemoryRouter>
        <AgentNativeI18nProvider
          catalog={docsI18nCatalog}
          initialLocale="en-US"
        >
          <EditorPerformance
            trial={data.trial}
            extras={extras}
            slug={slug}
            text={text}
            summary={text.summary}
          />
        </AgentNativeI18nProvider>
      </MemoryRouter>,
    );
    const apps = new Set(
      [data.trial, ...extras].flatMap((trial) =>
        trial.runs.map((run) => run.app),
      ),
    );
    const colors = new Map<string, Set<string>>();
    const add = (app: string, mark: Element | null) => {
      const color = mark?.className.split(" ").at(-1) ?? "";
      expect(color).toMatch(/^bg-/);
      colors.set(app, (colors.get(app) ?? new Set<string>()).add(color));
    };
    for (const swatch of view.container.querySelectorAll("li > .size-3"))
      add(swatch.nextElementSibling?.textContent ?? "", swatch);
    const bars = [...view.container.querySelectorAll("[data-chart-mark]")].map(
      (bar) => {
        const label = bar.getAttribute("aria-label") ?? "";
        const app =
          [...apps].find((name) => label.includes(`, ${name}: `)) ?? "";
        return { bar, app, time: label.split(": ").at(-1) ?? "" };
      },
    );
    for (const { bar, app } of bars)
      add(app, bar.querySelector("[style*='%']"));
    // A summary bar has no row around it, so it says its own name and time.
    const summary = bars.filter(({ bar }) => !bar.closest("details"));
    expect(summary.length).toBeGreaterThan(0);
    expect(summary.map(({ bar }) => bar.textContent)).toEqual(
      summary.map(({ app, time }) => app + time),
    );
    expect(colors.size).toBeGreaterThan(3);
    const used = [...colors.values()].flatMap((set) => [...set]);
    expect(used).toHaveLength(colors.size);
    expect(new Set(used).size).toBe(colors.size);
    view.unmount();
  }
});

it("uses one unit for each task, and decimals only where they help", () => {
  expect(taskTimes([5910, 4310, 269.95, 5010])).toEqual([
    "5.91 s",
    "4.31 s",
    "0.27 s",
    "5.01 s",
  ]);
  expect(taskTimes([561.55, 688.85])).toEqual(["562 ms", "689 ms"]);
  expect(taskTimes([26.4, 25.8])).toEqual(["26.4 ms", "25.8 ms"]);
  expect(taskTimes([1200, 3])).toEqual(["1.200 s", "0.003 s"]);
  expect(taskTimes([5910, 269.95], "de-DE")).toEqual(["5,91 s", "0,27 s"]);
});

it("gives an edition the icon of its app", () => {
  const icon = (name: string) =>
    render(<EditorLabel name={name} />)
      .container.querySelector("img")
      ?.getAttribute("src");
  expect(icon("FilmCraft")).toBeTruthy();
  for (const [edition, app] of [
    ["FilmCraft for Mac", "FilmCraft"],
    ["MaterialCraft CLI", "MaterialCraft"],
    ["TextureCraft (Linux)", "TextureCraft"],
    ["LightCraft Desktop", "LightCraft"],
    ["Sibelius First", "Sibelius"],
    ["Univer Sheets Core", "Univer Sheets"],
  ] as const)
    expect(icon(edition)).toBe(icon(app));
  expect(icon("Dia")).toBeUndefined();
});
