import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { afterAll, describe, expect, it } from "vitest";

const contentRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const benchScript = resolve(contentRoot, "scripts/bench-collections.mjs");
const workDir = mkdtempSync(join(tmpdir(), "bench-collections-"));

afterAll(() => rmSync(workDir, { recursive: true, force: true }));

type Result = {
  size: number;
  step: string;
  run: number;
  metrics?: Record<string, number>;
  error?: string;
  unmeasured?: string;
};

function judge(name: string, report: Record<string, unknown>) {
  const path = join(workDir, `${name}.json`);
  writeFileSync(path, JSON.stringify(report));
  const run = spawnSync(process.execPath, [benchScript, "--judge", path], {
    cwd: contentRoot,
    encoding: "utf8",
  });
  const lines = run.stdout.trim().split("\n");
  return { code: run.status, verdict: lines[lines.length - 1] };
}

function sortRuns(settled: number[], extra: Partial<Result> = {}): Result[] {
  return settled.map((value, run) => ({
    size: 1000,
    step: "sort",
    run,
    metrics: { settled: value, feedback: 40 },
    ...extra,
  }));
}

function single(results: Result[]) {
  return { mode: "single", sizes: [1000], steps: ["sort"], results };
}

function compare(blocks: { side: "main" | "lane"; settled: number[] }[]) {
  return {
    mode: "compare",
    sizes: [1000],
    steps: ["sort"],
    blocks: blocks.map(({ side, settled }) => ({
      side,
      results: sortRuns(settled),
    })),
  };
}

describe("collection benchmark budget verdict", () => {
  it("passes when every budgeted p50 meets its budget", () => {
    expect(judge("pass", single(sortRuns([300, 320, 340])))).toEqual({
      code: 0,
      verdict: "BENCH PASS",
    });
  });

  it("fails a p50 over budget and names it", () => {
    expect(judge("slow", single(sortRuns([480, 620, 700])))).toEqual({
      code: 1,
      verdict: "BENCH FAIL: 1000 sort settled p50 620 > 500 ms",
    });
  });

  it("fails a step with a failed run even when the rest are fast", () => {
    const results = [
      ...sortRuns([300, 320]),
      { size: 1000, step: "sort", run: 2, error: "5,000-row limit" },
    ];
    expect(judge("broken", single(results))).toEqual({
      code: 1,
      verdict: "BENCH FAIL: 1000 sort failed 1/3",
    });
  });

  it("reports a harness miss as unmeasured, not as slow", () => {
    const results = [
      ...sortRuns([300, 320]),
      { size: 1000, step: "sort", run: 2, unmeasured: "No Sort menu item" },
    ];
    expect(judge("unmeasured", single(results)).code).toBe(2);
  });
});

describe("collection benchmark compare verdict", () => {
  it("keeps main's own drift as same", () => {
    const report = compare([
      { side: "main", settled: [400, 410, 420] },
      { side: "lane", settled: [405, 415, 425] },
      { side: "main", settled: [380, 390, 400] },
      { side: "lane", settled: [395, 400, 410] },
    ]);
    expect(judge("same", report)).toEqual({ code: 0, verdict: "COMPARE PASS" });
  });

  it("keeps a shift the runs don't agree on as same, even past main's block spread", () => {
    const report = compare([
      { side: "main", settled: [300, 500, 410] },
      { side: "lane", settled: [480, 310, 470] },
      { side: "lane", settled: [300, 530, 490] },
      { side: "main", settled: [290, 520, 405] },
    ]);
    expect(judge("overlap", report)).toEqual({
      code: 0,
      verdict: "COMPARE PASS",
    });
  });

  it("calls a lane better when its runs agree and its p50 drops", () => {
    const report = compare([
      { side: "main", settled: [400, 410, 420] },
      { side: "lane", settled: [200, 210, 220] },
      { side: "main", settled: [380, 390, 400] },
      { side: "lane", settled: [205, 215, 225] },
    ]);
    expect(judge("better", report)).toEqual({
      code: 0,
      verdict: "COMPARE PASS: better on 1000 sort settled",
    });
  });

  it("fails a lane whose runs agree it is slower", () => {
    const report = compare([
      { side: "main", settled: [400, 410, 420] },
      { side: "lane", settled: [600, 610, 620] },
      { side: "main", settled: [380, 390, 400] },
      { side: "lane", settled: [605, 615, 625] },
    ]);
    expect(judge("worse", report)).toEqual({
      code: 1,
      verdict: "COMPARE FAIL: worse on 1000 sort settled",
    });
  });

  it("counts a lane that stops failing runs as fixed", () => {
    const failing = (run: number): Result => ({
      size: 1000,
      step: "sort",
      run,
      error: "5,000-row limit",
    });
    const report = {
      mode: "compare",
      sizes: [1000],
      steps: ["sort"],
      blocks: [
        { side: "main", results: [failing(0), failing(1)] },
        { side: "lane", results: sortRuns([300, 310]) },
        { side: "main", results: [failing(0), failing(1)] },
        { side: "lane", results: sortRuns([305, 315]) },
      ],
    };
    expect(judge("fixed", report)).toEqual({
      code: 0,
      verdict: "COMPARE PASS: better on 1000 sort runs",
    });
  });

  it("fails a lane that breaks runs main passed", () => {
    const report = {
      mode: "compare",
      sizes: [1000],
      steps: ["sort"],
      blocks: [
        { side: "main", results: sortRuns([300, 310]) },
        {
          side: "lane",
          results: [
            ...sortRuns([300]),
            { size: 1000, step: "sort", run: 1, error: "timed out" },
          ],
        },
        { side: "main", results: sortRuns([305, 315]) },
        { side: "lane", results: sortRuns([300, 310]) },
      ],
    };
    expect(judge("broke", report)).toEqual({
      code: 1,
      verdict: "COMPARE FAIL: worse on 1000 sort runs",
    });
  });
});
