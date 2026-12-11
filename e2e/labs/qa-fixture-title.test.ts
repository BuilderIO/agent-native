import assert from "node:assert/strict";
import test from "node:test";

import {
  expectContent2FixtureTitleSearchable,
  isContent2FixtureTitleOnHome,
} from "./qa-fixture-title.ts";

const title = `QA board demo content-2 ${"a1".repeat(16)} web content`;
const home = "https://labs.example/content-2/home";

await test("only an exact Content-2 fixture title on home uses search", () => {
  assert.equal(isContent2FixtureTitleOnHome("content-2", home, title), true);
  assert.equal(
    isContent2FixtureTitleOnHome("content-2", `${home}?x=1`, title),
    true,
  );
  assert.equal(
    isContent2FixtureTitleOnHome(
      "content-2",
      "https://labs.example/content-2/p/1",
      title,
    ),
    false,
  );
  assert.equal(
    isContent2FixtureTitleOnHome("content-2", home, "Recents"),
    false,
  );
  assert.equal(
    isContent2FixtureTitleOnHome("content-2", home, `${title} extra`),
    false,
  );
  assert.equal(isContent2FixtureTitleOnHome("forms-2", home, title), false);
});

await test("search fallback requires the exact title in results", async () => {
  const asked: unknown[] = [];
  await expectContent2FixtureTitleSearchable(async (input) => {
    asked.push(input);
    return { results: [{ title: "other" }, { title }] };
  }, title);
  assert.deepEqual(asked, [{ query: title, titleOnly: true }]);

  for (const out of [
    { results: [] },
    { results: [{ title: `${title} copy` }] },
    { results: undefined },
    null,
  ]) {
    await assert.rejects(
      expectContent2FixtureTitleSearchable(async () => out, title),
    );
  }
  await assert.rejects(
    expectContent2FixtureTitleSearchable(async () => {
      throw new Error("HTTP 500");
    }, title),
    /HTTP 500/,
  );
});
