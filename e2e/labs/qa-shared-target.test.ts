import { strict as assert } from "node:assert";
import test from "node:test";

import * as sharedTarget from "./qa-shared-target.ts";
import { validateSharedObjectTarget } from "./qa-shared-target.ts";

const origin = "https://labs.agent-native.com";
const target = {
  app: "content-2",
  sharedObject: { peerSlot: "2" },
  write: "shared-object",
};
const validate = (
  value: Parameters<typeof validateSharedObjectTarget>[0] = target,
  slot = "1",
  mode = true,
  url = origin,
) => validateSharedObjectTarget(value, slot, mode, url);

await test("shared-object QA accepts only supported owned fixtures", () => {
  for (const app of ["content-2", "meeting-notes-2"])
    assert.doesNotThrow(() => validate({ ...target, app }));
  assert.doesNotThrow(() =>
    validateSharedObjectTarget({ app: "other" }, "", false, ""),
  );
  assert.throws(() => validate({ ...target, app: "calendar-2" }));
  assert.throws(() => validate({ ...target, write: "other" }));
  assert.throws(() =>
    validateSharedObjectTarget(
      { app: "content-2", write: "shared-object" },
      "1",
      true,
      origin,
    ),
  );
});

await test("shared-object QA requires distinct valid slots and labs authentication", () => {
  for (const slot of ["2", "0", "6", "12", "", " 1"])
    assert.throws(() => validate(target, slot));
  for (const peerSlot of ["0", "6", "12", "", undefined, 2])
    assert.throws(() =>
      validate({
        ...target,
        sharedObject: { peerSlot },
      } as unknown as typeof target),
    );
  assert.throws(() => validate(target, "1", false));
  for (const url of [
    "https://personal.example",
    `${origin}/`,
    "http://labs.agent-native.com",
  ])
    assert.throws(() => validate(target, "1", true, url));
});

await test("shared-object QA rejects arbitrary steps, verification, and cleanup", () => {
  for (const key of ["steps", "verify", "cleanup"])
    assert.throws(() => validate({ ...target, [key]: [{ action: "delete" }] }));
  assert.doesNotThrow(() =>
    validate({ ...target, steps: [], verify: [], cleanup: [] }),
  );
});

const appBase = "https://labs.agent-native.com/content-2";
const appUrl = (route: string) => {
  assert.equal(
    typeof sharedTarget.qaAppUrl,
    "function",
    "qaAppUrl export is missing",
  );
  return sharedTarget.qaAppUrl(appBase, "content-2", route);
};

await test("QA app URLs do not duplicate an app-prefixed route", () => {
  assert.equal(appUrl("/content-2"), `${appBase}/`);
  assert.equal(appUrl("/content-2/"), `${appBase}/`);
  assert.equal(appUrl("/content-2/docs/a?x=1"), `${appBase}/docs/a?x=1`);
  assert.equal(appUrl("/content-2?screen=a"), `${appBase}/?screen=a`);
  assert.equal(appUrl("/content-2#top"), `${appBase}/#top`);
});

await test("QA app URLs leave ordinary app-relative routes unchanged", () => {
  assert.equal(appUrl("/"), `${appBase}/`);
  assert.equal(appUrl("/docs"), `${appBase}/docs`);
  assert.equal(appUrl("docs"), `${appBase}/docs`);
  assert.equal(appUrl("?screen=a"), `${appBase}/?screen=a`);
});

await test("QA app URLs do not strip similarly named prefixes", () => {
  assert.equal(appUrl("/content-20/x"), `${appBase}/content-20/x`);
  assert.equal(appUrl("/content-2x"), `${appBase}/content-2x`);
});
