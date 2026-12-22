// @vitest-environment happy-dom

import {
  createAgentThreadState,
  reduceAgentEvent,
  type AgentKitController,
  type AgentKitSnapshot,
  type AgentThreadState,
} from "@agent-native/agentkit/client";
import type { AgentEvent, AgentWidget } from "@agent-native/agentkit/protocol";
import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AgentKitChat } from "./components.js";
import { AgentKitRoot } from "./root.js";

const threadId = "thread-work-handoff";
const runId = "run-work-handoff";

function event(
  sequence: number,
  body: Record<string, unknown> & { type: AgentEvent["type"] },
): AgentEvent {
  return {
    id: `event-${sequence}`,
    threadId,
    runId,
    sequence,
    occurredAt: `2026-10-24T00:00:${String(sequence).padStart(2, "0")}.000Z`,
    ...body,
  } as AgentEvent;
}

const liveEvents: AgentEvent[] = [
  event(1, { type: "run.started" }),
  event(2, {
    type: "activity.started",
    activity: {
      id: "search",
      kind: "search",
      label: "Searching documentation",
      status: "running",
    },
  }),
  event(3, {
    type: "activity.completed",
    activity: {
      id: "search",
      kind: "search",
      label: "Searched documentation",
      status: "completed",
    },
  }),
  event(4, {
    type: "message.delta",
    messageId: "reply",
    role: "assistant",
    text: "Here is",
  }),
];

const finishEvents: AgentEvent[] = [
  event(5, {
    type: "message.completed",
    message: {
      id: "reply",
      role: "assistant",
      status: "complete",
      parts: [{ type: "text", text: "Here is the answer." }],
      metadata: { custom: { agentNativeRunDurationMs: 5_027 } },
    },
  }),
  event(6, { type: "run.completed" }),
];

function reduce(events: AgentEvent[], from?: AgentThreadState) {
  return events.reduce(
    reduceAgentEvent,
    from ?? createAgentThreadState(threadId),
  );
}

function snapshotOf(thread: AgentThreadState, revision: number) {
  return {
    connection: "connected" as const,
    capabilities: {},
    capabilitiesStatus: "ready" as const,
    threads: { [threadId]: thread },
    revision,
  } as AgentKitSnapshot;
}

function observableController(initial: AgentKitSnapshot) {
  let snapshot = initial;
  const listeners = new Set<() => void>();
  const controller = {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getThread: (id: string) =>
      snapshot.threads[id] ?? createAgentThreadState(id),
    loadThread: vi.fn(async (id: string) => controller.getThread(id)),
    uploadFiles: vi.fn(async () => []),
    invokeAction: vi.fn(async () => ({ invocationId: "invocation-1" })),
  } as unknown as AgentKitController;
  return {
    controller,
    update(next: AgentKitSnapshot) {
      snapshot = next;
      for (const listener of listeners) listener();
    },
  };
}

let container: HTMLDivElement;
let root: Root;

async function render(controller: AgentKitController) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <AgentKitRoot controller={controller} threadId={threadId} load="manual">
        <AgentKitChat composer={false} />
      </AgentKitRoot>,
    );
    await Promise.resolve();
  });
}

async function flush() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

function stubReducedMotion(reduce: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduce && query.includes("prefers-reduced-motion"),
    media: query,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  }));
}

const work = () =>
  container.querySelector<HTMLElement>(".agentkit-activities")!;
const follows = (later: Node, earlier: Node) =>
  Boolean(
    earlier.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING,
  );

