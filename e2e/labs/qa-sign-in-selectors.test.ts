import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readdirSync } from "node:fs";
import test from "node:test";

import { parse } from "yaml";

import { qaUrlMatches } from "./qa-expect-url.ts";
import { needsPersonAnnotation, qaAuthMode } from "./qa-sign-in-selectors.ts";

type AuthInput = { inputs: { auth: { default: string } } };
type Job = {
  uses?: string;
  with?: { auth?: string };
  env?: Record<string, string>;
};
type Workflow = {
  on?: {
    schedule?: unknown[];
    workflow_dispatch?: AuthInput;
    workflow_call?: AuthInput;
  };
  concurrency?: unknown;
  jobs?: Record<string, Job>;
};

const workflowsDir = new URL("../../.github/workflows/", import.meta.url);
const workflow = (name: string) =>
  parse(readFileSync(new URL(name, workflowsDir), "utf8")) as Workflow;

await test("the default QA sign-in never requests a magic link", () => {
  for (const raw of [undefined, "", "  ", "legacy-password"]) {
    const mode = qaAuthMode(raw);
    assert.equal(mode.method, "legacy-password");
    assert.equal(mode.requestsMagicLink, false);
  }
  assert.equal(qaAuthMode("qa-email-link").requestsMagicLink, true);
  assert.throws(() => qaAuthMode("runner-session"), /Unsupported/);
});

await test("a refused magic-link request is annotated as needing a person, and anything else is not", () => {
  assert.equal(
    needsPersonAnnotation(400),
    "::error::needs-person:provider-refusal Labs answered 400 to the magic-link request",
  );
  assert.match(
    needsPersonAnnotation(503) ?? "",
    /^::error::needs-person:provider-refusal .* 503 /,
  );
  assert.equal(needsPersonAnnotation(200), null);
  assert.equal(needsPersonAnnotation(302), null);
});

await test("live verify defaults to password sign-in and never runs on a schedule", () => {
  const verify = workflow("qa-live-verify.yml");
  assert.equal(
    verify.on?.workflow_dispatch?.inputs.auth.default,
    "legacy-password",
  );
  assert.equal(
    verify.on?.workflow_call?.inputs.auth.default,
    "legacy-password",
  );
  assert.equal(verify.on?.schedule, undefined);
  assert.equal(
    verify.jobs?.verify.env?.QA_VERIFY_AUTH,
    "${{ inputs.auth || 'legacy-password' }}",
  );
});

await test("the canary is the only scheduled workflow that asks for email links", () => {
  const canary = workflow("qa-sign-in-canary.yml");
  assert.equal(canary.on?.schedule?.length, 1);
  assert.equal(
    canary.jobs?.canary.uses,
    "./.github/workflows/qa-live-verify.yml",
  );
  assert.equal(canary.jobs?.canary.with?.auth, "qa-email-link");
  assert.ok(canary.concurrency);

  const scheduledEmailLink = readdirSync(workflowsDir)
    .filter((name) => name.endsWith(".yml"))
    .filter((name) => {
      const parsed = workflow(name);
      return (
        parsed.on?.schedule &&
        Object.values(parsed.jobs ?? {}).some(
          (job) => job.with?.auth === "qa-email-link",
        )
      );
    });
  assert.deepEqual(scheduledEmailLink, ["qa-sign-in-canary.yml"]);
});

const labsOrigin = "https://labs.agent-native.com";
const remindersUrl = "^/settings/mail-settings-reminders(\\?|$)";
const selectedUrl =
  "^/home\\?sample=1&split=important&selected=sample-important-001$";
const matches = (path: string, expected: string) =>
  qaUrlMatches(new URL(labsOrigin + path), expected);

await test("anchored QA URL expectations match route path plus query", () => {
  assert.equal(
    matches("/settings/mail-settings-reminders", remindersUrl),
    true,
  );
  assert.equal(
    matches("/settings/mail-settings-reminders?x=1", remindersUrl),
    true,
  );
  assert.equal(
    matches(
      "/home?sample=1&split=important&selected=sample-important-001",
      selectedUrl,
    ),
    true,
  );
});

await test("anchored QA URL expectations reject wrong path, prefix, query, and value", () => {
  assert.equal(
    matches("/settings/mail-settings-reminders-extra", remindersUrl),
    false,
  );
  assert.equal(
    matches("/x/settings/mail-settings-reminders", remindersUrl),
    false,
  );
  assert.equal(
    matches(
      "/home?sample=1&split=important&selected=sample-important-001&x=1",
      selectedUrl,
    ),
    false,
  );
  assert.equal(
    matches("/home?sample=1&split=important&selected=other", selectedUrl),
    false,
  );
});

await test("literal QA URL expectations keep substring semantics", () => {
  assert.equal(matches("/forms/abc123", "/forms/abc123"), true);
  assert.equal(matches("/forms/other", "/forms/abc123"), false);
});
