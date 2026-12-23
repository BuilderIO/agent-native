import { strict as assert } from "node:assert";
import test from "node:test";

import { shouldPrepareCalendarQaFixture } from "./qa-calendar-fixture.ts";
import { expectQaText } from "./qa-fixture-title.ts";
import {
  matchesQaUrlExpectation,
  normalizeQaTargetRoute,
  waitForQaUrl,
} from "./qa-history-navigation.ts";
import {
  MAIL_SNIPPETS_LAB_KEY as key,
  needsMailSnippetsLab,
  planSnippetsLab,
} from "./qa-mail-snippets-lab.ts";
import * as qaReadOnly from "./qa-read-only.ts";
import { qaAppUrl } from "./qa-shared-target.ts";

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

await test("normalizes the legacy Mail Writing target to the current route", async () => {
  let predicate: ((url: URL) => boolean) | undefined;
  const page = {
    waitForURL: (matcher: string | RegExp | ((url: URL) => boolean)) => {
      predicate = matcher as (url: URL) => boolean;
      return Promise.resolve();
    },
  } as unknown as Parameters<typeof waitForQaUrl>[0];

  assert.equal(
    normalizeQaTargetRoute("mail-2", "/settings/mail-settings-writing"),
    "/settings/app/drafting",
  );
  const expectation = normalizeQaTargetRoute(
    "mail-2",
    "/mail-2/settings/mail-settings-writing",
  );
  assert.equal(expectation, "/mail-2/settings/app/drafting");
  await waitForQaUrl(page, "mail-2", expectation);
  assert.equal(
    predicate?.(
      new URL("https://labs.agent-native.com/mail-2/settings/app/drafting"),
    ),
    true,
  );
  for (const [input, expected] of [
    [
      "^/mail-2/settings/mail-settings-writing$",
      "^/mail-2/settings/app/drafting$",
    ],
    ["settings/mail-settings-writing", "settings/app/drafting"],
    ["mail-settings-writing", "app/drafting"],
    [
      "/settings/mail-settings-writing?tab=writing",
      "/settings/app/drafting?tab=writing",
    ],
    ["/settings/mail-settings-writing#draft", "/settings/app/drafting#draft"],
  ] as const) {
    assert.equal(normalizeQaTargetRoute("mail-2", input), expected);
  }
  assert.equal(
    normalizeQaTargetRoute(
      "mail-2",
      String.raw`^/settings/mail-settings-writing(\?|$)`,
    ),
    String.raw`^/settings/app/drafting(\?|$)`,
  );
  assert.equal(
    normalizeQaTargetRoute("calendar-2", "/settings/mail-settings-writing"),
    "/settings/mail-settings-writing",
  );
  assert.equal(
    normalizeQaTargetRoute(
      "mail-2",
      "/settings/mail-settings-writing-assistant",
    ),
    "/settings/mail-settings-writing-assistant",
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

await test("normalizes app-prefixed settings expectations before waiting for a URL", async () => {
  let predicate: ((url: URL) => boolean) | undefined;
  const page = {
    waitForURL: (matcher: string | RegExp | ((url: URL) => boolean)) => {
      assert.equal(typeof matcher, "function");
      predicate = matcher as (url: URL) => boolean;
      return Promise.resolve();
    },
  } as unknown as Parameters<typeof waitForQaUrl>[0];
  const settings = [
    {
      expectation: "/mail-2/settings/app/drafting",
      href: "https://labs.agent-native.com/mail-2/settings/app/drafting",
    },
    {
      expectation: "/mail-2/settings/mail-settings-snippets",
      href: "https://labs.agent-native.com/mail-2/settings/mail-settings-snippets",
    },
  ];
  const writingSetting = settings.find(
    ({ expectation }) => expectation === "/mail-2/settings/app/drafting",
  );
  assert.ok(writingSetting);
  const writing = new URL(writingSetting.href);

  for (const { expectation, href } of settings) {
    await waitForQaUrl(page, "mail-2", expectation);
    assert.equal(predicate?.(new URL(href)), true);
  }

  await waitForQaUrl(
    page,
    "mail-2",
    "/calendar-2/settings/mail-settings-writing",
  );
  assert.equal(predicate?.(writing), false);

  await waitForQaUrl(
    page,
    "mail-2",
    String.raw`^/mail-2/settings/mail-settings-snippets\?tab=snippets$`,
  );
  assert.equal(
    predicate?.(
      new URL(
        "https://labs.agent-native.com/mail-2/settings/mail-settings-snippets?tab=snippets",
      ),
    ),
    true,
  );
  assert.equal(
    predicate?.(
      new URL(
        "https://labs.agent-native.com/mail-2/settings/mail-settings-snippets?tab=writing",
      ),
    ),
    false,
  );

  await waitForQaUrl(
    page,
    "mail-2",
    normalizeQaTargetRoute(
      "mail-2",
      "^/mail-2/settings/mail-settings-writing$",
    ),
  );
  assert.equal(predicate?.(writing), true);
  assert.equal(
    predicate?.(
      new URL(
        "https://labs.agent-native.com/mail-2/settings/app/drafting-archive",
      ),
    ),
    false,
  );
});

await test("matches app-root expectations only at the app root", async () => {
  let predicate: ((url: URL) => boolean) | undefined;
  const page = {
    waitForURL: (matcher: string | RegExp | ((url: URL) => boolean)) => {
      predicate = matcher as (url: URL) => boolean;
      return Promise.resolve();
    },
  } as unknown as Parameters<typeof waitForQaUrl>[0];
  const root = new URL("https://labs.agent-native.com/mail-2");
  const rootWithQuery = new URL(
    "https://labs.agent-native.com/mail-2?sample=1",
  );
  const rootWithTrailingSlashQuery = new URL(
    "https://labs.agent-native.com/mail-2/?sample=1",
  );
  const home = new URL("https://labs.agent-native.com/mail-2/home");

  for (const [expectation, rootMatches, queryMatches] of [
    ["/mail-2", true, true],
    ["/mail-2/", true, true],
    ["^/mail-2", true, true],
    ["^/mail-2/", true, true],
    ["^/mail-2$", true, false],
    [String.raw`/mail-2\?sample=1`, false, true],
  ] as const) {
    await waitForQaUrl(page, "mail-2", expectation);
    assert.equal(predicate?.(root), rootMatches);
    assert.equal(predicate?.(rootWithQuery), queryMatches);
    assert.equal(predicate?.(home), false);
  }

  for (const expectation of [
    String.raw`/mail-2/\?sample=1`,
    String.raw`^/mail-2/\?sample=1$`,
  ]) {
    await waitForQaUrl(page, "mail-2", expectation);
    assert.equal(predicate?.(rootWithTrailingSlashQuery), true);
    assert.equal(predicate?.(home), false);
  }
});

await test("matches the Settings page path with optional slash or query", () => {
  const expectation = String.raw`^/settings(/|\?|$)`;
  for (const href of [
    "https://labs.agent-native.com/mail-2/settings",
    "https://labs.agent-native.com/mail-2/settings/",
    "https://labs.agent-native.com/mail-2/settings?tab=general",
  ]) {
    assert.equal(
      matchesQaUrlExpectation(new URL(href), "mail-2", expectation),
      true,
    );
  }
  assert.equal(
    matchesQaUrlExpectation(
      new URL("https://labs.agent-native.com/mail-2/settingsish"),
      "mail-2",
      expectation,
    ),
    false,
  );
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

const appBase = "https://labs.agent-native.com/content-2";
const appUrl = (route: string) =>
  qaAppUrl(appBase, { app: "content-2" }, route);

await test("QA app URLs do not duplicate an app-prefixed route", () => {
  const mail = { app: "mail-2", write: "none" };
  assert.equal(qaAppUrl("/mail-2", mail, "/mail-2/"), "/mail-2/home?sample=1");
  assert.equal(
    qaAppUrl("/mail-2", mail, "/mail-2/settings/mail-settings-writing"),
    "/mail-2/settings/app/drafting",
  );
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
  assert.equal(
    needsMailSnippetsLab({
      app: "mail-2",
      path: "/settings/mail-settings-snippets-archive",
    }),
    false,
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

await test("refuses to migrate unrelated legacy labs when enabling snippets", () => {
  for (const source of ["choice", "default"]) {
    assert.throws(
      () =>
        planSnippetsLab({
          [key]: { enabled: false, source },
          "mail-2.other": { enabled: true, source: "legacy" },
        }),
      /cannot be enabled while lab mail-2\.other uses a legacy state/,
    );
  }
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

const fixtureTitle = `QA board demo content-2 ${"a1".repeat(16)} web content`;
const contentHome = "https://labs.agent-native.com/content-2/home";

async function runExpectQaText(
  app: string,
  url: string,
  text: string,
  searchResult: unknown = { documents: [] },
) {
  const calls = { visible: 0, search: [] as unknown[] };
  const outcome = await expectQaText(
    app,
    url,
    text,
    async () => {
      calls.visible++;
    },
    async (input) => {
      calls.search.push(input);
      if (searchResult instanceof Error) throw searchResult;
      return searchResult;
    },
  ).then(
    () => "passed",
    (error: Error) => error.message,
  );
  return { calls, outcome };
}

await test("Content-2 fixture titles on home are verified by exact-title search, not Recents text", async () => {
  const found = await runExpectQaText("content-2", contentHome, fixtureTitle, {
    documents: [{ title: "other" }, { title: fixtureTitle }],
  });
  assert.equal(found.outcome, "passed");
  assert.equal(found.calls.visible, 0);
  assert.deepEqual(found.calls.search, [{ exactTitle: fixtureTitle }]);

  for (const suffix of [
    "mcp content",
    "web content revised",
    "mcp content revised",
  ]) {
    const title = `QA board demo content-2 ${"a1".repeat(16)} ${suffix}`;
    const variant = await runExpectQaText("content-2", contentHome, title, {
      documents: [{ title }],
    });
    assert.equal(variant.outcome, "passed", suffix);
    assert.equal(variant.calls.visible, 0, suffix);
    assert.deepEqual(variant.calls.search, [{ exactTitle: title }]);
  }

  for (const bad of [
    { documents: [] },
    { documents: [{ title: `${fixtureTitle} copy` }] },
    { results: [{ title: fixtureTitle }] },
    {},
    null,
    new Error("HTTP 500"),
  ]) {
    const failed = await runExpectQaText(
      "content-2",
      `${contentHome}?x=1`,
      fixtureTitle,
      bad,
    );
    assert.notEqual(failed.outcome, "passed");
    assert.equal(failed.calls.visible, 0);
  }
});

await test("other expectText steps keep visible-text semantics and never search", async () => {
  for (const [app, url, text] of [
    ["content-2", contentHome, "Recents"],
    ["content-2", contentHome, `${fixtureTitle} extra`],
    [
      "content-2",
      contentHome,
      `QA board demo content-2 ${"a1".repeat(16)} api content`,
    ],
    [
      "content-2",
      contentHome,
      `QA board demo content-2 ${"a1".repeat(16)} mcp content revised twice`,
    ],
    ["content-2", "https://labs.agent-native.com/content-2/p/1", fixtureTitle],
    ["forms-2", contentHome, fixtureTitle],
  ]) {
    const run = await runExpectQaText(app, url, text);
    assert.equal(run.outcome, "passed", text);
    assert.equal(run.calls.visible, 1, text);
    assert.deepEqual(run.calls.search, [], text);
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

await test("Calendar-2 fixtures prepare every writable QA target", () => {
  assert.equal(shouldPrepareCalendarQaFixture("calendar-2", false), true);
  assert.equal(shouldPrepareCalendarQaFixture("calendar-2", true), false);
  assert.equal(shouldPrepareCalendarQaFixture("forms-2", false), false);
});

await test("read-only Content needs both a ready status and a hidden setup dialog", () => {
  const { assertContentQaReady } = qaReadOnly;
  assert.doesNotThrow(() => assertContentQaReady(200, false, false));
  assert.throws(
    () => assertContentQaReady(200, true, false),
    /workspace setup already complete/,
  );
  assert.throws(
    () => assertContentQaReady(200, false, true),
    /workspace setup already complete/,
  );
  assert.throws(
    () => assertContentQaReady(200, true, true),
    /workspace setup already complete/,
  );
  assert.throws(
    () => assertContentQaReady(200, undefined, false),
    /unreadable/,
  );
  assert.throws(() => assertContentQaReady(200, "false", false), /unreadable/);
  assert.throws(() => assertContentQaReady(503, false, false), /unreadable/);
});

await test("read-only Content blocks setup and batch POSTs even during sign-in", () => {
  const origin = "https://qa.example";
  for (const mount of ["", "/content-2"]) {
    const base = origin + mount + "/_agent-native/";
    for (const signingIn of [true, false]) {
      const allows = (method: string, path: string) =>
        allowsReadOnlyQaRequest(
          method,
          base + path,
          false,
          origin,
          "content-2",
          signingIn,
        );
      for (const path of [
        "actions/save-content-welcome-profile",
        "actions/set-content-workspace-purpose",
        "onboarding/first-run/complete",
        "actions/get-actions-batch",
        "actions/create-content-page",
      ]) {
        assert.equal(allows("POST", path), false, path);
      }
      assert.equal(allows("POST", "auth/login"), signingIn);
      assert.equal(allows("POST", "auth/ba/sign-in/magic-link"), signingIn);
      assert.equal(allows("GET", "onboarding/first-run/status"), true);
      assert.equal(allows("GET", "actions/search-documents"), true);
      assert.equal(allows("HEAD", "auth/session"), true);
      assert.equal(allows("OPTIONS", "auth/session"), true);
    }
  }
});

await test("Ask AI is an exact button on Content home only", () => {
  const base = "https://qa.example/content-2";
  const selector = 'text="Ask AI"';
  const resolve = (url: string, app = "content-2", input = selector) =>
    qaReadOnly.readOnlyQaVisibleSelector(app, url, base, input);
  assert.equal(resolve(base + "/home?view=1"), 'role=button[name="Ask AI"s]');
  assert.equal(resolve(base + "/editor"), selector);
  assert.equal(resolve(base + "/home", "mail-2"), selector);
  assert.equal(resolve("https://elsewhere.example/content-2/home"), selector);
  assert.equal(
    resolve(base + "/home", "content-2", "text=Another"),
    "text=Another",
  );
});
