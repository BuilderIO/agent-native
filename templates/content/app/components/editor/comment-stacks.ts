import type { CommentThread } from "@/hooks/use-comments";

import {
  commentTabKey,
  commentThreadFieldId,
} from "./block-field-comment-threads";
import { inHiddenBlockFieldPanel } from "./blockFieldTabs";

/** Where a thread's first highlight sits: its stack, and its document order. */
export type CommentBlockPlacement = { key: string; order: number };

/** Two or more open threads in one block, in document order. */
export type CommentStack<T> = { key: string; threads: T[] };

/**
 * The block a highlight is in, as child indexes down from its editor: the
 * innermost list item holding it, else the editor's top-level node. A
 * highlight outside an editor, such as a Property's, has no block.
 */
export function commentBlockKey(highlight: Element): string | null {
  const block = commentBlock(highlight);
  return block ? blockPath(block) : null;
}

function commentBlock(highlight: Element) {
  const editor = highlight.closest(".ProseMirror");
  if (!editor) return null;
  const item = highlight.closest("li");
  if (item && editor.contains(item)) return { editor, block: item };
  let block: Element | null = highlight;
  while (block && block.parentElement !== editor) block = block.parentElement;
  return block ? { editor, block } : null;
}

function blockPath({ editor, block }: { editor: Element; block: Element }) {
  const path: number[] = [];
  for (let node: Element = block; node !== editor; ) {
    const parent: Element | null = node.parentElement;
    if (!parent) return null;
    path.unshift(Array.prototype.indexOf.call(parent.children, node));
    node = parent;
  }
  return path.join(".");
}

/** Block keys repeat across Blocks field tabs, so a stack's key has both. */
export function commentStackKey(fieldId: string | null, blockKey: string) {
  return `${commentTabKey(fieldId)}:${blockKey}`;
}

/**
 * Each thread's first highlight on the page, in document order. A thread on a
 * whole block, such as a video, is placed by the block's own mark. Property
 * threads, threads not listed, and highlights in a closed tab are left out.
 */
export function measureCommentBlocks(
  container: ParentNode,
  threads: readonly CommentThread[],
): Map<string, CommentBlockPlacement> {
  const byId = new Map(
    threads
      .filter((thread) => !thread.property)
      .map((thread) => [thread.threadId, thread]),
  );
  const placements = new Map<string, CommentBlockPlacement>();
  // Highlights share blocks, and a block's path walks its siblings.
  const paths = new Map<Element, string | null>();
  for (const highlight of container.querySelectorAll(
    "[data-comment-threads], [data-comment-thread], [data-comment-block-threads], [data-clip-comment-threads]",
  )) {
    const threadIds =
      highlight.getAttribute("data-comment-threads") ??
      highlight.getAttribute("data-comment-thread") ??
      highlight.getAttribute("data-comment-block-threads") ??
      highlight.getAttribute("data-clip-comment-threads") ??
      "";
    for (const threadId of threadIds.split(" ")) {
      const thread = byId.get(threadId);
      if (!thread || placements.has(thread.threadId)) continue;
      if (inHiddenBlockFieldPanel(highlight)) continue;
      const found = commentBlock(highlight);
      if (!found) continue;
      let block = paths.get(found.block);
      if (block === undefined) {
        block = blockPath(found);
        paths.set(found.block, block);
      }
      if (block === null) continue;
      placements.set(thread.threadId, {
        key: commentStackKey(commentThreadFieldId(thread), block),
        order: placements.size,
      });
    }
  }
  return placements;
}

/** The blocks holding two or more open threads, in document order. */
export function groupCommentStacks<
  T extends Pick<CommentThread, "threadId" | "resolved" | "property">,
>(
  threads: readonly T[],
  placements: ReadonlyMap<string, CommentBlockPlacement>,
): CommentStack<T>[] {
  const groups = new Map<string, T[]>();
  for (const thread of threads) {
    if (thread.resolved || thread.property) continue;
    const placement = placements.get(thread.threadId);
    if (!placement) continue;
    const members = groups.get(placement.key) ?? [];
    members.push(thread);
    groups.set(placement.key, members);
  }
  const order = (thread: T) => placements.get(thread.threadId)?.order ?? 0;
  return [...groups]
    .filter(([, members]) => members.length >= 2)
    .map(([key, members]) => ({
      key,
      threads: members.sort((left, right) => order(left) - order(right)),
    }))
    .sort((left, right) => order(left.threads[0]) - order(right.threads[0]));
}

export type MarginCard = {
  threadIds: readonly [string, ...string[]];
  anchorTop: number;
  height: number;
  foldable: boolean;
};

export function foldsInMargin(
  thread: Pick<CommentThread, "threadId" | "resolved" | "property" | "clip">,
  placements: ReadonlyMap<string, CommentBlockPlacement>,
) {
  return (
    !thread.resolved &&
    !thread.property &&
    !thread.clip &&
    placements.has(thread.threadId)
  );
}

export function marginRunKeys(
  runs: readonly (readonly string[])[],
): Map<string, string> {
  const keys = new Map<string, string>();
  for (const run of runs) {
    let first: string | undefined;
    for (const threadId of run) {
      first ??= threadId;
      keys.set(threadId, first);
    }
  }
  return keys;
}

