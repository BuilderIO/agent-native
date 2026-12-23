// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { benchmarkRows } from "../../lib/store-report.server";
import { loader } from "../../routes/apps.alternatives.$slug";
import { alternativesGuide } from "./guides";
import { StoreAlternatives } from "./store-alternatives";
import { alternatives } from "./store-alternatives-data";
import { StoreBenchmarkMethodology } from "./store-benchmark-methodology";
import { StoreBenchmarks } from "./store-benchmarks";
import { development } from "./store-development";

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

async function showGuide(slug: string) {
  const request = new Request(
    "https://www.agent-native.com/apps/alternatives/" + slug + "/",
  );
  const page = await loader({ params: { slug }, request });
  if (!("title" in page)) throw Error("Missing comparison: " + slug);
  return show(<StoreAlternatives page={page} />);
}

it("rejects a Photoshop benchmark without a dedicated review", () => {
  // oracle-change: FigCraft has its own review now. Agent-Native Design doesn’t.
  const row = benchmarkRows().find(({ id }) => id === "design");
  if (!row) throw new Error("Missing Agent-Native Design fixture");
  expect(() =>
    show(<StoreBenchmarks rows={[{ ...row, slug: "photoshop" }]} />),
  ).toThrow("Missing Photoshop review for design");
});

