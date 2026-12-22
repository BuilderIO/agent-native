import { beforeEach, expect, test, vi } from "vitest";

import {
  applyDemoModeChange,
  createDemoModeStore,
  DEFAULT_DEMO_MODE_SETTINGS,
  demoModeChangeReveals,
  demoModeEpoch,
  filterDemoModeItems,
  predatesDemoMode,
  demoModeChangeSchema,
  type DemoModeDecide,
  type DemoModeDecisionCache,
  type DemoModeItem,
  visibleDemoModeItems,
} from "./demo-mode";

const settings = { ...DEFAULT_DEMO_MODE_SETTINGS, enabled: true };
const item = (id: string, over: Partial<DemoModeItem> = {}): DemoModeItem => ({
  id,
  senders: [`${id}@example.test`],
  content: `text of ${id}`,
  ...over,
});

let stored: Map<string, boolean>;
let cache: DemoModeDecisionCache;

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  stored = new Map();
  cache = {
    read: async (keys) =>
      new Map(
        keys.flatMap((key) => {
          const hidden = stored.get(key);
          return hidden === undefined ? [] : [[key, hidden] as const];
        }),
      ),
    write: async (_rulesHash, decisions) => {
      for (const { key, hidden } of decisions)
        stored.set(key, hidden || stored.get(key) === true);
    },
  };
});

const honest = () =>
  vi.fn<DemoModeDecide>(async ({ input, questions }) => {
    const { items } = input[0]?.value as {
      items: Record<string, { text: string }>;
    };
    return {
      status: "ok",
      answers: Object.fromEntries(
        questions.map(({ name }) => [
          name,
          {
            type: "predicate",
            probability: items[name]?.text.includes("SECRET") ? 0.95 : 0.02,
          },
        ]),
      ),
    };
  });

const visible = async (
  items: DemoModeItem[],
  decide: DemoModeDecide,
  over: Partial<Parameters<typeof visibleDemoModeItems>[0]> = {},
) =>
  [
    ...(await visibleDemoModeItems({
      items,
      settings,
      modelIdentity: "test",
      cache,
      decide,
      ...over,
    })),
  ].sort();

test("shows only what was judged harmless", async () => {
  expect(
    await visible([item("a"), item("b", { content: "SECRET" })], honest()),
  ).toEqual(["a"]);
});

test.each([
  ["a provider failure", async () => ({ status: "failed" })],
  ["no configured provider", async () => ({ status: "not_configured" })],
  ["an ok result with no answers", async () => ({ status: "ok", answers: {} })],
  [
    "a thrown error",
    async () => {
      throw new Error("down");
    },
  ],
] satisfies Array<[string, DemoModeDecide]>)(
  "hides everything on %s and caches nothing",
  async (_name, decide) => {
    expect(await visible([item("a"), item("b")], decide)).toEqual([]);
    expect(stored.size).toBe(0);
    expect(await visible([item("a"), item("b")], honest())).toEqual(["a", "b"]);
  },
);

test("hides everything when the model never answers", async () => {
  vi.useFakeTimers();
  try {
    const result = visible([item("a")], () => new Promise(() => {}), {
      timeoutMs: 5_000,
    });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(await result).toEqual([]);
    expect(stored.size).toBe(0);
  } finally {
    vi.useRealTimers();
  }
});

test("hides only the items whose own answer is unusable", async () => {
  const decide: DemoModeDecide = async () => ({
    status: "ok",
    answers: {
      item_0_0: { type: "predicate", probability: 0 },
      item_1_0: { type: "refusal" },
      item_2_0: { type: "predicate", probability: Number.NaN },
      item_3_0: { type: "predicate", probability: 0 },
    },
    questionFailures: { item_3_0: "invalid_response" },
  });
  expect(
    await visible(
      ["a", "b", "c", "d"].map((id) => item(id)),
      decide,
    ),
  ).toEqual(["a"]);
});

