// @vitest-environment happy-dom

import React, { StrictMode, act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

import { useDelayedLoading } from "./use-delayed-loading.js";

function List({ pending, scopeKey }: { pending: boolean; scopeKey: string }) {
  const showLoading = useDelayedLoading(pending, { scopeKey });
  if (!pending) return <div>Fresh rows</div>;
  return showLoading ? <div role="status">Loading</div> : null;
}

it("shows a loader only for a sustained load and clears it as soon as the scope or result changes", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  const host = document.createElement("div");
  const root = createRoot(host);
  const render = (pending: boolean, scopeKey: string) =>
    act(() => {
      root.render(
        <StrictMode>
          <List pending={pending} scopeKey={scopeKey} />
        </StrictMode>,
      );
    });
  const advance = (ms: number) =>
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  const loader = () => host.querySelector('[role="status"]');

  try {
    render(true, "inbox");
    advance(200);
    expect(loader()).toBeNull();
    render(false, "inbox");
    expect(host.textContent).toBe("Fresh rows");
    advance(100);
    expect(loader()).toBeNull();

    render(true, "inbox");
    advance(299);
    expect(loader()).toBeNull();
    advance(1);
    expect(loader()).not.toBeNull();

    render(true, "priority");
    expect(loader()).toBeNull();
    advance(300);
    expect(loader()).not.toBeNull();
    render(false, "priority");
    expect(host.textContent).toBe("Fresh rows");
  } finally {
    act(() => root.unmount());
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
