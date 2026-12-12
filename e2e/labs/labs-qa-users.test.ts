import assert from "node:assert/strict";
import test from "node:test";

process.env.MAILOSAUR_API_KEY = "fixture-key";
process.env.MAILOSAUR_SERVER_ID = "fixture";
process.env.QA_SLOTS = "1";
const { prepareUser } = await import("./labs-qa-users.ts");

function stubLabs(options: { userExists: boolean; failOnce?: string }) {
  const requests: string[] = [];
  let failed = false;
  let signedIn = false;
  let signedUp = false;
  const original = globalThis.fetch;
  globalThis.fetch = (async (
    input: string | URL | Request,
    init?: RequestInit,
  ) => {
    const url = new URL(String(input instanceof Request ? input.url : input));
    const method = init?.method ?? "GET";
    requests.push(`${method} ${url.pathname.split("/_agent-native/auth")[1]}`);
    const json = (status: number, body: unknown) =>
      new Response(JSON.stringify(body), { status });
    if (
      options.failOnce &&
      url.pathname.endsWith(options.failOnce) &&
      !failed
    ) {
      failed = true;
      throw new TypeError("fetch failed");
    }
    if (url.pathname.endsWith("/sign-in/email")) {
      signedIn = options.userExists || signedUp;
      return json(signedIn ? 200 : 401, {});
    }
    if (url.pathname.endsWith("/sign-up/email")) {
      signedUp = true;
      signedIn = true;
      return json(200, {});
    }
    if (url.pathname.endsWith("/session")) {
      return signedIn
        ? json(200, { email: "qa-fleet-1@fixture.mailosaur.net" })
        : json(401, {});
    }
    return json(404, {});
  }) as typeof fetch;
  return {
    requests,
    restore: () => {
      globalThis.fetch = original;
    },
  };
}

const signUps = (requests: string[]) =>
  requests.filter((request) => request.endsWith("/sign-up/email"));

await test("read-only runs sign in to an existing QA user without signing up", async () => {
  const labs = stubLabs({ userExists: true });
  try {
    await prepareUser("1", { readOnly: true });
    assert.deepEqual(signUps(labs.requests), []);
  } finally {
    labs.restore();
  }
});

for (const failOnce of ["/sign-in/email", "/session"]) {
  await test(`read-only sign-in retries one transient fetch failure on ${failOnce}`, async () => {
    const labs = stubLabs({ userExists: true, failOnce });
    try {
      await prepareUser("1", { readOnly: true });
      assert.deepEqual(signUps(labs.requests), []);
      assert.equal(
        labs.requests.filter((r) => r.endsWith("/sign-in/email")).length,
        2,
      );
    } finally {
      labs.restore();
    }
  });
}

await test("read-only runs fail on a missing QA user and never sign one up", async () => {
  const labs = stubLabs({ userExists: false });
  try {
    await assert.rejects(prepareUser("1", { readOnly: true }), /never create/);
    assert.deepEqual(signUps(labs.requests), []);
  } finally {
    labs.restore();
  }
});

await test("writing runs still provision a missing QA user", async () => {
  const labs = stubLabs({ userExists: false });
  try {
    await prepareUser("1", { readOnly: false });
    assert.equal(signUps(labs.requests).length, 1);
  } finally {
    labs.restore();
  }
});

await test("a rejected Labs fetch keeps its method/path stage and original error", async () => {
  const original = globalThis.fetch;
  const rejection = new TypeError("fetch failed");
  globalThis.fetch = (async () => {
    throw rejection;
  }) as typeof fetch;
  try {
    await assert.rejects(
      prepareUser("1", { readOnly: true }),
      (error: unknown) => {
        const message = (error as Error).message;
        assert.match(
          message,
          /^labs POST \/forms-2\/_agent-native\/auth\/ba\/sign-in\/email: fetch failed$/,
        );
        assert.doesNotMatch(message, /mailosaur\.net|\?/);
        assert.equal((error as Error).cause, rejection);
        return true;
      },
    );
  } finally {
    globalThis.fetch = original;
  }
});
