// @vitest-environment happy-dom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { versusReport } from "../../lib/store-versus.server";
import { openCodeVsPi } from "./guides/versus/opencode-vs-pi";
import type { VersusGuide } from "./guides/versus/types";
import { StoreVersus } from "./store-versus";

afterEach(cleanup);

const clip = (name: string) => ({
  src: `/store-preview/${name}.mp4`,
  poster: `/store-preview/${name}.webp`,
  width: 1280,
  height: 800,
  alt: `${name} window`,
});
const text = (name: string) => ({
  intro: `${name} intro`,
  good: [`${name} good`],
  bad: [`${name} bad`],
  clip: clip(name),
  questions: [],
});
const times = (task: string, ms: number[]) => ({
  task,
  ms,
  attempts: ms.length,
  rounds: ms.map((_, i) => i + 1),
});
// Made-up answers and times: one app with a review, one from outside the Store.
const guide: VersusGuide = {
  slug: "fixture-vs-example",
  path: "/apps/guides/fixture-vs-example/",
  title: "Zed vs Example",
  description: "A fixture.",
  heading: "Zed vs Example",
  lead: "First paragraph.\n\nSecond paragraph.",
  quickTake: "Choose Zed for one thing.\nChoose Example for another.",
  apps: [
    { id: "zed", name: "Zed", opening: clip("zed-open"), text: text("Zed") },
    {
      id: "example",
      name: "Example",
      outside: {
        icon: "example.png",
        href: "https://example.com/",
        action: "Visit Example",
        price: {
          label: "$5/mo",
          note: "One plan.",
          url: "https://example.com/pricing",
        },
      },
      opening: clip("example-open"),
      text: text("Example"),
    },
  ],
  stories: [
    {
      kind: "story",
      id: "only-here",
      heading: "Only this pair",
      blocks: [{ text: ["What only this comparison says."] }],
      clip: clip("story"),
    },
  ],
  grid: {
    apps: ["Zed", "Example"],
    rows: [
      {
        id: "one",
        name: "First feature",
        values: ["verified", "missing"],
        sources: ["https://example.com/1", "https://example.com/1"],
      },
      {
        id: "two",
        name: "Second feature",
        values: ["verified", "verified"],
        sources: ["https://example.com/2", "https://example.com/2"],
      },
    ],
  },
  performance: {
    summary: "A summary.",
    text: { scope: "Scope.", method: "Method.", limits: "", evidence: "#" },
    trial: {
      summary: "A summary.",
      method: "Method.",
      source: "https://example.com/times",
      images: [],
      runs: [
        {
          app: "Zed",
          tasks: [
            times("Slow job", [2000, 2010, 2020, 2030, 2040]),
            times("Second job", [2000, 2010, 2020, 2030, 2040]),
            times("Third job", [2000, 2010, 2020, 2030, 2040]),
            times("Quick job", [200, 210, 220, 230, 240]),
          ],
        },
        {
          app: "Example",
          tasks: [
            times("Slow job", [4000, 4010, 4020, 4030, 4040]),
            times("Second job", [4000, 4010, 4020, 4030, 4040]),
            times("Third job", [4000, 4010, 4020, 4030, 4040]),
            times("Quick job", [100, 110, 120, 130, 140]),
          ],
        },
      ],
    },
  },
  method: [["How we tested."]],
  related: [],
};

it("grades features and speed from this pair, and the rest from each app’s review", () => {
  const { apps, trials } = versusReport(guide);
  expect(apps).toMatchObject([
    {
      review: "/apps/reviews/zed/",
      score: { features: 100, performance: 100, supported: 2, missing: 0 },
    },
    { score: { features: 50, supported: 1, missing: 1, feedback: null } },
  ]);
  expect(apps.map(({ review }) => Boolean(review))).toEqual([true, false]);
  const [graded, unreviewed] = apps.map(({ score }) => score.feedback);
  expect(graded).toBeGreaterThan(0);
  expect(unreviewed).toBeNull();
  const [, slower] = apps.map(({ score }) => score.performance);
  expect(slower).toBeLessThan(100);
  // Nobody waits for a job that takes both apps under a second.
  const tasks = trials.flatMap(({ runs }) =>
    runs.flatMap((run) => run.tasks.map(({ task }) => task)),
  );
  expect([...new Set(tasks)]).toEqual(["Slow job", "Second job", "Third job"]);
});

