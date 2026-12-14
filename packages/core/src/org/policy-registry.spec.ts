import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createPolicyRegistry } from "./policy-registry.js";

interface TestRequest {
  email: string;
}

interface TestPolicy {
  id: string;
  allow(request: TestRequest): unknown;
}

const TIMEOUT_MS = 1_000;
let registryCount = 0;

function makeRegistry(label = "test policy", globalKey?: string) {
  registryCount += 1;
  return createPolicyRegistry<TestPolicy, TestRequest, "allowed">({
    label,
    globalKey: globalKey ?? `__agentNativePolicyRegistrySpec${registryCount}`,
    grant: "allowed",
    timeoutMs: TIMEOUT_MS,
    decide: (policy, request) => policy.allow(request),
  });
}

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  consoleError.mockRestore();
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("asking the registered policies", () => {
  it("has no opinion while no policy is registered", async () => {
    const registry = makeRegistry();

    expect(registry.has()).toBe(false);
    await expect(registry.ask({ email: "a@example.test" })).resolves.toBe(
      undefined,
    );
  });

  it("grants when one policy grants and the others have no opinion", async () => {
    const registry = makeRegistry();
    registry.register({ id: "silent", allow: () => undefined });
    registry.register({ id: "owners", allow: () => ({ status: "allowed" }) });

    expect(registry.has()).toBe(true);
    await expect(registry.ask({ email: "a@example.test" })).resolves.toBe(
      "allowed",
    );
  });

  it("has no opinion when every policy has none", async () => {
    const registry = makeRegistry();
    registry.register({ id: "first", allow: () => undefined });
    registry.register({ id: "second", allow: async () => undefined });

    await expect(registry.ask({ email: "a@example.test" })).resolves.toBe(
      undefined,
    );
  });

  it("refuses on one refusal, even after a grant, and asks no further", async () => {
    const registry = makeRegistry();
    const later = vi.fn(() => ({ status: "allowed" }));
    registry.register({ id: "owners", allow: () => ({ status: "allowed" }) });
    registry.register({ id: "blocked", allow: () => ({ status: "refused" }) });
    registry.register({ id: "later", allow: later });

    await expect(registry.ask({ email: "a@example.test" })).resolves.toBe(
      "refused",
    );
    expect(later).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it("gives each policy its own copy of the request", async () => {
    const registry = makeRegistry();
    const seen: string[] = [];
    registry.register({
      id: "rewrites",
      allow: (request) => {
        seen.push(request.email);
        request.email = "changed@example.test";
        return undefined;
      },
    });
    registry.register({
      id: "reads",
      allow: (request) => {
        seen.push(request.email);
        return undefined;
      },
    });
    const request = { email: "a@example.test" };

    await registry.ask(request);

    expect(seen).toEqual(["a@example.test", "a@example.test"]);
    expect(request.email).toBe("a@example.test");
  });

  it.each([
    ["an unknown status", { status: "maybe" }],
    ["another registry's grant", { status: "admitted" }],
    ["a bare status string", "allowed"],
    ["an answer without a status", {}],
    ["null", null],
  ])("refuses %s and logs it", async (_name, answer) => {
    const registry = makeRegistry();
    registry.register({ id: "odd", allow: () => answer });

    await expect(registry.ask({ email: "a@example.test" })).resolves.toBe(
      "refused",
    );
    expect(consoleError).toHaveBeenCalledWith(
      '[test-policy] "odd" returned an invalid decision',
    );
  });

  it("refuses a policy that throws, and logs the error", async () => {
    const registry = makeRegistry();
    const error = new Error("database down");
    registry.register({
      id: "broken",
      allow: () => {
        throw error;
      },
    });

    await expect(registry.ask({ email: "a@example.test" })).resolves.toBe(
      "refused",
    );
    expect(consoleError).toHaveBeenCalledWith(
      '[test-policy] "broken" failed',
      error,
    );
  });

  it("refuses a policy whose answer rejects", async () => {
    const registry = makeRegistry();
    registry.register({
      id: "rejects",
      allow: () => Promise.reject(new Error("network")),
    });

    await expect(registry.ask({ email: "a@example.test" })).resolves.toBe(
      "refused",
    );
  });

  it("refuses a policy that doesn't answer in time", async () => {
    vi.useFakeTimers();
    const registry = makeRegistry();
    registry.register({ id: "slow", allow: () => new Promise(() => {}) });

    let settled = false;
    const answer = registry.ask({ email: "a@example.test" }).then((value) => {
      settled = true;
      return value;
    });
    await vi.advanceTimersByTimeAsync(TIMEOUT_MS - 1);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    await expect(answer).resolves.toBe("refused");
    expect(consoleError).toHaveBeenCalledWith('[test-policy] "slow" timed out');
  });

  it("leaves no timer behind once a policy answers", async () => {
    vi.useFakeTimers();
    const registry = makeRegistry();
    registry.register({ id: "quick", allow: () => ({ status: "allowed" }) });

    await expect(registry.ask({ email: "a@example.test" })).resolves.toBe(
      "allowed",
    );
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("registering a policy", () => {
  it("requires an id, with the article that fits the label", () => {
    expect(() =>
      makeRegistry("signup policy").register({
        id: "",
        allow: () => undefined,
      }),
    ).toThrow("A signup policy needs an id.");
    expect(() =>
      makeRegistry("organization creation policy").register({
        id: "",
        allow: () => undefined,
      }),
    ).toThrow("An organization creation policy needs an id.");
  });

  it("refuses a second policy under an id another module registered", () => {
    const registry = makeRegistry("organization creation policy");
    registry.register({ id: "owners", allow: () => undefined });

    expect(() =>
      registry.register({ id: "owners", allow: () => undefined }),
    ).toThrow(
      'Organization creation policy "owners" is already registered by another module.',
    );
  });

  it("accepts the same policy registered twice", async () => {
    const registry = makeRegistry();
    const policy = { id: "owners", allow: () => ({ status: "allowed" }) };
    registry.register(policy);

    expect(() => registry.register(policy)).not.toThrow();
    await expect(registry.ask({ email: "a@example.test" })).resolves.toBe(
      "allowed",
    );
  });

  it("replaces a policy under the same id in development", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const registry = makeRegistry();
    registry.register({ id: "owners", allow: () => ({ status: "allowed" }) });
    registry.register({ id: "owners", allow: () => ({ status: "refused" }) });

    await expect(registry.ask({ email: "a@example.test" })).resolves.toBe(
      "refused",
    );
  });

  it("removes the policy it registered", async () => {
    const registry = makeRegistry();
    const unregister = registry.register({
      id: "owners",
      allow: () => ({ status: "allowed" }),
    });

    unregister();

    expect(registry.has()).toBe(false);
    await expect(registry.ask({ email: "a@example.test" })).resolves.toBe(
      undefined,
    );
  });

  it("leaves a replacement in place when the replaced policy unregisters", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const registry = makeRegistry();
    const unregisterOld = registry.register({
      id: "owners",
      allow: () => ({ status: "refused" }),
    });
    registry.register({ id: "owners", allow: () => ({ status: "allowed" }) });

    unregisterOld();

    await expect(registry.ask({ email: "a@example.test" })).resolves.toBe(
      "allowed",
    );
  });

  it("clears every policy for tests", () => {
    const registry = makeRegistry();
    registry.register({ id: "first", allow: () => undefined });
    registry.register({ id: "second", allow: () => undefined });

    registry.clearForTests();

    expect(registry.has()).toBe(false);
  });

  it("shares one registry between copies loaded under the same key", async () => {
    const globalKey = "__agentNativePolicyRegistrySpecShared";
    const first = makeRegistry("test policy", globalKey);
    const second = makeRegistry("test policy", globalKey);
    first.register({ id: "owners", allow: () => ({ status: "allowed" }) });

    await expect(second.ask({ email: "a@example.test" })).resolves.toBe(
      "allowed",
    );
    second.clearForTests();
  });
});