describe("Worked for row moving into the reply footer", () => {
  beforeEach(() => stubReducedMotion(false));

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it("lets the streaming reply be the focus, then puts the row in its footer", async () => {
    const live = reduce(liveEvents);
    const observable = observableController(snapshotOf(live, 0));
    await render(observable.controller);
    const reply = () => container.querySelector('[data-message-id="reply"]')!;
    // oracle-change: the reply's text is the newest output, so no work row shows while it streams, and the finish no longer animates a placeholder out of the space above the reply.
    expect(container.querySelector(".agentkit-activities")).toBeNull();

    await act(async () =>
      observable.update(snapshotOf(reduce(finishEvents, live), 1)),
    );
    await flush();

    expect(container.querySelectorAll(".agentkit-activities")).toHaveLength(1);
    expect(
      reply().contains(work().closest(".agentkit-message-work-host")),
    ).toBe(true);
    expect(
      work().querySelector(".agentkit-activities-label")?.textContent,
    ).toBe("Worked for 5s");
    // Nothing is left holding a place above the reply.
    expect(reply().previousElementSibling).toBeNull();
  });

  it("moves a row it saw running when the reply lands whole", async () => {
    const running = reduce(liveEvents.slice(0, 2));
    const observable = observableController(snapshotOf(running, 0));
    await render(observable.controller);
    expect(work().dataset.running).toBe("true");
    await act(async () =>
      observable.update(
        snapshotOf(
          reduce(
            [
              liveEvents[2]!,
              ...finishEvents.map((finish, index) => ({
                ...finish,
                id: `event-whole-${index}`,
                sequence: 4 + index,
              })),
            ],
            running,
          ),
          1,
        ),
      ),
    );
    await flush();
    expect(container.querySelectorAll(".agentkit-activities")).toHaveLength(1);
    expect(work().closest(".agentkit-message-actions")).not.toBeNull();
  });

  it("renders a thread that loads finished with its row in the footer", async () => {
    const finished = reduce(finishEvents, reduce(liveEvents));
    const observable = observableController(snapshotOf(finished, 0));
    await render(observable.controller);
    await flush();
    expect(container.querySelectorAll(".agentkit-activities")).toHaveLength(1);
    expect(work().closest(".agentkit-message-actions")).not.toBeNull();
    expect(
      work().querySelector(".agentkit-activities-label")?.textContent,
    ).toBe("Worked for 5s");
  });
});

