// Tries the rules of this check with made-up reports: no build, no app.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

import { cases, runButton, titleBarRow } from "./cases.mjs";
import { refused } from "./guarded.mjs";
import { judge, judgeOnly, read } from "./judge.mjs";

const here = (name) => readFileSync(join(import.meta.dirname, name));
const patch = readFileSync(process.env.PATCH);
const config = JSON.parse(here("config.json"));

const waits = (...opened) => ({ opened, waiting: [] });
const switched = { questions: 0, cleared: [], opened: ["/existing-b"], tabs: ["/existing-b", "/existing-c"] };
/** What each test compares on the code before the repair, according to reading that code. */
const old = {
  TAB_HANGS: { during: waits("/existing-b") },
  CLOSED_TAB_WAITS: { during: waits("/existing-b") },
  TAB_IN_EDITOR: { during: waits("/existing-b") },
  CLOSE_EDITED_TEXT: { ...switched, isEditing: true },
  CLOSE_EDITED_FILE: { ...switched, isEditing: true },
  NEXT_IN_EDITOR: {
    questions: 0,
    cleared: [],
    opened: ["/existing-c"],
    tabs: ["/existing-a", "/existing-c", "/existing-d"],
  },
  EDITOR_DURING_WAIT: ["click", "close"].map((act) => ({
    act,
    during: ["/existing-b"],
    opened: ["/existing-b"],
    titles: act === "click" ? ["/existing-a", "/existing-b", "/existing-c"] : ["/existing-b", "/existing-c"],
  })),
  ALL_IN_EDITORS: {
    hidden: { questions: 0, cleared: [], opened: [], tabs: ["/existing-a", "/existing-b"] },
    shown: ["/existing-b"],
  },
  CLOSE_COMES_TO_FRONT: { questions: 0, opened: [], length: 3 },
  INLINE_TEXT_KEPT: { closed: [true, true], again: ["", ""] },
};
const gone = (tab, ...opened) => ({
  asking: {
    questions: 0,
    cleared: [],
    opened,
    tabs: ["a", "b", "c"].filter((name) => name !== tab).map((name) => "/existing-" + name),
  },
});
const oldValue = (id) =>
  old[id] ??
  (id.startsWith("CLOSE_")
    ? id.startsWith("CLOSE_BACK_")
      ? gone("b")
      : gone("a", "/existing-b")
    : id.startsWith("TAB_WAITS_")
    ? { during: waits("new", "/existing-b", "/existing-c") }
    : id.startsWith("EDITED_MESSAGE_")
      ? { asking: waits("/existing-b") }
      : { during: waits("/existing-b") });

const line = (kind, value) => JSON.stringify([kind, value]);
function report({ pass = [], fail = [], stats = {}, noise = "" }) {
  return [
    noise,
    line("start", { total: pass.length + fail.length }),
    ...pass.map((title) => line("pass", { title, fullTitle: "S " + title })),
    ...fail.map((item) => line("fail", { fullTitle: "S " + item.title, ...item })),
    line("end", { passes: pass.length, failures: fail.length, ...stats }),
  ].join("\n");
}
const titles = cases.map((item) => item.title);
const good = () => read(report({ pass: [...titles, "other"] }));
const faults = cases.filter((item) => item.fault);
const failing = (change = {}) =>
  faults.map((item) => ({
    title: item.title,
    actualJSON: oldValue(item.id),
    expectedJSON: false,
    ...change[item.id],
  }));
const shown = (change) =>
  read(
    report({
      pass: ["other", ...cases.filter((item) => !item.fault).map((c) => c.title)],
      fail: failing(change),
    }),
  );

