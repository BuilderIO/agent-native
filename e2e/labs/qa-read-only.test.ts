import { strict as assert } from "node:assert";
import test from "node:test";

import {
  assertReadOnlyQaTarget,
  allowsReadOnlyQaRequest,
  correctReadOnlyQaStep,
  runQaTargetAfterSetup,
  verifyQaFirstRunSetup,
} from "./qa-read-only.ts";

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

await test("read-only QA allows Content-2 GET batching in every phase", () => {
  const origin = "https://labs.agent-native.com";
  const allows = (
    app: string,
    path: string,
    phase: { signingIn?: boolean; onboarding?: boolean } = {},
    method = "POST",
    base = origin,
  ) =>
    allowsReadOnlyQaRequest(
      method,
      new URL(path, base).href,
      false,
      origin,
      app,
      phase.signingIn ?? false,
      phase.onboarding ?? false,
    );
  for (const path of [
    "/_agent-native/actions/get-actions-batch",
    "/content-2/_agent-native/actions/get-actions-batch",
  ]) {
    assert.equal(allows("content-2", path), true);
    assert.equal(allows("content-2", path, { signingIn: true }), true);
    assert.equal(allows("content-2", path, { onboarding: true }), true);
    assert.equal(
      allows("content-2", path, { signingIn: true, onboarding: true }),
      true,
    );
    assert.equal(allows("content-2", path, {}, "GET"), true);
    assert.equal(
      allows("content-2", path, {}, "POST", "https://outside.invalid"),
      false,
    );
    assert.equal(allows("decks-2", path), false);
    assert.equal(allows("content-2", path + "/extra"), false);
    for (const method of ["PUT", "PATCH", "DELETE"])
      assert.equal(allows("content-2", path, {}, method), false);
  }
});

await test("read-only QA allows onboarding writes only during setup", () => {
  const origin = "https://labs.agent-native.com";
  const allows = (
    app: string,
    path: string,
    phase: { signingIn?: boolean; onboarding?: boolean } = {},
    method = "POST",
    base = origin,
  ) =>
    allowsReadOnlyQaRequest(
      method,
      new URL(path, base).href,
      false,
      origin,
      app,
      phase.signingIn ?? false,
      phase.onboarding ?? false,
    );
  const endpoints = [
    "/_agent-native/actions/save-content-welcome-profile",
    "/_agent-native/actions/set-content-workspace-purpose",
    "/_agent-native/onboarding/first-run/complete",
  ];
  for (const endpoint of endpoints) {
    for (const path of [endpoint, "/content-2" + endpoint]) {
      assert.equal(allows("content-2", path, { onboarding: true }), true);
      assert.equal(allows("content-2", path), false);
      assert.equal(allows("content-2", path, { signingIn: true }), false);
      assert.equal(allows("decks-2", path, { onboarding: true }), false);
      assert.equal(
        allows(
          "content-2",
          path,
          { onboarding: true },
          "POST",
          "https://outside.invalid",
        ),
        false,
      );
      for (const method of ["PUT", "PATCH", "DELETE"])
        assert.equal(
          allows("content-2", path, { onboarding: true }, method),
          false,
        );
    }
  }
  for (const path of [
    "/_agent-native/actions/create-content-page",
    "/_agent-native/actions/save-content-welcome-profile/extra",
    "/_agent-native/application-state/x",
    "/_agent-native/auth/login",
    "/decks-2/_agent-native/onboarding/first-run/complete",
  ])
    assert.equal(allows("content-2", path, { onboarding: true }), false);
  assert.equal(
    allows("content-2", "/_agent-native/auth/login", { signingIn: true }),
    true,
  );
});

await test("read-only QA blocks the editor check while first-run setup is required", async () => {
  let firstRunRequired = true;
  const order: string[] = [];
  const run = () =>
    runQaTargetAfterSetup(
      async () => {
        order.push("setup");
      },
      async () => {
        order.push("verify setup");
        await verifyQaFirstRunSetup(true, async () => firstRunRequired);
      },
      async () => {
        order.push('.ProseMirror[contenteditable="true"]');
      },
    );

  await assert.rejects(run(), /first-run setup is still required/);
  assert.deepEqual(order, ["setup", "verify setup"]);

  firstRunRequired = false;
  await run();
  assert.deepEqual(order, [
    "setup",
    "verify setup",
    "setup",
    "verify setup",
    '.ProseMirror[contenteditable="true"]',
  ]);
  await assert.rejects(
    verifyQaFirstRunSetup(true, async () => true),
    /first-run setup is still required/,
  );
  assert.equal(await verifyQaFirstRunSetup(true, async () => false), true);
  assert.equal(
    await verifyQaFirstRunSetup(false, async () => {
      throw new Error("the status must not be read");
    }),
    false,
  );
});

await test("read-only QA corrects only the Content-2 /home Ask AI text locator", () => {
  const original = { expectVisible: 'text="Ask AI"' };
  const target = { app: "content-2", path: "/home" };
  assert.deepEqual(correctReadOnlyQaStep(target, original), {
    step: { expectRoleVisible: "button", name: "Ask AI" },
    corrected: true,
  });
  for (const [t, step] of [
    [{ app: "decks-2", path: "/home" }, original],
    [{ app: "content-2", path: "/settings" }, original],
    [{ app: "content-2" }, original],
    [target, { expectVisible: "text=Ask AI" }],
    [target, { expectVisible: 'text="Ask AI" >> nth=0' }],
    [target, { expectText: "Ask AI" }],
  ] as const) {
    assert.deepEqual(correctReadOnlyQaStep(t, step), {
      step,
      corrected: false,
    });
  }
});
