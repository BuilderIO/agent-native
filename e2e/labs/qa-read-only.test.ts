import { strict as assert } from "node:assert";
import test from "node:test";

import {
  matchesQaUrlExpectation,
  waitForQaUrl,
} from "./qa-history-navigation.ts";
import * as qaReadOnly from "./qa-read-only.ts";

const { assertReadOnlyQaTarget, allowsReadOnlyQaRequest } = qaReadOnly;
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

await test("matches mounted QA routes only at the expected app and path boundary", () => {
  const matches = (path: string, expected: string | RegExp) =>
    matchesQaUrlExpectation(
      new URL(path, "https://example.test"),
      "content-2",
      expected,
    );
  const settings = "/content-2/settings";
  assert.ok(matches(settings, settings));
  assert.ok(matches(settings + "?tab=one", /^\/content-2\/settings\?tab=one$/));
  assert.ok(matches("/content-2/", "/content-2/"));
  assert.ok(matches("/content-2", "^/content-2$"));
  assert.ok(!matches(settings, "/content-2/"));
  assert.ok(!matches(settings, "^/content-2$"));
  assert.ok(!matches(settings + "-old", settings));
  assert.ok(!matches("/content-20/settings", settings));
  assert.ok(!matches("/mail-2" + settings, settings));
  assert.ok(!matches("/content-2/home?next=" + settings, settings));
  assert.ok(!matches("/mail-2/settings", "/settings"));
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

const mailOrigin = "https://labs.agent-native.com";
const mailActionPath = "/mail-2/_agent-native/actions/";

function allowsMailPost(path: string, app = "mail-2", signingIn = false) {
  return allowsReadOnlyQaRequest(
    "POST",
    new URL(path, mailOrigin).href,
    false,
    mailOrigin,
    app,
    signingIn,
  );
}

await test("read-only Mail QA allows inbox and thread POSTs after sign-in", () => {
  for (const action of [
    "prefetch-mail-thread",
    "list-inbox-previews",
    "get-gmail-thread",
    "get-mail-account-signatures",
  ]) {
    assert.equal(allowsMailPost(`${mailActionPath}${action}`), true, action);
  }
});

await test("read-only Mail QA blocks other POSTs and scopes read actions to the target app and origin", () => {
  for (const action of [
    "send-gmail-message",
    "manage-gmail-thread",
    "delete-gmail-label",
    "get-unlisted",
    "get-gmail-thread/extra",
  ]) {
    assert.equal(allowsMailPost(`${mailActionPath}${action}`), false, action);
  }

  const readPath = `${mailActionPath}get-gmail-thread`;
  assert.equal(allowsMailPost(readPath, "calendar-2"), false);
  assert.equal(
    allowsMailPost("/calendar-2/_agent-native/actions/get-gmail-thread"),
    false,
  );
  assert.equal(
    allowsMailPost("/_agent-native/actions/get-gmail-thread"),
    false,
  );
  assert.equal(allowsMailPost(`https://outside.invalid${readPath}`), false);
  assert.equal(allowsMailPost(readPath, "mail-2", true), false);
});

await test("read-only Mail QA blocks the actions that write mailbox mirrors, reminders or the user's navigation", () => {
  for (const action of [
    "sync-mail-cache",
    "list-inbox-threads",
    "list-mail-for-chat",
  ]) {
    assert.equal(allowsMailPost(`${mailActionPath}${action}`), false, action);
  }
});

await test("maps the legacy settings#members expectation to the canonical members route", () => {
  const url = (path: string) => new URL(`https://labs.agent-native.com${path}`);
  for (const expectation of [
    "/decks-2/settings#members",
    "^/decks-2/settings#members$",
    "/settings#members",
    "^/settings#members$",
  ]) {
    assert.equal(
      matchesQaUrlExpectation(
        url("/decks-2/settings/members"),
        "decks-2",
        expectation,
      ),
      true,
      expectation,
    );
    for (const path of [
      "/decks-2/settings",
      "/decks-2/settings/members-archive",
      "/decks-2/settings/members/extra",
      "/decks-2/settings/members?tab=1",
      "/decks-2/settings/general",
      "/mail-2/settings/members",
    ]) {
      assert.equal(
        matchesQaUrlExpectation(url(path), "decks-2", expectation),
        false,
        `${expectation} ${path}`,
      );
    }
  }
  assert.equal(
    matchesQaUrlExpectation(
      url("/decks-2/settings/members/"),
      "decks-2",
      "/settings#members",
    ),
    true,
  );
  assert.equal(
    matchesQaUrlExpectation(
      url("/decks-2/settings/members"),
      "decks-2",
      "/settings#general",
    ),
    false,
  );
  for (const expectation of [
    "/settings#members",
    "^/settings#members$",
    "/mail-2/settings#members",
    "^/mail-2/settings#members$",
  ]) {
    assert.equal(
      matchesQaUrlExpectation(
        url("/mail-2/settings/members"),
        "mail-2",
        expectation,
      ),
      false,
      `mail-2 ${expectation}`,
    );
  }
});

await test("read-only Mail QA opens the root in explicit sample mode and leaves other targets alone", () => {
  const resolveReadOnlyQaPath = Reflect.get(
    qaReadOnly,
    "resolveReadOnlyQaPath",
  );
  assert.equal(
    typeof resolveReadOnlyQaPath,
    "function",
    "qa-read-only.ts must export resolveReadOnlyQaPath",
  );
  if (typeof resolveReadOnlyQaPath !== "function") return;
  const mail = { app: "mail-2", write: "none" };
  const sample = "/home?sample=1";
  assert.equal(resolveReadOnlyQaPath(mail, undefined), sample);
  assert.equal(resolveReadOnlyQaPath(mail, "/"), sample);
  assert.equal(resolveReadOnlyQaPath(mail, ""), sample);

  assert.equal(
    resolveReadOnlyQaPath(mail, "/settings/mail-settings-reminders"),
    "/settings/mail-settings-reminders",
  );
  assert.equal(resolveReadOnlyQaPath(mail, "/home"), "/home");
  assert.equal(resolveReadOnlyQaPath(mail, "/?x=1"), "/?x=1");
  assert.equal(
    resolveReadOnlyQaPath({ app: "calendar-2", write: "none" }, "/"),
    "/",
  );
  assert.equal(
    resolveReadOnlyQaPath({ app: "calendar-2", write: "none" }, ""),
    "",
  );
  assert.equal(resolveReadOnlyQaPath({ app: "mail-2" }, "/"), "/");
  assert.equal(
    resolveReadOnlyQaPath({ app: "mail-2", write: "create" }, undefined),
    "/",
  );
});
