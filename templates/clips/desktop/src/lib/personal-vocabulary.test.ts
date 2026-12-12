// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { diffSingleWord, isPlausibleCorrection } from "./personal-vocabulary";

const tauri = vi.hoisted(() => ({
  invoke: vi.fn((_command: string) => Promise.resolve<unknown>("")),
}));

vi.mock("@tauri-apps/api/core", () => ({ invoke: tauri.invoke }));

type Handler = (event: { payload: unknown }) => void;

const events = vi.hoisted(() => ({
  emit: vi.fn((_event: string, _payload?: unknown) => Promise.resolve()),
  listen: vi.fn((_event: string, _handler: Handler) =>
    Promise.resolve(() => {}),
  ),
}));
vi.mock("@tauri-apps/api/event", () => ({
  emit: events.emit,
  listen: events.listen,
}));

const proposed = () =>
  events.emit.mock.calls
    .filter(([name]) => name === "voice:vocab-suggestion")
    .map(
      ([, payload]) =>
        payload as {
          id: number;
          term: string;
          replacement: string;
          expiresAt: number;
        },
    );

const flush = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

function eventBus({ deferListeners }: { deferListeners: boolean }) {
  const bus = new Map<string, Set<Handler>>();
  const registrations: Array<() => void> = [];
  events.listen.mockImplementation(
    (name, handler) =>
      new Promise((resolve) => {
        const register = () => {
          const handlers = bus.get(name) ?? new Set<Handler>();
          handlers.add(handler);
          bus.set(name, handlers);
          resolve(() => handlers.delete(handler));
        };
        if (deferListeners) registrations.push(register);
        else register();
      }),
  );
  events.emit.mockImplementation(async (name, payload) => {
    for (const handler of bus.get(name) ?? []) handler({ payload });
  });
  const shown: unknown[] = [];
  return {
    shown,
    registerMainListeners: () => {
      for (const register of registrations) register();
    },
    flowBarReady: async () => {
      bus.set(
        "voice:vocab-suggestion",
        new Set<Handler>([
          (event) => {
            shown.push(event.payload);
          },
        ]),
      );
      await events.emit("voice:vocab-suggestion-ready");
    },
  };
}

async function suggest(vocabulary: {
  recordPasteForLearn: (text: string) => void;
}) {
  vocabulary.recordPasteForLearn("run kublectl now");
  await vi.advanceTimersByTimeAsync(400);
  await flush();
  const suggestion = proposed().pop();
  if (!suggestion) throw new Error("no suggestion was shown");
  return suggestion;
}

const entry = (id: string) => ({
  id,
  term: `term-${id}`,
  replacement: `replacement-${id}`,
  confidence: 0.7,
  usesCount: 1,
});

function listResponse(ids: string[]) {
  return {
    ok: true,
    status: 200,
    json: async () => ({ vocabulary: ids.map(entry) }),
  } as Response;
}

const failedResponse = { ok: false, status: 503 } as Response;

// A list request the test answers when it chooses.
function deferredLists() {
  const pending: Array<(response: Response) => void> = [];
  const fetchMock = vi.fn((input: RequestInfo | URL) => {
    if (String(input).includes("add-vocabulary-term")) {
      return Promise.resolve({ ok: true, status: 200 } as Response);
    }
    return new Promise<Response>((resolve) => pending.push(resolve));
  });
  vi.stubGlobal("fetch", fetchMock);
  const callsTo = (action: string) => () =>
    fetchMock.mock.calls.filter(([input]) => String(input).includes(action));
  return {
    pending,
    listCalls: callsTo("list-vocabulary"),
    learnCalls: callsTo("add-vocabulary-term"),
  };
}

const ids = (vocabulary: { status: string; entries?: { id: string }[] }) =>
  vocabulary.status === "loaded"
    ? vocabulary.entries?.map((item) => item.id)
    : vocabulary.status;

async function client(url = "https://clips.test") {
  const module = await import("./personal-vocabulary");
  module.configureVocabularyClient(url);
  return module;
}

