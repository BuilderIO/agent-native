// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { type AppStartLimit, LimitDialog } from "./LimitDialog";

const callAction = vi.hoisted(() => vi.fn(async () => ({})));

vi.mock("@agent-native/core/client/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/hooks")>()),
  callAction,
}));

vi.mock("@agent-native/core/client/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/i18n")>()),
  useFormatters: () => ({ formatResetTime: (value: string) => value }),
  useT: () => (key: string) => key,
}));

const daily: AppStartLimit = {
  kind: "daily",
  resetsAt: "2026-12-17T00:00:00.000Z",
  onWaitlist: false,
};

let container: HTMLDivElement;
let root: Root;
const fetchMock = vi.fn();

beforeEach(() => {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  fetchMock.mockReset().mockImplementation(
    async () =>
      new Response(JSON.stringify({ ok: true, formSubmitted: true }), {
        status: 200,
      }),
  );
  vi.stubGlobal("fetch", fetchMock);
  callAction.mockClear();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

const render = (limit: AppStartLimit | null) =>
  act(async () => root.render(<LimitDialog limit={limit} onClose={vi.fn()} />));

const button = (label: string) =>
  Array.from(document.body.querySelectorAll("button")).find(
    (candidate) => candidate.textContent === label,
  );

describe("LimitDialog", () => {
  it("joins the credits waitlist and starts fresh the next time it opens", async () => {
    await render(daily);
    expect(document.body.textContent).toContain("anStudioLimit.daily");

    await act(async () => button("anStudioLimit.joinWaitlist")?.click());
    expect(JSON.parse(fetchMock.mock.calls[0]?.[1].body)).toMatchObject({
      source: "design_limit_daily_new_app",
      useCase: "design_more_credits_waitlist",
    });
    expect(callAction).toHaveBeenCalledWith("record-limit-waitlist-join", {
      list: "credits",
    });
    expect(document.body.textContent).toContain("anStudioLimit.joinedTitle");

    await render(null);
    await render({ kind: "apps", count: 5, onWaitlist: false });
    expect(document.body.textContent).toContain("anStudioLimit.apps");
    expect(document.body.textContent).not.toContain(
      "anStudioLimit.joinedTitle",
    );
    expect(button("anStudioLimit.joinWaitlist")).toBeDefined();
  });

  it("does not offer a waitlist the user already joined", async () => {
    await render({ ...daily, onWaitlist: true });
    expect(document.body.textContent).toContain(
      "anStudioLimit.creditsBodyJoined",
    );
    expect(button("anStudioLimit.joinWaitlist")).toBeUndefined();
  });

  it.each([
    ["the request fails", 500, {}],
    ["no signup form is configured", 200, { ok: true, formSubmitted: false }],
  ])("says so when %s, and keeps the offer", async (_case, status, body) => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status }));
    await render(daily);
    await act(async () => button("anStudioLimit.joinWaitlist")?.click());
    expect(document.body.textContent).toContain("anStudioLimit.joinFailed");
    expect(callAction).not.toHaveBeenCalled();
    expect(button("anStudioLimit.joinWaitlist")).toBeDefined();
  });
});
