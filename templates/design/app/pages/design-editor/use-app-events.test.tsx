// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { noteUserAction } from "@/lib/app-events";

import { useAppEvents } from "./use-app-events";
import type { PendingChangesState } from "./use-pending-changes";

const trackAppEvent = vi.fn();
vi.mock("@/lib/design-relay-tracking", () => ({
  trackDesignRelay: (...args: unknown[]) => trackAppEvent(...args),
}));

function pending(count: number) {
  return {
    countsByFrame: { f1: count },
    capturedAtByFrame: { f1: new Date().toISOString() },
  } as unknown as PendingChangesState;
}

const roots: { unmount: () => void }[] = [];
afterEach(() => {
  act(() => roots.splice(0).forEach((root) => root.unmount()));
});

async function mount() {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  function Probe({ count }: { count: number }) {
    useAppEvents(true, pending(count));
    return null;
  }
  const root = createRoot(document.createElement("div"));
  roots.push(root);
  return (count: number) =>
    act(async () => root.render(<Probe count={count} />));
}

describe("useAppEvents", () => {
  it("reports every user edit, first only once per capture", async () => {
    trackAppEvent.mockClear();
    const render = await mount();
    await render(0);
    noteUserAction({ kind: "edit", frameId: "f1" });
    noteUserAction({ kind: "edit", frameId: "f1" });
    expect(trackAppEvent.mock.calls.map((call) => call[1].first)).toEqual([
      true,
      false,
    ]);
  });

  it("flags a different element picked right after the first, and ignores non-pointer selection", async () => {
    trackAppEvent.mockClear();
    const render = await mount();
    await render(0);
    noteUserAction({
      kind: "select",
      frameId: "f1",
      nodeId: "a",
      source: "pointer",
    });
    noteUserAction({
      kind: "select",
      frameId: "f1",
      nodeId: "c",
      source: "layers",
    });
    noteUserAction({
      kind: "select",
      frameId: "f1",
      nodeId: "b",
      source: "pointer",
    });
    expect(trackAppEvent.mock.calls.map((call) => call[1])).toEqual([
      { reselectedWithin2s: false },
      { reselectedWithin2s: true },
    ]);
  });
});
