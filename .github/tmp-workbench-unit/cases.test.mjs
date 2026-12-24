// Tries the names, reasons and endings with stand-ins: no app, no window and no real test.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";

import { casesOf, ending, locate, outcome, reasonOf, typeErrors, values } from "./cases.mjs";

const a = "src/vs/a/one.test.ts";
const b = "src/vs/b/two.test.ts";
const sources = {
  [a]: `suite('First', () => {
  test('opens a file', () => {});
  test('it\\'s fine', () => {});
  for (const os of systems) { test(\`binds every key on (\${os})\`, () => {}); }
  test.skip('left out', () => {});
  test(title, () => {});
  test('closes a file', () => {});
  view.test('not a test', 1);
});`,
  [b]: `suite('Second', () => {
  test("opens a file", () => {});
  test('closes ' + what, () => {});
  test('same', () => {});
  test('same', () => {});
});`,
};
const secret = "/Users/someone/private words";
const fail = (fields) => ({ err: secret, stack: `at ${secret}`, duration: 5, ...fields });
/** Nothing of the reporter may be in the answer, only what the source has. */
const placed = (event) => {
  const place = locate(event, sources);
  assert(!JSON.stringify(place).includes("someone") && !JSON.stringify(place).includes("words"));
  return place;
};

test("tests are numbered in the order of the file, also those without a fixed name", () => {
  const { test: tests, suite } = casesOf(sources[a]);
  assert.deepEqual(tests.map((one) => [one.number, one.name]), [
    [1, "opens a file"],
    [2, "it's fine"],
    [3, undefined],
    [4, "left out"],
    [5, undefined],
    [6, "closes a file"],
  ]);
  assert.deepEqual(suite.map((one) => one.name), ["First"]);
});
test("a fixed name gives the file, the number and the name from the source", () =>
  assert.deepEqual(placed(fail({ title: "it's fine", fullTitle: "First it's fine" })), { known: true, file: a, case: 2, name: "it's fine", reason: "OTHER" }));
test("the suite tells two tests with one name apart", () => {
  assert.equal(placed(fail({ title: "opens a file", fullTitle: "First opens a file" })).file, a);
  assert.equal(placed(fail({ title: "opens a file", fullTitle: "Second opens a file" })).file, b);
});
test("two tests with one name in one suite stay unknown", () =>
  assert.deepEqual(placed(fail({ title: "same", fullTitle: "Second same" })), { known: false, reason: "OTHER" }));
test("a name with a part from run time gives only file and number", () =>
  assert.deepEqual(placed(fail({ title: "binds every key on (secret)", fullTitle: "First binds every key on (secret)" })), { known: true, file: a, case: 3, reason: "OTHER" }));
test("a name that the source doesn't have is unknown and isn't passed on", () => {
  assert.deepEqual(placed(fail({ title: secret, fullTitle: secret })), { known: false, reason: "OTHER" });
  assert.deepEqual(placed({}), { known: false, reason: "OTHER" });
});
test("a stack names a file only from our own list", () => {
  const at = (path) => placed(fail({ title: "closes everything", fullTitle: "Second closes everything", stack: `at x (${secret}/out/${path}.js:1:2)` }));
  assert.deepEqual(at("vs/b/two.test"), { known: false, file: b, reason: "OTHER" });
  assert.deepEqual(at("vs/c/other.test"), { known: false, reason: "OTHER" });
});
test("a hook says which kind it is and the test it ran for", () => {
  assert.deepEqual(placed(fail({ title: '"after each" hook: tidy for "closes a file"', fullTitle: 'First "after each" hook: tidy for "closes a file"' })), { known: true, file: a, case: 6, name: "closes a file", hook: "after each", reason: "OTHER" });
  assert.deepEqual(placed(fail({ title: '"after all" hook: Registry leak check in "Second"', fullTitle: 'Second "after all" hook: Registry leak check in "Second"' })), { known: true, file: b, suite: 1, name: "Second", hook: "after all", reason: "OTHER" });
});
for (const [message, code] of [
  ["Timeout of 5000ms exceeded. For async tests and hooks, ensure " + secret, "TIME_LIMIT"],
  ["Error: Unexpected console output in test run. " + secret, "CONSOLE_OUTPUT"],
  ["Error: Test run should not have unexpected errors:\n" + secret, "UNEXPECTED_ERROR"],
  ["Suite 'x' changed global registries that other test files share. " + secret, "REGISTRY_CHANGED"],
  ["There are 2 undisposed disposables!" + secret, "NOT_DISPOSED"],
  ["Expected values to be strictly deep-equal:\n" + secret, "COMPARISON"],
  [secret, "OTHER"],
  [undefined, "OTHER"],
])
  test("a reason is one of a few codes: " + code + (message ? "" : ", without a message"), () => assert.equal(reasonOf(message), code));