test("reuses decisions until the instructions or the content change", async () => {
  const decide = honest();
  await visible([item("a")], decide);
  await visible([item("a")], decide);
  expect(decide).toHaveBeenCalledTimes(1);
  await visible([item("a")], decide, {
    settings: applyDemoModeChange(settings, { addAlwaysHide: ["x.test"] }),
  });
  expect(decide).toHaveBeenCalledTimes(1);
  await visible([item("a", { content: "new text" })], decide);
  expect(decide).toHaveBeenCalledTimes(2);
  await visible([item("a")], decide, {
    settings: applyDemoModeChange(settings, { addInstruction: "fishing" }),
  });
  expect(decide).toHaveBeenCalledTimes(3);
});

test("applies alwaysHide, then a confidential marking, then neverHide", async () => {
  const decide = honest();
  const lists = {
    ...settings,
    alwaysHide: ["boss@acme.test", "bank.test", "#hr"],
    neverHide: ["acme.test", "news.test", "#general"],
  };
  const from = (id: string, sender: string, content = "SECRET") =>
    item(id, { senders: [sender], content });
  expect(
    await visible(
      [
        from("listed-person", "boss@acme.test"),
        from("subdomain", "alerts@mail.bank.test"),
        from("allowed", "team@acme.test"),
        from("allowed-but-marked", "team@acme.test", "Confidential: plan"),
        item("one-unlisted-sender", {
          senders: ["team@acme.test", "x@other.test"],
          content: "SECRET",
        }),
        item("copied-in", {
          senders: ["team@acme.test"],
          participants: ["a@bank.test"],
        }),
        item("hr-channel", { senders: ["u1"], channels: ["hr"] }),
        item("general", { senders: ["u1"], channels: ["#general"] }),
      ],
      decide,
      { settings: lists },
    ),
  ).toEqual(["allowed", "general"]);
  expect(decide).toHaveBeenCalledTimes(1);
});

test("hides unknown or oversized content without asking", async () => {
  const decide = honest();
  expect(
    await visible(
      [
        item("unknown", { content: null }),
        item("blank", { content: " " }),
        item("huge", { content: "x".repeat(200_000) }),
      ],
      decide,
    ),
  ).toEqual([]);
  expect(decide).not.toHaveBeenCalled();
});

test("reads to the end of long text", async () => {
  expect(
    await visible(
      [
        item("long", { content: `${"fine ".repeat(6_000)}SECRET` }),
        item("long-fine", { content: "fine ".repeat(6_000) }),
      ],
      honest(),
    ),
  ).toEqual(["long-fine"]);
});

test("hides an id when any of its entries is hidden", async () => {
  expect(
    await visible([item("a"), item("a", { content: "SECRET" })], honest()),
  ).toEqual([]);
});

test("runs batches in parallel within the limit", async () => {
  let running = 0;
  let peak = 0;
  const answer = honest();
  const decide: DemoModeDecide = async (request) => {
    running += 1;
    peak = Math.max(peak, running);
    await Promise.resolve();
    running -= 1;
    return answer(request);
  };
  const items = Array.from({ length: 200 }, (_, index) => item(`m${index}`));
  expect(await visible(items, decide, { concurrency: 4 })).toHaveLength(200);
  expect(answer).toHaveBeenCalledTimes(10);
  expect(peak).toBe(4);
});

test("a malformed row throws instead of reading as off", async () => {
  const store = createDemoModeStore({
    read: async () => ({ enabled: "yes" }),
    mutate: async (update) => update(null),
  });
  await expect(store.read()).rejects.toThrow();
  expect((await store.update({ enabled: true })).revision).toBe(1);
});

test("knows which changes could reveal something", () => {
  expect(demoModeChangeReveals({ enabled: true })).toBe(false);
  expect(demoModeChangeReveals({ addAlwaysHide: ["a.test"] })).toBe(false);
  expect(demoModeChangeReveals({ enabled: false })).toBe(true);
  expect(demoModeChangeReveals({ instructions: "nothing" })).toBe(true);
  expect(demoModeChangeReveals({ addInstruction: "nothing from x.test" })).toBe(
    true,
  );
  expect(demoModeChangeReveals({ addNeverHide: ["a.test"] })).toBe(true);
  expect(demoModeChangeReveals({ removeAlwaysHide: ["a.test"] })).toBe(true);
});

test("normalizes list entries and rejects free text", () => {
  expect(
    demoModeChangeSchema.parse({ addAlwaysHide: [" @Acme.Test", "#HR"] }),
  ).toEqual({ addAlwaysHide: ["acme.test", "#hr"] });
  expect(
    demoModeChangeSchema.safeParse({ addAlwaysHide: ["my accountant"] })
      .success,
  ).toBe(false);
});

