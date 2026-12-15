// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  chatThreadIdFromSearch,
  chatThreadQueryParams,
  hasChatThreadDeepLink,
} from "./chat-thread-url.js";

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

describe("chatThreadQueryParams", () => {
  it("reads agentThread first, then the legacy params", () => {
    expect(chatThreadQueryParams({})).toEqual([
      "agentThread",
      "thread",
      "threadId",
    ]);
  });

  it("drops the legacy params the app reserves", () => {
    expect(chatThreadQueryParams({ appQueryParams: ["thread"] })).toEqual([
      "agentThread",
      "threadId",
    ]);
    expect(
      chatThreadQueryParams({ appQueryParams: ["thread", "threadId"] }),
    ).toEqual(["agentThread"]);
  });

  it("uses the injected app config by default", () => {
    vi.stubGlobal("__AGENT_NATIVE_APP_CONFIG__", {
      appQueryParams: ["threadId"],
    });
    expect(chatThreadQueryParams()).toEqual(["agentThread", "thread"]);
  });
});

describe("chatThreadIdFromSearch", () => {
  it("prefers agentThread over a legacy param", () => {
    expect(chatThreadIdFromSearch("?thread=old&agentThread=new", {})).toBe(
      "new",
    );
  });

  it("reads each legacy param when the app does not reserve it", () => {
    expect(chatThreadIdFromSearch("?thread=t1", {})).toBe("t1");
    expect(chatThreadIdFromSearch("?threadId=t2", {})).toBe("t2");
  });

  it("ignores a param the app reserves", () => {
    expect(
      chatThreadIdFromSearch("?channel=c1&thread=t1", {
        appQueryParams: ["thread"],
      }),
    ).toBeUndefined();
  });

  it("skips blank values and trims ids", () => {
    expect(chatThreadIdFromSearch("?agentThread=%20%20&thread=t1", {})).toBe(
      "t1",
    );
    expect(chatThreadIdFromSearch("?agentThread=%20a1%20", {})).toBe("a1");
    expect(chatThreadIdFromSearch("?agentThread=", {})).toBeUndefined();
    expect(chatThreadIdFromSearch("", {})).toBeUndefined();
  });
});

describe("hasChatThreadDeepLink", () => {
  it("is true only for a chat thread link in the current URL", () => {
    window.history.replaceState(null, "", "/?agentThread=a1");
    expect(hasChatThreadDeepLink()).toBe(true);
    window.history.replaceState(null, "", "/?channel=c1");
    expect(hasChatThreadDeepLink()).toBe(false);
  });

  it("leaves an app-reserved thread param alone", () => {
    vi.stubGlobal("__AGENT_NATIVE_APP_CONFIG__", {
      appQueryParams: ["thread"],
    });
    window.history.replaceState(null, "", "/?channel=c1&thread=t1");
    expect(hasChatThreadDeepLink()).toBe(false);
  });
});
