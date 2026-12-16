type NudgeBase =
  | "Equal"
  | "Minus"
  | "NumpadAdd"
  | "KeyJ"
  | "KeyN"
  | "KeyK"
  | "KeyP"
  | "ArrowRight"
  | "ArrowLeft";
type NudgeModifiers = "plain" | "shift" | "primaryShift";

const BASE_BY_KEY_CODE = new Map<number, NudgeBase>([
  [187, "Equal"],
  [189, "Minus"],
  [109, "Minus"],
  [107, "NumpadAdd"],
  [74, "KeyJ"],
  [78, "KeyN"],
  [75, "KeyK"],
  [80, "KeyP"],
  [39, "ArrowRight"],
  [37, "ArrowLeft"],
]);

const BASE_BY_CODE = new Map<string, NudgeBase>([
  ["Equal", "Equal"],
  ["Minus", "Minus"],
  ["NumpadSubtract", "Minus"],
  ["NumpadAdd", "NumpadAdd"],
  ["KeyJ", "KeyJ"],
  ["KeyN", "KeyN"],
  ["KeyK", "KeyK"],
  ["KeyP", "KeyP"],
  ["ArrowRight", "ArrowRight"],
  ["ArrowLeft", "ArrowLeft"],
]);

const BASE_BY_KEY = new Map<string, NudgeBase>([
  ["=", "Equal"],
  ["+", "Equal"],
  ["-", "Minus"],
  ["_", "Minus"],
  ["j", "KeyJ"],
  ["n", "KeyN"],
  ["k", "KeyK"],
  ["p", "KeyP"],
  ["arrowright", "ArrowRight"],
  ["arrowleft", "ArrowLeft"],
]);

const FORWARD_BASES = new Set<NudgeBase>([
  "Equal",
  "NumpadAdd",
  "KeyJ",
  "KeyN",
  "ArrowRight",
]);

const REPEAT_DELAY_MS = 250;
const REPEAT_INTERVAL_MS = 65;
const FAILSAFE_MS = 2000;

function resolveBase(event: KeyboardEvent): NudgeBase | null {
  const numeric = event.keyCode || event.which;
  if (numeric) return BASE_BY_KEY_CODE.get(numeric) ?? null;
  return (
    BASE_BY_CODE.get(event.code) ??
    BASE_BY_KEY.get(String(event.key ?? "").toLowerCase()) ??
    null
  );
}

function readModifiers(
  event: KeyboardEvent,
  platform: string,
): NudgeModifiers | null {
  const mac = /Mac|iPhone|iPad|iPod/.test(platform);
  const primary = mac ? event.metaKey : event.ctrlKey;
  const other = mac ? event.ctrlKey : event.metaKey;
  if (event.altKey || other) return null;
  if (primary) return event.shiftKey ? "primaryShift" : null;
  return event.shiftKey ? "shift" : "plain";
}

export function matchCalendarWeekNudge(
  event: KeyboardEvent,
  platform = typeof navigator === "undefined" ? "" : navigator.platform,
) {
  const base = resolveBase(event);
  if (!base) return null;
  const modifiers = readModifiers(event, platform);
  if (!modifiers) return null;
  if (modifiers !== "plain" && base !== "Equal" && base !== "Minus") {
    return null;
  }
  return {
    binding: `${base}:${modifiers}`,
    offset: FORWARD_BASES.has(base) ? 7 : -7,
  };
}

export function getCalendarWeekNudgeBase(event: KeyboardEvent): string | null {
  return resolveBase(event);
}

export function createCalendarWeekRepeater(step: () => void) {
  let held = false;
  let failsafe: ReturnType<typeof setTimeout> | undefined;
  let delay: ReturnType<typeof setTimeout> | undefined;
  let interval: ReturnType<typeof setInterval> | undefined;

  const stopRunning = () => {
    clearTimeout(delay);
    clearInterval(interval);
    delay = undefined;
    interval = undefined;
  };
  const stopAll = () => {
    clearTimeout(failsafe);
    failsafe = undefined;
    stopRunning();
  };

  return {
    press() {
      clearTimeout(failsafe);
      failsafe = setTimeout(() => {
        failsafe = undefined;
        stopRunning();
      }, FAILSAFE_MS);
      if (held) return;
      held = true;
      delay = setTimeout(() => {
        delay = undefined;
        interval = setInterval(step, REPEAT_INTERVAL_MS);
      }, REPEAT_DELAY_MS);
      step();
    },
    release() {
      held = false;
      stopAll();
    },
    dispose() {
      held = false;
      stopAll();
    },
  };
}

export type CalendarWeekRepeater = ReturnType<
  typeof createCalendarWeekRepeater
>;

export function releaseCalendarWeekRepeaters(
  repeaters: ReadonlyMap<string, CalendarWeekRepeater>,
  base: string,
) {
  const prefix = `${base}:`;
  repeaters.forEach((repeater, binding) => {
    if (binding.startsWith(prefix)) repeater.release();
  });
}