test("the files belong together", () => {
  const sha = (data) => createHash("sha256").update(data).digest("hex");
  assert.equal(sha(patch), config.patchSha256);
  assert.equal(sha(here("before.patch")), config.beforeSha256);
  const switched = [
    ...here("before.patch").toString().matchAll(/^diff --git a\/(\S+) b\/\1$/gm),
  ].map((m) => m[1]);
  assert.deepEqual(switched, Object.keys(config.beforeBlobs));
  assert(switched.every((file) => !file.includes("/test/")));
});
test("every listed test is in the patch, once in the list", () => {
  assert.equal(new Set(titles).size, titles.length);
  const added = patch.toString();
  for (const title of titles) {
    // A title with a varying part is checked up to that part.
    const found = [title, title.replace(/(?<=\bis |when ).*$/, ""), title.replace(/^(Keep all|Undo)/, ""),
      title.replace(/^(codex|claude)(?= receives)/, "").replace(/ \(look: \w+\)$/, ""),
      title.replace(/^closing the tab of (.*) asks (first and|nothing) .*$/, "$1")];
    assert(found.some((part) => part.length > 30 && added.includes(part.replaceAll("'", "\\'")) || added.includes(part)), title);
  }
});
test("the expected result is a proof", () => {
  const verdict = judge(cases, good(), shown());
  assert.deepEqual(verdict.results.filter((result) => !result.ok), []);
  assert(verdict.ok);
});
test("passing on the old code is no proof", () => {
  const verdict = judge(cases, good(), good());
  assert(!verdict.ok);
  assert.equal(verdict.results.filter((r) => !r.ok).length, faults.length);
});
test("breaking for another reason is no proof", () => {
  for (const broken of [
    // What the runner reports for an error that compares nothing, such as a missing function or a time limit.
    { actualJSON: "[undefined]", expectedJSON: "[undefined]" },
    { actualJSON: undefined },
    { actualJSON: null },
    { actualJSON: { during: waits(), asking: waits() } },
  ])
    for (const { id } of faults) {
      const verdict = judge(cases, good(), shown({ [id]: broken }));
      assert(!verdict.ok);
      const bad = verdict.results.filter((result) => !result.ok);
      assert.deepEqual(bad.map((r) => [r.id, r.before]), [[id, "OTHER_FAILURE"]]);
    }
});
test("a test that didn't run, ran twice or fails on the repaired code is no proof", () => {
  const without = read(report({ pass: [...titles.slice(1), "other"] }));
  assert.equal(judge(cases, without, shown()).results[0].after, "MISSING");
  const twice = read(report({ pass: [...titles, titles[0]] }));
  assert.equal(judge(cases, twice, shown()).results[0].after, "MORE_THAN_ONE");
  const red = read(
    report({ pass: titles.slice(1), fail: [{ title: titles[0], actualJSON: 1 }] }),
  );
  for (const run of [without, twice, red]) assert(!judge(cases, run, shown()).ok);
});
test("another test that fails only on the repaired code stops it", () => {
  const extra = { title: "secret name", actualJSON: 1 };
  const red = read(report({ pass: titles, fail: [extra] }));
  const verdict = judge(cases, red, shown());
  assert(!verdict.ok);
  assert.equal(verdict.others.onlyAfter.length, 1);
  assert(!JSON.stringify(verdict).includes("secret"));
  const both = read(
    report({
      pass: cases.filter((item) => !item.fault).map((c) => c.title),
      fail: [...failing(), extra],
    }),
  );
  assert(judge(cases, red, both).ok);
  assert.equal(judge(cases, red, both).others.both.length, 1);
});
test("the Run button's tests must all run and pass, and none at all is a fault", () => {
  const names = runButton.cases.map((item) => item.title);
  assert.equal(names.length, 3);
  assert(names.every((name) => !titles.includes(name)));
  assert(patch.includes(names[1])); // The one that the patch adds.
  const ok = (run, list = runButton.cases) => judgeOnly(list, read(report(run))).ok;
  assert(ok({ pass: names }));
  assert(!ok({ pass: names.slice(1) }));
  assert(!ok({ pass: ["other"] }));
  assert(!ok({ pass: [...names, names[0]] }));
  assert(!ok({ pass: names, fail: [{ title: "other" }] }));
  assert(!ok({ pass: names }, []));
  assert.throws(() => ok({}), { message: "NOTHING_PASSED" });
  const [{ title }] = titleBarRow.cases;
  assert.equal(titleBarRow.only, title);
  assert(patch.includes(title) && /^[\w ,]+$/.test(title)); // Safe as the pattern that picks the test.
  assert(ok({ pass: [title] }, titleBarRow.cases));
  assert(!ok({ pass: ["other"] }, titleBarRow.cases));
});
test("an incomplete report has its own code", () => {
  const code = (text, message) => assert.throws(() => read(text), { message });
  code("", "REPORT_NOT_FINISHED");
  code(line("pass", { title: "a" }), "REPORT_NOT_FINISHED");
  code(report({}), "NOTHING_PASSED");
  code(report({ pass: ["a"], stats: { passes: 2 } }), "COUNT_DIFFERS");
  code('["pass",{"title"', "REPORT_BROKEN");
  code(report({ pass: ["a"] }) + "\n" + line("end", {}), "REPORT_ENDS_TWICE");
  assert.equal(read(report({ pass: ["a"], noise: "Using 1 worker" })).passed.length, 1);
});
test("a refused download is noticed", () => {
  assert(refused("Request failed with 403"));
  assert(!refused("added 403 packages"));
});