const node = (code, options) => ending(spawnSync(process.execPath, ["-e", code], { killSignal: "SIGKILL", ...options }));
test("why a command ended, tried with real commands", () => {
  assert.deepEqual(node("process.exit(0)"), { end: "EXIT", status: 0 });
  assert.deepEqual(node("process.exit(3)"), { end: "EXIT", status: 3 });
  assert.deepEqual(node("setInterval(() => {}, 1000)", { timeout: 300 }), { end: "TIME_LIMIT" });
  assert.deepEqual(node("process.stdout.write('x'.repeat(100000)); setInterval(() => {}, 1000)", { maxBuffer: 1000, timeout: 10_000 }), { end: "OUTPUT_TOO_LARGE" });
  assert.deepEqual(node("process.kill(process.pid, 'SIGTERM'); setInterval(() => {}, 1000)", { timeout: 10_000 }), { end: "SIGNAL", signal: "SIGTERM" });
  assert.deepEqual(ending(spawnSync("/nowhere/at/all")), { end: "NOT_STARTED" });
});
test("a type error gives its number, and a place only in the source", () => {
  const exists = (file) => file === a;
  const text = `${a}(12,3): error TS2322: ${secret}\nsrc/vs/gone.ts(1,1): error TS1: x\nsrc/../${a}(1,1): error TS2: x\n${secret.replace(" ", "")}(1,1): error TS3: x\nerror TS5055: ${secret}\n`;
  assert.deepEqual(typeErrors(text, exists), [{ code: 2322, file: a, line: 12 }, { code: 1 }, { code: 2 }, { code: 3 }, { code: 5055 }]);
  assert.deepEqual(typeErrors("", exists), []);
});
test("what became of a test in another run", () => {
  const run = { report: "COMPLETE", passed: [{ fullTitle: "p" }], failed: [{ fullTitle: "f" }] };
  assert.deepEqual(["p", "f", "x"].map((title) => outcome(run, title)), ["PASSED", "FAILED", "NOT_THERE"]);
  assert.equal(outcome({ ...run, report: "REPORT_NOT_FINISHED" }, "p"), "NO_REPORT");
});
test("a failed comparison shows both sides, but only what is fixed test data", () => {
  const source = "assert.deepStrictEqual({ heights, name }, { heights: [0, 44, 44, 44, 0], name: 'compact' });";
  // As VS Code's reporter writes it: the values, and beside them the text that Mocha makes of them.
  const written = (value) => JSON.stringify(value, null, 2);
  const err = "Expected values to be strictly deep-equal";
  const compare = (expected, actual) => values(fail({ err, expected: written(expected), actual: written(actual), expectedJSON: expected, actualJSON: actual }), source);
  assert.deepEqual(compare({ heights: [0, 44], name: "compact" }, { heights: [0, 0], name: "compact" }), {
    expected: { heights: [0, 44], name: "compact" },
    actual: { heights: [0, 0], name: "compact" },
  });
  const hidden = compare({ [secret]: secret, name: null }, [secret, true, undefined, { someone: "words" }]);
  assert.deepEqual(hidden, { expected: { KEY1: "TEXT", name: null }, actual: ["TEXT", true, "NOTHING", { KEY1: "TEXT" }] });
  assert.equal(values(fail({}), source), undefined);
  assert.equal(values(fail({ err: "Timeout of 5000ms exceeded", expected: "[undefined]", expectedJSON: "[undefined]" }), source), undefined);
  assert.deepEqual(compare(null, false), { expected: null, actual: false });
  assert.deepEqual(compare(Array(2000).fill(44), 1), { tooLong: true });
  assert.deepEqual(values(fail({ err, expected: "words" }), source), { expected: "TEXT", actual: "NOTHING" });
});