describe("a reply that narrates between steps", () => {
  const search = (
    sequence: number,
    id: string,
    status: "running" | "completed",
  ) =>
    event(sequence, {
      type: status === "running" ? "tool.started" : "tool.updated",
      toolCall: {
        id,
        name: "web-search",
        status,
        messageId: "reply",
        input: { query: id },
      },
    });
  const narrated: AgentEvent[] = [
    event(1, { type: "run.started" }),
    event(2, {
      type: "message.created",
      message: {
        id: "reply",
        role: "assistant",
        status: "streaming",
        parts: [],
      },
    }),
    event(3, {
      type: "message.delta",
      messageId: "reply",
      text: "Looking it up.",
    }),
    search(4, "first", "running"),
    search(5, "first", "completed"),
    event(6, {
      type: "message.delta",
      messageId: "reply",
      text: "Checking stock.",
    }),
    search(7, "second", "running"),
  ];
  const answered: AgentEvent[] = [
    search(8, "second", "completed"),
    event(9, {
      type: "message.delta",
      messageId: "reply",
      text: "Buy the Trek.",
    }),
    event(10, {
      type: "message.completed",
      message: {
        id: "reply",
        role: "assistant",
        status: "complete",
        parts: [
          { type: "text", text: "Looking it up." },
          { type: "text", text: "Checking stock." },
          { type: "text", text: "Buy the Trek." },
        ],
      },
    }),
    event(11, { type: "run.completed" }),
  ];
  const rows = () => [
    ...container.querySelectorAll<HTMLElement>(".agentkit-activities"),
  ];

  beforeEach(() => stubReducedMotion(true));

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  const textOf = (text: string): Node => {
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.textContent?.includes(text)) return node;
    }
    throw new Error(`No text "${text}" on screen`);
  };

  it("keeps a saved reply's leading reasoning out of the live row", async () => {
    const working = reduce([
      event(1, { type: "run.started" }),
      event(2, {
        type: "message.delta",
        messageId: "reply",
        role: "assistant",
        text: "Looking it up.",
      }),
      search(3, "first", "running"),
    ]);
    const saved: AgentThreadState = {
      ...working,
      messages: [
        {
          id: "reply",
          role: "assistant",
          status: "complete",
          parts: [
            { type: "reasoning", text: "Weighing the two bikes." },
            { type: "text", text: "Looking it up." },
          ],
        },
      ],
    };
    await render(observableController(snapshotOf(saved, 0)).controller);
    await flush();

    const workRows = rows();
    expect(workRows).toHaveLength(1);
    expect(workRows[0]?.dataset.running).toBe("true");
    expect(workRows[0]?.textContent).not.toContain("Weighing the two bikes.");
  });

  it("keeps a live thinking-only reply's reasoning out of the row until it finishes", async () => {
    const live = reduce([
      event(1, { type: "run.started" }),
      event(2, {
        type: "reasoning.delta",
        messageId: "reply",
        text: "Weighing the two bikes.",
      }),
    ]);
    const observable = observableController(snapshotOf(live, 0));
    await render(observable.controller);
    await flush();

    expect(rows()).toHaveLength(1);
    expect(rows()[0]?.dataset.running).toBe("true");
    expect(container.textContent).not.toContain("Weighing the two bikes.");

    const done = reduce(
      [
        event(3, {
          type: "message.completed",
          message: {
            id: "reply",
            role: "assistant",
            status: "complete",
            parts: [
              { type: "reasoning", text: "Weighing the two bikes." },
              { type: "text", text: "Looking it up." },
            ],
          },
        }),
        event(4, { type: "run.completed" }),
      ],
      live,
    );
    await act(async () => observable.update(snapshotOf(done, 1)));
    await flush();

    expect(rows()[0]?.textContent).toContain("Weighing the two bikes.");
  });

  it("shows a live row for a step whose only output is a result card", async () => {
    function SearchResult({ value }: { value: { id: string } }) {
      return <div data-search-result={value.id}>Results</div>;
    }
    const carded = reduce(narrated.slice(0, 5));
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(
        <AgentKitRoot
          controller={observableController(snapshotOf(carded, 0)).controller}
          threadId={threadId}
          load="manual"
          registry={{ tools: { "web-search": SearchResult } }}
        >
          <AgentKitChat composer={false} />
        </AgentKitRoot>,
      );
      await Promise.resolve();
    });
    await flush();

    const reply = container.querySelector('[data-message-id="reply"]')!;
    expect(
      follows(reply, container.querySelector('[data-search-result="first"]')!),
    ).toBe(true);
    expect(rows()).toHaveLength(1);
    expect(rows()[0]!.dataset.running).toBe("true");
    expect(follows(rows()[0]!, textOf("Looking"))).toBe(true);
  });

  it("keeps a row opened to watch the steps open across narration", async () => {
    const searching = reduce(narrated.slice(0, 5));
    const observable = observableController(snapshotOf(searching, 0));
    await render(observable.controller);
    await flush();
    const visible = () => rows().filter((row) => !row.hidden);
    expect(visible()).toHaveLength(1);
    await act(async () =>
      visible()[0]!
        .querySelector<HTMLButtonElement>(".agentkit-disclosure-summary")!
        .click(),
    );
    expect(visible()[0]!.dataset.open).toBe("true");

    const narrating = reduce(narrated.slice(5, 6), searching);
    await act(async () => observable.update(snapshotOf(narrating, 1)));
    await flush();
    expect(visible()).toHaveLength(0);

    await act(async () =>
      observable.update(snapshotOf(reduce(narrated.slice(6), narrating), 2)),
    );
    await flush();
    expect(visible()).toHaveLength(1);
    expect(visible()[0]!.dataset.open).toBe("true");
  });

  it("keeps a row opened to watch the steps open when the run finishes", async () => {
    const live = reduce(narrated);
    const observable = observableController(snapshotOf(live, 0));
    await render(observable.controller);
    await flush();
    await act(async () =>
      rows()[0]!
        .querySelector<HTMLButtonElement>(".agentkit-disclosure-summary")!
        .click(),
    );
    expect(rows()[0]!.dataset.open).toBe("true");

    await act(async () =>
      observable.update(snapshotOf(reduce(answered, live), 1)),
    );
    await flush();

    expect(rows()).toHaveLength(1);
    expect(rows()[0]!.closest(".agentkit-message-actions")).not.toBeNull();
    expect(rows()[0]!.textContent).toContain("Worked for");
    expect(rows()[0]!.dataset.open).toBe("true");
  });

  it("shows no row while narration after a step streams", async () => {
    const observable = observableController(
      snapshotOf(reduce(narrated.slice(0, 6)), 0),
    );
    await render(observable.controller);
    await flush();

    expect(rows()).toHaveLength(0);
    expect(textOf("Checking")).toBeTruthy();
  });

  it("keeps one live row below the reply's latest text while the run works", async () => {
    const live = reduce(narrated);
    const observable = observableController(snapshotOf(live, 0));
    await render(observable.controller);
    await flush();

    expect(rows()).toHaveLength(1);
    const row = rows()[0]!;
    expect(row.dataset.running).toBe("true");
    expect(container.textContent).not.toContain("Worked for");
    expect(follows(row, textOf("Checking"))).toBe(true);
    const reply = container.querySelector('[data-message-id="reply"]')!;
    expect(follows(row, reply)).toBe(true);

    await act(async () =>
      observable.update(snapshotOf(reduce(answered, live), 1)),
    );
    await flush();

    expect(rows()).toHaveLength(1);
    expect(rows()[0]!.closest(".agentkit-message-actions")).not.toBeNull();
    expect(follows(rows()[0]!, textOf("Buy the Trek."))).toBe(true);
    expect(container.textContent?.match(/Worked for/g)).toHaveLength(1);
  });

  it("keeps a step's result card above the reply through the finish", async () => {
    const mounts = vi.fn();
    function SearchResult({ value }: { value: { id: string } }) {
      useEffect(() => mounts(value.id), [value.id]);
      return <div data-search-result={value.id}>Results</div>;
    }
    const live = reduce(narrated);
    const observable = observableController(snapshotOf(live, 0));
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(
        <AgentKitRoot
          controller={observable.controller}
          threadId={threadId}
          load="manual"
          registry={{ tools: { "web-search": SearchResult } }}
        >
          <AgentKitChat composer={false} />
        </AgentKitRoot>,
      );
      await Promise.resolve();
    });
    await flush();

    const reply = container.querySelector('[data-message-id="reply"]')!;
    const card = () => container.querySelector('[data-search-result="first"]')!;
    expect(follows(reply, card())).toBe(true);
    expect(follows(rows()[0]!, reply)).toBe(true);

    await act(async () =>
      observable.update(snapshotOf(reduce(answered, live), 1)),
    );
    await flush();

    expect(follows(reply, card())).toBe(true);
    expect(mounts.mock.calls.filter(([id]) => id === "first")).toHaveLength(1);
  });
});