export function foldMarginCards(
  cards: readonly MarginCard[],
  previous: ReadonlyMap<string, string>,
  {
    foldedHeight,
    hysteresis,
    gap = 12,
  }: {
    foldedHeight: number;
    hysteresis: number;
    gap?: number;
  },
): string[][] {
  const runs: string[][] = [];
  let run: {
    threadIds: string[];
    top: number;
    cards: number;
    foldable: boolean;
  } | null = null;
  let bottom = -Infinity;
  for (const card of cards) {
    const [first] = card.threadIds;
    const top = Math.max(card.anchorTop, bottom + gap);
    const last = run?.threadIds[run.threadIds.length - 1];
    const before = last === undefined ? undefined : previous.get(last);
    const limit =
      before !== undefined && previous.get(first) === before
        ? foldedHeight - hysteresis
        : foldedHeight;
    if (run?.foldable && card.foldable && top - card.anchorTop > limit) {
      run.threadIds.push(...card.threadIds);
      run.cards += 1;
      bottom = run.top + foldedHeight;
      continue;
    }
    if (run && run.cards > 1) runs.push(run.threadIds);
    run = {
      threadIds: [...card.threadIds],
      top,
      cards: 1,
      foldable: card.foldable,
    };
    bottom = top + card.height;
  }
  if (run && run.cards > 1) runs.push(run.threadIds);
  return runs;
}

export function joinCommentStacks<
  T extends Pick<CommentThread, "threadId" | "resolved" | "property" | "clip">,
>(
  stacks: readonly CommentStack<T>[],
  threads: readonly T[],
  runs: readonly (readonly string[])[],
  placements: ReadonlyMap<string, CommentBlockPlacement>,
): CommentStack<T>[] {
  if (runs.length === 0) return [...stacks];
  const open = new Map(
    threads
      .filter((thread) => foldsInMargin(thread, placements))
      .map((thread) => [thread.threadId, thread]),
  );
  const stackOf = new Map<string, CommentStack<T>>();
  for (const stack of stacks)
    for (const member of stack.threads) stackOf.set(member.threadId, stack);
  const order = (thread: T | undefined) =>
    (thread && placements.get(thread.threadId)?.order) ?? 0;
  type Run = {
    leader: T | undefined;
    members: T[];
    held: Set<CommentStack<T>>;
  };
  const joined: Run[] = [];
  const runOf = new Map<string, Run>();
  for (const threadIds of runs) {
    const members: T[] = [];
    const held = new Set<CommentStack<T>>();
    let into: Run | undefined;
    for (const threadId of threadIds) {
      const stack = stackOf.get(threadId);
      if (stack) held.add(stack);
      for (const member of stack ? stack.threads : [open.get(threadId)]) {
        if (!member || members.includes(member)) continue;
        const claimed = runOf.get(member.threadId);
        if (claimed) into ??= claimed;
        else members.push(member);
      }
    }
    const run = into ?? { leader: undefined, members: [], held: new Set() };
    if (!into) joined.push(run);
    for (const member of members) {
      run.leader ??= member;
      run.members.push(member);
      runOf.set(member.threadId, run);
    }
    for (const stack of held) run.held.add(stack);
  }
  const result: CommentStack<T>[] = [];
  const taken = new Set<CommentStack<T>>();
  for (const { leader, members, held } of joined) {
    const block = [...held].find(
      (stack) => stack.threads.length === members.length,
    );
    if (held.size === 1 && block) {
      result.push(block);
      taken.add(block);
      continue;
    }
    if (!leader || members.length < 2) continue;
    for (const stack of held) taken.add(stack);
    result.push({
      key: leader.threadId,
      threads: [...members].sort((left, right) => order(left) - order(right)),
    });
  }
  for (const stack of stacks) if (!taken.has(stack)) result.push(stack);
  return result.sort(
    (left, right) => order(left.threads[0]) - order(right.threads[0]),
  );
}

export function commentStackInBlock<T extends Pick<CommentThread, "threadId">>(
  stacks: readonly CommentStack<T>[],
  placements: ReadonlyMap<string, CommentBlockPlacement>,
  blockKey: string,
): CommentStack<T> | undefined {
  return stacks.find((stack) =>
    stack.threads.some(
      (member) => placements.get(member.threadId)?.key === blockKey,
    ),
  );
}

export function threadAfter(
  order: readonly string[],
  leaving: string,
  remains: (threadId: string) => boolean,
): string | null {
  const index = order.indexOf(leaving);
  if (index < 0) return null;
  return (
    order.slice(index + 1).find(remains) ??
    order.slice(0, index).reverse().find(remains) ??
    null
  );
}

function latestCommentTime(thread: Pick<CommentThread, "comments">) {
  let latest = -Infinity;
  for (const comment of thread.comments) {
    const time = Date.parse(comment.created_at);
    if (time > latest) latest = time;
  }
  return latest;
}

export function commentThreadReplyCount(thread: CommentThread) {
  return thread.clip?.replyCount ?? thread.comments.length - 1;
}

/**
 * The thread a folded stack shows: the one last touched, else the one with
 * the newest comment. Ties go to the first in document order.
 */
export function commentStackFront<
  T extends Pick<CommentThread, "threadId" | "comments">,
>(threads: readonly T[], touches: ReadonlyMap<string, number>): T {
  let front = threads[0];
  let frontTouch = touches.get(front.threadId) ?? -Infinity;
  let frontTime = latestCommentTime(front);
  for (const thread of threads.slice(1)) {
    const touch = touches.get(thread.threadId) ?? -Infinity;
    const time = latestCommentTime(thread);
    if (touch > frontTouch || (touch === frontTouch && time > frontTime)) {
      front = thread;
      frontTouch = touch;
      frontTime = time;
    }
  }
  return front;
}
