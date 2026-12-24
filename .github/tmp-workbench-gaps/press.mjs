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

/** What the log says about one event: its kind, yes or no, and two numbers. */
const facts = ({ type, inside, there, moved, twin }) => ({ type, inside, there, moved, twin });

/** One click that must leave the window exactly where it was, for macOS and for the app itself. */
async function gesture({ press, bounds }, before, point) {
  need(same(await bounds(), before), "WINDOW_NOT_IN_PLACE");
  const { code, movedX, movedY } = await press(before, point, []);
  need(code === "OK", fixed(code));
  need(movedX === 0 && movedY === 0 && same(await bounds(), before), "CLICK_MOVED_WINDOW");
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
    if (!seen[0].inside) throw Object.assign(new Stopped("WRONG_BUTTON"), { seen: events.map(facts) });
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

const near = (a, b) => a.every((value, i) => Math.abs(value - b[i]) <= 1);
/** At least half of the way that was asked for, in the right direction, and not further. */
const followed = (moved, by) => moved.every((value, i) => value * by[i] > 0 && Math.abs(value) >= Math.abs(by[i]) / 2 && Math.abs(value) <= Math.abs(by[i]) + 1);
const inside = (b, area) =>
  b.x >= area.x && b.y >= area.y && b.x + b.width <= area.x + area.width && b.y + b.height <= area.y + area.height;

/**
 * One drag of the window. `like` is the movement it must have, give or take one pixel. Without it, any clear movement
 * that way counts and becomes what later drags are compared with. `note` gets the numbers, also when it goes wrong.
 */
async function drag(tools, point, by, { direction, area, like, note }) {
  const before = await tools.bounds();
  const [dx, dy] = like ?? by; // Where it will end. A window that went out a little less comes back a little less too.
  const facts = {
    direction,
    asked: by,
    from: [before.x, before.y],
    area: [area.x, area.y, area.width, area.height],
    room: inside({ ...before, x: before.x + dx, y: before.y + dy }, area),
  };
  try {
    need(facts.room, "NO_ROOM");
    const { code, movedX, movedY } = await tools.press(before, point, by);
    facts.helper = fixed(code);
    facts.mac = code === "OK" ? [movedX, movedY] : null;
    const read = async () => {
      const now = await tools.bounds();
      return { app: [now.x - before.x, now.y - before.y], grown: [now.width - before.width, now.height - before.height] };
    };
    // The app may hear of the new place a moment later. Both answers are written down, and the one at rest counts.
    facts.appAtOnce = (await read()).app;
    await tools.wait(500);
    Object.assign(facts, await read());
    facts.agree = !!facts.mac && facts.mac.every((value, i) => value === facts.app[i]);
    need(code === "OK", facts.helper);
    need(!facts.grown.some(Boolean), "WINDOW_RESIZED");
    need(facts.agree, "MAC_AND_APP_DISAGREE");
    need(like ? near(facts.mac, like) : followed(facts.mac, by), "WINDOW_DID_NOT_FOLLOW");
    return facts.mac;
  } finally {
    note(facts);
  }
}
/** Moves the window by a free point of its strip, and back to where it was. Says how far it went. */
export async function moveAndReturn(tools, point, { by = [60, 40], area, like, note }) {
  const start = await tools.bounds();
  const out = await drag(tools, point, by, { direction: "out", area, like, note });
  await tools.wait(800); // Not a double-click, which would zoom the window.
  const back = (all) => all.map((value) => -value);
  await drag(tools, point, back(by), { direction: "back", area, like: back(out), note });
  await tools.wait(800);
  const end = await tools.bounds();
  need(near([end.x, end.y], [start.x, start.y]) && end.width === start.width && end.height === start.height, "WINDOW_NOT_BACK");
  return out;
}
