// The comparisons of the check, apart from the app so that they can be tried with stand-ins.
import { isDeepStrictEqual as same } from "node:util";

/** Whether two windows have the same bar, parts, buttons and places, to the pixel. A side that wasn't measured is never right. */
export function exactly(ours, plain) {
  if (!ours || !plain) return { same: false, missing: true };
  const keys = ["theme", "look", "page", "bar", "parts", "buttons", "run", "panel"];
  const different = keys.filter((key) => ours[key] === undefined || !same(ours[key], plain[key]));
  const parts = Object.keys({ ...ours.parts, ...plain.parts }).filter((name) => !same(ours.parts?.[name], plain.parts?.[name]));
  return { same: !different.length, different, parts: parts.map((name) => name.replace(/^workbench\.parts\./, "")) };
}

/** The old patch has to fail in a light theme for the right reason: at least one text was measured and can't be read. */
export function caught(texts) {
  const list = Object.values(texts);
  return list.some((one) => one.measured && one.ratio < 4.5);
}

/** With the old rule put back, exactly the new tests fail and every other one passes. */
export function onlyThese(failed, wanted) {
  return failed.length === wanted.length && same(failed.map((test) => test.title).sort(), [...wanted].sort());
}

/** The Settings page found our setting by its name and doesn't show the internal one. */
export const settingsRight = (keys) =>
  keys.length >= 30 && keys.includes("workbench.agentWorkbench") && !keys.includes("workbench.skin");

/**
 * For a theme whose own colors are under the limit, as Solarized Light's typed text with 3.71: measured on both sides, and no
 * weaker than in plain VS Code.
 */
export const noWeaker = (one, plain) => !!one?.measured && !!plain?.measured && one.ratio >= plain.ratio - 0.05;

/** Which buttons of the title bar differ, by number and icon, and in what. Only for the log. */
export function buttonChanges(before, now) {
  const fields = ["name", "point", "usable", "whole", "reached"];
  return Array.from({ length: Math.max(before.length, now.length) }, (_, i) => ({
    number: i + 1,
    before: before[i]?.name ?? "none",
    now: now[i]?.name ?? "none",
    fields: fields.filter((field) => !same(before[i]?.[field], now[i]?.[field])),
  }))
    .filter((one) => one.fields.length)
    .slice(0, 20);
}
