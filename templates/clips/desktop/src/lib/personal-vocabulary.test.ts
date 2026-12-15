// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const tauri = vi.hoisted(() => ({
  invoke: vi.fn((_command: string) => Promise.resolve<unknown>("")),
}));

vi.mock("@tauri-apps/api/core", () => ({ invoke: tauri.invoke }));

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

  it("forgets team words and pending reads when the account or workspace changes on one server", async () => {
    const { pending } = deferredLists();
    const vocabulary = await client();
    const url = "https://clips.test";
    vocabulary.configureVocabularyClient(url, "someone@example.test", "first");
    const previous = vocabulary.loadVocabulary();
    vocabulary.configureVocabularyClient(url, "someone@example.test", "second");
    const current = vocabulary.loadVocabulary();
    pending[1](listResponse(["second"]));
    await current;
    pending[0](listResponse(["first"]));
    await previous;
    expect(ids(vocabulary.currentVocabulary())).toEqual(["second"]);
    vocabulary.configureVocabularyClient(url, "another@example.test", "second");
    expect(vocabulary.currentVocabulary().status).toBe("unloaded");
    vocabulary.configureVocabularyClient("");
    pending[2](listResponse(["late"]));
    expect((await vocabulary.loadVocabulary()).status).toBe("unloaded");
  });

  it("drops cached entries after a permission denial", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(listResponse(["private"]))
        .mockResolvedValueOnce({ ok: false, status: 403 }),
    );
    const vocabulary = await client();
    await vocabulary.loadVocabulary();
    await vi.advanceTimersByTimeAsync(60_001);
    expect(await vocabulary.loadVocabulary()).toEqual({
      status: "failed",
      error: "HTTP 403",
    });
  });

  it("fits matching corrections and team names into the voice context budget", async () => {
    const { vocabularyForVoice } = await client();
    const team = { ...entry("shared"), scope: "team" as const };
    const override = entry("override");
    const words = [
      ...Array.from({ length: 500 }, (_, i) => entry(String(i))),
      override,
      team,
    ];
    const selected = vocabularyForVoice(words, "TERM-OVERRIDE and term-shared");
    expect(selected).toHaveLength(80);
    expect(selected.slice(0, 2)).toEqual([override, team]);
    expect(vocabularyForVoice(words)).toContain(team);
  });

  it("prioritizes a whole identifier over fragments inside it", async () => {
    const { vocabularyForVoice } = await client();
    const identifier = "project_" + "a".repeat(90);
    const fragments = Array.from({ length: 80 }, (_, i) => ({
      ...entry(String(i)),
      term: identifier.slice(0, i + 2),
    }));
    const exact = { ...entry("exact"), term: identifier };
    expect(vocabularyForVoice([...fragments, exact], identifier)[0]).toEqual(
      exact,
    );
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
    tauri.invoke.mockResolvedValue("fixed the typo");
    const vocabulary = await client();

    const stale = vocabulary.loadVocabulary();
    vocabulary.recordPasteForLearn("fixed the tpyo");
    await vi.advanceTimersByTimeAsync(400);
    expect(learnCalls()).toHaveLength(1);

    const fresh = vocabulary.loadVocabulary();
    expect(listCalls()).toHaveLength(2);
    pending[1](listResponse(["after"]));
    pending[0](listResponse(["before"]));

    expect(ids(await fresh)).toEqual(["after"]);
    expect(ids(await stale)).toEqual(["after"]);
    expect(ids(vocabulary.currentVocabulary())).toEqual(["after"]);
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
