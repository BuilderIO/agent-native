// Runs the cases one after another and compares two versions. Kept apart so that the failure paths can be tested.

import { setTimeout as delay } from "node:timers/promises";

/**
 * False when a case failed. That case is the last one: after a denial, a prompt or anything else that wasn't expected, no other
 * case opens a window or presses anything. Only when `onlyMissed` can show that nothing but an expected state was missing, the next
 * case starts with a new app. If something might still be open, nothing is deleted and nothing starts.
 */
export async function runCases(names, { run, close, clean, log, onlyMissed = async () => false }) {
  let all = true;
  for (const [n, name] of names.entries()) {
    let ok = true;
    let missed = false;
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
      missed = (await onlyMissed(error).catch(() => false)) === true;
    }
    if (!(await close().catch(() => false))) {
      log("APP_STILL_OPEN", { case: name });
      return false;
    }
    clean();
    if (!ok) all = false;
    if (!ok && !missed) {
      const skipped = names.slice(n + 1);
      if (skipped.length) log("CASES_SKIPPED", { after: name, skipped });
      return false;
    }
  }
  return all;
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

/**
 * Counts elements that only one of two versions shows. More than `most` on a side are too many, and `fail` hears of each such
 * view. False when a view is missing or has too many.
 */
export function compare(a, b, views, { read, log, most, fail, known = () => new Set() }) {
  let right = true;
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
      if (!first.elements.length || !second.elements.length) throw Error("empty");
    } catch {
      right = false;
      log("COMPARE_MISSING", { a, b, view });
      continue;
    }
    const onlyA = only(first.elements, second.elements);
    const onlyB = only(second.elements, first.elements);
    const counts = { elements: first.elements.length, onlyA: onlyA.length, onlyB: onlyB.length };
    log("COMPARE", { a, b, view, ...counts, samePicture: first.picture.equals(second.picture) });
    const few = onlyA.length + onlyB.length;
    if (few) log("COMPARE_ELEMENTS", { a, b, view, elements: differences(onlyA, onlyB, known()).slice(0, 12) });
    if (Math.max(onlyA.length, onlyB.length) > most) {
      right = false;
      fail(view, counts);
    }
  }
  return right;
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

/** Something that stops a case, with a fixed code for the public log. */
export class Stop extends Error {}
/** Why a case stopped, never with an error's own words. */
export const reasonOf = (error) =>
  error instanceof Stop ? error.message : error?.name === "AssertionError" ? "ASSERTION" : error?.name === "TimeoutError" || error?.message === "timeout" ? "TIMEOUT" : "ERROR";

/**
 * Waits for the first words of an answer, then for the end of its loading. `reason` says what didn't come. A dialog or a question
 * that throws ends the wait at once.
 */
export async function awaitAnswer({ shown, loading, dialog }, { answer = 40_000, end = 20_000, pause = 120 } = {}) {
  const seconds = {};
  const wait = async (name, done, ms) => {
    const start = Date.now();
    try {
      for (;;) {
        if (await dialog()) return "DIALOG";
        if (await done()) return;
        if (Date.now() - start >= ms) return "TIMEOUT";
        await delay(pause);
      }
    } catch {
      return "ERROR";
    } finally {
      seconds[name] = Math.round((Date.now() - start) / 100) / 10;
    }
  };
  const first = await wait("answerSeconds", shown, answer);
  if (first) return { reason: first === "TIMEOUT" ? "NO_ANSWER" : `${first}_BEFORE_ANSWER`, ...seconds };
  const last = await wait("loadingSeconds", async () => !(await loading()), end);
  if (last) return { reason: last === "TIMEOUT" ? "STILL_LOADING" : `${last}_WHILE_LOADING`, ...seconds };
  return seconds;
}
