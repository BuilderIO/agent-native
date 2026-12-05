import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { signInRefusalNotice } from "./qa-sign-in-selectors.ts";

const text = (file: string) =>
  readFileSync(new URL(file, import.meta.url), "utf8");
// source-read-ok: the harness signs in on import, so its password path can only be pinned as text
const verify = text("./qa-live-verify.ts");
// source-read-ok: the password user setup is a script that runs on import
const qaUsers = text("./labs-qa-users.ts");

function body(source: string, start: string): string {
  const from = source.indexOf(start);
  assert.ok(from >= 0, `${start} is missing`);
  const next = source.indexOf("\nasync function ", from + start.length);
  return source.slice(from, next < 0 ? undefined : next);
}

await test("reads the refusal notice off the sign-in page", () => {
  assert.equal(
    signInRefusalNotice(
      "Welcome Email Continue with email We couldn't send a sign-in link right now. Please try again. Use a password instead",
    ),
    "We couldn't send a sign-in link right now.",
  );
  assert.equal(signInRefusalNotice("Welcome"), null);
  assert.equal(signInRefusalNotice(undefined), null);
});

await test("the per-run password path never requests a magic link", () => {
  for (const source of [
    body(verify, "async function signInThroughUi"),
    body(verify, "async function legacySignIn"),
    qaUsers,
  ]) {
    assert.doesNotMatch(source, /magic/i);
    assert.doesNotMatch(source, /QA_SIGN_IN_SELECTORS/);
  }
  assert.match(
    verify,
    /emailLinkMode \? signInWithQaEmailLink : await legacySignIn\(\)/,
  );
});

await test("live verify defaults to password sign-in and only the canary asks for email links", () => {
  const verifyWorkflow = text("../../.github/workflows/qa-live-verify.yml");
  assert.match(verifyWorkflow, /default: legacy-password/);
  assert.match(
    verifyWorkflow,
    /QA_VERIFY_AUTH: \$\{\{ inputs\.auth \|\| 'legacy-password' \}\}/,
  );
  assert.doesNotMatch(verifyWorkflow, /schedule:/);

  const canary = text("../../.github/workflows/qa-sign-in-canary.yml");
  assert.match(canary, /cron: "17 \* \* \* \*"/);
  assert.match(canary, /QA_VERIFY_AUTH: qa-email-link/);
  assert.match(canary, /concurrency:/);
});
