import assert from "node:assert/strict";
import test from "node:test";

process.env.MAILOSAUR_API_KEY = "fixture-key";
process.env.MAILOSAUR_SERVER_ID = "fixture";
process.env.QA_SLOTS = "1";
const { prepareUser, seedAndReadBack } = await import("./labs-qa-users.ts");

function stubLabs(options: {
  userExists: boolean;
  failOnce?: string;
  fetchError?: Error;
  failHost?: string;
  failPath?: string;
  requireEmailVerification?: boolean;
  verificationLink?: string;
}) {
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
    if (
      options.fetchError &&
      (!options.failHost || url.hostname === options.failHost) &&
      (!options.failPath || url.pathname === options.failPath)
    ) {
      throw options.fetchError;
    }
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
      signedIn = !options.requireEmailVerification;
      return json(200, {});
    }
    if (url.pathname.endsWith("/session")) {
      return signedIn
        ? json(200, { email: "qa-fleet-1@fixture.mailosaur.net" })
        : json(401, {});
    }
    if (url.hostname === "mailosaur.com") {
      const message = {
        id: "fixture-message",
        subject: "Sign-in link",
        to: [{ email: "qa-fleet-1@fixture.mailosaur.net" }],
        received: new Date().toISOString(),
      };
      return url.pathname.endsWith("/messages/fixture-message")
        ? json(200, {
            ...message,
            html: { links: [{ href: options.verificationLink }] },
          })
        : json(200, [message]);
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

await test("QA sign-in transport failures identify the request endpoint", async () => {
  const cause = Object.assign(new Error("connection reset"), {
    code: "ECONNRESET",
  });
  const labs = stubLabs({
    userExists: true,
    fetchError: new TypeError("fetch failed", { cause }),
  });
  try {
    await assert.rejects(
      prepareUser("1", { readOnly: true }),
      /QA request POST labs\.agent-native\.com\/forms-2\/_agent-native\/auth\/ba\/sign-in\/email failed: fetch failed \(ECONNRESET\)/,
    );
  } finally {
    labs.restore();
  }
});

await test("verification-mail transport failures identify the Mailosaur endpoint", async () => {
  const cause = Object.assign(new Error("connection reset"), {
    code: "ECONNRESET",
  });
  const labs = stubLabs({
    userExists: false,
    failHost: "mailosaur.com",
    requireEmailVerification: true,
    fetchError: new TypeError("fetch failed", { cause }),
  });
  try {
    await assert.rejects(
      prepareUser("1", { readOnly: false }),
      /Mailosaur request GET mailosaur\.com\/api\/messages failed: fetch failed \(ECONNRESET\)/,
    );
  } finally {
    labs.restore();
  }
});

await test("seed transport failures name the action that failed", async () => {
  const labs = stubLabs({
    userExists: true,
    failPath: "/forms-2/_agent-native/actions/create-form",
    fetchError: new TypeError("fetch failed"),
  });
  try {
    const jar = await prepareUser("1", { readOnly: true });
    await assert.rejects(seedAndReadBack(jar, "1"), {
      message:
        "QA request POST labs.agent-native.com/forms-2/_agent-native/actions/create-form failed: fetch failed",
    });
  } finally {
    labs.restore();
  }
});

await test("verification-link transport failures redact the message URL", async () => {
  const cause = Object.assign(new Error("connection reset"), {
    code: "ECONNRESET",
  });
  const verificationLink =
    "https://labs.agent-native.com/forms-2/_agent-native/auth/email-link/landing?token=fixture-token";
  const labs = stubLabs({
    userExists: false,
    failHost: "labs.agent-native.com",
    failPath: "/forms-2/_agent-native/auth/email-link/landing",
    requireEmailVerification: true,
    verificationLink,
    fetchError: new TypeError("fetch failed", { cause }),
  });
  try {
    await assert.rejects(
      prepareUser("1", { readOnly: false }),
      (error: unknown) => {
        assert.equal(
          (error as Error).message,
          "QA request GET labs.agent-native.com/verification-link failed: fetch failed (ECONNRESET)",
        );
        assert.equal((error as Error).message.includes("fixture-token"), false);
        return true;
      },
    );
  } finally {
    labs.restore();
  }
});
