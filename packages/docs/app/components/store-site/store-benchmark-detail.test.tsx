import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { benchmarkRows } from "../../lib/store-report.server";
import { loader as legacyReport } from "../../routes/apps.alternatives.report";
import { loader } from "../../routes/oss-benchmarks.$app";
import {
  benchmarkIndex,
  benchmarkPairs,
  benchmarkPath,
} from "./benchmark-pages";
import { StoreBenchmarkDetail } from "./store-benchmark-detail";

function read(path: string) {
  return loader({
    request: new Request(
      "https://www.agent-native.com" + path + "?preview=store",
    ),
    params: { app: path.split("/")[2] },
  });
}

// oracle-change: A ranking click now resolves to one pair through the prerendered route.
it("renders every ranked pair and links back to the rankings, guide and sibling studies", () => {
  const pages = new Map<string, string>();
  for (const row of benchmarkRows()) {
    const path = benchmarkPath(row.id);
    const result = read(path);
    if (!("kind" in result) || result.kind !== "pair") throw Error(path);
    expect(result.grid.apps).toHaveLength(2);
    expect(result.grid.apps[1]).toBe(row.app);
    expect(result.grid.rows.every((r) => r.values.length === 2)).toBe(true);
    expect(result.images.map((img) => img.name)).toEqual(result.grid.apps);
    expect(result.row).toEqual(row);
    const html = renderToStaticMarkup(
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <MemoryRouter initialEntries={[path]}>
          <StoreBenchmarkDetail detail={result} />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );
    expect(html).toContain('href="' + benchmarkIndex.path + '"');
    expect(html).toContain('href="/apps/alternatives/' + row.slug + '/"');
    for (const related of benchmarkPairs.filter(
      (p) => p.slug === row.slug && p.id !== row.id,
    ))
      expect(html).toContain('href="' + related.path + '"');
    pages.set(path, html);
  }
  // oracle-change: A recorded time always points to its named task even when there is no speed grade.
  for (const row of benchmarkRows().filter((entry) => entry.reading)) {
    const page = pages.get(benchmarkPath(row.id));
    expect(page).toContain(row.reading?.time);
    expect(page).toContain('id="performance"');
  }
  expect(
    pages.get(benchmarkPath("compositor"))?.split('id="psd-reader"')[1],
  ).toContain("0.25 ms");
  const cli = pages.get(benchmarkPath("opencode"));
  expect(cli).toContain("Scripted CLI speed");
  expect(cli).toContain("https://claude.com/");
  expect(pages.get(benchmarkPath("brave"))).toContain(
    "https://www.google.com/chrome/",
  );
  const code = pages.get("/oss-benchmarks/vs-code-oss/");
  expect(code).toContain("Open VSX");
  // oracle-change: Coverage is visible per metric. Extension availability now has a measured denominator.
  expect(code).not.toMatch(/\d\/5 metrics/);
  expect(code).toContain("6/10");
  expect(code).toContain("ms-vscode.extension-test-runner");
  expect(code).toContain("Overall score");
  const fig = pages.get(benchmarkPath("figcraft"));
  if (!fig) throw Error("Missing FigCraft report");
  // oracle-change: Attribute the decoder timing, and keep saved-file checks separate from preview scores.
  expect(pages.get(benchmarkPath("compositor"))).toContain("PSD decoder only");
  expect(fig).toContain("57 of 2,334");
  expect(fig).toContain("fig-handoff/README.md");
  expect(fig.indexOf('id="performance"')).toBeGreaterThan(0);
  expect(fig.indexOf('id="performance"')).toBeLessThan(
    fig.indexOf('id="file-compatibility"'),
  );
  // oracle-change: The paired interfaces now lead the page above all six grades.
  expect(fig.indexOf('id="interfaces"')).toBeGreaterThan(0);
  expect(fig.indexOf('id="interfaces"')).toBeLessThan(
    fig.indexOf('id="performance"'),
  );
  expect(fig).toContain("Related links");
  expect(fig).not.toContain("Related benchmarks");
  expect(fig.split('id="performance"')[0]).toContain(">Performance<");
  expect(fig.split('id="performance"')[0]).not.toContain("63.32 ms");
  expect(fig).toContain("12.84% diff");
  // oracle-change: code-server has four measured tasks. Only native editors have a readable-launch result.
  expect(code).toContain("Open a 50 MiB text file");
  expect(code).toContain("868.06 ms");
  expect(code).toContain("416.46 ms");
  expect(code).not.toContain("Time to readable text");
});
it("keeps the coding pilot separate and returns 404 for unknown names", () => {
  expect(read(benchmarkPath("t3-code"))).toMatchObject({ kind: "coding" });
  expect(read("/oss-benchmarks/missing/")).toMatchObject({
    init: { status: 404 },
  });
});

it("permanently redirects the former overall report to the rankings", () => {
  const response = legacyReport();
  expect(response.status).toBe(301);
  expect(response.headers.get("Location")).toBe(benchmarkIndex.path);
});
