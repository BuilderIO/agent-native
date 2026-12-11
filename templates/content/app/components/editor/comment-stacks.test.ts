// @vitest-environment happy-dom

import { describe, expect, it } from "vitest";

import type { CommentThread } from "@/hooks/use-comments";

import {
  commentBlockKey,
  commentStackFront,
  commentStackInBlock,
  commentStackKey,
  commentThreadReplyCount,
  foldMarginCards,
  foldsInMargin,
  groupCommentStacks,
  joinCommentStacks,
  marginRunKeys,
  measureCommentBlocks,
  threadAfter,
  type CommentBlockPlacement,
  type MarginCard,
} from "./comment-stacks";

function thread(
  id: string,
  {
    fieldId = null,
    resolved = false,
    property = false,
    times = ["2026-10-20T12:00:00Z"],
  }: {
    fieldId?: string | null;
    resolved?: boolean;
    property?: boolean;
    times?: string[];
  } = {},
): CommentThread {
  return {
    threadId: id,
    quotedText: property ? null : `quote ${id}`,
    prefix: null,
    suffix: null,
    startOffset: 0,
    field: fieldId ? { fieldId, fieldName: fieldId } : null,
    property: property
      ? { propertyId: "status", propertyName: "Status", propertyValue: "Open" }
      : null,
    resolved,
    comments: times.map((created_at, index) => ({
      id: `${id}-${index}`,
      document_id: "fixture",
      thread_id: id,
      parent_id: index === 0 ? null : `${id}-0`,
      content: `Comment ${id} ${index}`,
      quoted_text: property ? null : `quote ${id}`,
      anchor_prefix: null,
      anchor_suffix: null,
      anchor_start_offset: 0,
      mentions: [],
      author_email: "reviewer@example.test",
      author_name: "Reviewer",
      resolved: resolved ? 1 : 0,
      created_at,
      updated_at: created_at,
      notion_comment_id: null,
      submission_source: "frontend",
    })),
  };
}

function editor(html: string) {
  const root = document.createElement("div");
  root.innerHTML = `<div class="ProseMirror">${html}</div>`;
  return root;
}

function highlight(root: ParentNode, threadId: string) {
  return root.querySelector(`[data-comment-thread="${threadId}"]`)!;
}

