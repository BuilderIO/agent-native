// Runs the cases one after another and compares two versions. Kept apart so that the failure paths can be tested.

import { setTimeout as delay } from "node:timers/promises";

/**
 * False when a case failed. That case is the last one: after a denial, a prompt, a timeout or anything else that wasn't
 * expected, no other case opens a window or presses anything. If something might still be open, nothing is deleted.
 */
export async function runCases(names, { run, close, clean, log }) {
  for (const [n, name] of names.entries()) {
    let ok = true;
    const start = Date.now();
    try {
      await run(name);
      log("CASE_DONE", {
        case: name,
        seconds: Math.round((Date.now() - start) / 1000),
      });
    } catch (error) {
      ok = false;
      log("CASE_FAILED", { case: name, line: lineOf(error) });
    }
    if (!(await close().catch(() => false))) {
      log("APP_STILL_OPEN", { case: name });
      return false;
    }
    clean();
    if (!ok) {
      const skipped = names.slice(n + 1);
      if (skipped.length) log("CASES_SKIPPED", { after: name, skipped });
      return false;
    }
  }
  return true;
}
export const lineOf = (error) =>
  Number(/look\.mjs:(\d+)/.exec(error?.stack ?? "")?.[1] ?? 0);

/** Counts elements that only one of two versions shows. False when one of the views is missing. */
export function compare(a, b, views, { read, log }) {
  let complete = true;
  const only = (left, right) => {
    const rest = new Map();
    for (const row of right) rest.set(row, (rest.get(row) ?? 0) + 1);
    return left.filter((row) => {
      const n = rest.get(row) ?? 0;
      if (n) rest.set(row, n - 1);
      return !n;
    }).length;
  };
  for (const view of views) {
    let first, second;
    try {
      first = read(`${a}-${view}`);
      second = read(`${b}-${view}`);
    } catch {
      complete = false;
      log("COMPARE_MISSING", { a, b, view });
      continue;
    }
    log("COMPARE", {
      a,
      b,
      view,
      elements: first.elements.length,
      onlyA: only(first.elements, second.elements),
      onlyB: only(second.elements, first.elements),
      samePicture: first.picture.equals(second.picture),
    });
  }
  return complete;
}

/** Repeats a question until it has an answer. A question that throws, at once or later, only has none yet. */
export async function until(test, ms = 20_000) {
  for (const end = Date.now() + ms; ; await delay(120)) {
    const value = await Promise.resolve()
      .then(test)
      .catch(() => undefined);
    if (value) return value;
    if (Date.now() >= end) throw Error("timeout");
  }
}