// oracle-change: The chart now draws only apps with an overall score, so these examples have one.
// oracle-change: Both chart and ranking link to the measured app within a single comparison guide.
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
        // oracle-change: The checked Claude Code guide has no timings, so OpenCode has only a row.
        undefined,
        /^OpenCode, /,
        "/apps/alternatives/claude-code/#score-opencode",
      ],
      [
        /^PhotoCraft · /,
        /^PhotoCraft, Adobe Photoshop, Overall /,
        "/apps/reviews/photocraft/",
      ],
      [
        // oracle-change: The checked DataGrip guide has no timings, so DBeaver has only a row.
        undefined,
        /^DBeaver, /,
        "/apps/alternatives/datagrip/#score-dbeaver",
      ],
    ] as const) {
      for (const name of bar ? [bar, row] : [row]) {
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

it("links to every guide, including comparisons outside the ranked sample", () => {
  const view = show(<StoreBenchmarks rows={benchmarkRows()} />);
  const guides = view.getByRole("navigation", {
    name: "All comparison guides",
  });
  for (const guide of alternatives)
    expect(guides.querySelector(`a[href="${guide.path}"]`)?.textContent).toBe(
      guide.name,
    );
});
it("links from the methodology directly to each merged study and the evidence section", () => {
  const view = show(<StoreBenchmarkMethodology />);
  for (const [name, href] of [
    // oracle-change: The recovery checks stand on their own now that the OpenCode section is gone.
    [
      "Recovery checks",
      "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/coding-tools/controls/README.md",
    ],
    ["Photoshop study", "/apps/alternatives/photoshop/"],
    ["File test criteria", "/oss-benchmarks/methodology/#evidence"],
  ] as const)
    expect(view.getByRole("link", { name }).getAttribute("href")).toBe(href);
});

it("filters both rankings and links to the methodology", () => {
  const view = show(<StoreBenchmarks rows={benchmarkRows()} />);
  expect(
    view.getByRole("link", { name: "How we score apps" }).getAttribute("href"),
  ).toBe("/oss-benchmarks/methodology/");
  fireEvent.click(view.getByRole("button", { name: "Coding tools" }));
  // oracle-change: The OpenCode study is gone from the Conductor guide.
  expect(
    view.queryByRole("link", { name: /OpenCode vs\. T3 Code/ }),
  ).toBeNull();
  // oracle-change: An app without an overall score is in the table but not the chart.
  expect(view.getAllByRole("link", { name: /^VS Code \(OSS\)/ })).toHaveLength(
    1,
  );
  // oracle-change: The checked VS Code guide leaves out the old timings, so Zed has no overall score and only a row.
  expect(view.getAllByRole("link", { name: /^Zed/ })).toHaveLength(1);
  expect(view.queryByRole("link", { name: /^GridCraft/ })).toBeNull();
  fireEvent.click(view.getByRole("button", { name: "Office" }));
  expect(view.getAllByRole("link", { name: /^GridCraft/ })).toHaveLength(1);
  expect(view.queryByRole("link", { name: /^VS Code \(OSS\)/ })).toBeNull();
  fireEvent.click(view.getByRole("button", { name: "Creative" }));
  // oracle-change: PhotoCraft has a grade in every category, so it’s in the chart as well as the table.
  expect(view.getAllByRole("link", { name: /^PhotoCraft/ })).toHaveLength(2);
  expect(view.queryByRole("link", { name: /^GridCraft/ })).toBeNull();
});

it("opens the study on the landscape and keeps the complete source data accessible", async () => {
  const view = await showGuide("photoshop");
  // oracle-change: Use the mountain image first and keep synthetic fixtures out of the gallery.
  expect(
    view.container.querySelector("#psd-summit")?.getAttribute("aria-pressed"),
  ).toBe("true");
  expect(view.container.querySelector("#psd-blend-and-clipping")).toBeNull();
  expect(
    view.container.querySelector('a[href$="/psd/results.csv"]'),
  ).toBeTruthy();
  // oracle-change: The files were saved again from PhotoCraft's Mac app.
  expect(view.container.textContent).toContain(
    "All 26 files we saved in PhotoCraft reopened in Photoshop",
  );
  // oracle-change: The full Photoshop study owns the PSD sample captions.
  expect(
    Array.from(
      view.container.querySelectorAll(
        "#file-compatibility > div > [role=group] + div figcaption img",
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
  // oracle-change: Report counts come from the counts file, so check the rule instead of each number.
  for (const { feedback, reports } of rows)
    expect(feedback === null || reports >= 40).toBe(true);
  expect(rows.filter((r) => r.feedback !== null).map((r) => r.app)).toEqual(
    expect.arrayContaining(["DBeaver", "Brave", "OpenCode"]),
  );
  // oracle-change: The checked Figma guide has no timings, so OpenPencil has neither a reading nor a speed grade.
  // oracle-change: The Word guide now compares five apps. The old save timing covered two of them
  // and one checked task, below our three-task minimum, so WordCraft waits for a full test.
  const readings: Record<string, { task: string; time: string }> = {};
  // oracle-change: PhotoCraft is graded on four tasks. Compositor ran two of them, so it has no grade.
  expect(rows.find((r) => r.id === "photocraft")?.performance).toBeCloseTo(
    83.035,
    2,
  );
  expect(rows.find((r) => r.id === "compositor")?.performance).toBeNull();
  const held = [
    "figcraft",
    "excalidraw",
    "mermaid",
    "code-server",
    "gridcraft",
    "deckcraft",
    "openpencil",
    "wordcraft",
    ...Object.keys(readings),
  ];
  for (const id of held) {
    const row = rows.find((entry) => entry.id === id);
    expect(row?.performance).toBeNull();
    expect(row?.reading).toEqual(readings[id]);
  }
  const view = show(<StoreBenchmarks rows={rows} />);
  const weights = () =>
    view
      .getAllByRole("slider")
      // The page shows whole percentages.
      .map((slider) => Math.round((slider as HTMLInputElement).valueAsNumber));
  const score = (app: string) =>
    view
      .getByRole("link", { name: (name) => name.startsWith(app + ", ") })
      .querySelector(":scope > span:nth-child(3)")?.textContent;
  const order = view
    .getAllByRole("link")
    .map((item) => item.getAttribute("aria-label")?.split(", ")[0] ?? "");
  const place = (app: string) => order.indexOf(app);
  // oracle-change: Ranked apps come first and the rest follow by name, so the order doesn’t suggest a place.
  expect(place("PhotoCraft")).toBeGreaterThan(-1);
  expect(place("PhotoCraft")).toBeLessThan(place("Compositor"));
  expect(place("Compositor")).toBeLessThan(place("GridCraft"));
  expect(place("GridCraft")).toBeLessThan(place("OpenCode"));
  // oracle-change: User feedback no longer counts toward Overall, so the other weights grow in proportion.
  expect(weights()).toEqual([44, 22, 22, 11]);
  // oracle-change: The checked DBeaver guides have no timings, so PhotoCraft, which has every grade, covers the weights.
  const value = (app: string) => Number(score(app)?.slice(1));
  // oracle-change: An app without a measured performance score has no overall score.
  expect(score("DBeaver")).toBe("Not yet graded");
  // oracle-change: PhotoCraft’s rechecked reports complete its grades.
  // oracle-change: User feedback no longer counts toward Overall, so the other weights grow in proportion.
  expect(score("PhotoCraft")).toBe("B78.8");
  expect(score("GridCraft")).toBe("Not yet graded");
  fireEvent.change(view.getByRole("slider", { name: "Development" }), {
    target: { value: "100" },
  });
  // oracle-change: User feedback has no weight to adjust, so Development shows that one category can decide the score.
  expect(view.queryByRole("slider", { name: "User feedback" })).toBeNull();
  expect(weights()).toEqual([0, 0, 0, 100]);
  const photocraft = rows.find((r) => r.app === "PhotoCraft");
  const releases = development("PhotoCraft")?.score;
  if (!releases || !photocraft?.performance)
    throw Error("PhotoCraft missing a grade");
  expect(value("PhotoCraft")).toBeCloseTo(releases, 0);
  expect(score("GridCraft")).toBe("Not yet graded");
  fireEvent.change(view.getByRole("slider", { name: "Compatibility" }), {
    target: { value: "100" },
  });
  expect(score("FigCraft")).toBe("Not yet graded");
  expect(score("Compositor")).toBe("Not yet graded");
  fireEvent.change(view.getByRole("slider", { name: "Performance" }), {
    target: { value: "100" },
  });
  // oracle-change: Performance-only weighting must leave every held study ungraded.
  for (const row of rows.filter(({ id }) => held.includes(id))) {
    expect(score(row.app)).toBe("Not yet graded");
  }
  // oracle-change: Compositor skipped two graded tasks, so it stays ungraded.
  expect(score("Compositor")).toBe("Not yet graded");
  expect(value("PhotoCraft")).toBeCloseTo(photocraft.performance, 0);
  fireEvent.click(view.getByRole("button", { name: "Reset" }));
  // oracle-change: User feedback no longer counts toward Overall, so the other weights grow in proportion.
  expect(weights()).toEqual([44, 22, 22, 11]);
  expect(score("PhotoCraft")).toBe("B78.8");
});

it("ranks only apps with every grade and lists the rest with the grades they have", () => {
  const view = show(<StoreBenchmarks rows={benchmarkRows()} />);
  const names = (heading: string) =>
    [
      ...(view
        .getByRole("heading", { name: heading })
        .parentElement?.querySelectorAll("a") ?? []),
    ].map((row) => row.getAttribute("aria-label") ?? "");
  const total = names("Rankings").length + names("Not ranked yet").length;
  expect(total).toBe(benchmarkRows().length);
  for (const label of names("Rankings"))
    expect(label).not.toContain("Not yet graded");
  for (const label of names("Not ranked yet")) {
    expect(label).toContain("Overall Not yet graded");
    expect(label).toMatch(/ · [\d.]+\/100/);
  }
  // Moving all the weight away from a missing grade ranks nobody new.
  const unranked = names("Not ranked yet");
  fireEvent.change(view.getByRole("slider", { name: "Features" }), {
    target: { value: "100" },
  });
  expect(names("Not ranked yet")).toEqual(unranked);
  // Nothing to rank still explains itself.
  fireEvent.click(view.getByRole("button", { name: "Office" }));
  expect(view.queryByRole("heading", { name: "Rankings" })).toBeNull();
  expect(view.getByText(/^None of these apps has a grade in/)).toBeTruthy();
  expect(names("Not ranked yet")).toHaveLength(3);
});

it("switches FigCraft screenshots, captions and full-size links together", async () => {
  // oracle-change: The checked Figma guide brings its own pictures. FigCraft’s gallery is the one with three or more.
  const slides = alternativesGuide("figma")?.apps.figcraft?.slides ?? [];
  const next = slides.at(1);
  if (!next) throw Error("Missing the second FigCraft screenshot");
  expect(slides.length).toBeGreaterThanOrEqual(3);
  const view = await showGuide("figma");
  const button = view.getByRole("button", { name: next.alt });
  const gallery = button.closest("figure");
  if (!gallery) throw Error("Missing screenshot gallery");
  expect(gallery.querySelector("a")?.getAttribute("href")).toBe(
    slides.at(0)?.src,
  );
  fireEvent.click(button);
  expect(button.getAttribute("aria-pressed")).toBe("true");
  expect(gallery.querySelector("a")?.getAttribute("href")).toBe(next.src);
  expect(gallery.querySelector("a img")?.getAttribute("alt")).toBe(next.alt);
  expect(gallery.querySelector("figcaption")?.textContent).toContain(
    next.caption,
  );
});
