import { describe, expect, it } from "vitest";

import { runWithRequestContext } from "../server/request-context.js";
import { createRequestMemo } from "../server/request-memo.js";
import { requestScopedMap } from "./request-scoped-map.js";

describe("requestScopedMap", () => {
  it("has no map outside a request", () => {
    expect(requestScopedMap<string>()()).toBeNull();
  });

  it("shares one map across contexts nested in a request", async () => {
    const memo = requestScopedMap<string>();
    await runWithRequestContext(
      { requestMemo: createRequestMemo() },
      async () => {
        await runWithRequestContext({ userEmail: "a@example.com" }, () => {
          memo()?.set("k", "written while nested");
        });
        expect(memo()?.get("k")).toBe("written while nested");
      },
    );
  });

  it("starts each request with an empty map", async () => {
    const memo = requestScopedMap<string>();
    await runWithRequestContext({ requestMemo: createRequestMemo() }, () => {
      memo()?.set("k", "first request");
    });
    await runWithRequestContext({ requestMemo: createRequestMemo() }, () => {
      expect(memo()?.get("k")).toBeUndefined();
    });
  });
});
