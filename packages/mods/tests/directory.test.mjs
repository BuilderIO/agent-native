import assert from "node:assert/strict";
import { test } from "node:test";

import { directoryResults } from "../src/directory.ts";
const revision = "a".repeat(40);
const data = {
  apps: [{ id: "t3", name: "T3 Code", repo: "pingdotgg/t3code" }],
};
const app = { repo: "zoe/paint", name: "Paint", id: "123", revision };
const mod = {
  id: "t3",
  repo: "maya/mods",
  revision,
  path: "mods/brush",
  listing: { title: "Brush", summary: "Paint faster" },
  checks: { basic: "passed" },
  mod: { app: "t3", target: { repo: "zoe/paint" }, author: "official" },
};
test("search finds listed GitHub apps and their mods without borrowing an official label", () => {
  const result = directoryResults(data, "paint", [app], [mod]);
  assert.equal(result.apps[0].ref, "zoe/paint@" + revision);
  assert.equal(result.mods[0].author, "maya");
  assert.equal(result.mods[0].app, "zoe/paint");
  assert.equal(result.mods[0].origin, "community");
  assert.equal(
    result.mods[0].url,
    "https://github.com/maya/mods/tree/" + revision + "/mods/brush",
  );
  assert.equal(directoryResults(data, "maya", [], [mod]).mods.length, 1);
  assert.equal(
    directoryResults(data, "", [], [mod], (r) => r === "pingdotgg/t3code").mods
      .length,
    0,
  );
});
test("never return unsafe or withdrawn references", () => {
  assert.deepEqual(
    directoryResults(
      data,
      "paint",
      [
        { ...app, revision: "main" },
        { ...app, blocked: true },
      ],
      [
        { ...mod, revoked: true },
        { ...mod, path: "mods/../secret" },
        { ...mod, checks: { basic: "failed" } },
        { ...mod, listing: { title: "paint\x1b" } },
      ],
    ),
    { apps: [], mods: [] },
  );
});
