// Runs the cases one after another and compares two versions. Kept apart so that the failure paths can be tested.

import { setTimeout as delay } from "node:timers/promises";

/** False when a case failed. If an app might still be open, nothing is deleted and no other case starts. */
export async function runCases(names, { run, close, clean, log }) {
  let ok = true;
  for (const name of names) {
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
  }
  return ok;
}
export const lineOf = (error) =>
  Number(/look\.mjs:(\d+)/.exec(error?.stack ?? "")?.[1] ?? 0);

/** What `describe` in page.mjs notes about an element after its name, in this order. */
const parts = ["place", "color", "background", "border", "font", "opacity", "text"];
/**
 * Which elements differ, for the public log: class names from VS Code's own style sheets and icons, and which of their parts
 * differ. No text and no value of one. An element without a partner of the same name has no `parts`.
 */
export function differences(onlyA, onlyB, known) {
  const split = (row) => row.split(" | ");
  const name = (row) => split(row)[0].split(".").filter((word, i) => i && (known.has(word) || /^codicon(-[a-z]+)*$/.test(word))).slice(0, 6);
  const rest = [...onlyB];
  const pairs = onlyA.map((row) => {
    const i = rest.findIndex((other) => split(other)[0] === split(row)[0]);
    if (i < 0) return { side: "a", name: name(row) };
    const [first, second] = [split(row), split(rest.splice(i, 1)[0])];
    return { side: "both", name: name(row), parts: parts.filter((_, n) => first[n + 1] !== second[n + 1]) };
  });
  return [...pairs, ...rest.map((row) => ({ side: "b", name: name(row) }))];
}

/** Counts elements that only one of two versions shows, and names them when they are few. False when a view is missing. */
export function compare(a, b, views, { read, log, known = () => new Set() }) {
  let complete = true;
  const only = (left, right) => {
    const rest = new Map();
    for (const row of right) rest.set(row, (rest.get(row) ?? 0) + 1);
    return left.filter((row) => {
      const n = rest.get(row) ?? 0;
      if (n) rest.set(row, n - 1);
      return !n;
    });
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
    const onlyA = only(first.elements, second.elements);
    const onlyB = only(second.elements, first.elements);
    log("COMPARE", {
      a,
      b,
      view,
      elements: first.elements.length,
      onlyA: onlyA.length,
      onlyB: onlyB.length,
      samePicture: first.picture.equals(second.picture),
    });
    const few = onlyA.length + onlyB.length;
    if (few && few <= 12)
      log("COMPARE_ELEMENTS", { a, b, view, elements: differences(onlyA, onlyB, known()) });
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
