// The rules for the real mouse, apart from the app so that they can be tried with stand-ins.
// Whatever isn't exactly as expected stops the case. No other gesture follows.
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
  need(code === "OK", /^[A-Z_]{2,30}$/.test(code) ? code : "NO_ANSWER");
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
  const events = await tools.events();
  for (const type of ["mousedown", "mouseup", "click"]) {
    const seen = events.filter((e) => e.type === type);
    need(seen.length === 1, seen.length ? "PRESSED_TWICE" : "CLICK_MISSING");
    need(seen[0].inside, "WRONG_BUTTON");
  }
}
export async function clickButtons(tools, points) {
  need(points.length, "NO_BUTTONS");
  try {
    for (const point of points) await clickButton(tools, point);
  } finally {
    await tools.disarm();
  }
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
