import { strict as assert } from "node:assert";
import test from "node:test";

import { DECKS_HOME_READ_ONLY_TARGET } from "./qa-decks-home.ts";
import { assertReadOnlyQaTarget } from "./qa-read-only.ts";

await test("decks home QA preset is read-only and checks folders and suggested templates", () => {
  const target = DECKS_HOME_READ_ONLY_TARGET;
  assert.doesNotThrow(() => assertReadOnlyQaTarget(target));
  assert.equal(target.write, "none");
  assert.equal(
    target.steps[1]?.expectVisible,
    'role=heading[name="Any raw material will do"]',
  );
  assert.ok(
    target.steps.some(
      (step) =>
        "expectVisible" in step &&
        step.expectVisible ===
          '.d2-folders-list, [data-testid="sidebar-folders-empty-state"]',
    ),
  );
  const actions = target.steps.filter((step) => "action" in step);
  assert.deepEqual(
    actions.map((step) => [step.action, step.method]),
    [
      ["list-folders", "GET"],
      ["list-builtin-templates", "GET"],
    ],
  );
  assert.deepEqual(actions[0]?.input, { limit: 500 });
  const hidden = target.steps.flatMap((step) =>
    "expectHidden" in step ? [step.expectHidden] : [],
  );
  assert.equal(hidden.length, 2);
  assert.match(hidden[0], /Could not load folders/);
  assert.match(hidden[1], /Suggested templates.*\[role="alert"\]/);
});
