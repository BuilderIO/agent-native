import assert from "node:assert/strict";
import test from "node:test";

import type { Page } from "@playwright/test";

import {
  LABS_QA_ORIGIN,
  formatQaSetupFailure,
  labsQaEmailLink,
  QaSignInError,
  qaEmailLinkFailureDiagnostics,
  qaEmailLinkFailurePath,
  runQaStepWithFailureDiagnostics,
  SIGN_IN_STAGES,
} from "./qa-email-link.ts";
import {
  runStep,
  signInThroughUi,
  type QaStepRuntime,
} from "./qa-live-steps.ts";

await test("fresh sign-in leaves the current document before clearing cookies", async () => {
  const steps: string[] = [];
  const runtime: QaStepRuntime = {
    target: { app: "analytics-2" },
    appBase: "https://labs.agent-native.com/analytics-2",
    vars: {},
    actionReadbacks: [],
    interpolate: <T>(value: T) => value,
    repeatSignIn: async () => {
      steps.push("sign in");
    },
    callAction: async <T>() => ({}) as T,
    shot: async () => {},
  };
  const page = {
    goto: async (url: string) => {
      steps.push(`navigate:${url}`);
    },
    context: () => ({
      clearCookies: async () => {
        steps.push("clear cookies");
      },
    }),
  } as unknown as Page;

  await runStep(page, { freshSignIn: true }, runtime);

  assert.deepEqual(steps, ["navigate:about:blank", "clear cookies", "sign in"]);
});

await test("password sign-in navigates directly to the sign-in route", async () => {
  const expected = "https://labs.agent-native.com/analytics-2/sign-in";
  let navigatedTo = "";
  const page = {
    goto: async (url: string) => {
      navigatedTo = url;
      throw new Error("stop before page interaction");
    },
  } as unknown as Page;

  await assert.rejects(
    signInThroughUi({
      page,
      appBase: "https://labs.agent-native.com/analytics-2",
      email: "qa@example.test",
      password: "password",
      assertIdentity: async () => {},
    }),
    /stop before page interaction/,
  );

  assert.equal(navigatedTo, expected);
});

const landing = "/_agent-native/auth/email-link/landing";
const query = "?kind=magic-link&token=fixture";
const email = "qa-fleet-3@example.mailosaur.net";
const requestedAt = Date.parse("2026-01-01T10:00:00Z");
function message(href: string) {
  return {
    id: "qa-fixture",
    received: "2026-01-01T10:00:05Z",
    to: [{ email }],
    text: { links: [{ href }] },
  };
}

await test("allows scanner-safe QA email links for the same Labs app", () => {
  for (const path of [landing, "/calendar-2" + landing]) {
    const url = new URL(path + query, LABS_QA_ORIGIN);
    url.searchParams.set("callbackURL", "/calendar-2/");
    assert.equal(
      labsQaEmailLink(message(url.href), "calendar-2", email, requestedAt).href,
      url.href,
    );
  }
});

await test("rejects a different host, other auth flows, other apps and cross-origin callbacks", () => {
  for (const href of [
    "https://example.test" + landing + query,
    LABS_QA_ORIGIN + "/content-2" + landing + query,
    LABS_QA_ORIGIN + landing + "?kind=verify-email&token=fixture",
    LABS_QA_ORIGIN +
      landing +
      query +
      "&callbackURL=https%3A%2F%2Fexample.test",
  ]) {
    assert.throws(() =>
      labsQaEmailLink(message(href), "calendar-2", email, requestedAt),
    );
  }
});

await test("rejects details for a different mailbox or an older email", () => {
  const doc = message(LABS_QA_ORIGIN + landing + query);
  for (const row of [
    { ...doc, to: [{ email: "qa-fleet-4@example.mailosaur.net" }] },
    { ...doc, received: "2026-01-01T09:59:59Z" },
    { ...doc, received: undefined },
  ]) {
    assert.throws(() => labsQaEmailLink(row, "calendar-2", email, requestedAt));
  }
});

await test("includes only the Labs pathname in sign-in failure context", () => {
  assert.equal(
    qaEmailLinkFailurePath(
      "https://labs.agent-native.com/meeting-notes-2/sign-in?token=private",
    ),
    "/meeting-notes-2/sign-in",
  );
  assert.equal(
    qaEmailLinkFailurePath("https://example.test/sign-in?token=private"),
    null,
  );
  assert.equal(qaEmailLinkFailurePath("about:blank"), null);
});

