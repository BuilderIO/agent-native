import { strict as assert } from "node:assert";
import test from "node:test";

import {
  MAIL_SNIPPETS_LAB_KEY as key,
  needsMailSnippetsLab,
  planSnippetsLab,
} from "./qa-mail-snippets-lab.ts";

await test("matches only explicit Mail-2 Snippets targets", () => {
  assert.equal(
    needsMailSnippetsLab({
      app: "mail-2",
      steps: [{ goto: "/settings/mail-settings-snippets" }],
    }),
    true,
  );
  assert.equal(
    needsMailSnippetsLab({
      app: "mail-2",
      verify: [{ expectVisible: ".mail2-snippet-library" }],
    }),
    true,
  );
  assert.equal(
    needsMailSnippetsLab({
      app: "mail-2",
      path: "/settings/mail-settings-snippets",
    }),
    true,
  );
  assert.equal(needsMailSnippetsLab({ app: "mail-2" }), false);
  assert.equal(
    needsMailSnippetsLab({
      app: "forms-2",
      path: "/settings/mail-settings-snippets",
    }),
    false,
  );
});

await test("read-only targets pass only when the lab is already enabled", () => {
  const readOnly = { readOnly: true };
  assert.deepEqual(
    planSnippetsLab({ [key]: { enabled: true, source: "choice" } }, readOnly),
    { enable: false },
  );
  for (const source of ["choice", "default"]) {
    assert.throws(
      () => planSnippetsLab({ [key]: { enabled: false, source } }, readOnly),
      /read-only target cannot enable/,
    );
  }
});

await test("refuses to migrate unrelated legacy labs for default snippets", () => {
  assert.deepEqual(
    planSnippetsLab({
      [key]: { enabled: false, source: "choice" },
      "mail-2.other": { enabled: true, source: "legacy" },
    }),
    { enable: true, restore: false },
  );
  assert.throws(
    () =>
      planSnippetsLab({
        [key]: { enabled: false, source: "default" },
        "mail-2.other": { enabled: true, source: "legacy" },
      }),
    /cannot be enabled while lab mail-2\.other uses a legacy state/,
  );
});

await test("plans enable and exact restore by source", () => {
  const state = (enabled: boolean, source: string) => ({
    [key]: { enabled, source, mixed: false },
  });
  assert.deepEqual(planSnippetsLab(state(true, "choice")), { enable: false });
  assert.deepEqual(planSnippetsLab(state(true, "all")), { enable: false });
  assert.deepEqual(planSnippetsLab(state(false, "choice")), {
    enable: true,
    restore: false,
  });
  assert.deepEqual(planSnippetsLab(state(false, "default")), {
    enable: true,
    restore: null,
  });
  assert.throws(() => planSnippetsLab(state(false, "host")), /host/);
  assert.throws(() => planSnippetsLab(state(false, "legacy")), /legacy/);
  assert.throws(() => planSnippetsLab({}), /unavailable/);
  assert.throws(
    () => planSnippetsLab({ [key]: { error: "unreadable" } }),
    /unavailable/,
  );
});
