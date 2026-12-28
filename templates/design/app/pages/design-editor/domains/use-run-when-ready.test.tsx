// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useRunWhenReady } from "./use-run-when-ready";

interface Props {
  ready: boolean;
  scope: string;
}

let root: Root | undefined;

function setup(ready: boolean) {
  const onExpired = vi.fn();
  const result: { current: (run: () => void) => void } = { current: () => {} };
  function Host(props: Props) {
    result.current = useRunWhenReady({ ...props, onExpired });
    return null;
  }
  const mounted = createRoot(document.createElement("div"));
  root = mounted;
  const rerender = (props: Props) =>
    act(() => mounted.render(<Host {...props} />));
  rerender({ ready, scope: "design-1" });
  return { result, rerender, onExpired };
}

describe("useRunWhenReady", () => {
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.useFakeTimers();
  });
  afterEach(() => {
    act(() => root?.unmount());
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("runs at once when ready", () => {
    const { result } = setup(true);
    const run = vi.fn();
    result.current(run);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("holds early runs and makes each once, in order, when ready", () => {
    const { result, rerender, onExpired } = setup(false);
    const order: string[] = [];
    result.current(() => order.push("first"));
    result.current(() => order.push("second"));
    expect(order).toEqual([]);

    rerender({ ready: true, scope: "design-1" });
    rerender({ ready: false, scope: "design-1" });
    rerender({ ready: true, scope: "design-1" });
    act(() => {
      vi.runAllTimers();
    });

    expect(order).toEqual(["first", "second"]);
    expect(onExpired).not.toHaveBeenCalled();
  });

  it("reports a run that never became possible and does not make it later", () => {
    const { result, rerender, onExpired } = setup(false);
    const run = vi.fn();
    result.current(run);
    act(() => {
      vi.runAllTimers();
    });
    expect(onExpired).toHaveBeenCalledTimes(1);

    rerender({ ready: true, scope: "design-1" });
    expect(run).not.toHaveBeenCalled();
  });

  it.each([
    ["loads later", [{ ready: false, scope: "design-2" }]],
    ["is ready at once", []],
  ])("forgets held runs when another design opens and %s", (_name, steps) => {
    const { result, rerender, onExpired } = setup(false);
    const run = vi.fn();
    result.current(run);

    for (const step of steps) rerender(step);
    rerender({ ready: true, scope: "design-2" });
    act(() => {
      vi.runAllTimers();
    });

    expect(run).not.toHaveBeenCalled();
    expect(onExpired).not.toHaveBeenCalled();
  });

  it("forgets held runs when the design closes", () => {
    const { result, onExpired } = setup(false);
    const run = vi.fn();
    result.current(run);

    act(() => root?.unmount());
    act(() => {
      vi.runAllTimers();
    });

    expect(run).not.toHaveBeenCalled();
    expect(onExpired).not.toHaveBeenCalled();
  });
});
