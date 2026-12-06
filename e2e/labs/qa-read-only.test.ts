import { strict as assert } from "node:assert";
import test from "node:test";

import {
  matchesQaUrlExpectation,
  waitForQaUrl,
} from "./qa-history-navigation.ts";
import {
  assertReadOnlyQaTarget,
  allowsReadOnlyQaRequest,
} from "./qa-read-only.ts";
const settingsExpectation = String.raw`^/settings/mail-settings-reminders(\?|$)`;
const importantExpectation = String.raw`^/home\?sample=1&split=important&selected=sample-important-001$`;

await test("passes the app-relative matcher to Playwright's URL wait", async () => {
  let predicate: ((url: URL) => boolean) | undefined;
  let timeout: number | undefined;
  const page = {
    waitForURL: (
      matcher: string | RegExp | ((url: URL) => boolean),
      options?: { timeout?: number },
    ) => {
      assert.equal(typeof matcher, "function");
      predicate = matcher as (url: URL) => boolean;
      timeout = options?.timeout;
      return Promise.resolve();
    },
  } as unknown as Parameters<typeof waitForQaUrl>[0];

  await waitForQaUrl(page, "mail-2", importantExpectation);

  assert.equal(timeout, 20_000);
  assert.equal(
    predicate?.(
      new URL(
        "https://labs.agent-native.com/mail-2/home?sample=1&split=important&selected=sample-important-001",
      ),
    ),
    true,
  );
});

await test("matches anchored app-relative route patterns", () => {
  for (const href of [
    "https://labs.agent-native.com/mail-2/settings/mail-settings-reminders",
    "https://labs.agent-native.com/mail-2/settings/mail-settings-reminders?tab=general",
  ]) {
    assert.equal(
      matchesQaUrlExpectation(new URL(href), "mail-2", settingsExpectation),
      true,
    );
  }

  for (const href of [
    "https://labs.agent-native.com/mail-2/settings/mail-settings-reminders-archive",
    "https://labs.agent-native.com/content-2/settings/mail-settings-reminders",
  ]) {
    assert.equal(
      matchesQaUrlExpectation(new URL(href), "mail-2", settingsExpectation),
      false,
    );
  }
});

await test("preserves unanchored route expectations", () => {
  assert.equal(
    matchesQaUrlExpectation(
      new URL("https://labs.agent-native.com/mail-2/forms/form-123/edit"),
      "mail-2",
      "/forms/form-123",
    ),
    true,
  );
});

await test("matches exact query-string constraints", () => {
  assert.equal(
    matchesQaUrlExpectation(
      new URL(
        "https://labs.agent-native.com/mail-2/home?sample=1&split=important&selected=sample-important-001",
      ),
      "mail-2",
      importantExpectation,
    ),
    true,
  );

  for (const href of [
    "https://labs.agent-native.com/mail-2/home?sample=1&split=important&selected=sample-important-002",
    "https://labs.agent-native.com/mail-2/home?sample=1&split=important&selected=sample-important-001&sort=newest",
    "https://labs.agent-native.com/mail-2/home?split=important&sample=1&selected=sample-important-001",
  ]) {
    assert.equal(
      matchesQaUrlExpectation(new URL(href), "mail-2", importantExpectation),
      false,
    );
  }
});

await test("read-only QA allows authenticated workspace navigation and explicit GET actions", () => {
  assert.doesNotThrow(() =>
    assertReadOnlyQaTarget({
      app: "decks-2",
      steps: [
        { goto: "/settings" },
        { action: "get-workspace-settings", method: "GET" },
      ],
      verify: [{ reload: true }, { expectText: "Basic info" }],
    }),
  );
});

await test("read-only QA rejects unsafe methods, cleanup, and extra auth steps", () => {
  const app = "decks-2";
  assert.doesNotThrow(() => assertReadOnlyQaTarget({ app }));
  assert.throws(
    () => assertReadOnlyQaTarget({ app, cleanup: [{ action: "delete-deck" }] }),
    /no cleanup/,
  );
  for (const step of [
    { action: "get-workspace-settings" },
    { action: "create-deck", method: "POST" },
    { action: "../create-deck", method: "GET" },
    { freshSignIn: true },
    { ifVisible: "button", then: [{ action: "create-deck" }] },
  ]) {
    assert.throws(() => assertReadOnlyQaTarget({ app, steps: [step] }));
  }
});

await test("read-only QA permits only same-origin email-link POSTs during sign-in", () => {
  const origin = "https://labs.agent-native.com";
  const app = "decks-2";
  const allows = (
    method: string,
    path: string,
    signingIn = false,
    navigation = false,
  ) =>
    allowsReadOnlyQaRequest(
      method,
      new URL(path, origin).href,
      navigation,
      origin,
      app,
      signingIn,
    );
  const landing = "/_agent-native/auth/email-link/landing";
  const signIn = "/_agent-native/auth/magic-link";
  const request = "/_agent-native/auth/ba/sign-in/magic-link";
  const password = "/_agent-native/auth/login";
  for (const method of ["GET", "HEAD", "OPTIONS"])
    assert.equal(allows(method, "/decks-2/settings"), true);
  for (const path of [
    landing,
    signIn,
    request,
    password,
    "/" + app + password,
    "/" + app + landing,
    "/" + app + signIn,
    "/" + app + request,
  ]) {
    assert.equal(allows("POST", path, true), true);
    assert.equal(allows("POST", path), false);
    assert.equal(allows("POST", "https://outside.invalid" + path, true), false);
  }
  assert.equal(allows("POST", "/calendar-2" + signIn, true), false);
  assert.equal(
    allows("POST", "/decks-2/_agent-native/auth/attribution", true),
    false,
  );
  assert.equal(allows("GET", "https://outside.invalid", false, true), false);
  for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
    assert.equal(
      allows(method, "/decks-2/_agent-native/application-state", true),
      false,
    );
  }
});
