import { strict as assert } from "node:assert";
import test from "node:test";

import {
  assertReadOnlyQaTarget,
  allowsReadOnlyQaRequest,
} from "./qa-read-only.ts";
import * as sharedTarget from "./qa-shared-target.ts";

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
