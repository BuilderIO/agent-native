import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, statSync, writeFileSync } from "node:fs";

import sources from "../sources.json" with { type: "json" };

const log = "out/reopen.tsv";
const started = statSync(log).birthtimeMs;
const rows = readFileSync(log, "utf8")
  .trimEnd()
  .split(/\r?\n/)
  .slice(1)
  .map((line) => line.split("\t"));
assert.equal(rows.length, sources.length * 2, "Incomplete Photoshop log");
const hash = (file: string) =>
  createHash("sha256").update(readFileSync(file)).digest("hex");
const results = sources
  .map(({ id, sha256 }) => {
    const name = id + ".psd";
    const copy = "out/check-" + name;
    assert.equal(hash("../input/" + name), sha256, name);
    assert(
      statSync(copy).mtimeMs <= started,
      "PSD changed after Photoshop began: " + name,
    );
    const [original, returned] = rows.filter((row) => row[0] === name);
    assert(
      original?.[1] === "original" &&
        original[2] === "opened" &&
        original[6] === "0" &&
        original.length === 8,
      name,
    );
    assert(returned?.[1] === "returned", name);
    const opened = returned[2] === "opened";
    if (opened) assert.equal(returned.length, 8, name);
    return {
      id,
      opened,
      marker: opened && returned[6] === "1",
      dimensions:
        opened && original[3] === returned[3] && original[4] === returned[4],
      layerTypes: opened && original[7] === returned[7],
      depth: opened && original[5] === returned[5],
      sha256: hash(copy),
    };
  })
  .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
const keys = ["opened", "marker", "dimensions", "layerTypes", "depth"] as const;
const totals = Object.fromEntries(
  keys.map((key) => [key, results.filter((item) => item[key]).length]),
);
writeFileSync(
  "out/results.json",
  JSON.stringify({ totals, results }, null, 2) + "\n",
  { flag: "wx" },
);
console.log(totals);