describe("comment stack blocks", () => {
  it("puts highlights in the same top-level block together", () => {
    const root = editor(
      `<p>One <span data-comment-thread="a">a</span> and <strong><span data-comment-thread="b">b</span></strong></p>
       <p><span data-comment-thread="c">c</span></p>`,
    );
    expect(commentBlockKey(highlight(root, "a"))).toBe(
      commentBlockKey(highlight(root, "b")),
    );
    expect(commentBlockKey(highlight(root, "a"))).not.toBe(
      commentBlockKey(highlight(root, "c")),
    );
  });

  it("counts each list item as its own block, nested ones included", () => {
    const root = editor(
      `<ul>
         <li><p><span data-comment-thread="first">x</span> <span data-comment-thread="also-first">y</span></p>
           <ul><li><p><span data-comment-thread="nested">z</span></p></li></ul>
         </li>
         <li><p><span data-comment-thread="second">w</span></p></li>
       </ul>`,
    );
    const key = (id: string) => commentBlockKey(highlight(root, id));
    expect(key("first")).toBe(key("also-first"));
    expect(new Set([key("first"), key("nested"), key("second")]).size).toBe(3);
  });

  it("has no block for a highlight outside an editor", () => {
    const root = document.createElement("div");
    root.innerHTML = `<p><span data-comment-thread="loose">x</span></p>`;
    expect(commentBlockKey(highlight(root, "loose"))).toBeNull();
  });

  it("keys a stack by its tab as well as its block", () => {
    expect(commentStackKey(null, "0")).not.toBe(commentStackKey("notes", "0"));
  });

  it("measures each thread's first highlight in document order, skipping closed tabs", () => {
    const root = document.createElement("div");
    root.innerHTML = `
      <div data-block-field-panel data-block-field-id="content"><div class="ProseMirror">
        <p><span data-comment-thread="b">b</span> <span data-comment-thread="a">a</span></p>
        <p><span data-comment-thread="b">b again</span></p>
      </div></div>
      <div data-block-field-panel data-block-field-id="notes" hidden><div class="ProseMirror">
        <p><span data-comment-thread="n">n</span></p>
      </div></div>`;
    const blocks = measureCommentBlocks(root, [
      thread("a"),
      thread("b"),
      thread("n", { fieldId: "notes" }),
      thread("p", { property: true }),
    ]);
    expect([...blocks.keys()]).toEqual(["b", "a"]);
    expect(blocks.get("a")?.key).toBe(blocks.get("b")?.key);
    expect(blocks.get("b")!.order).toBeLessThan(blocks.get("a")!.order);
  });

  it("measures every thread on a highlight that several share", () => {
    const root = editor(
      `<p><span data-comment-thread="outer" data-comment-threads="outer">x</span><span data-comment-thread="inner" data-comment-threads="outer inner">y</span></p>
       <p><span data-comment-thread="other">z</span></p>`,
    );
    const blocks = measureCommentBlocks(root, [
      thread("inner"),
      thread("outer"),
      thread("other"),
    ]);
    expect([...blocks.keys()]).toEqual(["outer", "inner", "other"]);
    expect(blocks.get("inner")?.key).toBe(blocks.get("outer")?.key);
    expect(
      groupCommentStacks(
        [thread("outer"), thread("inner"), thread("other")],
        blocks,
      ).map((stack) => stack.threads.map((member) => member.threadId)),
    ).toEqual([["outer", "inner"]]);
  });

  it("puts a thread on a whole block with the highlights in that block", () => {
    const root = editor(
      `<ul><li>
         <p><span data-comment-thread="text">x</span></p>
         <div data-comment-block-threads="clip-1 clip-2"><video></video></div>
       </li></ul>
       <div data-comment-block-threads="solo"><video></video></div>`,
    );
    const blocks = measureCommentBlocks(root, [
      thread("text"),
      thread("clip-1"),
      thread("clip-2"),
      thread("solo"),
    ]);
    expect([...blocks.keys()]).toEqual(["text", "clip-1", "clip-2", "solo"]);
    expect(blocks.get("clip-1")?.key).toBe(blocks.get("text")?.key);
    expect(blocks.get("clip-2")?.key).toBe(blocks.get("text")?.key);
    expect(blocks.get("solo")?.key).not.toBe(blocks.get("text")?.key);
    const stacks = groupCommentStacks(
      [thread("clip-1"), thread("clip-2"), thread("solo")],
      blocks,
    );
    expect(stacks.map((stack) => stack.threads.map((t) => t.threadId))).toEqual(
      [["clip-1", "clip-2"]],
    );
  });
});

describe("grouping comment stacks", () => {
  const placements = new Map([
    ["a", { key: ":0", order: 0 }],
    ["b", { key: ":0", order: 1 }],
    ["c", { key: ":0", order: 2 }],
    ["solo", { key: ":1", order: 3 }],
    ["l1", { key: ":2.0", order: 4 }],
    ["l2", { key: ":2.0", order: 5 }],
    ["l3", { key: ":2.1", order: 6 }],
    ["notes-a", { key: "notes:0", order: 7 }],
    ["notes-b", { key: "notes:0", order: 8 }],
  ]);

  it("stacks two or more open threads per block, in document order", () => {
    const stacks = groupCommentStacks(
      [
        thread("c"),
        thread("l2"),
        thread("solo"),
        thread("a"),
        thread("l3"),
        thread("b"),
        thread("l1"),
      ],
      placements,
    );
    expect(
      stacks.map((stack) => [
        stack.key,
        stack.threads.map((member) => member.threadId),
      ]),
    ).toEqual([
      [":0", ["a", "b", "c"]],
      [":2.0", ["l1", "l2"]],
    ]);
  });

  it("leaves resolved threads, Property threads, and threads without a highlight out", () => {
    const stacks = groupCommentStacks(
      [
        thread("a"),
        thread("b", { resolved: true }),
        thread("p1", { property: true }),
        thread("p2", { property: true }),
        thread("unplaced"),
      ],
      new Map([
        ...placements,
        ["p1", { key: ":0", order: 9 }],
        ["p2", { key: ":0", order: 10 }],
      ]),
    );
    expect(stacks).toEqual([]);
  });

  it("never stacks threads from different tabs together", () => {
    const stacks = groupCommentStacks(
      [thread("a"), thread("notes-a", { fieldId: "notes" })],
      placements,
    );
    expect(stacks).toEqual([]);
  });
});