describe("a draft a final-answer check withdraws", () => {
  const step = (
    sequence: number,
    id: string,
    status: "running" | "completed",
  ) =>
    event(sequence, {
      type: status === "running" ? "tool.started" : "tool.updated",
      toolCall: {
        id,
        name: "query-metric",
        status,
        messageId: "reply",
        input: { metric: id },
      },
    });
  const reply = (sequence: number) =>
    event(sequence, {
      type: "message.created",
      message: {
        id: "reply",
        role: "assistant",
        status: "streaming",
        parts: [],
      },
    });
  const withdraw = (sequence: number, parts: unknown[]) =>
    event(sequence, {
      type: "message.replaced",
      message: { id: "reply", role: "assistant", parts },
    });
  // The app's own text renderer, which also draws an empty text part.
  const MarkdownText = ({ value }: { value: { text: string } }) => (
    <p>{value.text}</p>
  );
  const liveRow = () => {
    const visible = [
      ...container.querySelectorAll<HTMLElement>(".agentkit-activities"),
    ].filter((candidate) => !candidate.hidden);
    expect(visible).toHaveLength(1);
    const row = visible.at(0);
    if (!row) throw new Error("No work row on screen");
    return row;
  };

  beforeEach(() => stubReducedMotion(true));

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  const DataCard = () => <div data-card="">card</div>;
  // A host that draws whole messages itself, which counts every one visible.
  const WholeMessage = () => <div data-whole-message="" />;

  async function renderThread(
    events: AgentEvent[],
    slots?: {
      text?: typeof MarkdownText;
      data?: typeof DataCard;
      message?: typeof WholeMessage;
      widget?: typeof DataCard;
    },
    // A widget hydrated onto the reply with no event of its own.
    attachedWidget?: AgentWidget,
  ) {
    const thread = reduce(events);
    if (attachedWidget) {
      thread.widgets = {
        ...thread.widgets,
        [attachedWidget.id]: attachedWidget,
      };
      thread.widgetMessageIds = {
        ...thread.widgetMessageIds,
        [attachedWidget.id]: "reply",
      };
    }
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(
        <AgentKitRoot
          controller={observableController(snapshotOf(thread, 0)).controller}
          threadId={threadId}
          load="manual"
          slots={slots}
        >
          <AgentKitChat composer={false} />
        </AgentKitRoot>,
      );
      await Promise.resolve();
    });
    await flush();
  }

  const worked = [
    event(1, { type: "run.started" }),
    step(2, "revenue", "running"),
    step(3, "revenue", "completed"),
    step(4, "orders", "running"),
    step(5, "orders", "completed"),
    reply(6),
    event(7, {
      type: "message.delta",
      messageId: "reply",
      text: "Draft answer.",
    }),
  ];

  it.each([
    ["no parts", [], undefined],
    ["a paragraph break", [{ type: "text", text: "" }], undefined],
    ["no parts and a text renderer", [], { text: MarkdownText }],
    [
      "a paragraph break and a text renderer",
      [{ type: "text", text: "" }],
      { text: MarkdownText },
    ],
    ["no parts and a whole-message renderer", [], { message: WholeMessage }],
  ])(
    "keeps the finished steps on screen while it retries, leaving %s",
    async (_, parts, slots) => {
      await renderThread([...worked, withdraw(8, parts)], slots);

      const row = liveRow();
      expect(row.dataset.running).toBe("true");
      expect(row.textContent).toContain("revenue");
      expect(row.textContent).toContain("orders");
      expect(container.textContent).not.toContain("Draft");
    },
  );

  it("keeps the steps after narration the draft did not replace", async () => {
    await renderThread(
      [
        event(1, { type: "run.started" }),
        reply(2),
        event(3, {
          type: "message.delta",
          messageId: "reply",
          text: "Checking the metrics.",
        }),
        step(4, "revenue", "running"),
        step(5, "revenue", "completed"),
        step(6, "orders", "running"),
        step(7, "orders", "completed"),
        event(8, {
          type: "message.delta",
          messageId: "reply",
          text: " Draft answer.",
        }),
        withdraw(9, [
          { type: "text", text: "Checking the metrics." },
          { type: "text", text: "" },
        ]),
      ],
      { text: MarkdownText },
    );

    const row = liveRow();
    expect(row.dataset.running).toBe("true");
    expect(row.textContent).toContain("orders");
    const message = container.querySelector('[data-message-id="reply"]');
    if (!message) throw new Error("No reply on screen");
    expect(message.textContent).toContain("Checking the metrics.");
    expect(follows(row, message)).toBe(true);
    expect(container.textContent).not.toContain("Draft");
  });

  it("orders the steps before a replacement that rewrites the draft", async () => {
    await renderThread(
      [
        event(1, { type: "run.started" }),
        reply(2),
        event(3, {
          type: "message.delta",
          messageId: "reply",
          text: "Draft answer.",
        }),
        step(4, "revenue", "running"),
        step(5, "revenue", "completed"),
        step(6, "orders", "running"),
        step(7, "orders", "completed"),
        withdraw(8, [{ type: "text", text: "Revenue rose 4% this week." }]),
      ],
      { text: MarkdownText },
    );

    const message = container.querySelector('[data-message-id="reply"]');
    if (!message) throw new Error("No reply on screen");
    const rows = [
      ...container.querySelectorAll<HTMLElement>(".agentkit-activities"),
    ];
    // The rewrite is the reply's latest output, and the steps came before it,
    // so no live row shows, as while any answer after a step streams. Before
    // this check, a live row followed the withdrawn draft instead.
    expect(message.textContent).toContain("Revenue rose 4% this week.");
    expect(rows.filter((row) => !row.hidden)).toEqual([]);
    expect(container.textContent).not.toContain("Draft");
  });

  it("takes back text the reply was created with when the draft is withdrawn", async () => {
    await renderThread(
      [
        event(1, { type: "run.started" }),
        step(2, "revenue", "running"),
        step(3, "revenue", "completed"),
        step(4, "orders", "running"),
        step(5, "orders", "completed"),
        event(6, {
          type: "message.created",
          message: {
            id: "reply",
            role: "assistant",
            status: "streaming",
            parts: [{ type: "text", text: "Draft answer." }],
          },
        }),
        withdraw(7, [{ type: "text", text: "" }]),
      ],
      { text: MarkdownText },
    );

    const row = liveRow();
    expect(row.dataset.running).toBe("true");
    expect(row.textContent).toContain("orders");
    expect(container.textContent).not.toContain("Draft");
  });

  it("keeps work after a replacement that arrives without its streamed history", async () => {
    // Saved history dropped the reply's created and delta events.
    await renderThread(
      [
        event(1, { type: "run.started" }),
        step(2, "revenue", "running"),
        step(3, "revenue", "completed"),
        withdraw(4, [{ type: "text", text: "Checking the metrics." }]),
        step(5, "orders", "running"),
      ],
      { text: MarkdownText },
    );

    const message = container.querySelector('[data-message-id="reply"]');
    if (!message) throw new Error("No reply on screen");
    expect(message.textContent).toContain("Checking the metrics.");
    const row = liveRow();
    expect(row.textContent).toContain("orders");
    expect(follows(row, message)).toBe(true);
  });

  it("keeps the steps when a replacement without history leaves nothing, under a whole-message renderer", async () => {
    await renderThread(
      [
        event(1, { type: "run.started" }),
        step(2, "revenue", "running"),
        step(3, "revenue", "completed"),
        step(4, "orders", "running"),
        step(5, "orders", "completed"),
        withdraw(6, []),
      ],
      { message: WholeMessage },
    );

    const row = liveRow();
    expect(row.dataset.running).toBe("true");
    expect(row.textContent).toContain("orders");
  });

  it("orders the steps before a replacement without history that only a whole-message renderer draws", async () => {
    await renderThread(
      [
        event(1, { type: "run.started" }),
        step(2, "revenue", "running"),
        step(3, "revenue", "completed"),
        step(4, "orders", "running"),
        step(5, "orders", "completed"),
        withdraw(6, [
          { type: "data", mediaType: "application/json", data: { rows: 2 } },
        ]),
      ],
      { message: WholeMessage },
    );

    const message = container.querySelector("[data-whole-message]");
    if (!message) throw new Error("No reply on screen");
    const rows = [
      ...container.querySelectorAll<HTMLElement>(".agentkit-activities"),
    ];
    expect(rows.filter((row) => !row.hidden && follows(row, message))).toEqual(
      [],
    );
  });

  it("orders the steps before a withdrawn reply that still shows an attached widget", async () => {
    await renderThread(
      [...worked, withdraw(8, [])],
      { widget: DataCard },
      { id: "chart", kind: "app.chart", data: { rows: 2 } },
    );

    const message = container.querySelector('[data-message-id="reply"]');
    if (!message) throw new Error("No reply on screen");
    expect(message.querySelector("[data-card]")).not.toBeNull();
    const rows = [
      ...container.querySelectorAll<HTMLElement>(".agentkit-activities"),
    ];
    expect(rows.filter((row) => !row.hidden && follows(row, message))).toEqual(
      [],
    );
  });

  it("keeps the steps after text the reply was created with when a replacement drops its card", async () => {
    await renderThread(
      [
        event(1, { type: "run.started" }),
        step(2, "revenue", "running"),
        step(3, "revenue", "completed"),
        event(4, {
          type: "message.created",
          message: {
            id: "reply",
            role: "assistant",
            status: "streaming",
            parts: [
              { type: "text", text: "Checking the metrics." },
              {
                type: "data",
                mediaType: "application/json",
                data: { rows: 2 },
              },
            ],
          },
        }),
        step(5, "orders", "running"),
        step(6, "orders", "completed"),
        withdraw(7, [{ type: "text", text: "Checking the metrics." }]),
      ],
      { text: MarkdownText, data: DataCard },
    );

    const message = container.querySelector('[data-message-id="reply"]');
    if (!message) throw new Error("No reply on screen");
    expect(message.textContent).toContain("Checking the metrics.");
    const row = liveRow();
    expect(row.textContent).toContain("orders");
    // The kept text is the reply's output, so the steps after it run inside
    // the reply rather than trailing it on their own.
    expect(message.contains(row)).toBe(true);
  });

  it("orders the steps before a kept prefix that adds a card", async () => {
    await renderThread(
      [
        event(1, { type: "run.started" }),
        reply(2),
        event(3, {
          type: "message.delta",
          messageId: "reply",
          text: "Checking the metrics.",
        }),
        step(4, "revenue", "running"),
        step(5, "revenue", "completed"),
        step(6, "orders", "running"),
        step(7, "orders", "completed"),
        withdraw(8, [
          { type: "text", text: "Checking the metrics." },
          { type: "data", mediaType: "application/json", data: { rows: 2 } },
        ]),
      ],
      { text: MarkdownText, data: DataCard },
    );

    const message = container.querySelector('[data-message-id="reply"]');
    if (!message) throw new Error("No reply on screen");
    expect(message.querySelector("[data-card]")).not.toBeNull();
    const rows = [
      ...container.querySelectorAll<HTMLElement>(".agentkit-activities"),
    ];
    expect(rows.filter((row) => !row.hidden && follows(row, message))).toEqual(
      [],
    );
  });
});