describe("personal vocabulary", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetModules();
    tauri.invoke.mockReset().mockResolvedValue("");
    events.emit.mockReset().mockResolvedValue(undefined);
    events.listen.mockReset().mockResolvedValue(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("tells a vocabulary that has not loaded from one that is empty", async () => {
    const { pending } = deferredLists();
    const vocabulary = await client();

    expect(vocabulary.currentVocabulary()).toEqual({ status: "unloaded" });
    pending[0](listResponse([]));
    await vi.waitFor(() =>
      expect(vocabulary.currentVocabulary()).toMatchObject({
        status: "loaded",
        entries: [],
      }),
    );
  });

  it("reports a failed first load as failed, not empty", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => failedResponse),
    );
    const vocabulary = await client();

    expect(await vocabulary.loadVocabulary()).toEqual({
      status: "failed",
      error: "HTTP 503",
    });
  });

  it("treats a response without a list as a failure", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, status: 200, json: async () => ({}) })),
    );
    const vocabulary = await client();

    expect((await vocabulary.loadVocabulary()).status).toBe("failed");
  });

  it("shares one request among every caller", async () => {
    const { pending, listCalls } = deferredLists();
    const vocabulary = await client();

    const first = vocabulary.loadVocabulary();
    vocabulary.currentVocabulary();
    const second = vocabulary.loadVocabulary();
    expect(listCalls()).toHaveLength(1);

    pending[0](listResponse(["a"]));
    expect(ids(await first)).toEqual(["a"]);
    expect(ids(await second)).toEqual(["a"]);
  });

  it("keeps the good list when a later refresh fails", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(listResponse(["a"]))
      .mockResolvedValueOnce(failedResponse);
    vi.stubGlobal("fetch", fetchMock);
    const vocabulary = await client();
    expect(ids(await vocabulary.loadVocabulary())).toEqual(["a"]);

    await vi.advanceTimersByTimeAsync(60_001);
    expect(ids(await vocabulary.loadVocabulary())).toEqual(["a"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("drops a list fetched before a correction was learned", async () => {
    const { pending, listCalls, learnCalls } = deferredLists();
    tauri.invoke.mockResolvedValue("run kubectl now");
    const vocabulary = await client();

    const stale = vocabulary.loadVocabulary();
    const suggestion = await suggest(vocabulary);
    expect(learnCalls()).toHaveLength(0);
    expect(suggestion).toMatchObject({
      term: "kublectl",
      replacement: "kubectl",
    });
    await vocabulary.answerVocabularySuggestion(suggestion.id, true);
    expect(learnCalls()).toHaveLength(1);

    const fresh = vocabulary.loadVocabulary();
    expect(listCalls()).toHaveLength(2);
    pending[1](listResponse(["after"]));
    pending[0](listResponse(["before"]));

    expect(ids(await fresh)).toEqual(["after"]);
    expect(ids(await stale)).toEqual(["after"]);
    expect(ids(vocabulary.currentVocabulary())).toEqual(["after"]);
  });

  it("does not save an ignored or expired suggestion", async () => {
    const { learnCalls } = deferredLists();
    tauri.invoke.mockResolvedValue("run kubectl now");
    const vocabulary = await client();

    const ignored = await suggest(vocabulary);
    await vocabulary.answerVocabularySuggestion(ignored.id, false);

    const expired = await suggest(vocabulary);
    expect(expired.expiresAt).toBe(
      Date.now() + vocabulary.VOCAB_SUGGESTION_TIMEOUT_MS,
    );
    await vi.advanceTimersByTimeAsync(
      vocabulary.VOCAB_SUGGESTION_TIMEOUT_MS +
        vocabulary.VOCAB_SUGGESTION_ANSWER_GRACE_MS,
    );
    expect(vocabulary.hasPendingVocabularySuggestion()).toBe(false);
    await vocabulary.answerVocabularySuggestion(expired.id, true);

    expect(learnCalls()).toHaveLength(0);
    expect(events.emit).toHaveBeenCalledWith("voice:vocab-suggestion-saved", {
      id: expired.id,
      saved: false,
    });
  });

  it("still saves an Add clicked as the bar's countdown ends", async () => {
    const { learnCalls } = deferredLists();
    tauri.invoke.mockResolvedValue("run kubectl now");
    const vocabulary = await client();

    const suggestion = await suggest(vocabulary);
    await vi.advanceTimersByTimeAsync(suggestion.expiresAt - Date.now());
    await vocabulary.answerVocabularySuggestion(suggestion.id, true);

    expect(learnCalls()).toHaveLength(1);
  });

  it("shows a suggestion to a flow bar that got ready before Clips listened", async () => {
    deferredLists();
    const bus = eventBus({ deferListeners: true });
    tauri.invoke.mockResolvedValue("run kubectl now");
    const vocabulary = await client();

    vocabulary.recordPasteForLearn("run kublectl now");
    await vi.advanceTimersByTimeAsync(400);
    await flush();
    await bus.flowBarReady();
    bus.registerMainListeners();
    await flush();

    expect(bus.shown).toMatchObject([
      { term: "kublectl", replacement: "kubectl" },
    ]);
  });

  it("sends a waiting suggestion again to a flow bar that got ready late", async () => {
    deferredLists();
    const bus = eventBus({ deferListeners: false });
    tauri.invoke.mockResolvedValue("run kubectl now");
    const vocabulary = await client();

    vocabulary.recordPasteForLearn("run kublectl now");
    await vi.advanceTimersByTimeAsync(400);
    await flush();
    expect(bus.shown).toEqual([]);
    await bus.flowBarReady();

    expect(bus.shown).toMatchObject([
      { term: "kublectl", replacement: "kubectl" },
    ]);
  });

  it("asks nothing when its listeners only partly start, and retries cleanly", async () => {
    deferredLists();
    const stopAnswer = vi.fn();
    events.listen
      .mockResolvedValueOnce(stopAnswer)
      .mockRejectedValueOnce(new Error("listen failed"));
    tauri.invoke.mockResolvedValue("run kubectl now");
    const vocabulary = await client();

    expect(
      await vocabulary.proposeVocabularySuggestion("kublectl", "kubectl"),
    ).toBeNull();
    expect(stopAnswer).toHaveBeenCalledTimes(1);
    expect(proposed()).toEqual([]);

    await suggest(vocabulary);
    expect(events.listen).toHaveBeenCalledTimes(4);
  });

  it("ignores an Add that arrives after the grace period, even if its timer is late", async () => {
    const { learnCalls } = deferredLists();
    tauri.invoke.mockResolvedValue("run kubectl now");
    const vocabulary = await client();

    const suggestion = await suggest(vocabulary);
    vi.setSystemTime(
      suggestion.expiresAt + vocabulary.VOCAB_SUGGESTION_ANSWER_GRACE_MS + 1,
    );
    await vocabulary.answerVocabularySuggestion(suggestion.id, true);

    expect(learnCalls()).toHaveLength(0);
  });

  it("stops watching an earlier paste once a new dictation records", async () => {
    deferredLists();
    tauri.invoke.mockResolvedValue("run kubectl now");
    const vocabulary = await client();

    vocabulary.recordPasteForLearn("run kublectl now");
    vocabulary.dismissVocabularySuggestion();
    await vi.advanceTimersByTimeAsync(1_000);
    await flush();
    expect(proposed()).toEqual([]);

    const bus = eventBus({ deferListeners: true });
    vocabulary.recordPasteForLearn("run kublectl now");
    await vi.advanceTimersByTimeAsync(400);
    await flush();
    vocabulary.dismissVocabularySuggestion();
    bus.registerMainListeners();
    await flush();
    expect(events.emit).not.toHaveBeenCalledWith(
      "voice:vocab-suggestion",
      expect.anything(),
    );
    expect(vocabulary.hasPendingVocabularySuggestion()).toBe(false);
  });

  it("drops an earlier paste's field read that finishes after a new dictation records", async () => {
    deferredLists();
    let finishRead: (text: string) => void = () => {};
    tauri.invoke.mockImplementation(
      () =>
        new Promise<unknown>((resolve) => {
          finishRead = resolve;
        }),
    );
    const vocabulary = await client();

    vocabulary.recordPasteForLearn("run kublectl now");
    await vi.advanceTimersByTimeAsync(400);
    vocabulary.dismissVocabularySuggestion();
    finishRead("run kubectl now");
    await vi.advanceTimersByTimeAsync(1_000);
    await flush();

    expect(proposed()).toEqual([]);
    expect(vocabulary.hasPendingVocabularySuggestion()).toBe(false);
  });

  it("reports a save that never answers as failed once it times out", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL, init?: RequestInit) =>
        String(input).includes("add-vocabulary-term")
          ? new Promise<Response>((_resolve, reject) => {
              init?.signal?.addEventListener("abort", () =>
                reject(new Error("aborted")),
              );
            })
          : Promise.resolve(listResponse([])),
      ),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});
    tauri.invoke.mockResolvedValue("run kubectl now");
    const vocabulary = await client();

    const suggestion = await suggest(vocabulary);
    const answered = vocabulary.answerVocabularySuggestion(suggestion.id, true);
    await vi.advanceTimersByTimeAsync(vocabulary.VOCAB_SAVE_TIMEOUT_MS);
    await answered;

    expect(events.emit).toHaveBeenCalledWith("voice:vocab-suggestion-saved", {
      id: suggestion.id,
      saved: false,
    });
  });

  it("keeps the bar up through an accepted save and its result", async () => {
    let finishSave: (response: Response) => void = () => {};
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) =>
        String(input).includes("add-vocabulary-term")
          ? new Promise<Response>((resolve) => {
              finishSave = resolve;
            })
          : Promise.resolve(listResponse([])),
      ),
    );
    tauri.invoke.mockResolvedValue("run kubectl now");
    const vocabulary = await client();
    const settled = vi.fn();
    vocabulary.onVocabularySuggestionSettled(settled);

    const suggestion = await suggest(vocabulary);
    const answered = vocabulary.answerVocabularySuggestion(suggestion.id, true);
    await flush();
    expect(vocabulary.hasPendingVocabularySuggestion()).toBe(true);

    finishSave({ ok: true, status: 200 } as Response);
    await answered;
    expect(events.emit).toHaveBeenCalledWith("voice:vocab-suggestion-saved", {
      id: suggestion.id,
      saved: true,
    });
    await vi.advanceTimersByTimeAsync(
      vocabulary.VOCAB_SAVE_RESULT_MS.saved - 1,
    );
    expect(vocabulary.hasPendingVocabularySuggestion()).toBe(true);
    expect(settled).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(vocabulary.hasPendingVocabularySuggestion()).toBe(false);
    expect(settled).toHaveBeenCalledTimes(1);
  });

  it("lets a new dictation drop a waiting suggestion", async () => {
    const { learnCalls } = deferredLists();
    tauri.invoke.mockResolvedValue("run kubectl now");
    const vocabulary = await client();

    const suggestion = await suggest(vocabulary);
    vocabulary.dismissVocabularySuggestion();
    expect(vocabulary.hasPendingVocabularySuggestion()).toBe(false);
    await vocabulary.answerVocabularySuggestion(suggestion.id, true);
    expect(learnCalls()).toHaveLength(0);
  });

  it("reports an accepted suggestion the server did not save", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: false, status: 500 }) as Response),
    );
    tauri.invoke.mockResolvedValue("run kubectl now");
    const vocabulary = await client();

    const suggestion = await suggest(vocabulary);
    await vocabulary.answerVocabularySuggestion(suggestion.id, true);

    expect(events.emit).toHaveBeenCalledWith("voice:vocab-suggestion-saved", {
      id: suggestion.id,
      saved: false,
    });
  });

  it("never lets an old server's list replace the current server's", async () => {
    const { pending } = deferredLists();
    const vocabulary = await client("https://old.clips.test");
    const old = vocabulary.loadVocabulary();
    vocabulary.configureVocabularyClient("https://new.clips.test");
    const current = vocabulary.loadVocabulary();

    pending[1](listResponse(["new"]));
    expect(ids(await current)).toEqual(["new"]);
    pending[0](listResponse(["old"]));
    await old;
    expect(ids(vocabulary.currentVocabulary())).toEqual(["new"]);
  });
});

