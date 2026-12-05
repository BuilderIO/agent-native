import { strict as assert } from "node:assert";
import test from "node:test";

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
