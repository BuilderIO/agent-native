import { describe, expect, it } from "vitest";

import {
  parseScopedAppStateSessionId,
  scopeAppStateSessionId,
} from "./session-id.js";

describe("scopeAppStateSessionId", () => {
  it("gives the same user distinct sessions in different orgs", () => {
    expect(scopeAppStateSessionId("alice@test.com", "org-a")).not.toBe(
      scopeAppStateSessionId("alice@test.com", "org-b"),
    );
  });

  it("keeps the personal scope apart from any org and from the legacy email row", () => {
    const personal = scopeAppStateSessionId("alice@test.com", null);
    expect(personal).not.toBe("alice@test.com");
    expect(personal).not.toBe(
      scopeAppStateSessionId("alice@test.com", "org-a"),
    );
    expect(personal).not.toBe(scopeAppStateSessionId("alice@test.com", "null"));
  });

  it.each([undefined, "", " ", "__legacy__", "__personal__"])(
    "rejects an unknown or reserved org %s",
    (orgId) => {
      expect(() => scopeAppStateSessionId("alice@test.com", orgId)).toThrow();
      const tuple =
        "scope:v1:" +
        encodeURIComponent(JSON.stringify([orgId ?? "", "alice@test.com"]));
      expect(parseScopedAppStateSessionId(tuple)).toBeNull();
    },
  );

  it("encodes the pair unambiguously when ids contain separators", () => {
    expect(scopeAppStateSessionId("b@test.com", "a:user:x")).not.toBe(
      scopeAppStateSessionId("x:b@test.com", "a:user"),
    );
    expect(scopeAppStateSessionId("a", "b:c")).not.toBe(
      scopeAppStateSessionId("b:c", "a"),
    );
  });

  it("round-trips through parseScopedAppStateSessionId", () => {
    expect(
      parseScopedAppStateSessionId(scopeAppStateSessionId("a@b.co", "org:1")),
    ).toEqual({ identity: "a@b.co", orgId: "org:1" });
    expect(
      parseScopedAppStateSessionId(scopeAppStateSessionId("a@b.co", null)),
    ).toEqual({ identity: "a@b.co", orgId: null });
    expect(parseScopedAppStateSessionId("a@b.co")).toBeNull();
    expect(parseScopedAppStateSessionId("thread-123")).toBeNull();
  });
});
