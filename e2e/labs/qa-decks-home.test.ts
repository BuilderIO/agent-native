import { strict as assert } from "node:assert";
import test from "node:test";

import { DECKS_HOME_READ_ONLY_TARGET } from "./qa-decks-home.ts";
import { assertReadOnlyQaTarget } from "./qa-read-only.ts";

await test("decks home QA preset is read-only and checks folders and suggested templates", () => {
  const target = DECKS_HOME_READ_ONLY_TARGET;
  assert.doesNotThrow(() => assertReadOnlyQaTarget(target));
  assert.equal(target.write, "none");
  assert.equal(target.path, "/");
  assert.deepEqual(target.steps[0], {
    expectVisible: 'role=heading[name="Any raw material will do"]',
  });
  assert.ok(
    target.steps.some(
      (step) =>
        "expectVisible" in step &&
        step.expectVisible ===
          '.d2-folders-list, [data-testid="sidebar-folders-empty-state"]',
    ),
  );
  const actions = target.steps.flatMap((step) =>
    "action" in step ? [step] : [],
  );
  assert.deepEqual(
    actions.map((step) => [step.action, step.method]),
    [
      ["list-folders", "GET"],
      ["list-builtin-templates", "GET"],
    ],
  );
  assert.deepEqual(actions[0]?.input, { limit: 500 });
  assert.deepEqual(actions[1]?.expect, { "templates.0.builtIn": true });
  const hidden = target.steps.flatMap((step) =>
    "expectHidden" in step ? [step.expectHidden] : [],
  );
  assert.deepEqual(hidden, [
    '[role="alert"]:has-text("Could not load folders")',
    'button:has-text("Retry folders")',
    'section[aria-label="Suggested templates"] [role="alert"]',
  ]);
});
