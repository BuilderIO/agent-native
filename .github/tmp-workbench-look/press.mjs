// The rules for the real mouse, apart from the app so that they can be tried with stand-ins.
// Whatever isn't exactly as expected stops the case. No other gesture follows. The one exception is a click that safely
// had no effect: the window stayed, the mouse helper found nothing wrong, and the page heard nothing.
import { Unsafe, fixed } from "./rules.mjs";

export class Stopped extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}
const need = (ok, code) => {
  if (!ok) throw new Stopped(code);
};
const same = (a, b) =>
  ["x", "y", "width", "height"].every((key) => a[key] === b[key]);

const shifted = (from, [dx, dy]) => ({ ...from, x: from.x + dx, y: from.y + dy });

/**
 * One gesture that must work, from exactly `before`. The window may only have moved by `by`, for macOS and for the app
 * itself. The mouse helper compares `before` with macOS once more right before it presses.
 */
async function gesture({ press, bounds }, before, point, by = [0, 0]) {
  need(same(await bounds(), before), "WINDOW_NOT_IN_PLACE");
  const moves = by.some(Boolean);
  const { code, movedX, movedY } = await press(before, point, moves ? by : []);
  need(code === "OK", fixed(code));
  const ok =
    movedX === by[0] &&
    movedY === by[1] &&
    same(await bounds(), shifted(before, by));
  need(ok, moves ? "WINDOW_DID_NOT_FOLLOW" : "CLICK_MOVED_WINDOW");
}

/**
 * One real click on one button. All its events must go through that button, once each. The page only acts on it when
 * `act` names the one button that may.
 */
export async function clickButton(tools, point, { act } = {}) {
  need(await tools.arm(point, act), "NO_BUTTON_THERE");
  await gesture(tools, await tools.bounds(), point);
  const types = ["mousedown", "mouseup", "click"];
  let events = await tools.events();
  if (!types.every((type) => events.some((e) => e.type === type))) {
    await tools.wait(500); // The last one may still be on its way.
    events = await tools.events();
  }
  if (!events.some((e) => types.includes(e.type))) {
    const error = new Stopped("CLICK_MISSING");
    // A disabled button still gets the pointer events. A strip that drags the window keeps those too.
    error.pointer = events.some((e) => e.type === "pointerdown");
    throw error;
  }
  for (const type of types) {
    const seen = events.filter((e) => e.type === type);
    if (!seen.length) throw Object.assign(new Stopped("CLICK_MISSING"), { seen: events.map((e) => e.type) });
    need(seen.length === 1, "PRESSED_TWICE");
    need(seen[0].inside, "WRONG_BUTTON");
  }
}
/** Clicks every button. Returns those that got no click at all, and stops at anything else. */
export async function clickButtons(tools, buttons) {
  need(buttons.length, "NO_BUTTONS");
  const missed = [];
  try {
    for (const { point, number, name } of buttons)
      await clickButton(tools, point).catch((error) => {
        if (error.code !== "CLICK_MISSING" || error.pointer === undefined) {
          if (error instanceof Stopped || error instanceof Unsafe) error.button = { number, name };
          throw error;
        }
        missed.push({ number, name, pointer: error.pointer });
      });
  } finally {
    await tools.disarm();
  }
  return missed;
}

/** Moves the window by a free point of its strip, and back to exactly where it was. */
export async function moveAndReturn(tools, point, [dx, dy] = [60, 40]) {
  need(point, "NO_STRIP");
  const start = await tools.bounds();
  await gesture(tools, start, point, [dx, dy]);
  await tools.wait(800); // Not a double-click, which would zoom the window.
  await gesture(tools, shifted(start, [dx, dy]), point, [-dx, -dy]);
  await tools.wait(800);
  need(same(await tools.bounds(), start), "WINDOW_NOT_BACK");
}