describe("a stack's front thread", () => {
  const older = thread("older", {
    times: ["2026-10-20T10:00:00Z", "2026-10-20T15:00:00Z"],
  });
  const newer = thread("newer", { times: ["2026-10-20T14:00:00Z"] });
  const first = thread("first", { times: ["2026-10-20T09:00:00Z"] });

  it("is the thread with the newest comment, replies included, until one is touched", () => {
    expect(commentStackFront([first, newer, older], new Map()).threadId).toBe(
      "older",
    );
    expect(commentStackFront([first, newer], new Map()).threadId).toBe("newer");
  });

  it("is the thread last touched in the block", () => {
    expect(
      commentStackFront(
        [first, newer, older],
        new Map([
          ["newer", 1],
          ["first", 2],
        ]),
      ).threadId,
    ).toBe("first");
  });

  it("ignores touches on threads outside the block", () => {
    expect(
      commentStackFront([first, newer], new Map([["elsewhere", 5]])).threadId,
    ).toBe("newer");
  });
});

describe("commentThreadReplyCount", () => {
  it("counts the replies a thread holds", () => {
    expect(
      commentThreadReplyCount(
        thread("page", {
          times: ["2026-10-20T10:00:00Z", "2026-10-20T11:00:00Z"],
        }),
      ),
    ).toBe(1);
  });

  it("takes a Clip thread's count from Clips, which can hold replies back", () => {
    const listed = thread("clip", {
      times: ["2026-10-20T10:00:00Z", "2026-10-20T11:00:00Z"],
    });
    expect(
      commentThreadReplyCount({
        ...listed,
        clip: {
          recordingId: "rec_1",
          threadId: "c1",
          videoTimestampMs: 0,
          canComment: true,
          canResolve: false,
          replyCount: 7,
        },
      }),
    ).toBe(7);
  });
});

