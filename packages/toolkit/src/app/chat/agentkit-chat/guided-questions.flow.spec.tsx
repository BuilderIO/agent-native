// @vitest-environment happy-dom

import { sendToAgentChat } from "@agent-native/core/client/agent-chat";
import { resetAgentEngineReadinessForTests } from "@agent-native/core/client/agent-engine-readiness";
import { bumpChangeVersion } from "@agent-native/core/client/hooks";
import { invalidateClientStatusRequests } from "@agent-native/core/client/status-requests";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  askUserQuestion,
  GUIDED_QUESTIONS_SUBMITTED_EVENT,
  GuidedQuestionCard,
  GuidedQuestionFlow,
  useGuidedQuestionFlow,
} from "./guided-questions.js";

// Real dictation needs the app's tooltip provider and a microphone.
vi.mock("../../../composer/useVoiceDictation.js", () => ({
  useVoiceDictation: (options: { onTranscript: (text: string) => void }) => ({
    options,
  }),
}));
vi.mock("../../../composer/VoiceButton.js", () => ({
  VoiceButton: ({
    voice,
    disabled,
  }: {
    voice: { options: { onTranscript: (text: string) => void } };
    disabled?: boolean;
  }) => (
    <button
      type="button"
      data-dictation="true"
      disabled={disabled}
      onClick={() => voice.options.onTranscript("Make it vegetarian")}
    >
      Dictate
    </button>
  ),
}));

vi.mock("@agent-native/core/client/agent-chat", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/agent-chat")
  >()),
  sendToAgentChat: vi.fn(),
}));

vi.mock("@agent-native/core/client/i18n", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@agent-native/core/client/i18n")>();
  const english = (await import("../../i18n/catalogs/en-US.js"))
    .default as Record<string, string>;
  return {
    ...actual,
    useT: () => (key: string, options?: Record<string, unknown>) => {
      const message =
        (key.startsWith("agentChat.")
          ? english[key.slice("agentChat.".length)]
          : undefined) ??
        (options?.defaultValue as string | undefined) ??
        key;
      return message.replace(/\{\{(\w+)\}\}/g, (_, name: string) =>
        String(options?.[name] ?? ""),
      );
    },
  };
});

const sendToAgentChatMock = vi.mocked(sendToAgentChat);

const STATE_PREFIX = "/_agent-native/application-state/";
const BATCH_PREFIX = "/_agent-native/application-state?keys=";

function keyFromUrl(url: string): string {
  const idx = url.indexOf(STATE_PREFIX);
  return idx >= 0 ? url.slice(idx + STATE_PREFIX.length) : url;
}

function keysFromUrl(url: string): string[] {
  const idx = url.indexOf(BATCH_PREFIX);
  if (idx < 0) return [keyFromUrl(url)];
  return url
    .slice(idx + BATCH_PREFIX.length)
    .split(",")
    .map(decodeURIComponent);
}

function isApplicationStateRequest(input: RequestInfo | URL): boolean {
  const url = String(input);
  return url.includes(STATE_PREFIX) || url.includes(BATCH_PREFIX);
}

function readResponse(url: string, lookup: (key: string) => string): Response {
  const values: Record<string, unknown> = {};
  const missing: string[] = [];
  for (const key of keysFromUrl(url)) {
    const raw = lookup(key);
    if (raw) values[key] = JSON.parse(raw);
    else missing.push(key);
  }
  return new Response(JSON.stringify({ values, missing }), { status: 200 });
}

const payload = {
  questions: [
    {
      id: "q1",
      type: "text-options" as const,
      question: "Which range?",
      options: [{ label: "7d", value: "7d" }],
    },
  ],
};

type HookResult = ReturnType<typeof useGuidedQuestionFlow>;

