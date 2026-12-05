import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { qaAuthMode, prepareQaUser } from "./qa-sign-in-selectors.ts";

const workflow = (name: string) =>
  readFileSync(
    new URL(`../../.github/workflows/${name}`, import.meta.url),
    "utf8",
  );

await test("the default QA sign-in never requests a magic link", () => {
  for (const raw of [undefined, "", "  ", "legacy-password"]) {
    const mode = qaAuthMode(raw);
    assert.equal(mode.method, "legacy-password");
    assert.equal(mode.requestsMagicLink, false);
  }
  assert.equal(qaAuthMode("qa-email-link").requestsMagicLink, true);
  assert.throws(() => qaAuthMode("runner-session"), /Unsupported/);
});

await test("read-only runs sign in to an existing QA user and never create one", async () => {
  const calls: string[] = [];
  const users = {
    ensure: async () => void calls.push("ensure"),
    requireExisting: async () => void calls.push("requireExisting"),
  };
  await prepareQaUser(true, users);
  assert.deepEqual(calls, ["requireExisting"]);
  await prepareQaUser(false, users);
  assert.deepEqual(calls, ["requireExisting", "ensure"]);
});

await test("live verify defaults to password sign-in and only the canary asks for email links", () => {
  const verify = workflow("qa-live-verify.yml");
  assert.match(verify, /default: legacy-password/);
  assert.match(
    verify,
    /QA_VERIFY_AUTH: \$\{\{ inputs\.auth \|\| 'legacy-password' \}\}/,
  );
  assert.doesNotMatch(verify, /schedule:/);

  const canary = workflow("qa-sign-in-canary.yml");
  assert.match(canary, /cron: "17 \* \* \* \*"/);
  assert.match(canary, /auth: qa-email-link/);
  assert.match(canary, /uses: \.\/\.github\/workflows\/qa-live-verify\.yml/);
  assert.match(canary, /concurrency:/);
});
