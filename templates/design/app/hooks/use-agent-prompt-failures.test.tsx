// @vitest-environment happy-dom

import { isContinuationTerminalReason } from "@agent-native/core/client/agent-chat";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
} from "vitest";

import {
  useAgentPromptFailures,
  type SentAgentPrompt,
} from "./use-agent-prompt-failures";

const chat = vi.hoisted(() => ({
  runningThreadIds: new Set<string>(),
  observedThreadStarts: new Map<string, number>(),
  submitTargets: new Map<string, { tabId: string; threadId: string }>(),
}));

vi.mock("@agent-native/core/client/agent-chat", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("@agent-native/core/client/agent-chat")
    >();
  return {
    ...actual,
    getAgentChatSubmitTarget: (submitMessageId: string) =>
      chat.submitTargets.get(submitMessageId) ?? null,
    useAgentChatRunningThreads: () => ({
      runningThreadIds: chat.runningThreadIds,
      observedThreadStarts: chat.observedThreadStarts,
    }),
  };
});

const THREAD_ID = "thread-1";

type Prompt = SentAgentPrompt;
type FailedHandler = (prompt: Prompt, threadId: string) => void;

let container: HTMLDivElement;
let root: Root;
let mounted = false;
let watchPrompt: ((prompt: Prompt) => void) | undefined;
let runs: Array<Record<string, unknown>> = [];
let fetchMock: Mock<() => Promise<unknown>>;

function Probe({ onFailed }: { onFailed: FailedHandler }) {
  watchPrompt = useAgentPromptFailures<Prompt>(onFailed);
  return null;
}

// Each read returns the next queued run; the last one repeats.
function nextRun() {
  const run = runs.length > 1 ? runs.shift() : runs[0];
  if (!run) throw new Error("test did not queue a run state");
  return run;
}

