// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useAgentGenerating } from "./use-agent-generating";

type Posted = { type?: string; data?: Record<string, unknown> };
let posted: Posted[] = [];
let latest: ReturnType<typeof useAgentGenerating> | null = null;
let container: HTMLDivElement;
let root: Root;

function current() {
  if (!latest) throw new Error("useAgentGenerating did not render");
  return latest;
}

function Probe(options: Parameters<typeof useAgentGenerating>[0]) {
  latest = useAgentGenerating(options);
  return null;
}

beforeEach(() => {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  vi.useFakeTimers();
  posted = [];
  window.sessionStorage.setItem("agent-native:host-chat", "desktop");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({ active: false, status: "idle", runId: null }),
    ),
  );
  vi.spyOn(window, "postMessage").mockImplementation((data: unknown) => {
    const message = data as Posted;
    posted.push(message);
    if (message.type !== "agentNative.submitChat") return;
    queueMicrotask(() =>
      window.dispatchEvent(
        new CustomEvent("agentNative.chatSubmitResult", {
          detail: {
            submitMessageId: message.data?.submitMessageId,
            delivered: true,
          },
        }),
      ),
    );
  });
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  latest = null;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("design generation when Agent-Native Desktop owns the chat", () => {
  it.each([
    ["stored run", { resumingStoredRun: true }],
    ["question continuation", { ignorePreviousRun: true }],
  ] as const)(
    "leaves a %s with Desktop without starting an app watchdog",
    async (_label, options) => {
      const onStale = vi.fn();
      const onFailed = vi.fn();
      const onAdoptRunningTab = vi.fn();
      await act(async () => {
        root.render(
          <Probe
            onStale={onStale}
            onFailed={onFailed}
            shouldAdoptRunningTab={() => true}
            onAdoptRunningTab={onAdoptRunningTab}
          />,
        );
      });
      await act(async () => current().track("host-tab", options));
      expect(current().generating).toBe(false);
      await act(async () => {
        window.dispatchEvent(
          new CustomEvent("agentNative.chatRunning", {
            detail: { tabId: "host-tab", isRunning: true },
          }),
        );
        await vi.advanceTimersByTimeAsync(6 * 60_000);
      });
      expect(onAdoptRunningTab).not.toHaveBeenCalled();
      expect(fetch).not.toHaveBeenCalled();
      expect(onStale).not.toHaveBeenCalled();
      expect(onFailed).not.toHaveBeenCalled();
      expect(current().generating).toBe(false);
    },
  );

  it("hands the prompt to Desktop once and leaves no app spinner or stall", async () => {
    const onStale = vi.fn();
    const onFailed = vi.fn();
    await act(async () => {
      root.render(<Probe onStale={onStale} onFailed={onFailed} />);
    });

    await act(async () => {
      current().submit("Landing page for a bakery", "Design id: design-1");
    });

    const submits = posted.filter(
      (message) => message.type === "agentNative.submitChat",
    );
    expect(submits).toHaveLength(1);
    expect(submits[0]?.data).toMatchObject({
      message: "Landing page for a bakery",
      context: "Design id: design-1",
      submit: true,
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(6 * 60_000);
    });

    expect(current().generating).toBe(false);
    expect(onStale).not.toHaveBeenCalled();
    expect(onFailed).not.toHaveBeenCalled();
  });
});
