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

/** One gesture that must work. The window may only have moved by `by`, for macOS and for the app itself. */
async function gesture({ press, bounds }, point, by = [0, 0]) {
  const before = await bounds();
  const moves = by.some(Boolean);
  const { code, movedX, movedY } = await press(before, point, moves ? by : []);
  need(code === "OK", /^[A-Z_]{2,30}$/.test(code) ? code : "NO_ANSWER");
  const ok =
    movedX === by[0] &&
    movedY === by[1] &&
    same(await bounds(), { ...before, x: before.x + by[0], y: before.y + by[1] });
  need(ok, moves ? "WINDOW_DID_NOT_FOLLOW" : "CLICK_MOVED_WINDOW");
}

/** One real click on one button. All its events must go through that button, once each. */
export async function clickButton(tools, point, { act = false } = {}) {
  need(await tools.arm(point, act), "NO_BUTTON_THERE");
  await gesture(tools, point);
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
  await gesture(tools, point, [dx, dy]);
  await tools.wait(800); // Not a double-click, which would zoom the window.
  await gesture(tools, point, [-dx, -dy]);
  await tools.wait(800);
}