beforeEach(() => {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  mounted = true;
  chat.runningThreadIds = new Set();
  chat.observedThreadStarts.clear();
  chat.submitTargets.clear();
  chat.submitTargets.set("submit-1", { tabId: "tab-1", threadId: THREAD_ID });
  watchPrompt = undefined;
  runs = [];
  fetchMock = vi.fn(async () => ({ ok: true, json: async () => nextRun() }));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(async () => {
  if (mounted) await act(async () => root.unmount());
  container.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function prompt(delivered = true): Prompt {
  return {
    submitMessageId: "submit-1",
    tabId: "tab-1",
    delivery: Promise.resolve({ delivered }),
  };
}

async function renderProbe(onFailed: FailedHandler) {
  await act(async () => root.render(<Probe onFailed={onFailed} />));
}

function watch(): (prompt: Prompt) => void {
  if (!watchPrompt) throw new Error("the hook has not rendered");
  return watchPrompt;
}

async function send(sent: Prompt) {
  await act(async () => watch()(sent));
}

// Lets the delivery callback and the outcome check's promise chain settle.
// It waits on promises only, never on timers.
async function flush() {
  await act(async () => {
    for (let tick = 0; tick < 25; tick += 1) await Promise.resolve();
  });
}

// The thread starts running, then stops. Re-rendering lets the hook see
// each change in the running set.
async function runStartsAndStops(onFailed: FailedHandler) {
  chat.observedThreadStarts.set(THREAD_ID, Date.now());
  chat.runningThreadIds = new Set([THREAD_ID]);
  await renderProbe(onFailed);
  chat.runningThreadIds = new Set();
  await renderProbe(onFailed);
  await flush();
}

describe("useAgentPromptFailures", () => {
  it("reports a prompt whose run errored, with its thread", async () => {
    runs = [
      {
        active: false,
        status: "errored",
        terminalReason: "error:runtime_error",
      },
    ];
    const onFailed = vi.fn<FailedHandler>();
    const sent = prompt();
    await renderProbe(onFailed);
    await send(sent);
    await runStartsAndStops(onFailed);

    expect(onFailed).toHaveBeenCalledTimes(1);
    expect(onFailed).toHaveBeenCalledWith(sent, THREAD_ID);
  });

  it.each([
    [
      "a run the person stopped",
      { active: false, status: "aborted", terminalReason: "aborted:user" },
    ],
    [
      "a run the protocol cancelled",
      {
        active: false,
        status: "aborted",
        terminalReason: "aborted:protocol-cancel",
      },
    ],
    [
      "a completed run",
      { active: false, status: "completed", terminalReason: "done" },
    ],
  ])("does not report %s", async (_label, run) => {
    runs = [run];
    const onFailed = vi.fn<FailedHandler>();
    await renderProbe(onFailed);
    await send(prompt());
    await runStartsAndStops(onFailed);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(onFailed).not.toHaveBeenCalled();
  });

  it("treats aborted:no_progress as the continuation rule says", async () => {
    runs = [
      {
        active: false,
        status: "aborted",
        terminalReason: "aborted:no_progress",
      },
    ];
    const onFailed = vi.fn<FailedHandler>();
    await renderProbe(onFailed);
    await send(prompt());
    await runStartsAndStops(onFailed);
    // A continuation keeps the check polling, one second per attempt.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });

    expect(onFailed).toHaveBeenCalledTimes(
      isContinuationTerminalReason("no_progress") ? 0 : 1,
    );
  });

  it("reports once when a run is active, then errors", async () => {
    runs = [
      { active: true, status: "running" },
      {
        active: false,
        status: "errored",
        terminalReason: "error:runtime_error",
      },
    ];
    const onFailed = vi.fn<FailedHandler>();
    const sent = prompt();
    await renderProbe(onFailed);
    await send(sent);
    await runStartsAndStops(onFailed);
    expect(onFailed).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_000);
    });
    expect(onFailed).toHaveBeenCalledTimes(1);
    expect(onFailed).toHaveBeenCalledWith(sent, THREAD_ID);

    await renderProbe(onFailed);
    await flush();
    expect(onFailed).toHaveBeenCalledTimes(1);
  });

  async function wait(ms: number) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
  }

  const errored = {
    active: false,
    status: "errored",
    terminalReason: "error:runtime_error",
  };

  it("still reports a run that fails long after the browser saw it stop", async () => {
    runs = [{ active: true, status: "running" }];
    const onFailed = vi.fn<FailedHandler>();
    await renderProbe(onFailed);
    await send(prompt());
    await runStartsAndStops(onFailed);
    await wait(120_000);
    expect(onFailed).not.toHaveBeenCalled();

    runs = [errored];
    await wait(5_000);
    expect(onFailed).toHaveBeenCalledTimes(1);
  });

  it("still reports a failure once run state becomes readable again", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    fetchMock.mockResolvedValue({ ok: false });
    const onFailed = vi.fn<FailedHandler>();
    await renderProbe(onFailed);
    await send(prompt());
    await runStartsAndStops(onFailed);
    await wait(60_000);
    expect(onFailed).not.toHaveBeenCalled();

    fetchMock.mockResolvedValue({ ok: true, json: async () => errored });
    await wait(5_000);
    expect(onFailed).toHaveBeenCalledTimes(1);
  });

  it("stops asking when run state stays unreadable, and checks again on focus", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    fetchMock.mockResolvedValue({ ok: false });
    const onFailed = vi.fn<FailedHandler>();
    await renderProbe(onFailed);
    await send(prompt());
    await runStartsAndStops(onFailed);
    await wait(600_000);
    const reads = fetchMock.mock.calls.length;
    await wait(600_000);
    expect(fetchMock).toHaveBeenCalledTimes(reads);
    expect(onFailed).not.toHaveBeenCalled();

    fetchMock.mockResolvedValue({ ok: true, json: async () => errored });
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
    });
    await flush();
    expect(onFailed).toHaveBeenCalledTimes(1);
  });

  it("reports a stalled run the server shows as idle before it shows the error", async () => {
    runs = [{ active: false, status: "idle" }, errored];
    const onFailed = vi.fn<FailedHandler>();
    await renderProbe(onFailed);
    await send(prompt());
    await runStartsAndStops(onFailed);
    await wait(1_000);

    expect(onFailed).toHaveBeenCalledTimes(1);
  });

  // Core sends this when a run ends, or never starts.
  async function announceStop(reason: string) {
    await act(async () => {
      window.dispatchEvent(
        new CustomEvent("agentNative.chatRunning", {
          detail: { isRunning: false, threadId: THREAD_ID, reason },
        }),
      );
    });
  }

  it.each(["idle", "unknown"])(
    "reports a run that failed to start when the server says %s",
    async (status) => {
      runs = [{ active: false, status }];
      const onFailed = vi.fn<FailedHandler>();
      await renderProbe(onFailed);
      await send(prompt());
      await announceStop("start_failed");
      await runStartsAndStops(onFailed);
      expect(onFailed).not.toHaveBeenCalled();
      await wait(5_000);

      expect(onFailed).toHaveBeenCalledTimes(1);
    },
  );

  it("does not report a run that completed after its start looked failed", async () => {
    runs = [
      { active: false, status: "idle" },
      { active: false, status: "completed", terminalReason: "done" },
    ];
    const onFailed = vi.fn<FailedHandler>();
    await renderProbe(onFailed);
    await send(prompt());
    await announceStop("start_failed");
    await runStartsAndStops(onFailed);
    await wait(30_000);

    expect(onFailed).not.toHaveBeenCalled();
  });

  it("keeps a queued prompt and reports it when its own run fails", async () => {
    runs = [{ active: false, status: "idle" }];
    const onFailed = vi.fn<FailedHandler>();
    await renderProbe(onFailed);
    await send(prompt());
    await announceStop("submission_queued");
    await runStartsAndStops(onFailed);
    await wait(30_000);
    expect(onFailed).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(5);

    runs = [errored];
    await runStartsAndStops(onFailed);
    expect(onFailed).toHaveBeenCalledTimes(1);
  });

  it("reports nothing for a prompt that was never delivered", async () => {
    runs = [
      {
        active: false,
        status: "errored",
        terminalReason: "error:runtime_error",
      },
    ];
    const onFailed = vi.fn<FailedHandler>();
    await renderProbe(onFailed);
    await send(prompt(false));
    await flush();
    await runStartsAndStops(onFailed);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(onFailed).not.toHaveBeenCalled();
  });

  it("drops a check still in flight when the component unmounts", async () => {
    let answerRun: (response: unknown) => void = () => {};
    fetchMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          answerRun = resolve;
        }),
    );
    const onFailed = vi.fn<FailedHandler>();
    await renderProbe(onFailed);
    await send(prompt());
    await runStartsAndStops(onFailed);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => root.unmount());
    mounted = false;
    await act(async () =>
      answerRun({
        ok: true,
        json: async () => ({
          active: false,
          status: "errored",
          terminalReason: "error:runtime_error",
        }),
      }),
    );
    await flush();

    expect(onFailed).not.toHaveBeenCalled();
  });
});