await test("only pre-auth sign-in stages include page content", () => {
  const preAuthStages = [
    "navigate to the sign-in page",
    "wait for the sign-in form",
    "fill the sign-in email",
    "submit the sign-in form",
    "wait for the magic-link confirmation",
  ];

  for (const stage of SIGN_IN_STAGES) {
    const diagnostics = qaEmailLinkFailureDiagnostics(
      stage,
      new Error("sign-in failed"),
      `${LABS_QA_ORIGIN}/meeting-notes-2/sign-in?token=private`,
      { title: "private title", text: "private body", present: { form: true } },
    );
    const expected = preAuthStages.includes(stage);

    assert.equal("title" in diagnostics, expected);
    assert.equal("text" in diagnostics, expected);
    assert.equal("present" in diagnostics, expected);
  }
});

await test("redacts emails and URLs from pre-auth page diagnostics", () => {
  const diagnostics = qaEmailLinkFailureDiagnostics(
    "wait for the magic-link confirmation",
    new Error("confirmation timed out"),
    `${LABS_QA_ORIGIN}/sign-in`,
    {
      title: "Sign in to qa-fleet-1@abc123.mailosaur.net",
      text: "We sent a secure sign-in link to qa-fleet-1@abc123.mailosaur.net https://labs.agent-native.com/auth?token=secret",
      present: { form: true },
    },
  );
  const serialized = JSON.stringify(diagnostics);

  assert.match(serialized, /\[email\]/);
  assert.match(serialized, /\[url\]/);
  assert.equal(serialized.includes("abc123"), false);
  assert.equal(serialized.includes("token=secret"), false);
});

await test("redacts email addresses and URLs from failure causes", () => {
  const emailCause = qaEmailLinkFailureDiagnostics(
    "receive the QA email",
    new Error(
      "No verification email for qa-fleet-1@abc123.mailosaur.net arrived within 60s.",
    ),
    `${LABS_QA_ORIGIN}/sign-in`,
  ).cause;
  assert.equal(
    emailCause,
    "No verification email for [email] arrived within 60s.",
  );
  assert.equal(emailCause.includes("abc123"), false);
  assert.equal(emailCause.includes("@"), false);

  const urlCause = qaEmailLinkFailureDiagnostics(
    "open the QA email link",
    new Error(
      "page.goto: net::ERR_ABORTED at https://labs.example/auth?token=secret",
    ),
    `${LABS_QA_ORIGIN}/sign-in`,
  ).cause;
  assert.equal(urlCause, "page.goto: net::ERR_ABORTED at [url]");
  assert.equal(urlCause.includes("token=secret"), false);
});

await test("reports the pre-browser setup stage and redacts request details", () => {
  assert.equal(
    formatQaSetupFailure("prepare the QA user", new Error("fetch failed")),
    "QA setup failed while trying to prepare the QA user: fetch failed",
  );
  assert.equal(
    formatQaSetupFailure(
      "start the Browserbase session",
      new Error(
        "request failed for qa-fleet-1@example.test https://browserbase.test/v1/sessions?token=private",
      ),
    ),
    "QA setup failed while trying to start the Browserbase session: request failed for [email] [url]",
  );
});

await test("records wrapped fresh and peer sign-in errors from the timed path", async () => {
  for (const [label, stage, pageUrl, expectedPath] of [
    [
      'verify 2 {"freshSignIn":true}',
      "wait for the sign-in form",
      `${LABS_QA_ORIGIN}/forms-2/sign-in?token=private`,
      "/forms-2/sign-in",
    ],
    [
      "shared object: sign in peer user",
      "wait for the sign-in form",
      `${LABS_QA_ORIGIN}/meeting-notes-2/sign-in?token=private`,
      "/meeting-notes-2/sign-in",
    ],
  ] as const) {
    const diagnostics = qaEmailLinkFailureDiagnostics(
      stage,
      new Error("form timeout"),
      pageUrl,
    );
    const signInError = new QaSignInError(
      "QA email-link verification failed",
      diagnostics,
    );
    const receipt: Record<string, unknown> = {};

    await assert.rejects(
      runQaStepWithFailureDiagnostics(
        label,
        async () => {
          throw signInError;
        },
        receipt,
      ),
      (error: unknown) => {
        assert(error instanceof Error);
        assert.equal(
          error.message,
          `${label}: QA email-link verification failed`,
        );
        assert.equal(error.cause, signInError);
        return true;
      },
    );

    assert.deepEqual(receipt.signInDiagnostics, {
      stage: "wait for the sign-in form",
      cause: "form timeout",
      url: expectedPath,
    });
  }
});