describe("useGuidedQuestionFlow scoped reads", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    resetAgentEngineReadinessForTests();
    invalidateClientStatusRequests();
    sendToAgentChatMock.mockReset();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function flush() {
    await act(async () => {
      await Promise.resolve();
      await new Promise((resolve) => setTimeout(resolve, 0));
      await Promise.resolve();
    });
  }

  async function renderFlow(
    options: Parameters<typeof useGuidedQuestionFlow>[0],
  ): Promise<{ current: () => HookResult }> {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    let latest: HookResult | null = null;
    function Harness() {
      latest = useGuidedQuestionFlow({
        ...options,
      });
      return null;
    }
    await act(async () => {
      root.render(
        <QueryClientProvider client={client}>
          <Harness />
        </QueryClientProvider>,
      );
    });
    for (let i = 0; i < 20 && !latest?.questions; i += 1) {
      await flush();
    }
    return { current: () => latest as HookResult };
  }

  it("reads the tab-scoped key first when a browserTabId is provided", async () => {
    const seen: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        seen.push(...keysFromUrl(String(input)));
        return readResponse(String(input), (key) =>
          key === "guided-questions:tab123" ? JSON.stringify(payload) : "",
        );
      }),
    );

    const result = await renderFlow({
      stateKey: "guided-questions",
      queryKey: ["guided-questions"],
      browserTabId: "tab123",
      refetchInterval: false,
    });

    expect(result.current().questions?.length).toBe(1);
    expect(seen).toContain("guided-questions:tab123");
  });

  it("reads the bare key (no `:undefined` suffix) when no tab id is provided", async () => {
    const seen: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      seen.push(...keysFromUrl(String(input)));
      return readResponse(String(input), (key) =>
        key === "guided-questions" ? JSON.stringify(payload) : "",
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await renderFlow({
      stateKey: "guided-questions",
      queryKey: ["guided-questions"],
      refetchInterval: false,
    });

    expect(result.current().questions?.length).toBe(1);
    expect(fetchMock).toHaveBeenCalled();
    const requestedKeys = fetchMock.mock.calls.flatMap((call) =>
      keysFromUrl(String(call[0])),
    );
    expect(requestedKeys).toContain("guided-questions");
    expect(requestedKeys).not.toContain("guided-questions:undefined");
  });

  it("hides a question asked in another chat", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) =>
        readResponse(String(input), (key) =>
          key === "guided-questions:tab123"
            ? JSON.stringify({ ...payload, threadId: "chat-a" })
            : "",
        ),
      ),
    );

    const result = await renderFlow({
      stateKey: "guided-questions",
      queryKey: ["guided-questions"],
      browserTabId: "tab123",
      threadId: "chat-b",
      refetchInterval: false,
    });

    expect(result.current().questions).toBeNull();
    expect(result.current().payload).toBeNull();
  });

  it("renders a question in the chat that asked it", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) =>
        readResponse(String(input), (key) =>
          key === "guided-questions:tab123"
            ? JSON.stringify({ ...payload, threadId: "chat-a" })
            : "",
        ),
      ),
    );

    const result = await renderFlow({
      stateKey: "guided-questions",
      queryKey: ["guided-questions"],
      browserTabId: "tab123",
      threadId: "chat-a",
      refetchInterval: false,
    });

    expect(result.current().questions?.length).toBe(1);
  });

  it("hides a thread-scoped question until its owner thread is known", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) =>
        readResponse(String(input), (key) =>
          key === "guided-questions:tab123"
            ? JSON.stringify({ ...payload, threadId: "chat-a" })
            : "",
        ),
      ),
    );

    const result = await renderFlow({
      stateKey: "guided-questions",
      queryKey: ["guided-questions"],
      browserTabId: "tab123",
      refetchInterval: false,
    });

    expect(result.current().questions).toBeNull();
    expect(result.current().payload).toBeNull();
  });

  it("renders a payload with no threadId in any chat", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) =>
        readResponse(String(input), (key) =>
          key === "guided-questions:tab123" ? JSON.stringify(payload) : "",
        ),
      ),
    );

    const result = await renderFlow({
      stateKey: "guided-questions",
      queryKey: ["guided-questions"],
      browserTabId: "tab123",
      threadId: "chat-b",
      refetchInterval: false,
    });

    expect(result.current().questions?.length).toBe(1);
  });

  it("does not read application state when disabled", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await renderFlow({
      enabled: false,
      stateKey: "guided-questions",
      queryKey: ["guided-questions"],
    });

    expect(result.current().questions).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refetches on a key-specific DB-sync wakeup without fixed polling", async () => {
    let hasQuestion = false;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (!isApplicationStateRequest(input)) {
        return new Response(JSON.stringify({ chatEligible: true }), {
          status: 200,
        });
      }
      return readResponse(String(input), () =>
        hasQuestion ? JSON.stringify(payload) : "",
      );
    });
    vi.stubGlobal("fetch", fetchMock);
    const applicationStateReads = () =>
      fetchMock.mock.calls.filter(([input]) =>
        isApplicationStateRequest(input),
      );
    const unrelatedFetches = () =>
      fetchMock.mock.calls
        .filter(([input]) => !isApplicationStateRequest(input))
        .map(([input]) => String(input));

    const result = await renderFlow({
      stateKey: "guided-questions-refresh",
      queryKey: ["guided-questions-refresh"],
    });
    expect(result.current().questions).toBeNull();
    const initialReads = applicationStateReads().length;
    const initialUnrelatedFetches = unrelatedFetches();

    hasQuestion = true;
    await act(async () => {
      bumpChangeVersion("app-state:guided-questions-refresh", 10);
      await Promise.resolve();
    });
    for (let i = 0; i < 20 && !result.current().questions; i += 1) {
      await flush();
    }

    expect(result.current().questions?.length).toBe(1);
    expect(applicationStateReads()).toHaveLength(initialReads + 1);
    expect(unrelatedFetches()).toEqual([
      ...initialUnrelatedFetches,
      expect.stringContaining("/_agent-native/agent-engine/status"),
    ]);
  });

  it("confirms a question written after the caller's own trigger, without a DB-sync wakeup", async () => {
    let hasQuestion = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) =>
        readResponse(String(input), () =>
          hasQuestion ? JSON.stringify(payload) : "",
        ),
      ),
    );

    const result = await renderFlow({
      stateKey: "guided-questions",
      queryKey: ["guided-questions"],
      refetchInterval: false,
    });
    expect(result.current().questions).toBeNull();

    hasQuestion = true;
    let questionCheck: unknown;
    await act(async () => {
      questionCheck = await result.current().refetchPendingQuestionStatus();
    });

    expect(questionCheck).toEqual({ status: "pending" });
    for (let i = 0; i < 20 && !result.current().questions; i += 1) {
      await flush();
    }
    expect(result.current().questions?.length).toBe(1);
  });

  it("preserves application-state read errors when checking for pending questions", async () => {
    let failReads = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        if (!isApplicationStateRequest(input)) {
          return new Response(JSON.stringify({ chatEligible: true }), {
            status: 200,
          });
        }
        if (failReads) {
          return new Response("state unavailable", { status: 503 });
        }
        return readResponse(String(input), () => "");
      }),
    );

    const result = await renderFlow({
      stateKey: "guided-questions",
      queryKey: ["guided-questions"],
      refetchInterval: false,
    });
    expect(result.current().questions).toBeNull();

    failReads = true;
    let questionCheck: unknown;
    await act(async () => {
      questionCheck = await result.current().refetchPendingQuestionStatus();
    });

    expect(questionCheck).toMatchObject({
      status: "error",
      error: expect.anything(),
    });
  });

  it("preserves the boolean refetchPendingQuestion contract", async () => {
    let hasQuestion = false;
    let failReads = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        if (failReads && isApplicationStateRequest(input)) {
          return new Response("state unavailable", { status: 503 });
        }
        return readResponse(String(input), () =>
          hasQuestion ? JSON.stringify(payload) : "",
        );
      }),
    );

    const result = await renderFlow({
      stateKey: "guided-questions",
      queryKey: ["guided-questions"],
      refetchInterval: false,
    });
    let isPending = true;
    await act(async () => {
      isPending = await result.current().refetchPendingQuestion();
    });
    expect(isPending).toBe(false);

    hasQuestion = true;
    await act(async () => {
      isPending = await result.current().refetchPendingQuestion();
    });
    expect(isPending).toBe(true);

    failReads = true;
    await act(async () => {
      isPending = await result.current().refetchPendingQuestion();
    });
    expect(isPending).toBe(true);
  });

  it("keeps active questions visible while a DB-sync refresh is pending", async () => {
    let reads = 0;
    let resolveRefresh: (() => void) | null = null;
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      if (!isApplicationStateRequest(input)) {
        return Promise.resolve(
          new Response(JSON.stringify({ chatEligible: true }), {
            status: 200,
          }),
        );
      }
      reads += 1;
      const body = () =>
        readResponse(String(input), () => JSON.stringify(payload));
      if (reads === 1) return Promise.resolve(body());
      return new Promise<Response>((resolve) => {
        resolveRefresh = () => resolve(body());
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await renderFlow({
      stateKey: "guided-questions-refresh-pending",
      queryKey: ["guided-questions-refresh-pending"],
    });
    expect(result.current().questions?.length).toBe(1);

    await act(async () => {
      bumpChangeVersion("app-state:guided-questions-refresh-pending", 10);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    for (let i = 0; i < 20 && reads < 2; i += 1) {
      await flush();
    }

    expect(reads).toBe(2);
    expect(result.current().questions).toEqual(payload.questions);

    await act(async () => {
      resolveRefresh?.();
      await Promise.resolve();
    });
  });

  it("DELETEs the scoped key on clear so the card does not reappear", async () => {
    const deleted: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        if (init?.method === "DELETE") {
          deleted.push(keyFromUrl(String(input)));
          return new Response("", { status: 200 });
        }
        return readResponse(String(input), (key) =>
          key === "guided-questions:tab123" ? JSON.stringify(payload) : "",
        );
      }),
    );

    const result = await renderFlow({
      stateKey: "guided-questions",
      queryKey: ["guided-questions"],
      browserTabId: "tab123",
      refetchInterval: false,
    });

    expect(result.current().questions?.length).toBe(1);

    await act(async () => {
      result.current().clear();
      await Promise.resolve();
    });
    await flush();

    expect(deleted).toContain("guided-questions:tab123");
  });

  it("does not restore an in-flight read after clear", async () => {
    let resolveRead: (() => void) | null = null;
    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (init?.method === "DELETE") {
        return Promise.resolve(new Response("", { status: 200 }));
      }
      return new Promise<Response>((resolve) => {
        resolveRead = () =>
          resolve(
            readResponse(url, (key) =>
              key === "guided-questions" ? JSON.stringify(payload) : "",
            ),
          );
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    let latest: HookResult | null = null;
    function Harness() {
      const flow = useGuidedQuestionFlow({
        stateKey: "guided-questions",
        queryKey: ["guided-questions"],
        refetchInterval: false,
      });
      latest = flow;
      return flow.questions ? (
        <GuidedQuestionFlow
          questions={flow.questions}
          onSubmit={() => {}}
          onSkip={() => {}}
        />
      ) : null;
    }

    await act(async () => {
      root.render(
        <QueryClientProvider client={client}>
          <Harness />
        </QueryClientProvider>,
      );
      await Promise.resolve();
    });
    for (let i = 0; i < 20 && !resolveRead; i += 1) await flush();
    expect(resolveRead).toEqual(expect.any(Function));

    await act(async () => {
      latest!.clear();
      expect(latest!.questions).toBeNull();
      resolveRead!();
      await Promise.resolve();
    });
    await flush();

    expect(latest!.questions).toBeNull();
    expect(container.textContent).not.toContain("Which range?");
  });

  // The agent ids every question it asks `q1`, so an answer that travels as
  // `q1: 7d` only means something while the turn that asked it survives
  // history trimming alongside it. When it did not, the agent re-asked the
  // same scope questions instead of proceeding. The submitted context must
  // carry the question itself.
  it("sends the question text and a settled marker with the answer", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) =>
        readResponse(String(input), (key) =>
          key === "guided-questions:tab123" ? JSON.stringify(payload) : "",
        ),
      ),
    );

    const result = await renderFlow({
      stateKey: "guided-questions",
      queryKey: ["guided-questions"],
      browserTabId: "tab123",
      refetchInterval: false,
    });
    expect(result.current().questions?.length).toBe(1);

    await act(async () => {
      result.current().handleSubmit({ q1: "7d" });
      await Promise.resolve();
    });

    expect(sendToAgentChatMock).toHaveBeenCalledTimes(1);
    const context = sendToAgentChatMock.mock.calls[0][0].context ?? "";
    expect(context).toContain("Q: Which range?");
    expect(context).toContain("A: 7d");
    expect(context).not.toContain("q1: 7d");
    expect(context.toLowerCase()).toContain("settled");
  });

  it("adds the settled instruction to custom submit contexts", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) =>
        readResponse(String(input), (key) =>
          key === "guided-questions:tab123" ? JSON.stringify(payload) : "",
        ),
      ),
    );

    const result = await renderFlow({
      stateKey: "guided-questions",
      queryKey: ["guided-questions"],
      browserTabId: "tab123",
      refetchInterval: false,
      buildSubmitContext: () => "Custom submit context",
    });

    await act(async () => {
      result.current().handleSubmit({ q1: "7d" });
      await Promise.resolve();
    });

    const context = sendToAgentChatMock.mock.calls[0][0].context ?? "";
    expect(context).toContain("Custom submit context");
    expect(context).toContain(
      "continue the requested work in the requested output format",
    );
    expect(context).toContain("Repeat the questions or answers only if asked.");
  });

  it("never announces a skip, a blocked submit, or an unconfirmed fire-and-forget submit", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) =>
        readResponse(String(input), (key) =>
          key === "guided-questions:tab123" ? JSON.stringify(payload) : "",
        ),
      ),
    );
    const announced: unknown[] = [];
    const listener = (event: Event) =>
      announced.push((event as CustomEvent).detail);
    window.addEventListener(GUIDED_QUESTIONS_SUBMITTED_EVENT, listener);
    try {
      const result = await renderFlow({
        stateKey: "guided-questions",
        queryKey: ["guided-questions"],
        browserTabId: "tab123",
        refetchInterval: false,
      });
      await act(async () => {
        result.current().handleSkip();
        await Promise.resolve();
      });
      expect(announced).toEqual([]);

      const blocked = await renderFlow({
        stateKey: "guided-questions",
        queryKey: ["guided-questions", "blocked"],
        browserTabId: "tab123",
        providerStatus: "missing",
        refetchInterval: false,
      });
      await act(async () => {
        blocked.current().handleSubmit({ q1: "7d" });
        await Promise.resolve();
      });
      expect(announced).toEqual([]);

      const open = await renderFlow({
        stateKey: "guided-questions",
        queryKey: ["guided-questions", "open"],
        browserTabId: "tab123",
        refetchInterval: false,
      });
      await act(async () => {
        open.current().handleSubmit({ q1: "7d" });
        await Promise.resolve();
      });
      expect(sendToAgentChatMock).toHaveBeenCalled();
      expect(announced).toEqual([]);
    } finally {
      window.removeEventListener(GUIDED_QUESTIONS_SUBMITTED_EVENT, listener);
    }
  });

  it("announces a submit only once the agent chat confirms delivery", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) =>
        readResponse(String(input), (key) =>
          key === "guided-questions:tab123" ? JSON.stringify(payload) : "",
        ),
      ),
    );
    const announced: unknown[] = [];
    const listener = (event: Event) =>
      announced.push((event as CustomEvent).detail);
    window.addEventListener(GUIDED_QUESTIONS_SUBMITTED_EVENT, listener);
    const onSubmitMessage = vi
      .fn()
      .mockResolvedValueOnce({ delivered: false })
      .mockRejectedValueOnce(new Error("send failed"))
      .mockResolvedValueOnce({ delivered: true });
    vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const result = await renderFlow({
        stateKey: "guided-questions",
        queryKey: ["guided-questions"],
        browserTabId: "tab123",
        refetchInterval: false,
        onSubmitMessage,
      });
      for (let attempt = 0; attempt < 3; attempt += 1) {
        await act(async () => {
          result.current().handleSubmit({ q1: "7d" });
          await flush();
        });
        if (attempt < 2) expect(announced).toEqual([]);
      }
      expect(onSubmitMessage).toHaveBeenCalledTimes(3);
      expect(announced).toEqual([
        {
          stateKey: "guided-questions",
          questions: payload.questions,
          answers: { q1: "7d" },
        },
      ]);
    } finally {
      window.removeEventListener(GUIDED_QUESTIONS_SUBMITTED_EVENT, listener);
    }
  });

  it("does not announce a submit whose send reports no delivery result", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) =>
        readResponse(String(input), (key) =>
          key === "guided-questions:tab123" ? JSON.stringify(payload) : "",
        ),
      ),
    );
    const announced: unknown[] = [];
    const listener = (event: Event) => announced.push(event);
    window.addEventListener(GUIDED_QUESTIONS_SUBMITTED_EVENT, listener);
    const onSubmitMessage = vi.fn(() => undefined);
    try {
      const result = await renderFlow({
        stateKey: "guided-questions",
        queryKey: ["guided-questions"],
        browserTabId: "tab123",
        refetchInterval: false,
        onSubmitMessage,
      });
      await act(async () => {
        result.current().handleSubmit({ q1: "7d" });
        await flush();
      });
      expect(onSubmitMessage).toHaveBeenCalledTimes(1);
      expect(announced).toEqual([]);
    } finally {
      window.removeEventListener(GUIDED_QUESTIONS_SUBMITTED_EVENT, listener);
    }
  });

  it("still delivers the answers when an announcement listener throws", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) =>
        readResponse(String(input), (key) =>
          key === "guided-questions:tab123" ? JSON.stringify(payload) : "",
        ),
      ),
    );
    const dispatch = vi
      .spyOn(window, "dispatchEvent")
      .mockImplementation(() => {
        throw new Error("listener failed");
      });
    const onSubmitMessage = vi.fn().mockResolvedValue({ delivered: true });
    const result = await renderFlow({
      stateKey: "guided-questions",
      queryKey: ["guided-questions"],
      browserTabId: "tab123",
      refetchInterval: false,
      onSubmitMessage,
    });
    expect(result.current().questions).toBeTruthy();
    await act(async () => {
      result.current().handleSubmit({ q1: "7d" });
      await flush();
    });
    expect(dispatch).toHaveBeenCalled();
    expect(onSubmitMessage).toHaveBeenCalledTimes(1);
    expect(result.current().questions).toBeFalsy();
  });

  function appStateFetchMock(store: Map<string, string>) {
    return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const key = keyFromUrl(String(input));
      const method = init?.method ?? "GET";
      if (method === "PUT") {
        store.set(key, String(init?.body ?? ""));
        return new Response("", { status: 200 });
      }
      if (method === "DELETE") {
        store.delete(key);
        return new Response("", { status: 200 });
      }
      return readResponse(String(input), (readKey) => store.get(readKey) ?? "");
    });
  }

  it("resolves with the selected value when the user submits", async () => {
    vi.stubGlobal("fetch", appStateFetchMock(new Map<string, string>()));

    const answer = askUserQuestion({
      question: "How long should this deck be?",
      options: [
        { label: "Short", value: "short" },
        { label: "Medium", value: "medium" },
      ],
      allowFreeText: false,
    });
    await flush();

    const result = await renderFlow({
      stateKey: "guided-questions",
      queryKey: ["guided-questions"],
      providerStatus: "missing",
      refetchInterval: false,
    });
    expect(result.current().questions?.length).toBe(1);

    await act(async () => {
      result.current().handleSubmit({ q1: "medium" });
      await Promise.resolve();
    });

    await expect(answer).resolves.toBe("medium");
  });

  it("blocks agent answers until provider status is configured", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) =>
        readResponse(String(input), (key) =>
          key === "guided-questions" ? JSON.stringify(payload) : "",
        ),
      ),
    );

    const result = await renderFlow({
      stateKey: "guided-questions",
      queryKey: ["guided-questions"],
      providerStatus: "missing",
      refetchInterval: false,
    });

    await act(async () => {
      result.current().handleSubmit({ q1: "7d" });
      result.current().handleSkip();
      await Promise.resolve();
    });

    expect(result.current().isSubmissionBlocked).toBe(true);
    expect(sendToAgentChatMock).not.toHaveBeenCalled();
  });

  it("resolves null when the user skips", async () => {
    vi.stubGlobal("fetch", appStateFetchMock(new Map<string, string>()));

    const answer = askUserQuestion({
      question: "How long should this deck be?",
      options: [
        { label: "Short", value: "short" },
        { label: "Medium", value: "medium" },
      ],
      allowFreeText: false,
    });
    await flush();

    const result = await renderFlow({
      stateKey: "guided-questions",
      queryKey: ["guided-questions"],
      refetchInterval: false,
    });
    expect(result.current().questions?.length).toBe(1);

    await act(async () => {
      result.current().handleSkip();
      await Promise.resolve();
    });

    await expect(answer).resolves.toBeNull();
  });

  it("submits a single-select answer immediately when requested", async () => {
    const onSubmit = vi.fn();

    await act(async () => {
      root.render(
        <GuidedQuestionFlow
          title="Pick a direction"
          questions={[
            {
              id: "variant",
              type: "text-options",
              question: "Which screen should I keep?",
              required: true,
              allowOther: false,
              includeExplore: false,
              includeDecide: false,
              submitOnSelect: true,
              options: [
                { label: "Pure White", value: "pure-white" },
                { label: "Soft Cards", value: "soft-cards" },
              ],
            },
          ]}
          onSubmit={onSubmit}
          onSkip={vi.fn()}
        />,
      );
    });

    const button = Array.from(container.querySelectorAll("button")).find(
      (candidate) => candidate.textContent?.includes("Soft Cards"),
    );
    expect(button).toBeTruthy();

    await act(async () => {
      button?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
    });

    expect(onSubmit).toHaveBeenCalledWith({ variant: "soft-cards" });
  });

  it("renders localized defaults with labelled, keyboard-reachable controls", async () => {
    await act(async () => {
      root.render(
        <GuidedQuestionFlow
          questions={[
            {
              id: "tone",
              type: "text-options",
              question: "Which tone?",
              required: true,
              options: [{ label: "Calm", value: "calm", recommended: true }],
            },
            { id: "volume", type: "slider", question: "How loud?" },
            {
              id: "palette",
              type: "color-options",
              question: "Which color?",
              options: [{ label: "Teal", value: "teal", color: "teal" }],
            },
            { id: "refs", type: "file", question: "Any references?" },
          ]}
          onSubmit={vi.fn()}
          onSkip={vi.fn()}
        />,
      );
    });

    const text = container.textContent ?? "";
    expect(text).toContain("Before I generate");
    expect(text).not.toContain("Explore a few options");
    expect(text).not.toContain("Let the agent decide");
    expect(text).toContain("Other…");
    expect(text).toContain("Recommended");
    expect(text).not.toContain("—");

    const slider = container.querySelector<HTMLInputElement>(
      'input[type="range"]',
    )!;
    const sliderLabel = document.getElementById(
      slider.getAttribute("aria-labelledby") ?? "",
    );
    expect(sliderLabel?.textContent).toBe("How loud?");

    const swatch = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "Teal",
    )!;
    expect(swatch.getAttribute("aria-pressed")).toBe("false");

    const fileInput =
      container.querySelector<HTMLInputElement>('input[type="file"]')!;
    const openPicker = vi
      .spyOn(fileInput, "click")
      .mockImplementation(() => {});
    const browse = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "browse",
    )!;
    expect(browse.closest("label, p")).toBeNull();
    await act(async () => {
      browse.click();
    });
    expect(openPicker).toHaveBeenCalledOnce();
  });

  it("renders a title without default description, eyebrow, or progress dots", async () => {
    await act(async () => {
      root.render(
        <GuidedQuestionFlow
          questions={[
            {
              id: "audience",
              type: "text-options",
              header: "Audience",
              question: "Who is this for?",
              options: [
                { label: "Board", value: "board" },
                { label: "Team", value: "team" },
                { label: "Customers", value: "customers" },
              ],
            },
          ]}
          onSubmit={vi.fn()}
          onSkip={vi.fn()}
        />,
      );
    });

    expect(container.querySelector(".guided-question-flow-title")).not.toBe(
      null,
    );
    expect(container.querySelector(".guided-question-flow-description")).toBe(
      null,
    );
    expect(container.textContent).not.toContain("Audience");
    expect(container.querySelector(".uppercase")).toBe(null);
    expect(container.querySelector(".rounded-full.h-1\\.5")).toBe(null);
    const rows = container.querySelectorAll(
      ".guided-question-flow-options button",
    );
    expect(Array.from(rows, (row) => row.textContent)).toEqual([
      "Board",
      "Team",
      "Customers",
      "Other…Tell the agent exactly what you mean.",
    ]);
  });

  it("renders a caller-supplied description", async () => {
    await act(async () => {
      root.render(
        <GuidedQuestionFlow
          questions={[{ id: "notes", type: "freeform", question: "Notes?" }]}
          description="Answer what matters."
          onSubmit={vi.fn()}
          onSkip={vi.fn()}
        />,
      );
    });

    expect(
      container.querySelector(".guided-question-flow-description")?.textContent,
    ).toBe("Answer what matters.");
  });

  it("adds Explore and Decide rows only when a question opts in", async () => {
    await act(async () => {
      root.render(
        <GuidedQuestionFlow
          questions={[
            {
              id: "style",
              type: "text-options",
              question: "Which style?",
              allowOther: false,
              includeExplore: true,
              includeDecide: true,
              options: [{ label: "Bold", value: "bold" }],
            },
            {
              id: "tone",
              type: "text-options",
              question: "Which tone?",
              allowOther: false,
              includeDecide: true,
              options: [{ label: "Calm", value: "calm" }],
            },
          ]}
          onSubmit={vi.fn()}
          onSkip={vi.fn()}
        />,
      );
    });

    const [style, tone] = Array.from(
      container.querySelectorAll(".guided-question-flow-options"),
      (group) =>
        Array.from(
          group.querySelectorAll("button"),
          (row) =>
            row.firstElementChild?.nextElementSibling?.firstChild?.textContent,
        ),
    );
    expect(style).toEqual([
      "Bold",
      "Explore a few options",
      "Let the agent decide",
    ]);
    expect(tone).toEqual(["Calm", "Let the agent decide"]);
  });

  it("shows answered progress in the submit label for multi-question flows", async () => {
    const questions = [
      {
        id: "tone",
        type: "text-options" as const,
        question: "Which tone?",
        options: [{ label: "Calm", value: "calm", recommended: true }],
      },
      {
        id: "length",
        type: "text-options" as const,
        question: "How long?",
        options: [{ label: "Short", value: "short" }],
      },
      { id: "notes", type: "freeform" as const, question: "Anything else?" },
    ];
    const submitButton = () =>
      Array.from(container.querySelectorAll<HTMLButtonElement>("button")).at(
        -1,
      )!;

    await act(async () => {
      root.render(
        <GuidedQuestionFlow
          questions={questions}
          onSubmit={vi.fn()}
          onSkip={vi.fn()}
        />,
      );
    });
    expect(submitButton().textContent).toBe("Continue (1 of 3)");

    const short = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "Short",
    )!;
    await act(async () => {
      short.click();
    });
    expect(submitButton().textContent).toBe("Continue (2 of 3)");

    await act(async () => {
      root.render(
        <GuidedQuestionFlow
          questions={questions}
          submitLabel="Generate"
          onSubmit={vi.fn()}
          onSkip={vi.fn()}
        />,
      );
    });
    expect(submitButton().textContent).toBe("Generate (2 of 3)");

    await act(async () => {
      root.render(
        <GuidedQuestionFlow
          questions={[questions[2]!]}
          onSubmit={vi.fn()}
          onSkip={vi.fn()}
        />,
      );
    });
    expect(submitButton().textContent).toBe("Continue");
  });

  it("disables question inputs and continuation controls while provider setup is required", async () => {
    const onSubmit = vi.fn();
    const onSkip = vi.fn();

    await act(async () => {
      root.render(
        <GuidedQuestionFlow
          questions={[
            {
              id: "variant",
              type: "text-options",
              question: "Which screen should I keep?",
              required: true,
              submitOnSelect: true,
              options: [{ label: "Soft Cards", value: "soft-cards" }],
            },
          ]}
          onSubmit={onSubmit}
          onSkip={onSkip}
          isSubmissionBlocked
          providerStatus="unavailable"
        />,
      );
    });

    const softCards = Array.from(container.querySelectorAll("button")).find(
      (candidate) => candidate.textContent?.includes("Soft Cards"),
    );
    expect(container.querySelector("fieldset")?.disabled).toBe(true);
    expect(container.textContent).toContain("Couldn't confirm AI is ready.");

    await act(async () => {
      softCards?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
    });

    expect(onSubmit).not.toHaveBeenCalled();
    expect(onSkip).not.toHaveBeenCalled();
  });

  it("allows question drafts while provider status is unknown but blocks continuation", async () => {
    const onSubmit = vi.fn();
    const onSkip = vi.fn();

    await act(async () => {
      root.render(
        <GuidedQuestionFlow
          questions={[
            {
              id: "variant",
              type: "text-options",
              question: "Which screen should I keep?",
              required: true,
              submitOnSelect: true,
              options: [{ label: "Soft Cards", value: "soft-cards" }],
            },
          ]}
          onSubmit={onSubmit}
          onSkip={onSkip}
          isSubmissionBlocked
          providerStatus="unknown"
        />,
      );
    });

    const softCards = Array.from(container.querySelectorAll("button")).find(
      (candidate) => candidate.textContent?.includes("Soft Cards"),
    )!;
    const continueButton = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button"),
    ).find((button) => button.textContent?.includes("Continue"))!;
    const skipButton = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button"),
    ).find((button) => button.textContent?.includes("Skip"))!;

    expect(container.querySelector("fieldset")?.disabled).toBe(false);
    expect(continueButton.disabled).toBe(true);
    expect(skipButton.disabled).toBe(true);
    await act(async () => {
      softCards.click();
    });
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onSkip).not.toHaveBeenCalled();
  });

  const buttonNamed = (name: string) => {
    const match = Array.from(
      container.querySelectorAll<HTMLButtonElement>("button"),
    ).find((button) => button.textContent?.trim() === name);
    if (!match) throw new Error(`No ${name} button`);
    return match;
  };
  const optionLabels = () =>
    Array.from(
      container.querySelectorAll(".agentkit-question-option-label"),
      (label) => label.textContent,
    );

  it("renders choice questions as the Questions card, without the old chrome", async () => {
    await act(async () => {
      root.render(
        <GuidedQuestionCard
          questions={[
            {
              id: "audience",
              type: "text-options",
              header: "Audience",
              question: "Who is this for?",
              options: [
                { label: "Board", value: "board" },
                { label: "Team", value: "team", recommended: true },
                { label: "Customers", value: "customers" },
              ],
            },
          ]}
          onSubmit={vi.fn()}
          onSkip={vi.fn()}
        />,
      );
    });

    expect(container.querySelector(".guided-question-flow")).toBe(null);
    expect(
      container.querySelector(".agentkit-question-title")?.textContent,
    ).toBe("Question");
    // One question has no step count, and no option is picked for the user.
    expect(container.querySelector(".agentkit-question-progress")).toBe(null);
    expect(container.querySelector(".agentkit-question-description")).toBe(
      null,
    );
    expect(container.textContent).not.toContain("Audience");
    expect(optionLabels()).toEqual(["Team", "Board", "Customers"]);
    expect(
      container.querySelectorAll('[role="radio"][aria-checked="true"]'),
    ).toHaveLength(0);
    expect(
      container.querySelector<HTMLInputElement>(
        ".agentkit-question-other input",
      )?.placeholder,
    ).toBe("Or write your own response");
    expect(buttonNamed("Send").disabled).toBe(true);
  });

  it("renders a caller-supplied description", async () => {
    await act(async () => {
      root.render(
        <GuidedQuestionCard
          questions={[{ id: "notes", type: "freeform", question: "Notes?" }]}
          description="Answer what matters."
          onSubmit={vi.fn()}
          onSkip={vi.fn()}
        />,
      );
    });

    expect(
      container.querySelector(".agentkit-question-description")?.textContent,
    ).toBe("Answer what matters.");
  });

  it("adds Explore and Decide rows only when a question opts in", async () => {
    await act(async () => {
      root.render(
        <GuidedQuestionCard
          questions={[
            {
              id: "style",
              type: "text-options",
              question: "Which style?",
              allowOther: false,
              includeExplore: true,
              includeDecide: true,
              options: [{ label: "Bold", value: "bold" }],
            },
            {
              id: "tone",
              type: "text-options",
              question: "Which tone?",
              allowOther: false,
              includeDecide: true,
              options: [{ label: "Calm", value: "calm" }],
            },
          ]}
          onSubmit={vi.fn()}
          onSkip={vi.fn()}
        />,
      );
    });

    expect(optionLabels()).toEqual([
      "Bold",
      "Explore a few options",
      "Let the agent decide",
    ]);
    await act(async () => buttonNamed("Skip").click());
    expect(optionLabels()).toEqual(["Calm", "Let the agent decide"]);
  });

  it("steps through several questions and sends every answer together", async () => {
    const onSubmit = vi.fn();
    await act(async () => {
      root.render(
        <GuidedQuestionCard
          questions={[
            {
              id: "tone",
              type: "text-options",
              question: "Which tone?",
              options: [{ label: "Calm", value: "calm" }],
            },
            {
              id: "length",
              type: "text-options",
              question: "How long?",
              options: [{ label: "Short", value: "short" }],
            },
            { id: "notes", type: "freeform", question: "Anything else?" },
          ]}
          onSubmit={onSubmit}
          onSkip={vi.fn()}
        />,
      );
    });
    const progress = () =>
      container.querySelector(".agentkit-question-progress")?.textContent;
    const optionNamed = (label: string) => {
      const match = Array.from(
        container.querySelectorAll<HTMLButtonElement>(
          ".agentkit-question-option",
        ),
      ).find((option) => option.textContent?.includes(label));
      if (!match) throw new Error(`No ${label} option`);
      return match;
    };

    expect(progress()).toBe("1/3");
    expect(
      container.querySelector(".agentkit-question-title")?.textContent,
    ).toBe("Question 1 of 3");
    expect(buttonNamed("Next").disabled).toBe(true);
    await act(async () => optionNamed("Calm").click());
    await act(async () => buttonNamed("Next").click());
    expect(progress()).toBe("2/3");
    expect(
      container.querySelector(".agentkit-question-text")?.textContent,
    ).toBe("How long?");

    // Skipping leaves that question unanswered, not answered with a guess.
    await act(async () => buttonNamed("Skip").click());
    expect(progress()).toBe("3/3");
    const notes = container.querySelector<HTMLInputElement>(
      ".agentkit-question-other input",
    );
    if (!notes) throw new Error("No written answer");
    expect(notes.placeholder).toBe("Write your answer");
    await act(async () => {
      const setValue = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )?.set;
      setValue?.call(notes, "Keep it warm");
      notes.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(onSubmit).not.toHaveBeenCalled();
    await act(async () => buttonNamed("Send").click());

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({
      tone: "calm",
      notes: "Keep it warm",
    });
  });

  it("dismisses instead of sending when every question is skipped", async () => {
    const onSubmit = vi.fn();
    const onSkip = vi.fn();
    await act(async () => {
      root.render(
        <GuidedQuestionCard
          questions={[
            {
              id: "tone",
              type: "text-options",
              question: "Which tone?",
              options: [{ label: "Calm", value: "calm" }],
            },
          ]}
          onSubmit={onSubmit}
          onSkip={onSkip}
        />,
      );
    });

    await act(async () => buttonNamed("Skip").click());
    expect(onSkip).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("sends a slider's shown value as a number", async () => {
    const onSubmit = vi.fn();
    await act(async () => {
      root.render(
        <GuidedQuestionCard
          questions={[
            {
              id: "volume",
              type: "slider",
              question: "How loud?",
              min: 0,
              max: 10,
              step: 2,
            },
          ]}
          onSubmit={onSubmit}
          onSkip={vi.fn()}
        />,
      );
    });

    // The midpoint on the slider's own steps, sent without touching it.
    expect(
      container.querySelector<HTMLInputElement>('input[type="range"]')?.value,
    ).toBe("6");
    await act(async () => buttonNamed("Send").click());
    expect(onSubmit).toHaveBeenCalledWith({ volume: 6 });
  });

  it("dictates into the written response without advancing the question", async () => {
    const onSubmit = vi.fn();
    await act(async () => {
      root.render(
        <GuidedQuestionCard
          questions={[
            {
              id: "menu",
              type: "text-options",
              question: "Which menu?",
              options: [{ label: "Three courses", value: "three" }],
            },
          ]}
          onSubmit={onSubmit}
          onSkip={vi.fn()}
        />,
      );
    });

    const dictate = container.querySelector<HTMLButtonElement>(
      ".conversation-question-response [data-dictation]",
    );
    if (!dictate)
      throw new Error("No dictation control beside the response field");
    expect(buttonNamed("Send").disabled).toBe(true);
    await act(async () => dictate.click());
    expect(onSubmit).not.toHaveBeenCalled();
    expect(
      container.querySelector<HTMLInputElement>(
        ".agentkit-question-other input",
      )?.value,
    ).toBe("Make it vegetarian");
    await act(async () => buttonNamed("Send").click());
    expect(onSubmit).toHaveBeenCalledWith({
      menu: "Other: Make it vegetarian",
    });
  });

  it("disables question inputs and continuation controls while provider setup is required", async () => {
    const onSubmit = vi.fn();
    const onSkip = vi.fn();

    await act(async () => {
      root.render(
        <GuidedQuestionCard
          questions={[
            {
              id: "variant",
              type: "text-options",
              question: "Which screen should I keep?",
              required: true,
              submitOnSelect: true,
              options: [{ label: "Soft Cards", value: "soft-cards" }],
            },
          ]}
          onSubmit={onSubmit}
          onSkip={onSkip}
          isSubmissionBlocked
          providerStatus="unavailable"
        />,
      );
    });

    const softCards = container.querySelector<HTMLButtonElement>(
      ".agentkit-question-option",
    );
    expect(softCards?.getAttribute("aria-disabled")).toBe("true");
    expect(container.textContent).toContain("Couldn't confirm AI is ready.");

    await act(async () => {
      softCards?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
    });

    expect(softCards?.getAttribute("aria-checked")).toBe("false");
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onSkip).not.toHaveBeenCalled();
  });

  it("allows question drafts while provider status is unknown but blocks continuation", async () => {
    const onSubmit = vi.fn();
    const onSkip = vi.fn();

    await act(async () => {
      root.render(
        <GuidedQuestionCard
          questions={[
            {
              id: "variant",
              type: "text-options",
              question: "Which screen should I keep?",
              submitOnSelect: true,
              options: [{ label: "Soft Cards", value: "soft-cards" }],
            },
          ]}
          onSubmit={onSubmit}
          onSkip={onSkip}
          isSubmissionBlocked
          providerStatus="unknown"
        />,
      );
    });

    const softCards = container.querySelector<HTMLButtonElement>(
      ".agentkit-question-option",
    );
    await act(async () => {
      softCards?.click();
    });
    expect(softCards?.getAttribute("aria-checked")).toBe("true");
    expect(buttonNamed("Send").disabled).toBe(true);
    expect(buttonNamed("Skip").disabled).toBe(true);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onSkip).not.toHaveBeenCalled();
  });

  async function waitForQuestions(result: { current: () => HookResult }) {
    await vi.waitFor(async () => {
      await flush();
      expect(result.current().questions).toHaveLength(1);
    });
  }

  it("submits selected option values as authoritative context", async () => {
    const stateKey = "guided-questions-authoritative-values";
    const selectedInstruction =
      'Keep "Command Deck" (variant-command-deck.html, file id file-command). Then call edit-design with fileId file-command.';
    vi.stubGlobal(
      "fetch",
      appStateFetchMock(
        new Map([
          [
            stateKey,
            JSON.stringify({
              submitMessage: "Use this design direction.",
              questions: [
                {
                  id: "variant",
                  type: "text-options",
                  question: "Which screen should I keep?",
                  required: true,
                  allowOther: false,
                  includeExplore: false,
                  includeDecide: false,
                  submitOnSelect: true,
                  options: [
                    { label: "Command Deck", value: selectedInstruction },
                  ],
                },
              ],
            }),
          ],
        ]),
      ),
    );

    const result = await renderFlow({
      stateKey,
      queryKey: [stateKey],
      refetchInterval: false,
    });
    await waitForQuestions(result);

    await act(async () => {
      result.current().handleSubmit({ variant: selectedInstruction });
      await Promise.resolve();
    });

    expect(sendToAgentChatMock).toHaveBeenCalledWith(
      expect.objectContaining({
        message: "Use this design direction.",
        context: expect.stringContaining(
          "Use the selected option values below as authoritative",
        ),
      }),
    );
    expect(sendToAgentChatMock).toHaveBeenCalledWith(
      expect.objectContaining({
        context: expect.stringContaining("file id file-command"),
      }),
    );
  });

  it("forwards the payload's submitContext to the continuation turn", async () => {
    const stateKey = "guided-questions-submit-context";
    vi.stubGlobal(
      "fetch",
      appStateFetchMock(
        new Map([
          [
            stateKey,
            JSON.stringify({
              submitMessage: "Use this design direction.",
              skipMessage: "Show another set.",
              submitContext:
                'Linked to design system "ds_flo". Call `get-design-system` before expanding.',
              questions: [
                {
                  id: "variant",
                  type: "text-options",
                  question: "Which screen should I keep?",
                  options: [{ label: "Command Deck", value: "keep-a" }],
                },
              ],
            }),
          ],
        ]),
      ),
    );

    const result = await renderFlow({
      stateKey,
      queryKey: [stateKey],
      refetchInterval: false,
    });
    await waitForQuestions(result);

    await act(async () => {
      result.current().handleSubmit({ variant: "keep-a" });
      await Promise.resolve();
    });

    expect(sendToAgentChatMock).toHaveBeenCalledWith(
      expect.objectContaining({
        context: expect.stringContaining("ds_flo"),
      }),
    );
  });

  it("lets an AgentKit host own answer delivery without using the legacy bridge", async () => {
    const stateKey = "guided-questions-host-delivery";
    const onSubmitMessage = vi.fn();
    vi.stubGlobal(
      "fetch",
      appStateFetchMock(
        new Map([
          [
            stateKey,
            JSON.stringify({
              questions: [
                {
                  id: "format",
                  type: "text-options",
                  question: "Which format should I use?",
                  options: [{ label: "Summary", value: "summary" }],
                },
              ],
            }),
          ],
        ]),
      ),
    );
    const result = await renderFlow({
      stateKey,
      queryKey: [stateKey],
      refetchInterval: false,
      onSubmitMessage,
    });
    await waitForQuestions(result);

    await act(async () => {
      result.current().handleSubmit({ format: "summary" });
      await Promise.resolve();
    });

    expect(onSubmitMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        answers: { format: "summary" },
        formattedAnswers: "Q: Which format should I use?\nA: summary",
        guidedQuestionAnswers: [
          { question: "Which format should I use?", answer: "Summary" },
        ],
        context: expect.stringContaining(
          "Treat the submitted answers as settled",
        ),
      }),
    );
    expect(sendToAgentChatMock).not.toHaveBeenCalled();
  });

  it("keeps guided questions available when correlated delivery is rejected", async () => {
    const stateKey = "guided-questions-rejected-delivery";
    let resolveDelivery!: (result: { delivered: boolean }) => void;
    const onSubmitMessage = vi.fn(
      () =>
        new Promise<{ delivered: boolean }>((resolve) => {
          resolveDelivery = resolve;
        }),
    );
    vi.stubGlobal(
      "fetch",
      appStateFetchMock(
        new Map([
          [
            stateKey,
            JSON.stringify({
              questions: [
                {
                  id: "format",
                  type: "text-options",
                  question: "Which format should I use?",
                  options: [{ label: "Summary", value: "summary" }],
                },
              ],
            }),
          ],
        ]),
      ),
    );

    const result = await renderFlow({
      stateKey,
      queryKey: [stateKey],
      refetchInterval: false,
      onSubmitMessage,
    });
    await waitForQuestions(result);

    await act(async () => {
      result.current().handleSubmit({ format: "A concise memo" });
      await Promise.resolve();
    });
    expect(result.current().questions).toHaveLength(1);
    expect(result.current().isSubmitting).toBe(true);

    await act(async () => {
      resolveDelivery({ delivered: false });
      await Promise.resolve();
    });
    expect(result.current().questions).toHaveLength(1);
    expect(result.current().isSubmitting).toBe(false);
  });
});
