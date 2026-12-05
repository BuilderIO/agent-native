import assert from "node:assert/strict";
import test from "node:test";

import * as sharedTarget from "./qa-shared-target.ts";

function qaAppUrl(appBase: string, app: string, route: string): string {
  const helper = (sharedTarget as Record<string, unknown>).qaAppUrl;
  assert.equal(typeof helper, "function", "qaAppUrl export is missing");
  return (helper as typeof qaAppUrl)(appBase, app, route);
}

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
