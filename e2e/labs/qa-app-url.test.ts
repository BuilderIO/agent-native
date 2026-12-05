import assert from "node:assert/strict";
import test from "node:test";

import { qaAppUrl } from "./qa-app-url.ts";

const base = "https://labs.agent-native.com/content-2";

test("app-prefixed root, path, and query do not duplicate the app segment", () => {
  assert.equal(qaAppUrl(base, "content-2", "/content-2"), `${base}/`);
  assert.equal(qaAppUrl(base, "content-2", "/content-2/"), `${base}/`);
  assert.equal(
    qaAppUrl(base, "content-2", "/content-2/docs/a?x=1"),
    `${base}/docs/a?x=1`,
  );
  assert.equal(
    qaAppUrl(base, "content-2", "/content-2?screen=a"),
    `${base}/?screen=a`,
  );
});

test("ordinary app-relative routes are unchanged", () => {
  assert.equal(qaAppUrl(base, "content-2", "/"), `${base}/`);
  assert.equal(qaAppUrl(base, "content-2", "/docs"), `${base}/docs`);
  assert.equal(qaAppUrl(base, "content-2", "docs"), `${base}/docs`);
  assert.equal(qaAppUrl(base, "content-2", "?screen=a"), `${base}/?screen=a`);
});

test("similarly named prefixes are not stripped", () => {
  assert.equal(
    qaAppUrl(base, "content-2", "/content-20/x"),
    `${base}/content-20/x`,
  );
  assert.equal(
    qaAppUrl(base, "content-2", "/content-2x"),
    `${base}/content-2x`,
  );
});