describe("isPlausibleCorrection", () => {
  it("accepts spelling fixes", () => {
    expect(isPlausibleCorrection("kublectl", "kubectl")).toBe(true);
    expect(isPlausibleCorrection("Nevel", "Nevil")).toBe(true);
    expect(isPlausibleCorrection("Hulspaz", "Hulspas")).toBe(true);
  });

  it("rejects a word typed onto or cut from the original", () => {
    expect(isPlausibleCorrection("knoppen", "quknoppen")).toBe(false);
    expect(isPlausibleCorrection("staan", "staanbu")).toBe(false);
    expect(isPlausibleCorrection("lezen", "mlezen")).toBe(false);
    expect(isPlausibleCorrection("niets", "niet")).toBe(false);
  });

  it("rejects a different word", () => {
    expect(isPlausibleCorrection("Test", "He")).toBe(false);
    expect(isPlausibleCorrection("meeting", "lunch")).toBe(false);
    expect(isPlausibleCorrection("is", "it")).toBe(false);
  });
});

describe("diffSingleWord", () => {
  it("learns a single spelling fix", () => {
    expect(diffSingleWord("run kublectl now", "run kubectl now")).toEqual({
      term: "kublectl",
      replacement: "kubectl",
    });
  });

  it("does not learn a swapped word", () => {
    expect(
      diffSingleWord(
        "Dit is een test om te kijken",
        "Dit is een He om te kijken",
      ),
    ).toBeNull();
  });
});
