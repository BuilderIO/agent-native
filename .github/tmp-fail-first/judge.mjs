// Reads the results of VS Code's test runner and decides. Only fixed codes, numbers and short hashes come out of here.
import { createHash } from "node:crypto";

/** A title as a short hash, so that a failing test can be looked up in the source without printing its text. */
const hash = (title) =>
  createHash("sha256").update(title).digest("hex").slice(0, 10);

/** Every result line of the "full-json-stream" reporter. Throws a fixed code when the report isn't complete. */
export function read(stdout) {
  const passed = [];
  const failed = [];
  let stats;
  for (const line of stdout.split("\n")) {
    if (!/^\["(pass|fail|end)",/.test(line)) continue;
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      throw new Error("REPORT_BROKEN");
    }
    const [kind, value] = event;
    if (kind === "end") {
      if (stats) throw new Error("REPORT_ENDS_TWICE");
      stats = value;
    } else (kind === "pass" ? passed : failed).push(value);
  }
  if (!stats) throw new Error("REPORT_NOT_FINISHED");
  if (!passed.length) throw new Error("NOTHING_PASSED");
  if (stats.passes !== passed.length || stats.failures !== failed.length)
    throw new Error("COUNT_DIFFERS");
  return { passed, failed };
}

function outcome({ passed, failed }, { title, fault }) {
  const passes = passed.filter((test) => test.title === title).length;
  const fails = failed.filter((test) => test.title === title);
  if (passes + fails.length === 0) return "MISSING";
  if (passes + fails.length > 1) return "MORE_THAN_ONE";
  if (passes) return "PASSED";
  return fault?.(fails[0].actualJSON, fails[0].expectedJSON)
    ? "FAULT_SHOWN"
    : "OTHER_FAILURE";
}

/** `after` ran on the repair and `before` on the code before it, both with the tests of the repair. */
export function judge(cases, after, before) {
  const results = cases.map((item) => {
    const now = outcome(after, item);
    const then = outcome(before, item);
    const wanted = item.fault ? "FAULT_SHOWN" : "PASSED";
    return {
      id: item.id,
      after: now,
      before: item.afterOnly ? "SAME_CODE" : then,
      ok: now === "PASSED" && (item.afterOnly || then === wanted),
    };
  });
  const listed = new Set(cases.map((item) => item.title));
  const others = (run) =>
    new Set(
      run.failed
        .filter((test) => !listed.has(test.title))
        .map((test) => hash(test.fullTitle)),
    );
  const failsBefore = others(before);
  const failsAfter = [...others(after)];
  // A test that fails on both sides says nothing about the repair, but it is reported.
  const onlyAfter = failsAfter.filter((name) => !failsBefore.has(name));
  const both = failsAfter.filter((name) => failsBefore.has(name));
  const onlyBefore = [...failsBefore].filter((name) => !failsAfter.includes(name));
  return {
    results,
    others: { onlyAfter, both, onlyBefore },
    ok: results.every((result) => result.ok) && !onlyAfter.length,
  };
}

/** For tests that run on the repaired code only: each listed one passed, and nothing else failed. */
export function judgeOnly(cases, run) {
  const results = cases.map((item) => {
    const now = outcome(run, item);
    return { id: item.id, after: now, ok: now === "PASSED" };
  });
  return {
    results,
    failed: run.failed.length,
    ok: results.length > 0 && results.every((result) => result.ok) && !run.failed.length,
  };
}