it("omits inherited review Compatibility grades when the page sets compatibility to none", () => {
  const defaultReport = versusReport(guide);
  const optedOut = versusReport({ ...guide, compatibility: "none" });
  expect(defaultReport.apps[0]?.score.slug).toBe("vs-code");
  expect(optedOut.apps.map(({ score }) => score.slug)).toEqual([
    guide.slug,
    guide.slug,
  ]);
  const container = page({ ...guide, compatibility: "none" });
  const zedRow = container.querySelector<HTMLElement>("#score-zed");
  if (!zedRow) throw new Error("Missing #score-zed");
  expect(zedRow.textContent).toContain("Not tested");
});

it("gives no speed grade without timings or when the page opts out", () => {
  const { performance, ...untimed } = guide;
  if (!performance) throw new Error("Missing timings");
  for (const entry of [
    untimed,
    { ...guide, performance: { ...performance, ungraded: true } },
  ])
    expect(
      versusReport(entry).apps.map(({ score }) => score.performance),
    ).toEqual([null, null]);
});

it("needs the feature table in the page’s order", () => {
  expect(() =>
    versusReport({
      ...guide,
      grid: { ...guide.grid, apps: ["Example", "Zed"] },
    }),
  ).toThrow(/both apps in order/);
});

function page(input = guide) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    })),
  );
  return render(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter>
        <StoreVersus
          {...versusReport(input)}
          afterFeatures={<p id="own-chart">Only here</p>}
        />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  ).container;
}

it("puts the grades first, then the stories, features, the chart, each app and speed", () => {
  const container = page();
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "Zed vs Example",
  );
  const places = [
    "table",
    "#workflows",
    "#feature-table",
    "#own-chart",
    "#option-zed",
    "#option-example",
    "#performance",
    "#scoring",
  ].map((selector) => {
    const found = container.querySelector(selector);
    if (!found) throw new Error("Missing " + selector);
    return found;
  });
  for (const [i, place] of places.slice(1).entries())
    expect(
      (places[i]?.compareDocumentPosition(place) ?? 0) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
});

it("compares both terminals before features and places deeper questions after timings", () => {
  const container = page({
    ...guide,
    interfaceIntro: "The terminal tradeoff.",
  });
  const pair = container.querySelector<HTMLElement>("#workflows");
  if (!pair) throw Error("Missing interface comparison");
  expect(
    within(pair)
      .getAllByRole("heading", { level: 3 })
      .map((h) => h.textContent),
  ).toEqual(["Zed", "Example"]);
  expect(container.querySelectorAll("#workflows")).toHaveLength(1);
  expect(
    [
      ...container.querySelectorAll(
        "#workflows, #feature-table, #performance, #only-here",
      ),
    ].map((el) => el.id),
  ).toEqual(["workflows", "feature-table", "performance", "only-here"]);
});

it("shows an app from outside the Store in every part of the page", () => {
  const container = page();
  const part = (selector: string) => {
    const found = container.querySelector<HTMLElement>(selector);
    if (!found) throw new Error("Missing " + selector);
    return found;
  };
  const icon = "/store-preview/icons/example.png";
  for (const selector of ["header", "#score-example", "#option-example"])
    expect(part(selector).querySelector(`img[src="${icon}"]`)).not.toBeNull();
  const row = part("#score-example").textContent;
  expect(row).toContain("$5/mo");
  // Compatibility, User feedback and Development.
  expect(row.match(/Not tested/g)).toHaveLength(3);
  expect(
    within(part("#option-example"))
      .getByRole("link", { name: "Visit Example" })
      .getAttribute("href"),
  ).toBe("https://example.com/");
  const prices = within(part("#prices"));
  expect(
    prices.getByRole("link", { name: "Example" }).getAttribute("href"),
  ).toBe("https://example.com/");
  expect(prices.getByRole("link", { name: "$5/mo" }).getAttribute("href")).toBe(
    "https://example.com/pricing",
  );
});

