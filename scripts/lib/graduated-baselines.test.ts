import assert from "node:assert/strict";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";

import {
  applyGraduatedBaseline,
  compareGraduatedBaselines,
  GRADUATED_BASELINE_PATH,
  graduatedTemplateOf,
  parseGraduatedBaselines,
} from "./graduated-baselines.mjs";

const roots: string[] = [];
after(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true });
});

function repo(baseline?: object) {
  const root = mkdtempSync(path.join(os.tmpdir(), "graduated-baselines-"));
  roots.push(root);
  mkdirSync(path.join(root, "scripts"), { recursive: true });
  if (baseline) {
    writeFileSync(
      path.join(root, GRADUATED_BASELINE_PATH),
      JSON.stringify(baseline),
    );
  }
  return root;
}

const f = (file: string, n = 1) =>
  Array.from({ length: n }, (_, line) => ({ file, line }));
const fileOf = (finding: { file: string }) => finding.file;

void describe("graduated baselines", () => {
  void it("only names the graduated templates", () => {
    assert.equal(
      graduatedTemplateOf("templates/mail-2/app/a.ts"),
      "templates/mail-2",
    );
    assert.equal(graduatedTemplateOf("templates/mail/app/a.ts"), null);
    assert.equal(graduatedTemplateOf("templates/mail-22/a.ts"), null);
  });

  void it("rejects a malformed baseline", () => {
    assert.throws(() => parseGraduatedBaselines("[]"));
    assert.throws(() => parseGraduatedBaselines('{"templates/mail":{}}'));
    assert.throws(() =>
      parseGraduatedBaselines(
        '{"templates/mail-2":{"g":{"templates/calendar-2/a.ts":1}}}',
      ),
    );
    assert.throws(() =>
      parseGraduatedBaselines(
        '{"templates/mail-2":{"g":{"templates/mail-2/a.ts":0}}}',
      ),
    );
  });

  void it("tolerates a file up to its count and nothing else", () => {
    const root = repo({
      "templates/mail-2": { g: { "templates/mail-2/a.ts": 2 } },
    });
    const run = (findings: Array<{ file: string; line: number }>) =>
      applyGraduatedBaseline("g", findings, fileOf, { root, update: false });
    assert.equal(run(f("templates/mail-2/a.ts", 2)).remaining.length, 0);
    assert.equal(run(f("templates/mail-2/a.ts", 3)).remaining.length, 3);
    assert.equal(run(f("templates/mail-2/b.ts", 1)).remaining.length, 1);
    assert.equal(run(f("templates/mail/a.ts", 1)).remaining.length, 1);
    assert.equal(
      applyGraduatedBaseline("other", f("templates/mail-2/a.ts"), fileOf, {
        root,
        update: false,
      }).remaining.length,
      1,
    );
  });

  void it("asks for a lower record after a full scan measures less", () => {
    const root = repo({
      "templates/mail-2": {
        g: { "templates/mail-2/a.ts": 2, "templates/mail-2/gone.ts": 1 },
      },
    });
    const partial = applyGraduatedBaseline(
      "g",
      f("templates/mail-2/a.ts", 1),
      fileOf,
      {
        root,
        update: false,
      },
    );
    assert.deepEqual(partial.stale, []);
    const full = applyGraduatedBaseline(
      "g",
      f("templates/mail-2/a.ts", 1),
      fileOf,
      {
        root,
        fullScan: true,
        update: false,
      },
    );
    assert.equal(full.stale.length, 2);
  });

  void it("writes measured counts when asked to update", () => {
    const root = repo({
      "templates/mail-2": { keep: { "templates/mail-2/k.ts": 4 } },
    });
    applyGraduatedBaseline(
      "g",
      [
        ...f("templates/mail-2/b.ts", 2),
        ...f("templates/calendar-2/c.ts", 1),
        ...f("src/x.ts"),
      ],
      fileOf,
      { root, update: true },
    );
    assert.deepEqual(
      JSON.parse(
        readFileSync(path.join(root, GRADUATED_BASELINE_PATH), "utf8"),
      ),
      {
        "templates/calendar-2": { g: { "templates/calendar-2/c.ts": 1 } },
        "templates/mail-2": {
          g: { "templates/mail-2/b.ts": 2 },
          keep: { "templates/mail-2/k.ts": 4 },
        },
      },
    );
  });

  void it("lets a graduating branch write a new template and then only lower it", () => {
    const base = { "templates/mail-2": { g: { "templates/mail-2/a.ts": 3 } } };
    assert.deepEqual(compareGraduatedBaselines({}, base), []);
    assert.deepEqual(
      compareGraduatedBaselines(base, {
        "templates/mail-2": { g: { "templates/mail-2/a.ts": 2 } },
      }),
      [],
    );
    assert.equal(
      compareGraduatedBaselines(base, {
        "templates/mail-2": { g: { "templates/mail-2/a.ts": 4 } },
      }).length,
      1,
    );
    assert.equal(
      compareGraduatedBaselines(base, {
        "templates/mail-2": { g: { "templates/mail-2/new.ts": 1 } },
      }).length,
      1,
    );
    assert.deepEqual(
      compareGraduatedBaselines(base, {
        ...base,
        "templates/calendar-2": { g: { "templates/calendar-2/a.ts": 9 } },
      }),
      [],
    );
  });
});