describe("folding margin cards that would rest far below their text", () => {
  const FOLD = { foldedHeight: 200, statusHeight: 40, hysteresis: 50 };

  function card(
    threadIds: string | readonly [string, ...string[]],
    anchorTop: number,
    { height = 300, foldable = true, status = false } = {},
  ): MarginCard {
    return {
      threadIds: typeof threadIds === "string" ? [threadIds] : threadIds,
      anchorTop,
      height,
      foldable,
      status,
    };
  }

  function restingDrift(
    cards: MarginCard[],
    runs: string[][],
    drawnHeight = FOLD.foldedHeight,
  ) {
    const runOf = marginRunKeys(runs);
    const withStatus = new Set(
      cards
        .filter((item) => item.status)
        .flatMap((item) => item.threadIds.map((id) => runOf.get(id))),
    );
    const tops = new Map<string, number>();
    let bottom = -Infinity;
    for (const item of cards) {
      const key = item.threadIds
        .map((threadId) => runOf.get(threadId))
        .find((found) => found !== undefined);
      const runTop = key === undefined ? undefined : tops.get(key);
      const top = runTop ?? Math.max(item.anchorTop, bottom + 12);
      for (const threadId of item.threadIds) tops.set(threadId, top);
      if (runTop === undefined)
        bottom =
          top +
          (key === undefined
            ? item.height
            : drawnHeight + (withStatus.has(key) ? FOLD.statusHeight : 0));
    }
    return cards.flatMap((item) =>
      item.threadIds.flatMap((threadId) => {
        const top = tops.get(threadId);
        return top === undefined ? [] : [top - item.anchorTop];
      }),
    );
  }

  it("leaves cards that fit beside their text, or a little below it, unfolded", () => {
    expect(
      foldMarginCards(
        [card("a", 0), card("b", 250), card("c", 1000)],
        new Map(),
        FOLD,
      ),
    ).toEqual([]);
  });

  it("folds a card that would start more than one folded card below its text into the card above", () => {
    expect(
      foldMarginCards(
        [card("a", 0), card("b", 50), card("c", 100), card("d", 2000)],
        new Map(),
        FOLD,
      ),
    ).toEqual([["a", "b"]]);
  });

  it("keeps every card and stack near its text down a page of tall cards on short paragraphs", () => {
    const cards = Array.from({ length: 30 }, (_, index) =>
      card(`p${index}`, index * 90, { height: 384 }),
    );
    expect(Math.max(...restingDrift(cards, []))).toBeGreaterThan(8000);

    const runs = foldMarginCards(cards, new Map(), FOLD);
    const drift = restingDrift(cards, runs);
    expect(drift).toHaveLength(30);
    expect(Math.max(...drift)).toBeLessThanOrEqual(FOLD.foldedHeight);
    expect(runs.length).toBeGreaterThan(8);
    for (const run of runs) expect(run.length).toBeLessThanOrEqual(4);
  });

  it("keeps every card near its text when folded cards draw at their measured height", () => {
    const cards = Array.from({ length: 30 }, (_, index) =>
      card(`p${index}`, index * 90),
    );
    const runs = foldMarginCards(cards, new Map(), FOLD);
    const drift = restingDrift(cards, runs, FOLD.foldedHeight - 1);
    expect(drift).toHaveLength(30);
    expect(Math.max(...drift)).toBeLessThanOrEqual(FOLD.foldedHeight);
    expect(runs.length).toBeGreaterThan(8);
  });

  it("folds a block's stack as one card, and never into or across a card that can't fold", () => {
    expect(
      foldMarginCards(
        [card("a", 0), card(["b1", "b2"], 50, { height: 180 })],
        new Map(),
        FOLD,
      ),
    ).toEqual([["a", "b1", "b2"]]);
    expect(
      foldMarginCards(
        [
          card("a", 0),
          card("suggestion", 50, { foldable: false }),
          card("c", 100),
          card("d", 150),
        ],
        new Map(),
        FOLD,
      ),
    ).toEqual([["c", "d"]]);
  });

  it("keeps a folded card folded until it would rest well nearer its text, and an unfolded one unfolded until it passes one folded card", () => {
    const at = (top: number) => [card("a", 0), card("b", top)];
    const folded = marginRunKeys([["a", "b"]]);
    expect(foldMarginCards(at(100), new Map(), FOLD)).toEqual([["a", "b"]]);
    expect(foldMarginCards(at(130), new Map(), FOLD)).toEqual([]);
    expect(foldMarginCards(at(130), folded, FOLD)).toEqual([["a", "b"]]);
    expect(foldMarginCards(at(170), folded, FOLD)).toEqual([]);
  });

  it("lays the margin out the same again from its own folds, so it settles at once", () => {
    const cards = Array.from({ length: 30 }, (_, index) =>
      card(`p${index}`, index * 70 + (index % 3) * 11, {
        height: 120 + (index % 4) * 90,
      }),
    );
    const runs = foldMarginCards(cards, new Map(), FOLD);
    expect(foldMarginCards(cards, marginRunKeys(runs), FOLD)).toEqual(runs);
  });

  it("counts a folded card's AI status row toward the cards below it, whichever thread in it has one", () => {
    const at = (status: string | null) =>
      foldMarginCards(
        [
          card("a", 0, { status: status === "a" }),
          card(["b1", "b2"], 20, { status: status === "b2" }),
          card("c", 40),
        ],
        new Map(),
        FOLD,
      );
    expect(at(null)).toEqual([["a", "b1", "b2"]]);
    expect(at("a")).toEqual([["a", "b1", "b2", "c"]]);
    expect(at("b2")).toEqual([["a", "b1", "b2", "c"]]);
  });

  it("keeps every card near its text down a dense page whose folded cards show AI statuses", () => {
    for (const every of [1, 3]) {
      const cards = Array.from({ length: 30 }, (_, index) =>
        card(`p${index}`, index * 90, { status: index % every === 0 }),
      );
      const runs = foldMarginCards(cards, new Map(), FOLD);
      const drift = restingDrift(cards, runs);
      expect(drift).toHaveLength(30);
      expect(Math.max(...drift)).toBeLessThanOrEqual(FOLD.foldedHeight);
      expect(foldMarginCards(cards, marginRunKeys(runs), FOLD)).toEqual(runs);
    }
  });

  it("regroups at most once as AI statuses come and go", () => {
    const page = (statuses: ReadonlySet<number>) =>
      Array.from({ length: 30 }, (_, index) =>
        card(`p${index}`, index * 70 + (index % 3) * 11, {
          height: 120 + (index % 4) * 90,
          status: statuses.has(index),
        }),
      );
    let runs = foldMarginCards(page(new Set()), new Map(), FOLD);
    for (const statuses of [
      new Set([0, 4, 9, 13, 21]),
      new Set([4, 9, 13, 21, 22, 27]),
      new Set<number>(),
    ]) {
      const cards = page(statuses);
      runs = foldMarginCards(cards, marginRunKeys(runs), FOLD);
      expect(foldMarginCards(cards, marginRunKeys(runs), FOLD)).toEqual(runs);
      expect(Math.max(...restingDrift(cards, runs))).toBeLessThanOrEqual(
        FOLD.foldedHeight,
      );
    }
  });
});

