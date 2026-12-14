// @vitest-environment happy-dom

import {
  agentNativeApiDisabledReason,
  setAgentNativeApiDisabled,
} from "@agent-native/core/client/host";
import { expect, it, vi } from "vitest";

import { turnOffApiOnPageView } from "./lib/page-view-api";
import "./root";

const { requests } = vi.hoisted(() => {
  const requests: string[] = [];
  window.history.replaceState(null, "", "/view/page");
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    requests.push(input instanceof Request ? input.url : String(input));
    return new Response("{}");
  });
  return { requests };
});

it("loads the page view with the app's API off, before anything asks for a session", () => {
  expect(agentNativeApiDisabledReason()).toBe("page view with no session");
  expect(requests).toEqual([]);
});

it.each(["/p/page-1", "/page/page-1", "/views", "/"])(
  "leaves the API on at %s",
  (path) => {
    setAgentNativeApiDisabled(null);
    window.history.replaceState(null, "", path);
    turnOffApiOnPageView();
    expect(agentNativeApiDisabledReason()).toBeNull();
  },
);
