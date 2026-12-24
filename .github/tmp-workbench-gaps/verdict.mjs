// The decisions of the check, apart from the app so that they can be tried with stand-ins.
import { createHash } from "node:crypto";
import { isDeepStrictEqual as same } from "node:util";

/** A title as a short hash, so that a failing test can be looked up in the source without printing its text. */
const hash = (title) => createHash("sha256").update(title).digest("hex").slice(0, 10);

/** The two cases of the look are rows of this one test: where VS Code shows the panel's button in each situation. */
export const panelTest = "shows the panel toggle below the tab entries of the session activity bar only while it can show there";
export const panelCases = ["lookShows", "lookInHighContrast"];

/** Whether the test has this row, as a situation and as the expected answer. */
export const hasCase = (code, name) => code.includes(`${name}: {`) && code.includes(`${name}: [`);

/** Our two rows by name, and every test that failed. A row without a certain answer never counts as passed. */
export function judge({ passed, failed }, source, compiled) {
  const passes = passed.filter((test) => test.title === panelTest).length;
  const fails = failed.filter((test) => test.title === panelTest);
  const cases = panelCases.map((name) => {
    const result = () => {
      if (!hasCase(source, name) || !hasCase(compiled, name)) return "NOT_IN_TEST";
      if (passes + fails.length !== 1) return passes + fails.length ? "MORE_THAN_ONE" : "TEST_MISSING";
      if (passes) return "PASSED";
      const [actual, expected] = ["actualJSON", "expectedJSON"].map((key) => fails[0][key]?.placement?.[name]);
      if (!Array.isArray(actual) || !Array.isArray(expected)) return "UNKNOWN";
      return same(actual, expected) ? "RIGHT_BUT_TEST_FAILED" : "WRONG";
    };
    return { case: name, result: result() };
  });
  const failures = failed.map((test) => hash(test.fullTitle ?? "")).sort();
  return { cases, failures, ok: !failures.length && cases.every((one) => one.result === "PASSED") };
}

/** Which tests failed with the mod, without it, or on both sides. */
export function compareFailures(withMod, withoutMod) {
  return {
    both: withMod.filter((test) => withoutMod.includes(test)),
    onlyWithMod: withMod.filter((test) => !withoutMod.includes(test)),
    onlyWithoutMod: withoutMod.filter((test) => !withMod.includes(test)),
  };
}

/**
 * The height of the title bar in high contrast with the look's setting on, and in plain VS Code. They differ: the editor
 * keeps the look's 34, and the Agents window keeps VS Code's own compact density, which the look's setting picks.
 * Read from the code before the run and reported each time as a difference. Any other number is a fault.
 */
export const heights = { editor: { setting: 34, plain: 35 }, agents: { setting: 35, plain: 44 } };

/** What must hold in high contrast for one window. Every value is true, false or missing, and only true is right. */
export function contrastRules(window, theme, now, { leftovers, run }) {
  const [left, top, width, height] = now.bar;
  return {
    theme: now.theme === theme,
    look_gone: now.look === false && leftovers === 0,
    // VS Code may draw a border of one pixel around the window. Whether it does so here too is compared with plain VS Code.
    bar_in_place: [0, 1].includes(top) && left === top && width === now.page[0] - 2 * top,
    bar_height_as_known: height === heights[window].setting,
    nothing_under_bar: Object.keys(now.parts).length >= 2 && Object.values(now.parts).every(([, y]) => y >= top + height - 1),
    all_in_window: Object.values(now.parts).every(([x, y, w, h]) => x >= -1 && y >= -1 && x + w <= now.page[0] + 1 && y + h <= now.page[1] + 1),
    // Which of them are cut off is compared with plain VS Code.
    buttons_there: now.buttons.length > 0,
    buttons_reached: now.buttons.some((one) => one.usable) && now.buttons.every((one) => one.reached || !one.usable),
    panel_button: now.panel.count === 1 && now.panel.inside && now.panel.reached && now.panel.usable,
    // The editor's title bar has no Run in VS Code either. `run` says where the button with its menu arrow is.
    ...(window === "agents" && { run_button: run === "center" && now.run.count > 0 && now.run.inside && now.run.reached }),
  };
}

/** The bar's distance from the left, the top and the right edge of the window. */
export const edges = ({ bar: [left, top, width], page }) => [left, top, page[0] - left - width];

/**
 * What only counts next to plain VS Code in the same theme: the same edges around the bar, and no button cut off that
 * isn't cut off there too. A side that wasn't measured is never right.
 */
export function likePlain(ours, plain) {
  if (!ours || !plain) return { bar_edges: false, cut_off: false };
  const cut = (one) => one.buttons.filter(({ whole }) => !whole).map(({ name }) => name);
  const known = cut(plain);
  const more = cut(ours).filter((name) => {
    const at = known.indexOf(name);
    if (at >= 0) known.splice(at, 1);
    return at < 0;
  });
  return { bar_edges: same(edges(ours), edges(plain)), cut_off: ours.buttons.length > 0 && plain.buttons.length > 0 && !more.length };
}

/**
 * Whether two layouts are the same from top to bottom: the bar, the same parts at the same heights, the same buttons.
 * Widths are only counted, because a person's window keeps its widths while VS Code picks new ones at a start.
 */
export function sameLayout(a, b) {
  if (!a || !b) return { same: false, missing: true };
  const names = Object.keys(a.parts);
  const parts = same(names, Object.keys(b.parts));
  const off = (indexes) =>
    parts ? Math.max(0, ...names.flatMap((name) => indexes.map((i) => Math.abs(a.parts[name][i] - b.parts[name][i])))) : -1;
  const bar = Math.max(...a.bar.map((value, i) => Math.abs(value - b.bar[i])));
  const order = (one) => one.buttons.map(({ name, usable }) => [name, usable]);
  const buttons = same(order(a), order(b));
  const upright = off([1, 3]);
  return {
    same: a.look === b.look && bar <= 1 && parts && buttons && upright >= 0 && upright <= 1,
    parts,
    buttons,
    bar,
    upright,
    sideways: off([0, 2]),
  };
}