test("returns only the allowed messages and channels, or all when off", async () => {
  const messages = [
    { ts: "1", user: "a@x.test", channel: "general", text: "lunch at noon" },
    { ts: "2", user: "a@x.test", channel: "general", text: "SECRET" },
    { ts: "3", user: "a@x.test", channel: "hr", text: "lunch at noon" },
  ];
  const describe = (message: (typeof messages)[number]): DemoModeItem => ({
    id: `${message.channel}:${message.ts}`,
    senders: [message.user],
    channels: [message.channel],
    content: message.text,
  });
  const ids = async (enabled: boolean, decide: DemoModeDecide) =>
    (
      await filterDemoModeItems(messages, describe, {
        settings: { ...settings, enabled, alwaysHide: ["#hr"] },
        modelIdentity: "test",
        cache,
        decide,
      })
    ).map(({ ts }) => ts);
  expect(await ids(true, async () => ({ status: "failed" }))).toEqual([]);
  expect(await ids(true, honest())).toEqual(["1"]);
  expect(await ids(false, honest())).toEqual(["1", "2", "3"]);
});

test("the epoch changes with every change that affects what is shown", () => {
  const on = applyDemoModeChange(DEFAULT_DEMO_MODE_SETTINGS, { enabled: true });
  const listed = applyDemoModeChange(on, { addAlwaysHide: ["x.test"] });
  const off = applyDemoModeChange(listed, { enabled: false });
  const again = applyDemoModeChange(off, { enabled: true });
  const epochs = [on, listed, off, again].map(demoModeEpoch);
  expect(new Set(epochs).size).toBe(4);
  expect(demoModeEpoch(DEFAULT_DEMO_MODE_SETTINGS)).toBe(demoModeEpoch(off));
});

test("remembers when it was turned on, across rule changes", () => {
  const on = applyDemoModeChange(
    DEFAULT_DEMO_MODE_SETTINGS,
    { enabled: true },
    1_000,
  );
  const edited = applyDemoModeChange(on, { addAlwaysHide: ["x.test"] }, 2_000);
  expect(edited.enabledAt).toBe(1_000);
  expect(predatesDemoMode(999, edited)).toBe(true);
  expect(predatesDemoMode(1_000, edited)).toBe(false);
  expect(predatesDemoMode(5_000, { enabled: true, enabledAt: null })).toBe(
    true,
  );
  const off = applyDemoModeChange(edited, { enabled: false }, 3_000);
  expect(off.enabledAt).toBeNull();
  expect(predatesDemoMode(1, off)).toBe(false);
});

test("reuses a decision while the text is unavailable, until the version changes", async () => {
  const decide = honest();
  const thread = (id: string, version: string, content: string | null) =>
    item(id, { version, content });
  await visible(
    [thread("fine", "1", "lunch"), thread("bad", "1", "SECRET")],
    decide,
  );
  expect(
    await visible(
      [thread("fine", "1", null), thread("bad", "1", null)],
      decide,
    ),
  ).toEqual(["fine"]);
  expect(await visible([thread("fine", "2", null)], decide)).toEqual([]);
  expect(await visible([item("fine", { content: null })], decide)).toEqual([]);
  expect(
    await visible([thread("fine", "1", null)], decide, {
      settings: { ...settings, alwaysHide: ["example.test"] },
    }),
  ).toEqual([]);
  expect(
    await visible([thread("fine", "1", null)], decide, {
      settings: applyDemoModeChange(settings, { addInstruction: "lunch" }),
    }),
  ).toEqual([]);
  expect(decide).toHaveBeenCalledTimes(1);
});

test.each(["SECRET", "Confidential: plan"])(
  "a version that ever held hidden text stays hidden: %s",
  async (content) => {
    const at = (text: string | null) =>
      item("a", { version: "1", content: text });
    await visible([at("lunch")], honest());
    await visible([at(content)], honest());
    expect(await visible([at(null)], honest())).toEqual([]);
    await visible([at("lunch")], honest());
    expect(await visible([at(null)], honest())).toEqual([]);
  },
);