it("shows only OpenCode mods for OpenCode vs Pi and never infers a host from an outside name", () => {
  const [first, second] = guide.apps;
  const pi = { ...second, id: "pi", name: "Pi" };
  const openCode = { ...first, id: "opencode", name: "OpenCode" };
  const { performance, ...untimed } = guide;
  const pair: VersusGuide = {
    ...untimed,
    apps: [openCode, pi],
    grid: { ...guide.grid, apps: ["OpenCode", "Pi"] },
  };
  const section = page(pair).querySelector("#editor-mods")?.closest("section");
  expect(section?.querySelector("h2")?.textContent).toBe(
    "Customize OpenCode further",
  );
  expect(section?.querySelector('[id^="mod-opencode-"]')).toBeTruthy();
  expect(section?.querySelector("[aria-pressed]")).toBeNull();
  expect(section?.textContent).not.toContain("More mods");
  expect(
    section?.querySelector('a[href="/download/#store=app/opencode"]')
      ?.textContent,
  ).toContain("Make your own mod");
  const home = section?.querySelector('a[target="_blank"][href="/"]');
  expect(home?.textContent).toBe("Agent-Native");
  expect(home?.getAttribute("rel")).toContain("noopener");
  const outside = page({
    ...pair,
    apps: [{ ...second, id: "elsewhere", name: "OpenCode" }, pi],
  });
  expect(outside.querySelector("#editor-mods")).toBeNull();
  expect(outside.querySelector('[id^="mod-"]')).toBeNull();
  expect(outside.querySelector('a[href="#editor-mods"]')).toBeNull();
});

it("loads the related OpenCode review icon from the shared icons folder", () => {
  const link = page(openCodeVsPi).querySelector(
    'nav[aria-labelledby="related-guides"] a[href="/apps/reviews/opencode/"]',
  );
  expect(link?.querySelector("img")?.getAttribute("src")).toBe(
    "/store-preview/icons/opencode.png",
  );
});

it("shows mods for an unlisted public host such as VS Code alongside a listed app", () => {
  const [first, second] = guide.apps;
  const vscode = { ...second, id: "vscode", name: "VS Code" };
  const { performance, ...untimed } = guide;
  const pair: VersusGuide = {
    ...untimed,
    apps: [first, vscode],
    grid: { ...guide.grid, apps: ["Zed", "VS Code"] },
  };
  const section = page(pair).querySelector("#editor-mods")?.closest("section");
  expect(section?.querySelector('[id^="mod-zed-"]')).toBeTruthy();
  expect(section?.querySelector('[id^="mod-vscode-"]')).toBeTruthy();
});

it("renders lead highlights at normal weight and supports optional hero disclosure", () => {
  const container = page({
    ...guide,
    lead: "First paragraph with **highlighted contrast**.",
    disclosure: "Published by Agent-Native.",
  });
  const header = container.querySelector("header");
  const leadParagraph = header?.querySelector("p");
  expect(leadParagraph?.className).not.toContain("[&_strong]:font-semibold");
  expect(leadParagraph?.querySelector("strong")?.className).toContain(
    "font-normal",
  );
  expect(header?.textContent).toContain("Published by Agent-Native.");
});

it("renders the closing Recommendation section and nav link only when recommendation is set", () => {
  const withoutVerdict = page();
  expect(withoutVerdict.querySelector("#recommendation")).toBeNull();
  expect(withoutVerdict.querySelector('a[href="#recommendation"]')).toBeNull();
  cleanup();

  const withVerdict = page({
    ...guide,
    recommendation:
      "Switch to Zed when you no longer need **custom-panel extensions**. Stay on Example otherwise.",
  });
  const verdict = withVerdict.querySelector<HTMLElement>("#recommendation");
  expect(verdict).not.toBeNull();
  expect(verdict?.querySelector("h2")?.textContent).toBe("Should you switch?");
  expect(verdict?.textContent).toContain("custom-panel extensions");
  const singleParagraph = verdict?.querySelector("p");
  expect(singleParagraph?.className).not.toContain("[&_strong]:font-semibold");
  expect(singleParagraph?.querySelector("strong")?.className).toContain(
    "font-normal",
  );
  expect(
    withVerdict.querySelector('nav a[href="#recommendation"]')?.textContent,
  ).toBe("Should you switch?");
  const mods = withVerdict.querySelector("#editor-mods");
  const scoring = withVerdict.querySelector("#scoring");
  if (!mods || !verdict || !scoring) throw new Error("Missing sections");
  expect(
    mods.compareDocumentPosition(verdict) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(
    verdict.compareDocumentPosition(scoring) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});

it("renders multi-paragraph Recommendation highlights at normal weight", () => {
  const container = page({
    ...guide,
    recommendation:
      "We’d **try Zed first** on a normal work week.\n\nKeep Example installed if one extension still pulls you back.",
  });
  const paragraphs = container.querySelectorAll("#recommendation p");
  expect(paragraphs).toHaveLength(2);
  expect(paragraphs[0]?.querySelector("strong")?.className).toContain(
    "font-normal",
  );
  expect(container.querySelector("#recommendation")?.innerHTML).not.toContain(
    "font-semibold",
  );
});