describe("joining blocks' stacks into the runs that fold them", () => {
  const threads = ["a", "b1", "b2", "c", "d"].map((id) => thread(id));
  function placed(ids: string[], keys: Record<string, string>) {
    return new Map<string, CommentBlockPlacement>(
      ids.map((id, order) => [id, { key: keys[id] ?? id, order }]),
    );
  }
  const blocks = placed(["a", "b1", "b2", "c", "d"], { b1: "1", b2: "1" });

  it("joins a block's stack into its run, keyed by the run's first thread, in document order", () => {
    const stacks = joinCommentStacks(
      groupCommentStacks(threads, blocks),
      threads,
      [
        ["c", "d"],
        ["a", "b1", "b2"],
      ],
      blocks,
    );
    expect(
      stacks.map((stack) => [
        stack.key,
        stack.threads.map((member) => member.threadId),
      ]),
    ).toEqual([
      ["a", ["a", "b1", "b2"]],
      ["c", ["c", "d"]],
    ]);
  });

  it("keeps a block's stack, key and all, when its run holds only it", () => {
    const block = groupCommentStacks(threads, blocks);
    expect(joinCommentStacks(block, threads, [["b1", "b2"]], blocks)[0]).toBe(
      block[0],
    );
  });

  it("leaves resolved and unplaced threads out, and a run left with one thread unfolded", () => {
    const resolved = threads.map((item) =>
      item.threadId === "d" ? thread("d", { resolved: true }) : item,
    );
    expect(
      joinCommentStacks(
        [],
        resolved,
        [
          ["c", "d"],
          ["a", "gone"],
        ],
        blocks,
      ),
    ).toEqual([]);
  });

  it("takes a block's whole stack into its run, with threads added to it since", () => {
    const grown = [...threads, thread("b3")];
    const blocksNow = placed(["a", "b1", "b2", "b3", "c", "d"], {
      b1: "1",
      b2: "1",
      b3: "1",
    });
    const stacks = joinCommentStacks(
      groupCommentStacks(grown, blocksNow),
      grown,
      [["a", "b1", "b2"]],
      blocksNow,
    );
    expect(
      stacks.map((stack) => stack.threads.map((member) => member.threadId)),
    ).toEqual([["a", "b1", "b2", "b3"]]);
  });

  it("keys a run by its first thread in the page, which its folded card is drawn under", () => {
    const stacks = joinCommentStacks([], threads, [["d", "c"]], blocks);
    expect(
      stacks.map((stack) => [
        stack.key,
        stack.threads.map((member) => member.threadId),
      ]),
    ).toEqual([["c", ["c", "d"]]]);
  });

  it("joins runs that share a block's stack, however they were split before it formed", () => {
    const six = ["x", "a", "b", "y", "c", "d"].map((id) => thread(id));
    const blocksNow = placed(["x", "a", "b", "y", "c", "d"], {
      a: "1",
      b: "1",
      c: "2",
      d: "2",
    });
    const stacks = joinCommentStacks(
      groupCommentStacks(six, blocksNow),
      six,
      [
        ["x", "a"],
        ["y", "c"],
        ["b", "d"],
      ],
      blocksNow,
    );
    expect(
      stacks.map((stack) => [
        stack.key,
        stack.threads.map((member) => member.threadId),
      ]),
    ).toEqual([["x", ["x", "a", "b", "y", "c", "d"]]]);
  });

  it("keeps a block's stack whole when runs from before it formed split it, so no thread is left out", () => {
    const four = ["x", "a", "b", "y"].map((id) => thread(id));
    const blocksNow = placed(["x", "a", "b", "y"], { a: "1", b: "1" });
    const stacks = joinCommentStacks(
      groupCommentStacks(four, blocksNow),
      four,
      [
        ["x", "a"],
        ["b", "y"],
      ],
      blocksNow,
    );
    expect(
      stacks.map((stack) => [
        stack.key,
        stack.threads.map((member) => member.threadId),
      ]),
    ).toEqual([["x", ["x", "a", "b", "y"]]]);
  });

  it("finds the stack a block's threads joined, by where they sit", () => {
    const stacks = joinCommentStacks(
      groupCommentStacks(threads, blocks),
      threads,
      [["a", "b1", "b2"]],
      blocks,
    );
    expect(commentStackInBlock(stacks, blocks, "1")?.key).toBe("a");
    expect(commentStackInBlock(stacks, blocks, "a")?.key).toBe("a");
    expect(commentStackInBlock(stacks, blocks, "c")).toBeUndefined();
  });

  it("folds only open threads the margin placed in a block", () => {
    expect(foldsInMargin(thread("a"), blocks)).toBe(true);
    expect(foldsInMargin(thread("quoted"), blocks)).toBe(false);
    expect(foldsInMargin(thread("a", { resolved: true }), blocks)).toBe(false);
    expect(
      joinCommentStacks(
        [],
        [...threads, thread("quoted")],
        [["quoted", "c", "d"]],
        blocks,
      ).map((stack) => stack.threads.map((member) => member.threadId)),
    ).toEqual([["c", "d"]]);
  });

  it("keeps a run's key as blocks above it come and go", () => {
    const run = [["c", "d"]];
    const before = joinCommentStacks([], threads, run, blocks);
    const shifted = new Map(
      [...blocks].map(([id, placement]) => [
        id,
        { key: `9.${placement.key}`, order: placement.order + 5 },
      ]),
    );
    const after = joinCommentStacks([], threads, run, shifted);
    expect(after.map((stack) => stack.key)).toEqual(
      before.map((stack) => stack.key),
    );
    expect(before.map((stack) => stack.key)).toEqual(["c"]);
  });
});

describe("threadAfter", () => {
  const all = () => true;

  it("opens the next thread in the stack's order, else the one before it", () => {
    expect(threadAfter(["a", "b", "c"], "b", all)).toBe("c");
    expect(threadAfter(["a", "b", "c"], "c", all)).toBe("b");
    expect(threadAfter(["a", "b"], "a", all)).toBe("b");
  });

  it("skips threads that are gone, and opens none for a thread outside the stack", () => {
    expect(threadAfter(["a", "b", "c", "d"], "b", (id) => id !== "c")).toBe(
      "d",
    );
    expect(threadAfter(["a", "b"], "a", () => false)).toBeNull();
    expect(threadAfter(["a", "b"], "z", all)).toBeNull();
  });
});
