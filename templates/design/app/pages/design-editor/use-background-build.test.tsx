// @vitest-environment happy-dom

import { registerBeforeAgentTurnGate } from "@agent-native/core/client/navigation";
import type { PendingChange } from "@shared/pending-changes";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useBackgroundBuild } from "./use-background-build";

const mocks = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
  pending: false,
  run: { running: false },
}));

vi.mock("@agent-native/core/client/hooks", () => ({
  useActionMutation: () => ({
    mutateAsync: mocks.mutateAsync,
    isPending: mocks.pending,
  }),
  useActionQuery: () => ({ data: mocks.run }),
}));
vi.mock("@agent-native/core/client/navigation", () => ({
  registerBeforeAgentTurnGate: vi.fn(() => () => {}),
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

function Harness({
  changes,
  agentBusy,
}: {
  changes: PendingChange[];
  agentBusy: boolean;
}) {
  useBackgroundBuild({
    designId: "design-1",
    enabled: true,
    agentBusy,
    changes,
  });
  return null;
}

async function render(changes: PendingChange[], agentBusy = false) {
  await act(async () =>
    root.render(<Harness changes={changes} agentBusy={agentBusy} />),
  );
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

  it("holds edits while the agent is generating, so a build never overlaps a chat turn", async () => {
    await render(first, true);
    await advance(IDLE_MS * 2);
    expect(mocks.mutateAsync).not.toHaveBeenCalled();

    await render(first, false);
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

  // oracle-change: the before-turn gate tests were removed with the gate itself, so their assertions go with them
  it("never registers a before-turn gate, so chat messages do not force a build", async () => {
    await render(first);
    await advance(IDLE_MS);
    expect(registerBeforeAgentTurnGate).not.toHaveBeenCalled();
  });
});
