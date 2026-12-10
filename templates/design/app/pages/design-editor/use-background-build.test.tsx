// @vitest-environment happy-dom

import type { PendingChange } from "@shared/pending-changes";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useBackgroundBuild } from "./use-background-build";

const mocks = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
  pending: false,
  run: { running: false },
  gate: undefined as undefined | ((signal: AbortSignal) => Promise<boolean>),
}));

vi.mock("@agent-native/core/client/hooks", () => ({
  useActionMutation: () => ({
    mutateAsync: mocks.mutateAsync,
    isPending: mocks.pending,
  }),
  useActionQuery: () => ({ data: mocks.run }),
}));
vi.mock("@agent-native/core/client/navigation", () => ({
  registerBeforeAgentTurnGate: (gate: typeof mocks.gate) => {
    mocks.gate = gate;
    return () => {};
  },
}));
vi.mock("@agent-native/toolkit/ui/base-ui/toast", () => ({
  toast: { add: vi.fn() },
}));
vi.mock("@/lib/an-studio-limit", () => ({
  useReportAnStudioLimit: () => () => false,
}));

const IDLE_MS = 3000;

function change(nodeId: string): PendingChange {
  return {
    frameId: "frame-1",
    nodeId,
    anchor: { file: "src/App.tsx", line: 1, column: 1 },
    property: "color",
    before: "blue",
    after: "red",
    scope: "all-copies",
  };
}

const first = [change("a")];
const withSecond = [change("a"), change("b")];

let root: Root;
let container: HTMLDivElement;

function Harness({ changes }: { changes: PendingChange[] }) {
  useBackgroundBuild({ designId: "design-1", enabled: true, changes });
  return null;
}

async function render(changes: PendingChange[]) {
  await act(async () => root.render(<Harness changes={changes} />));
}

function runGate(signal: AbortSignal) {
  if (!mocks.gate) throw new Error("turn gate was not registered");
  return mocks.gate(signal);
}

async function advance(ms: number) {
  await act(async () => {
    vi.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  mocks.mutateAsync.mockReset().mockResolvedValue({ sentCount: 1 });
  mocks.pending = false;
  mocks.run = { running: false };
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.useRealTimers();
});

describe("useBackgroundBuild", () => {
  it("never starts a second build while one is in flight, and builds the new edit after it", async () => {
    let finish: (value: { sentCount: number }) => void = () => {};
    mocks.mutateAsync.mockImplementationOnce(
      () => new Promise((resolve) => (finish = resolve)),
    );

    await render(first);
    await advance(IDLE_MS);
    expect(mocks.mutateAsync).toHaveBeenCalledTimes(1);

    mocks.pending = true;
    await render(withSecond);
    await advance(IDLE_MS * 2);
    expect(mocks.mutateAsync).toHaveBeenCalledTimes(1);

    mocks.pending = false;
    await act(async () => finish({ sentCount: 1 }));
    await render(withSecond);
    await advance(IDLE_MS);
    expect(mocks.mutateAsync).toHaveBeenCalledTimes(2);
  });

  it("does not rebuild when only the pointer moves, and reschedules a build a pointer press paused", async () => {
    await render(first);
    await advance(IDLE_MS);
    expect(mocks.mutateAsync).toHaveBeenCalledTimes(1);

    await render(first);
    await act(async () => window.dispatchEvent(new Event("pointerdown")));
    await advance(IDLE_MS * 2);
    await act(async () => window.dispatchEvent(new Event("pointerup")));
    await advance(IDLE_MS * 2);
    expect(mocks.mutateAsync).toHaveBeenCalledTimes(1);

    await render(withSecond);
    await act(async () => window.dispatchEvent(new Event("pointerdown")));
    await act(async () => window.dispatchEvent(new Event("pointerup")));
    await advance(IDLE_MS);
    expect(mocks.mutateAsync).toHaveBeenCalledTimes(2);
  });

  it("holds edits made while a run is going and builds them once it ends", async () => {
    mocks.run = { running: true };
    await render(first);
    await advance(IDLE_MS * 2);
    expect(mocks.mutateAsync).not.toHaveBeenCalled();

    mocks.run = { running: false };
    await render(first);
    await advance(IDLE_MS);
    expect(mocks.mutateAsync).toHaveBeenCalledTimes(1);
  });

  it("does not rebuild when the same edits arrive in a new list", async () => {
    await render(first);
    await advance(IDLE_MS);
    expect(mocks.mutateAsync).toHaveBeenCalledTimes(1);

    await render([change("a")]);
    await advance(IDLE_MS * 2);
    expect(mocks.mutateAsync).toHaveBeenCalledTimes(1);
  });

  it("Cancel ends the turn at once, while a run is going or a build is in flight", async () => {
    mocks.run = { running: true };
    await render(first);
    const running = new AbortController();
    const waiting = runGate(running.signal);
    await act(async () => running.abort());
    await expect(waiting).resolves.toBe(false);

    mocks.run = { running: false };
    await render(first);
    mocks.mutateAsync.mockImplementationOnce(() => new Promise(() => {}));
    const building = new AbortController();
    const pending = runGate(building.signal);
    await act(async () => {});
    expect(mocks.mutateAsync).toHaveBeenCalledTimes(1);
    await act(async () => building.abort());
    await expect(pending).resolves.toBe(false);
  });
});
