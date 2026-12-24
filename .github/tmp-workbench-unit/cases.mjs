// Says which test failed without passing on what the reporter wrote: only a file from our own list, the number of the test in
// that file, and its name where the source has it as fixed text. Whatever doesn't fit exactly one place is unknown.

/** The fixed text of a string in the source, or nothing when a part of it is only known at run time. */
function fixedText(quote, raw) {
  if (quote === "`" && raw.includes("${")) return;
  if (/\\[^'"`\\n]/.test(raw)) return;
  return raw.replace(/\\(.)/gs, (_, char) => (char === "n" ? "\n" : char));
}
/** What a title with run-time parts looks like. Too little fixed text says nothing. */
function shape(quote, raw) {
  if (quote !== "`" || /\\/.test(raw)) return;
  const parts = raw.split(/\$\{[^{}`]*\}/);
  if (parts.length < 2 || parts.some((part) => part.includes("${")) || parts.join("").trim().length < 12) return;
  return new RegExp("^" + parts.map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("[^]*") + "$");
}

/** Every test and suite in one source file, numbered in the order of the file. */
export function casesOf(source) {
  const found = { test: [], suite: [] };
  for (const call of source.matchAll(/(?<![\w.$])(test|suite)(?:\.(?:skip|only))?\(/g)) {
    const list = found[call[1]];
    const one = { number: list.length + 1 };
    list.push(one);
    const text = /^\s*(['"`])((?:\\[^]|(?!\1)[^\\])*)\1\s*,/.exec(source.slice(call.index + call[0].length, call.index + 2000));
    if (!text) continue;
    one.name = fixedText(text[1], text[2]);
    if (one.name === undefined) one.shape = shape(text[1], text[2]);
  }
  return found;
}

const reasons = {
  TIME_LIMIT: /^(?:Error: )?Timeout of \d+ms exceeded/,
  CONSOLE_OUTPUT: /Unexpected console output in test run/,
  UNEXPECTED_ERROR: /Test run should not have unexpected errors/,
  REGISTRY_CHANGED: /changed global registries that other test files share/,
  NOT_DISPOSED: /undisposed disposables/,
  COMPARISON: /^(?:AssertionError[^:]*: )?Expected (?:values|"actual")/,
};
/** One of a few fixed codes. */
export const reasonOf = (message) => Object.keys(reasons).find((code) => reasons[code].test(message ?? "")) ?? "OTHER";

const hooks = ["before all", "before each", "after each", "after all"];

/** `sources` has the text of every test file of this run by its path in the source. */
export function locate(event, sources) {
  const title = String(event.title ?? "");
  const full = String(event.fullTitle ?? "");
  const hook = /^"([a-z ]+)" hook[^]*? (for|in) "([^]*)"$/.exec(title);
  const common = {
    ...(title.startsWith('"') && hooks.some((kind) => title.startsWith(`"${kind}" hook`)) ? { hook: hooks.find((kind) => title.startsWith(`"${kind}" hook`)) } : {}),
    reason: reasonOf(event.err),
  };
  const kind = hook?.[2] === "in" ? "suite" : "test";
  const wanted = hook ? hook[3] : title;
  const read = Object.entries(sources).map(([file, text]) => ({ file, ...casesOf(text) }));
  // Only our own list counts. A path in a stack is looked up there and never passed on.
  const inStack = new Set([...String(event.stack ?? "").matchAll(/\/out\/(vs\/[\w./-]+\.test)\.js/g)].map((m) => `src/${m[1]}.ts`).filter((file) => Object.hasOwn(sources, file)));
  const narrow = (places) => {
    const steps = [
      (one) => one.suites.some((name) => full.startsWith(name + " ") || full === name),
      (one) => inStack.has(one.file),
    ];
    for (const step of steps) {
      if (places.length < 2) break;
      const rest = places.filter(step);
      if (rest.length) places = rest;
    }
    return places.length === 1 ? places[0] : undefined;
  };
  const places = (fits) =>
    read.flatMap(({ file, test, suite }) =>
      ({ test, suite })[kind].filter(fits).map((one) => ({ file, number: one.number, name: one.name, suites: suite.map(({ name }) => name).filter(Boolean) })),
    );
  const named = places((one) => one.name === wanted);
  const place = named.length ? narrow(named) : narrow(places((one) => one.shape?.test(wanted)));
  if (place) return { known: true, file: place.file, [kind === "suite" ? "suite" : "case"]: place.number, ...(place.name ? { name: place.name.slice(0, 200) } : {}), ...common };
  if (inStack.size === 1) return { known: false, file: [...inStack][0], ...common };
  return { known: false, ...common };
}

/**
 * Both sides of a failed comparison, as far as they are fixed test data: numbers, yes or no, and words that the source of the
 * test has in quotes. A name from run time becomes "KEY" and any other text "TEXT". Nothing for a failure of another kind.
 */
export function values(event, source) {
  const known = (text) => text.length <= 80 && !/[\/\\@]/.test(text) && ["'", '"', "`"].some((quote) => source.includes(quote + text + quote));
  const word = (text) => /^[A-Za-z_$][\w$]{0,40}$/.test(text) && new RegExp(`(?<![\\w$])${text.replaceAll("$", "\\$")}(?![\\w$])`).test(source);
  const show = (value, depth = 0) => {
    if (value === null || typeof value === "boolean" || Number.isFinite(value)) return value;
    if (typeof value === "string") return value === "" || known(value) ? value : "TEXT";
    if (typeof value !== "object") return "NOTHING";
    if (depth > 5) return "DEEPER";
    if (Array.isArray(value)) return value.map((one) => show(one, depth + 1));
    return Object.fromEntries(Object.entries(value).map(([key, one], n) => [word(key) || known(key) ? key : `KEY${n + 1}`, show(one, depth + 1)]));
  };
  if (reasonOf(event.err) !== "COMPARISON") return;
  // Mocha has turned `expected` and `actual` into text by now. VS Code's runner keeps the values beside them.
  const side = (name) => show(Object.hasOwn(event, name + "JSON") ? event[name + "JSON"] : event[name]);
  const both = { expected: side("expected"), actual: side("actual") };
  return JSON.stringify(both).length > 3000 ? { tooLong: true } : both;
}

const signals = ["SIGKILL", "SIGTERM", "SIGABRT", "SIGSEGV", "SIGBUS", "SIGTRAP", "SIGILL", "SIGINT", "SIGHUP", "SIGPIPE"];
/** Why a command ended, in fixed words. */
export function ending({ error, signal, status }) {
  if (error?.code === "ETIMEDOUT") return { end: "TIME_LIMIT" };
  if (error?.code === "ENOBUFS") return { end: "OUTPUT_TOO_LARGE" };
  if (error) return { end: "NOT_STARTED" };
  if (signal) return { end: "SIGNAL", signal: signals.includes(signal) ? signal : "OTHER" };
  return { end: "EXIT", status: Number.isInteger(status) ? status : -1 };
}

/** TypeScript's errors as numbers, with a place only where the source has that file. */
export function typeErrors(output, exists) {
  return [...output.matchAll(/^(?:(\S+?)\((\d+),\d+\): )?error TS(\d+)/gm)].map(([, file, line, code]) =>
    file && /^src\/[\w./-]+\.tsx?$/.test(file) && !file.includes("..") && exists(file) ? { code: Number(code), file, line: Number(line) } : { code: Number(code) },
  );
}

/** What became of one test in another run: found by its full title, which stays on the Mac. */
export function outcome({ report, passed, failed }, fullTitle) {
  if (report !== "COMPLETE") return "NO_REPORT";
  if (failed.some((test) => test.fullTitle === fullTitle)) return "FAILED";
  return passed.some((test) => test.fullTitle === fullTitle) ? "PASSED" : "NOT_THERE";
}
