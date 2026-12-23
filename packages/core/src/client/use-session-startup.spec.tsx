// @vitest-environment happy-dom

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const analyticsMocks = vi.hoisted(() => ({
  setSentryUser: vi.fn(),
  trackEvent: vi.fn(),
  trackSessionStatus: vi.fn(),
}));
vi.mock("./analytics.js", () => analyticsMocks);
import { notifySessionInvalidated, useSession } from "./use-session.js";

let container: HTMLDivElement;
let root: Root;
let now = 0;

function SessionConsumer({ label }: { label: string }) {
  const { session, isLoading } = useSession();
  return (
    <div data-testid={label}>
      {isLoading ? "loading" : (session?.email ?? "signed-out")}
    </div>
  );
}

function SessionConsumers({ labels }: { labels: string[] }) {
  return labels.map((label) => <SessionConsumer key={label} label={label} />);
}

function StatusConsumer() {
  const { status } = useSession();
  return <div data-testid="status">{status}</div>;
}

beforeEach(() => {
  now += 60_001;
  vi.spyOn(Date, "now").mockReturnValue(now);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  act(() => root.unmount());
  container.remove();
  await notifySessionInvalidated();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("startup session revalidation", () => {
  it("reports unavailable despite repeated focus and visibility events during startup failures", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 503 })),
    );
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");

    await act(async () => {
      root.render(<StatusConsumer />);
      await Promise.resolve();
    });
    expect(container.textContent).toBe("loading");

    for (let elapsed = 0; elapsed < 32_000; elapsed += 4_000) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(4_000);
        window.dispatchEvent(new Event("focus"));
        document.dispatchEvent(new Event("visibilitychange"));
      });
    }
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_000);
    });

    expect(container.textContent).toBe("unavailable");
    expect(analyticsMocks.trackSessionStatus).not.toHaveBeenCalled();
  });

  it("recovers on focus after startup has become unavailable", async () => {
    vi.useFakeTimers();
    let recovered = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        recovered
          ? jsonResponse({
              userId: "user-returned",
              email: "returned@example.com",
            })
          : new Response(null, { status: 503 }),
      ),
    );

    await act(async () => {
      root.render(<StatusConsumer />);
      await Promise.resolve();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(33_000);
    });
    expect(container.textContent).toBe("unavailable");

    recovered = true;
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(container.textContent).toBe("authenticated");
  });

  it("explicitly invalidates an unresolved session despite routine rechecks", async () => {
    vi.useFakeTimers();
    let respond: ((response: Response) => void) | undefined;
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            respond = resolve;
          }),
      )
      .mockResolvedValueOnce(
        jsonResponse({ userId: "new-user", email: "new@example.com" }),
      );
    vi.stubGlobal("fetch", fetchMock);

    await act(async () => {
      root.render(<SessionConsumers labels={["first"]} />);
      await Promise.resolve();
    });
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await act(async () => {
      await notifySessionInvalidated();
    });
    expect(container.textContent).toBe("new@example.com");
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const respondToFirst = respond;
    if (!respondToFirst) throw new Error("First session request did not start");
    await act(async () => {
      respondToFirst(
        jsonResponse({ userId: "old-user", email: "old@example.com" }),
      );
      await Promise.resolve();
    });
    expect(container.textContent).toBe("new@example.com");
  });
});

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}
