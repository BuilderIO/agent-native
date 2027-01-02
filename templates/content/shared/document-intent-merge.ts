import DiffMatchPatch, {
  DIFF_DELETE,
  DIFF_EQUAL,
  DIFF_INSERT,
} from "diff-match-patch";

import {
  compareDocumentBodyIntents,
  type CommittedDocumentBodyIntent,
  type DocumentBodyIntent,
} from "./document-intent-order.js";
import { docToNfm, nfmToDoc, type PMNode } from "./nfm.js";

export interface PriorDocumentBodyIntent extends CommittedDocumentBodyIntent {
  affectedBlockIndexes: number[];
  canonicalChanged: boolean;
}

export type DocumentIntentMerge =
  | {
      status: "resolved";
      content: string;
      changedBlockIndexes: number[];
      displaced: boolean;
    }
  | { status: "preservation-required"; reason: "provenance" | "structure" };

function stableBlock(block: PMNode): string {
  return JSON.stringify(block);
}

// How many copies of each block there are, so a repeated paragraph doesn't
// stand in for another copy of it.
function blockCopies(blocks: readonly PMNode[]): Map<string, number> {
  const copies = new Map<string, number>();
  for (const block of blocks) {
    const key = stableBlock(block);
    copies.set(key, (copies.get(key) ?? 0) + 1);
  }
  return copies;
}

// Whether a block with text appears more than once. Empty paragraphs don't
// count: they're blank lines.
function repeatsParagraph(content: string): boolean {
  const blocks = (parseStableBlocks(content) ?? []).filter(
    (block) => block.type !== "paragraph" || Boolean(block.content?.length),
  );
  return blockCopies(blocks).size < blocks.length;
}

function parseStableBlocks(content: string): PMNode[] | null {
  try {
    const parsed = nfmToDoc(content);
    return docToNfm(parsed) === content ? parsed.content : null;
  } catch {
    // coercion-ok: null is a typed preservation-required parse result, never a successful merge.
    return null;
  }
}

function parsedForm(content: string): string | null {
  try {
    return docToNfm(nfmToDoc(content));
  } catch {
    // coercion-ok: null is a typed preservation-required parse result, never a successful merge.
    return null;
  }
}

function blockCounts(blocks: readonly string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const block of blocks) {
    counts.set(block, (counts.get(block) ?? 0) + 1);
  }
  return counts;
}

function hasAmbiguousIdentity(
  base: readonly string[],
  candidate: readonly string[],
  current: readonly string[],
  changed: readonly number[],
): boolean {
  // Counted once: a long page can have tens of thousands of changed blocks.
  const counts = [base, candidate, current].map(blockCounts);
  const changedIndexes = new Set(changed);
  return base.some(
    (block, index) =>
      changedIndexes.has(index) &&
      counts.some((count) => (count.get(block) ?? 0) > 1),
  );
}

type TextHunk = { from: number; to: number; insert: string };

function textHunks(before: string, after: string): TextHunk[] {
  const differ = new DiffMatchPatch();
  const diffs = differ.diff_main(before, after, true);
  differ.diff_cleanupSemantic(diffs);
  const hunks: TextHunk[] = [];
  let offset = 0;
  let pending: TextHunk | null = null;
  const flush = () => {
    if (pending && (pending.from !== pending.to || pending.insert.length > 0)) {
      hunks.push(pending);
    }
    pending = null;
  };
  for (const [kind, text] of diffs) {
    if (kind === DIFF_EQUAL) {
      flush();
      offset += text.length;
      continue;
    }
    if (!text) continue;
    pending ??= { from: offset, to: offset, insert: "" };
    if (kind === DIFF_DELETE) {
      pending.to += text.length;
      offset += text.length;
    } else if (kind === DIFF_INSERT) {
      pending.insert += text;
    }
  }
  flush();
  const grouped: TextHunk[] = [];
  for (const hunk of hunks) {
    const previous = grouped[grouped.length - 1];
    if (
      previous &&
      /^[\p{L}\p{N}_]+$/u.test(before.slice(previous.from, hunk.to))
    ) {
      previous.insert += before.slice(previous.to, hunk.from) + hunk.insert;
      previous.to = hunk.to;
    } else {
      grouped.push({ ...hunk });
    }
  }
  return grouped;
}

const EMPTY_BLOCK = "<empty-block/>";

// Typing into an empty paragraph replaces its marker, so empty paragraphs
// compare as empty lines. Null when the blocks don't serialize on their own.
function comparableText(content: string, blocks: PMNode[]): string | null {
  const serialized = blocks.map((block) =>
    docToNfm({ type: "doc", content: [block] }),
  );
  if (serialized.join("\n") !== content) return null;
  return blocks
    .map((block, index) =>
      block.type === "paragraph" &&
      !block.content?.length &&
      serialized[index] === EMPTY_BLOCK
        ? ""
        : serialized[index],
    )
    .join("\n");
}

// A diff can place a change anywhere along repeated text, so the range covers
// every position the hunk could slide to. `lastFrom` is its latest start.
function slidRange(
  text: string,
  hunk: TextHunk,
): { from: number; to: number; lastFrom: number } {
  const last = (value: string, fallback: string) =>
    value ? value[value.length - 1] : fallback;
  let removed = text.slice(hunk.from, hunk.to);
  let added = hunk.insert;
  let from = hunk.from;
  while (from > 0) {
    const char = text[from - 1];
    if (last(removed, char) !== last(added, char)) break;
    if (removed) removed = char + removed.slice(0, -1);
    if (added) added = char + added.slice(0, -1);
    from -= 1;
  }
  removed = text.slice(hunk.from, hunk.to);
  added = hunk.insert;
  let to = hunk.to;
  while (to < text.length) {
    const char = text[to];
    if ((removed[0] ?? char) !== (added[0] ?? char)) break;
    if (removed) removed = removed.slice(1) + char;
    if (added) added = added.slice(1) + char;
    to += 1;
  }
  return { from, to, lastFrom: hunk.from + to - hunk.to };
}

// Collaboration delivers each editor's changes to the others, so a body
// authored against an older revision can already hold every change another
// body made since then. The holder is then the merge, with nothing lost. Its
// edits must stay clear of the other body's changes, except for typing into
// or right after text the other body added without replacing anything.
function holdsChanges(base: string, holder: string, other: string): boolean {
  const changes = textHunks(other, base).map((hunk) => ({
    ...slidRange(other, hunk),
    added: !hunk.insert,
  }));
  return textHunks(other, holder).every((hunk) => {
    const edit = slidRange(other, hunk);
    const typed = hunk.from === hunk.to;
    return changes.every(
      (change) =>
        edit.to < change.from ||
        edit.from > change.to ||
        (typed && change.added && edit.from > change.lastFrom),
    );
  });
}

/**
 * Whether `holder` holds every change `other` made to `base`, with any edits
 * of its own clear of them. False when a body cannot be compared as text.
 */
export function bodyHoldsChanges(
  base: string,
  holder: string,
  other: string,
): boolean {
  // Only the holder comes from an editor. The base and the other body can be
  // stored Markdown, such as an agent's blank-line paragraphs, so they compare
  // in the form an editor holds them, as in the merge.
  const [baseText, holderText, otherText] = [
    parsedForm(base),
    holder,
    parsedForm(other),
  ].map((content) => {
    if (content === null) return null;
    const blocks = parseStableBlocks(content);
    return blocks ? comparableText(content, blocks) : null;
  });
  return (
    baseText !== null &&
    holderText !== null &&
    otherText !== null &&
    holdsChanges(baseText, holderText, otherText)
  );
}

function textHunksOverlap(left: TextHunk, right: TextHunk): boolean {
  if (left.from === left.to && right.from === right.to)
    return left.from === right.from;
  if (left.from === left.to)
    return right.from < left.from && left.from < right.to;
  if (right.from === right.to)
    return left.from < right.from && right.from < left.to;
  return left.from < right.to && right.from < left.to;
}

// Collaboration delivers a peer's typing as it happens, so a body can hold the
// start of an insertion the other body finished. That is one insertion, not
// two competing ones; returns the hunk that holds all of it.
function heldInsertion(left: TextHunk, right: TextHunk): TextHunk | null {
  if (left.from !== left.to || right.from !== right.to) return null;
  if (left.from !== right.from) return null;
  if (left.insert.startsWith(right.insert)) return left;
  if (right.insert.startsWith(left.insert)) return right;
  return null;
}

/**
 * Whether `body` is `earlier` with only text added to it, none of it typed
 * onto the front of a word. Then its editor showed all of `earlier`.
 */
export function addsOnlyTo(earlier: string, body: string): boolean {
  return textHunks(earlier, body).every(
    (hunk) =>
      hunk.from === hunk.to &&
      !(
        /[\p{L}\p{N}\p{M}_]$/u.test(hunk.insert) &&
        /^[\p{L}\p{N}_]/u.test(earlier.slice(hunk.to))
      ),
  );
}

/** The change from `before` to `after`, one piece at a time, last piece first. */
export function changeSteps(before: string, after: string): string[] {
  let step = before;
  return textHunks(before, after)
    .reverse()
    .map((hunk) => {
      step = `${step.slice(0, hunk.from)}${hunk.insert}${step.slice(hunk.to)}`;
      return step;
    });
}

/** The pieces of text the change from `before` to `after` put in. */
function addedTexts(before: string, after: string): string[] {
  return textHunks(before, after)
    .map((hunk) => hunk.insert.trim())
    .filter(Boolean);
}

function occurrences(body: string, text: string): number {
  return body.split(text).length - 1;
}

/** Whether `body` shows text the change from `before` to `after` put in. */
export function showsAddedText(
  body: string,
  before: string,
  after: string,
  which: "any" | "all",
): boolean {
  const added = addedTexts(before, after);
  const shows = (text: string) =>
    occurrences(body, text) > occurrences(before, text);
  return which === "any"
    ? added.some(shows)
    : added.length > 0 && added.every(shows);
}

const WORDS =
  /\s|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[^\s\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+/gu;

/**
 * The hunks between two texts in whole words, changes with only spaces between
 * them as one. Null when there are more different words than can be told apart.
 */
function wordHunks(before: string, after: string): TextHunk[] | null {
  const words = [""];
  const codes = new Map<string, number>();
  const encode = (text: string) =>
    (text.match(WORDS) ?? [])
      .map((word) => {
        const code = codes.get(word) ?? words.length;
        if (code === words.length) {
          codes.set(word, code);
          words.push(word);
        }
        return String.fromCharCode(code);
      })
      .join("");
  const from = encode(before);
  const to = encode(after);
  // Codes past this are surrogates.
  if (words.length > 0xd800) return null;
  const differ = new DiffMatchPatch();
  const diffs = differ.diff_main(from, to, false);
  const hunks: TextHunk[] = [];
  let hunk: TextHunk | null = null;
  let offset = 0;
  for (const [kind, coded] of diffs) {
    const text = Array.from(
      coded,
      (code) => words[code.charCodeAt(0)] ?? "",
    ).join("");
    if (kind === DIFF_EQUAL) {
      offset += text.length;
      continue;
    }
    if (hunk && /^ *$/.test(before.slice(hunk.to, offset))) {
      const between = before.slice(hunk.to, offset);
      hunk.to = offset;
      hunk.insert += between;
    } else {
      hunk = { from: offset, to: offset, insert: "" };
      hunks.push(hunk);
    }
    if (kind === DIFF_INSERT) hunk.insert += text;
    else {
      offset += text.length;
      hunk.to = offset;
    }
  }
  return hunks;
}

type TextRange = { from: number; to: number };

function wholeLines(text: string, range: TextRange): TextRange {
  const end = text.indexOf("\n", range.to);
  return {
    from: range.from > 0 ? text.lastIndexOf("\n", range.from - 1) + 1 : 0,
    to: end < 0 ? text.length : end,
  };
}

type Shown = "all" | "some" | "none";

/** The words of `text`, each by itself. */
const wordsOf = (text: string) => text.split(/\s+/).filter(Boolean);

function countIn(text: string): (word: string) => number {
  const counts = new Map<string, number>();
  for (const word of wordsOf(text))
    counts.set(word, (counts.get(word) ?? 0) + 1);
  return (word) => counts.get(word) ?? 0;
}

/**
 * What an editor did to `live`, once the same as `base`, that `saved` doesn't
 * have: whether it deleted words both of them hold, and whether it typed any
 * that neither holds. It goes by how often each word is there, so a text that
 * only stands in another place is no change.
 */
export function unsavedWordChanges(
  live: string,
  base: string,
  saved: string,
): { deleted: boolean; typed: boolean } {
  const inLive = countIn(live);
  const inBase = countIn(base);
  const inSaved = countIn(saved);
  return {
    deleted: wordsOf(base).some(
      (word) => Math.min(inBase(word), inSaved(word)) > inLive(word),
    ),
    typed: wordsOf(live).some(
      (word) => inLive(word) > Math.max(inBase(word), inSaved(word)),
    ),
  };
}

/**
 * Whether every line of `before` still stands in `body`, in the same order and
 * each as one unbroken run of whole words in one line.
 */
export function holdsLinesWhole(body: string, before: string): boolean {
  const lines = body.split("\n").map(wordsOf);
  let line = 0;
  let from = 0;
  return before.split("\n").every((text) => {
    const run = wordsOf(text);
    if (run.length === 0) return true;
    for (; line < lines.length; line += 1, from = 0) {
      const words = lines[line] ?? [];
      for (let at = from; at + run.length <= words.length; at += 1) {
        if (run.every((word, index) => words[at + index] === word)) {
          from = at + run.length;
          return true;
        }
      }
    }
    return false;
  });
}

/**
 * `saved` with what an editor typed in `live`, but not with what it deleted
 * there from `base`. Null where that has no certain place.
 */
export function savedWithTyping(
  live: string,
  base: string,
  saved: string,
): string | null {
  const hunks = wordHunks(base, live);
  if (!hunks) return null;
  let kept = "";
  let at = 0;
  for (const hunk of hunks) {
    const deleted = base.slice(hunk.from, hunk.to);
    if (/\S$/.test(hunk.insert) && /^\S/.test(deleted)) return null;
    kept += base.slice(at, hunk.from) + hunk.insert + deleted;
    at = hunk.to;
  }
  kept += base.slice(at);
  const merged =
    base === saved
      ? { content: kept, setAside: false, clashes: false }
      : mergeByWord(base, kept, saved);
  if (!merged || merged.setAside || merged.clashes) return null;
  const { content } = merged;
  const inContent = countIn(content);
  const inBase = countIn(base);
  const inLive = countIn(live);
  const inSaved = countIn(saved);
  // Text it moved would stand twice, where it was and where it is.
  const typed = (word: string) => Math.max(0, inLive(word) - inBase(word));
  return wordsOf(content).every(
    (word) => inContent(word) <= inSaved(word) + typed(word),
  ) &&
    wordsOf(saved).every((word) => inContent(word) >= inSaved(word)) &&
    wordsOf(live).every(
      (word) =>
        inLive(word) <= Math.max(inBase(word), inSaved(word)) ||
        inContent(word) >= inLive(word),
    )
    ? content
    : null;
}

/** `word` without the punctuation around it. */
const bareWord = (word: string) =>
  word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "") || word;

function shareWord(some: string[], others: string[]): boolean {
  const known = new Set(others.map(bareWord));
  return some.some((word) => known.has(bareWord(word)));
}

/** The whole lines `hunk` changes in `text`, once with it and once without. */
function linesWith(text: string, hunk: TextHunk) {
  const lines = wholeLines(text, hunk);
  const without = text.slice(lines.from, lines.to).split("\n");
  const put =
    text.slice(lines.from, hunk.from) +
    hunk.insert +
    text.slice(hunk.to, lines.to);
  const left = blockCounts(without);
  return put.split("\n").filter((line) => {
    const known = left.get(line) ?? 0;
    if (known > 0) left.set(line, known - 1);
    return known === 0 && line.trim() !== "";
  });
}

/**
 * Whether `run`, put into the line at `hunk`, stands at that spot after the
 * change `there`. The same words further along the line, in a line of their own
 * or twice at the spot can be someone's own, so those are "some".
 */
function runInPlace(
  before: string,
  hunk: TextHunk,
  there: TextHunk,
  run: string[],
): Shown {
  const line = wholeLines(before, hunk);
  const from = Math.min(there.from, hunk.from);
  const to = Math.max(there.to, hunk.to);
  const texts = there.insert.split("\n");
  const besideLeft =
    from >= line.from && before.slice(line.from, from).trim() !== "";
  const besideRight = to <= line.to && before.slice(to, line.to).trim() !== "";
  const places = besideLeft || besideRight ? new Set<number>() : texts.keys();
  if (places instanceof Set) {
    if (besideLeft) places.add(0);
    if (besideRight) places.add(texts.length - 1);
  }
  // The words it stood beside went, so its place can't be told any more.
  const alone =
    !besideLeft &&
    !besideRight &&
    (
      before.slice(line.from, hunk.from) + before.slice(hunk.to, line.to)
    ).trim();
  let shown: Shown = "none";
  for (const index of places) {
    const words = wordsOf(texts[index] ?? "");
    if (!shareWord(run, words)) continue;
    const at = words.flatMap((_, start) =>
      run.every((word, offset) => words[start + offset] === word)
        ? [start]
        : [],
    );
    const beside =
      (besideLeft &&
        index === 0 &&
        at[0] === 0 &&
        !before.slice(there.from, hunk.from).trim()) ||
      (besideRight &&
        index === texts.length - 1 &&
        at[0] === words.length - run.length &&
        !before.slice(hunk.to, there.to).trim());
    if (at.length === 1 && !alone && (beside || words.length === run.length))
      return "all";
    shown = "some";
  }
  return shown;
}

/**
 * What `body` shows of each piece of the change from `before` to `after`:
 * "all" when the words it added stand where it put them and those it took out
 * are gone from there, "some" when that can't be told or only some stand there,
 * else "none". The same words anywhere else don't count: they are someone's own.
 */
export function shownPieces(
  body: string,
  before: string,
  after: string,
): Shown[] {
  const toBody = wordHunks(before, body) ?? textHunks(before, body);
  return (wordHunks(before, after) ?? textHunks(before, after)).map((hunk) => {
    let { from, to } = hunk;
    while (before[from - 1] === " ") from -= 1;
    while (before[to] === " ") to += 1;
    const there = toBody.filter((own) => own.from <= to && own.to >= from);
    if (
      there.some(
        (own) =>
          own.from === hunk.from &&
          own.to === hunk.to &&
          own.insert === hunk.insert,
      )
    )
      return "all";
    let kept = "";
    let at = hunk.from;
    for (const own of there) {
      kept += before.slice(at, Math.max(at, Math.min(own.from, hunk.to)));
      at = Math.max(at, own.to);
    }
    kept += before.slice(at, Math.max(at, hunk.to));
    const run = wordsOf(hunk.insert);
    // Words it took out can stand there again, written by someone else.
    const removed = wordsOf(before.slice(hunk.from, hunk.to)).filter(
      (word) => !run.includes(word),
    );
    const keepsRemoved =
      kept.trim() !== "" ||
      shareWord(
        removed,
        there.flatMap((own) => wordsOf(own.insert)),
      );
    if (run.length === 0)
      return !keepsRemoved && before.slice(hunk.from, hunk.to).trim()
        ? "all"
        : "none";
    let added: Shown = "none";
    if (hunk.insert.includes("\n")) {
      const wanted = linesWith(before, hunk);
      const shown = there.flatMap((own) => linesWith(before, own));
      const counts = blockCounts(shown);
      if (
        wanted.length > 0 &&
        [...blockCounts(wanted)].every(
          ([line, count]) => (counts.get(line) ?? 0) === count,
        )
      )
        added = "all";
      else if (shareWord(run, shown.flatMap(wordsOf))) added = "some";
    } else {
      for (const own of there) {
        const shown = runInPlace(before, hunk, own, run);
        if (shown === "all" || added === "none") added = shown;
      }
    }
    return added === "all" && keepsRemoved ? "some" : added;
  });
}

function wordCounts(body: string): Map<string, number> {
  return blockCounts(wordsOf(body));
}

/**
 * Whether `merged`, which is `page` with the change from `before` to `after`,
 * misses a word that change added, or still has one it took out.
 */
export function leavesOut(
  merged: string,
  page: string,
  before: string,
  after: string,
): boolean {
  const [now, had, was, wanted] = [merged, page, before, after].map(wordCounts);
  const of = (counts: Map<string, number> | undefined, word: string) =>
    counts?.get(word) ?? 0;
  return [...new Set([...wordsOf(before), ...wordsOf(after)])].some((word) => {
    const change = of(wanted, word) - of(was, word);
    if (change > 0) return of(now, word) < of(had, word) + change;
    // The page can have taken some of them out itself.
    return (
      change < 0 &&
      of(now, word) > Math.max(of(had, word) + change, of(wanted, word))
    );
  });
}

/**
 * Which pieces of the change from `before` to `after` a saved `body` lacks.
 * One whose words can't be told from someone else's beside them is there when
 * the body has as many of them as the change made.
 */
export function lacksPieces(
  body: string,
  before: string,
  after: string,
): boolean[] {
  const shown = shownPieces(body, before, after);
  return (wordHunks(before, after) ?? textHunks(before, after)).map(
    (hunk, index) =>
      shown[index] === "some"
        ? leavesOut(
            body,
            before,
            before,
            before.slice(0, hunk.from) + hunk.insert + before.slice(hunk.to),
          )
        : shown[index] === "none",
  );
}

/**
 * Whether `kept` has something of the change from `before` to `after` that
 * `page` lacks. Someone else's words can stand between its words there, or
 * right against them, so any word it has more of counts.
 */
export function keepsMoreOf(
  kept: string,
  page: string,
  before: string,
  after: string,
): boolean {
  const there = shownPieces(kept, before, after);
  const shown = shownPieces(page, before, after);
  return (wordHunks(before, after) ?? textHunks(before, after)).some(
    (hunk, index) =>
      shown[index] !== "all" &&
      (there[index] === "all" ||
        wordsOf(hunk.insert).some((word) => {
          const count = kept.split(word).length;
          return (
            count > page.split(word).length && count > before.split(word).length
          );
        })),
  );
}

/**
 * Whether `body` has the whole change from `before` to `after`, whatever else
 * was written since, right beside it or in the lines around it too.
 */
export function hasWholeChange(
  body: string,
  before: string,
  after: string,
): boolean {
  if (bodyHoldsChanges(before, body, after)) return true;
  // A word typed further and a neighbouring line rewritten read as one change
  // of the whole text, but not line by line.
  const was = before.split("\n");
  const wanted = after.split("\n");
  const now = body.split("\n");
  return (
    was.length === wanted.length &&
    was.length === now.length &&
    was.every((line, index) => {
      const next = wanted[index] ?? "";
      return next === line || bodyHoldsChanges(line, now[index] ?? "", next);
    })
  );
}

/** The lines of `next` in the place `range` has in the text `hunks` change. */
function linesInPlace(
  hunks: readonly TextHunk[],
  next: string,
  range: TextRange,
): TextRange {
  let from = range.from;
  let to = range.to;
  for (const hunk of hunks) {
    const grown = hunk.insert.length - (hunk.to - hunk.from);
    if (hunk.to < range.from) from += grown;
    else if (hunk.from < range.from) from += hunk.from - range.from;
    if (hunk.to <= range.to) to += grown;
    else if (hunk.from < range.to)
      to += hunk.from + hunk.insert.length - range.to;
  }
  return wholeLines(next, { from, to: Math.max(from, to) });
}

/**
 * Whether `body` holds what an editor saved over `before` as `after`: every
 * word it added is in the lines it changed, and none it took out is. An
 * editor's typing reaches the live copy by itself, and the words around it move
 * on there, so it need not stand at the same spot as an outside change must.
 */
export function holdsSave(
  body: string,
  before: string,
  after: string,
): boolean {
  const toBody = wordHunks(after, body) ?? textHunks(after, body);
  const hunks = wordHunks(before, after) ?? textHunks(before, after);
  let shift = 0;
  return (
    hunks.length > 0 &&
    hunks.every((hunk) => {
      const now = {
        from: hunk.from + shift,
        to: hunk.from + shift + hunk.insert.length,
      };
      shift += hunk.insert.length - (hunk.to - hunk.from);
      const oldLines = wholeLines(before, hunk);
      const newLines = wholeLines(after, now);
      const bodyLines = linesInPlace(toBody, body, newLines);
      const was = wordCounts(before.slice(oldLines.from, oldLines.to));
      const wanted = wordCounts(after.slice(newLines.from, newLines.to));
      const shown = wordCounts(body.slice(bodyLines.from, bodyLines.to));
      const changed = [...new Set([...was.keys(), ...wanted.keys()])].filter(
        (word) => was.get(word) !== wanted.get(word),
      );
      return (
        changed.length > 0 &&
        changed.every((word) => {
          const want = wanted.get(word) ?? 0;
          const have = shown.get(word) ?? 0;
          return want > (was.get(word) ?? 0) ? have >= want : have <= want;
        })
      );
    })
  );
}

/** What `body` shows of the whole change from `before` to `after`. */
export function shownOfChange(
  body: string,
  before: string,
  after: string,
): Shown {
  const pieces = shownPieces(body, before, after);
  if (pieces.length > 0 && pieces.every((piece) => piece === "all"))
    return "all";
  return pieces.includes("some") ? "some" : "none";
}

/**
 * Whether each paragraph the change from `before` to `after` touched can be
 * told apart in `body`. A line that repeats can't once some copies went or
 * came, and a new line needs a neighbour that can.
 */
export function changeHasOnePlace(
  body: string,
  before: string,
  after: string,
): boolean {
  const blocksOf = (content: string) => {
    const form = parsedForm(content);
    return form === null ? null : parseStableBlocks(form)?.map(stableBlock);
  };
  const page = blocksOf(body);
  const old = blocksOf(before);
  const next = blocksOf(after);
  if (!page || !old || !next) return false;
  const onPage = blockCounts(page);
  const inOld = blockCounts(old);
  const inNext = blockCounts(next);
  const tellsApart = (block: string) => {
    const copies = onPage.get(block) ?? 0;
    return copies <= 1 || copies === inOld.get(block);
  };
  const changed = (block: string) => inOld.get(block) !== inNext.get(block);
  const touched = old.filter(changed);
  if (touched.length) return touched.every(tellsApart);
  // A run of new lines, from the start or a kept line to a kept line or the end.
  let clear = true;
  let ambiguousStart = false;
  for (const [index, block] of next.entries()) {
    if (changed(block)) {
      if (index === next.length - 1) ambiguousStart = false;
      continue;
    }
    const newBefore = index > 0 && changed(next[index - 1] ?? "");
    if (newBefore && ambiguousStart && !tellsApart(block)) clear = false;
    ambiguousStart = !tellsApart(block);
  }
  return clear;
}

/**
 * `body` with the change from `before` to `after` taken back out. Text around
 * it can have changed since, so these are attempts, by the change's own words
 * and by where it was: the caller has to know the result it looks for, such as
 * by its hash.
 */
export function withoutChange(
  body: string,
  before: string,
  after: string,
): string[] {
  const attempts: string[] = [];
  let exact = body;
  let end = body.length;
  const found = textHunks(after, before)
    .reverse()
    .every((hunk) => {
      const added = after.slice(hunk.from, hunk.to);
      const at = added ? exact.lastIndexOf(added, end - added.length) : -1;
      if (at < 0 || at + added.length > end) return false;
      exact = exact.slice(0, at) + hunk.insert + exact.slice(at + added.length);
      end = at;
      return true;
    });
  if (found) attempts.push(exact);
  const differ = new DiffMatchPatch();
  const [text, applied] = differ.patch_apply(
    differ.patch_make(after, before),
    body,
  );
  if (applied.every(Boolean)) attempts.push(text);
  return attempts;
}

function blockSpans(
  content: string,
): Array<{ block: PMNode; from: number; to: number }> | null {
  const blocks = parseStableBlocks(content);
  if (!blocks) return null;
  const serialized = blocks.map((block) =>
    docToNfm({ type: "doc", content: [block] }),
  );
  if (serialized.join("\n") !== content) return null;
  let offset = 0;
  return blocks.map((block, index) => {
    const from = offset;
    offset += serialized[index].length + 1;
    return { block, from, to: from + serialized[index].length };
  });
}

/**
 * Their text, then the paragraphs of mine that neither theirs nor the base
 * holds. When mine can't be read as paragraphs, or neither theirs nor the base
 * can, all of mine goes after theirs, so typing is never dropped.
 */
function appendChangedBlocks(
  baseText: string | null,
  mineText: string,
  theirText: string,
  theirs: string,
): { content: string; moved: boolean } {
  const theirBlocks = parseStableBlocks(theirText);
  const mineBlocks = parseStableBlocks(mineText);
  const baseBlocks = baseText === null ? null : parseStableBlocks(baseText);
  if (!mineBlocks || (!theirBlocks && !baseBlocks)) {
    return { content: `${theirs}\n${mineText}`, moved: true };
  }
  const baseCopies = blockCopies(baseBlocks ?? []);
  const theirCopies = blockCopies(theirBlocks ?? []);
  const seen = new Map<string, number>();
  const moved = mineBlocks.filter((block) => {
    const key = stableBlock(block);
    const copy = (seen.get(key) ?? 0) + 1;
    seen.set(key, copy);
    return copy > Math.max(baseCopies.get(key) ?? 0, theirCopies.get(key) ?? 0);
  });
  if (!moved.length) return { content: theirs, moved: false };
  return {
    // Their text can't be rebuilt from paragraphs it doesn't have, so mine
    // follow it as written.
    content: theirBlocks
      ? docToNfm({ type: "doc", content: [...theirBlocks, ...moved] })
      : `${theirs}\n${docToNfm({ type: "doc", content: moved })}`,
    moved: true,
  };
}

/**
 * Merges a Blocks field's unsaved text with a newer version saved elsewhere,
 * both edited from `base`. Their changes always land. Mine land too, except
 * where both changed the same words: their words stay in place, and the
 * paragraphs holding mine are added at the end of the field (`moved`).
 */
export function mergeBlocksFieldEdits(
  base: string,
  mine: string,
  theirs: string,
): { content: string; moved: boolean } {
  if (mine === theirs || mine === base)
    return { content: theirs, moved: false };
  if (theirs === base) return { content: mine, moved: false };
  // Mine comes from an editor; the others can be stored Markdown, so all
  // three compare in the form an editor holds them.
  const baseText = parsedForm(base);
  const mineText = parsedForm(mine);
  const theirText = parsedForm(theirs);
  if (baseText === null || mineText === null || theirText === null) {
    return appendChangedBlocks(
      baseText,
      mineText ?? mine,
      theirText ?? theirs,
      theirs,
    );
  }
  if (mineText === theirText || mineText === baseText) {
    return { content: theirs, moved: false };
  }
  if (theirText === baseText) return { content: mine, moved: false };
  // One side can already hold the other's changes, such as a save of mine
  // that landed before its answer reached the editor. A repeated paragraph
  // can pass for a changed copy of itself there, so it takes the full merge.
  const repeats = [baseText, mineText, theirText].some(repeatsParagraph);
  if (!repeats && bodyHoldsChanges(base, mineText, theirs)) {
    return { content: mine, moved: false };
  }
  if (!repeats && bodyHoldsChanges(base, theirText, mine)) {
    return { content: theirs, moved: false };
  }

  const theirHunks = textHunks(baseText, theirText);
  const applied = new Set(theirHunks);
  const placed: TextHunk[] = [];
  const unplaced: Array<{ from: number; to: number }> = [];
  let shift = 0;
  for (const hunk of textHunks(baseText, mineText)) {
    const at = hunk.from + shift;
    shift += hunk.insert.length - (hunk.to - hunk.from);
    const overlaps = theirHunks.filter((other) =>
      textHunksOverlap(hunk, other),
    );
    const held =
      overlaps.length === 1 ? heldInsertion(hunk, overlaps[0]) : null;
    if (held) {
      if (held === hunk) {
        applied.delete(overlaps[0]);
        placed.push(hunk);
      }
    } else if (
      overlaps.length > 0 &&
      hunk.from === hunk.to &&
      overlaps.every(
        (other) => other.from === hunk.from && other.from === other.to,
      )
    ) {
      // Both typed at the same spot: keep both, theirs first, unless theirs
      // starts a new paragraph there and mine continues the one before it.
      for (const other of overlaps) applied.delete(other);
      const their = overlaps.map((other) => other.insert).join("");
      const mineFirst = their.startsWith("\n") && !hunk.insert.startsWith("\n");
      placed.push({
        from: hunk.from,
        to: hunk.to,
        insert: mineFirst ? hunk.insert + their : their + hunk.insert,
      });
    } else if (
      overlaps.length > 0 &&
      overlaps.every(
        (other) =>
          other.from === hunk.from &&
          other.to === hunk.to &&
          other.insert === hunk.insert,
      )
    ) {
      // The same change on both sides.
    } else if (overlaps.length > 0) {
      if (hunk.insert) unplaced.push({ from: at, to: at + hunk.insert.length });
    } else {
      placed.push(hunk);
    }
  }

  let merged = baseText;
  for (const hunk of [...applied, ...placed].sort(
    (left, right) => right.from - left.from || right.to - left.to,
  )) {
    merged = `${merged.slice(0, hunk.from)}${hunk.insert}${merged.slice(hunk.to)}`;
  }
  // A merge that splits markup the editor can't hold keeps their text and
  // moves every paragraph of mine that changed.
  const mergedSpans = parsedForm(merged) === merged ? blockSpans(merged) : null;
  const mineSpans = blockSpans(mineText);
  if (!mergedSpans || !mineSpans) {
    return appendChangedBlocks(baseText, mineText, theirText, theirs);
  }
  // A paragraph the merge already holds as often as mine does isn't moved.
  const held = blockCopies(mergedSpans.map((span) => span.block));
  const mineCopies = blockCopies(mineSpans.map((span) => span.block));
  const moved = mineSpans
    .filter((span) =>
      unplaced.some((range) => span.from < range.to && range.from < span.to),
    )
    .map((span) => span.block)
    .filter((block) => {
      const key = stableBlock(block);
      const copies = held.get(key) ?? 0;
      if (copies >= (mineCopies.get(key) ?? 0)) return false;
      held.set(key, copies + 1);
      return true;
    });
  if (!moved.length) return { content: merged, moved: false };
  return {
    content: docToNfm({
      type: "doc",
      content: [...mergedSpans.map((span) => span.block), ...moved],
    }),
    moved: true,
  };
}

/** Whether `merged` has a word that neither text it was made of has. */
export function makesNewWords(
  merged: string,
  mine: string,
  theirs: string,
): boolean {
  const words = new Set([
    ...(mine.match(WORDS) ?? []),
    ...(theirs.match(WORDS) ?? []),
  ]);
  return (merged.match(WORDS) ?? []).some((word) => !words.has(word));
}

/** `hunks` with replacements at most one kept word apart as one. */
function rewrites(hunks: readonly TextHunk[], before: string): TextHunk[] {
  const joined: TextHunk[] = [];
  let last: TextHunk | null = null;
  for (const hunk of hunks) {
    if (
      last &&
      last.from < last.to &&
      hunk.from < hunk.to &&
      (last.insert || hunk.insert) &&
      /^ *[^\s]* *$/.test(before.slice(last.to, hunk.from))
    ) {
      last.insert += before.slice(last.to, hunk.from) + hunk.insert;
      last.to = hunk.to;
    } else {
      last = { ...hunk };
      joined.push(last);
    }
  }
  return joined;
}

/**
 * `hunks` with whole lines typed at the start or end of a line that has text
 * apart from words typed into that line at the same spot. Their `side` says
 * where they go beside other words put there.
 */
function apartFromLines(
  hunks: readonly TextHunk[],
  base: string,
): Array<TextHunk & { side?: -1 | 1 }> {
  return hunks.flatMap((hunk) => {
    if (hunk.from !== hunk.to || !hunk.insert.includes("\n")) return [hunk];
    const line = wholeLines(base, hunk);
    const after = /\S/.test(base.slice(line.from, hunk.from));
    if (after === /\S/.test(base.slice(hunk.to, line.to))) return [hunk];
    const cut = after
      ? hunk.insert.indexOf("\n")
      : hunk.insert.lastIndexOf("\n") + 1;
    const [first, second] = [hunk.insert.slice(0, cut), hunk.insert.slice(cut)];
    return [
      { ...hunk, insert: first, ...(after ? {} : { side: -1 as const }) },
      { ...hunk, insert: second, ...(after ? { side: 1 as const } : {}) },
    ].filter((part) => part.insert !== "");
  });
}

/**
 * Whether words the change from `before` to `after` put somewhere would come
 * behind lines `body` has typed at that very spot, and so into one of them.
 */
export function putsWordsInOtherLines(
  body: string,
  before: string,
  after: string,
): boolean {
  const typed = textHunks(before, body);
  return textHunks(before, after).some(
    (hunk) =>
      hunk.from === hunk.to &&
      !hunk.insert.startsWith("\n") &&
      typed.some(
        (own) =>
          own.from === own.to &&
          own.from === hunk.from &&
          own.insert.includes("\n"),
      ),
  );
}

/**
 * `theirs` with my change to `base`, also where both changed one line: what
 * either side deleted goes, and words either side typed there stay. Where mine
 * needs words theirs changed or deleted, stood between such words, or the two
 * meet across lines, their line stays as it is and `setAside` says so;
 * `clashes` when they met within one line. Null when the result isn't a page.
 */
export function mergeByWord(
  base: string,
  mine: string,
  theirs: string,
): { content: string; setAside: boolean; clashes: boolean } | null {
  const baseText = parsedForm(base);
  const mineText = parsedForm(mine);
  const theirText = parsedForm(theirs);
  if (baseText === null || mineText === null || theirText === null) return null;
  const theirWords = wordHunks(baseText, theirText);
  const mineWords = wordHunks(baseText, mineText);
  if (!theirWords || !mineWords) return null;
  const allMine = apartFromLines(mineWords, baseText);
  const allTheirs = apartFromLines(rewrites(theirWords, baseText), baseText);
  const meet = (left: TextHunk, right: TextHunk) =>
    left.from <= right.to && right.from <= left.to;
  const crossesLines = (hunk: TextHunk) =>
    `${baseText.slice(hunk.from, hunk.to)}${hunk.insert}`.includes("\n");
  // An insertion with words of the range on both sides of it.
  const inside = (hunk: TextHunk, range: TextHunk) =>
    hunk.from === hunk.to &&
    /\S/.test(baseText.slice(range.from, hunk.from)) &&
    /\S/.test(baseText.slice(hunk.from, range.to));
  // Lines typed right before or after words of one line that I changed leave
  // those words where they were.
  type Hunk = (typeof allMine)[number];
  const typedBeside = (hunk: Hunk, their: Hunk) =>
    (their.from === their.to &&
      hunk.from < hunk.to &&
      !crossesLines(hunk) &&
      (their.from === hunk.from || their.from === hunk.to)) ||
    (hunk.side ? their.side || !crossesLines(their) : false) ||
    (their.side ? !crossesLines(hunk) : false);
  const acrossLines = (hunk: Hunk, their: Hunk) =>
    meet(hunk, their) &&
    (crossesLines(hunk) || crossesLines(their)) &&
    !typedBeside(hunk, their);
  const inOneLine = (hunk: TextHunk, their: TextHunk) =>
    inside(hunk, their) ||
    (inside(their, hunk) && hunk.insert !== "") ||
    (Math.max(hunk.from, their.from) < Math.min(hunk.to, their.to) &&
      (hunk.insert !== "" || their.insert !== ""));
  const clashing = allMine
    .filter((hunk) => allTheirs.some((their) => inOneLine(hunk, their)))
    .map((hunk) => wholeLines(baseText, hunk));
  const mineHunks = allMine.filter(
    (hunk) =>
      !clashing.some((line) => line.from <= hunk.to && hunk.from <= line.to) &&
      !allTheirs.some((their) => acrossLines(hunk, their)),
  );
  const theirHunks = allTheirs.filter(
    (their) =>
      !mineHunks.some(
        (hunk) =>
          hunk.from === their.from &&
          hunk.to === their.to &&
          hunk.insert === their.insert,
      ),
  );
  const joined = new Set([
    ...mineHunks.filter((hunk) =>
      theirHunks.some((their) => meet(hunk, their)),
    ),
    ...theirHunks.filter((their) =>
      mineHunks.some((hunk) => meet(hunk, their)),
    ),
  ]);
  let merged = "";
  let at = 0;
  let apart = false;
  const add = (text: string) => {
    if (!text) return;
    if (apart) {
      // Words that met here keep one space between them.
      const words = text.replace(/^ +/, "");
      if (!words) return;
      merged = merged.replace(/ +$/, "");
      if (merged && !merged.endsWith("\n") && /^[^\s,.;:!?)]/.test(words))
        merged += " ";
      merged += words;
    } else merged += text;
    apart = false;
  };
  for (const hunk of [...theirHunks, ...mineHunks].sort(
    (left, right) =>
      left.from - right.from ||
      left.to - right.to ||
      (left.side ?? 0) - (right.side ?? 0),
  )) {
    if (hunk.from > at) add(baseText.slice(at, hunk.from));
    apart ||= joined.has(hunk);
    if (hunk.insert) {
      add(hunk.insert);
      apart = joined.has(hunk);
    }
    at = Math.max(at, hunk.to);
  }
  add(baseText.slice(at));
  if (apart) merged = merged.replace(/ +$/, "");
  return parsedForm(merged) === merged &&
    !makesNewWords(merged, mineText, theirText)
    ? {
        content: merged,
        setAside: mineHunks.length < allMine.length,
        clashes: clashing.length > 0,
      }
    : null;
}

function plainParagraphText(block: PMNode): string | null {
  if (block.type !== "paragraph" || block.attrs) return null;
  if (!block.content?.length) return "";
  if (
    block.content.some(
      (node) => node.type !== "text" || node.marks || node.attrs,
    )
  ) {
    return null;
  }
  return block.content.map((node) => node.text ?? "").join("");
}

function mergePlainParagraph(
  base: PMNode,
  candidate: PMNode,
  current: PMNode,
  incomingWins: boolean,
  appendStaleSameWriterInsertions = false,
  keepBothInsertions = false,
): { block: PMNode; displaced: boolean } | null {
  const before = plainParagraphText(base);
  const desired = plainParagraphText(candidate);
  const existing = plainParagraphText(current);
  if (before === null || desired === null || existing === null) return null;
  const incomingHunks = textHunks(before, desired);
  const currentHunks = textHunks(before, existing);
  let displaced = false;
  const acceptedCurrent = new Set(currentHunks);
  const acceptedIncoming: TextHunk[] = [];
  for (const hunk of incomingHunks) {
    const overlaps = currentHunks.filter((other) =>
      textHunksOverlap(hunk, other),
    );
    const held =
      overlaps.length === 1 ? heldInsertion(hunk, overlaps[0]) : null;
    if (held) {
      if (held === hunk) {
        acceptedCurrent.delete(overlaps[0]);
        acceptedIncoming.push(hunk);
      }
    } else if (
      (appendStaleSameWriterInsertions || keepBothInsertions) &&
      hunk.from === hunk.to &&
      overlaps.length === 1 &&
      overlaps[0].from === overlaps[0].to &&
      hunk.from === overlaps[0].from
    ) {
      const other = overlaps[0]?.insert ?? "";
      // Keep independent words whole. A matching prefix or suffix alone
      // gives no evidence that either insertion is a replay.
      const space =
        /[\p{L}\p{N}_]$/u.test(hunk.insert) && /^[\p{L}\p{N}_]/u.test(other)
          ? " "
          : "";
      acceptedCurrent.delete(overlaps[0]);
      acceptedIncoming.push({
        ...hunk,
        insert: appendStaleSameWriterInsertions
          ? other + hunk.insert
          : hunk.insert + space + other,
      });
    } else if (!overlaps.length) {
      acceptedIncoming.push(hunk);
    } else if (incomingWins) {
      for (const other of overlaps) acceptedCurrent.delete(other);
      acceptedIncoming.push(hunk);
    } else {
      displaced = true;
    }
  }
  const all = [...acceptedCurrent, ...acceptedIncoming].sort(
    (left, right) => right.from - left.from || right.to - left.to,
  );
  let merged = before;
  for (const hunk of all) {
    merged = `${merged.slice(0, hunk.from)}${hunk.insert}${merged.slice(hunk.to)}`;
  }
  return {
    block: {
      ...base,
      content: merged ? [{ type: "text", text: merged }] : undefined,
    },
    displaced,
  };
}

/** The blocks `after` changed from `before`; none when the structure changed. */
export function changedBlocksBetween(before: string, after: string): number[] {
  if (before === after) return [];
  const base = nfmToDoc(before).content;
  const candidate = nfmToDoc(after).content;
  return base.length === candidate.length
    ? base.flatMap((block, index) =>
        stableBlock(block) !== stableBlock(candidate[index]) ? [index] : [],
      )
    : [];
}

export function mergeDocumentBodyIntents(args: {
  authoredBaseContent: string;
  authoredCandidateContent: string;
  currentContent: string;
  currentRevision: number;
  incoming: DocumentBodyIntent;
  priorIntents: PriorDocumentBodyIntent[];
  protectConcurrent?: boolean;
}): DocumentIntentMerge {
  // A teardown copy may arrive after a later edit by the same writer.
  // It is an earlier draft, even when both edits insert at the same offset.
  const generation = args.incoming.generation;
  if (
    args.protectConcurrent &&
    generation !== undefined &&
    args.priorIntents.some(
      (prior) =>
        prior.writerId === args.incoming.writerId &&
        prior.generation !== undefined &&
        prior.generation > generation,
    )
  ) {
    return {
      status: "resolved",
      content: args.currentContent,
      changedBlockIndexes: [],
      // Its words usually made it into the later save; then nothing is lost.
      displaced:
        args.currentContent !== args.authoredCandidateContent &&
        !bodyHoldsChanges(
          args.authoredBaseContent,
          args.currentContent,
          args.authoredCandidateContent,
        ),
    };
  }
  if (
    args.currentRevision === args.incoming.authoredBaseRevision &&
    args.currentContent === args.authoredBaseContent
  ) {
    return {
      status: "resolved",
      content: args.authoredCandidateContent,
      changedBlockIndexes: changedBlocksBetween(
        args.authoredBaseContent,
        args.authoredCandidateContent,
      ),
      displaced: false,
    };
  }
  // The merge keeps blocks only from the candidate and the current body, so
  // those must serialize exactly. The base just tells which blocks each side
  // changed, and an editor holds a body in the form it parses to: an agent's
  // blank-line Markdown would otherwise divert every save authored on it.
  const baseContent = parsedForm(args.authoredBaseContent);
  const base = baseContent === null ? null : parseStableBlocks(baseContent);
  const candidate = parseStableBlocks(args.authoredCandidateContent);
  const current = parseStableBlocks(args.currentContent);
  if (baseContent === null || !base || !candidate || !current) {
    // A current body stored as an agent's blank-line Markdown can't lend its
    // blocks to a merge, but when it already holds the candidate's changes,
    // such as a suggestion accepted while the editor saved the same text, it
    // stays as stored with nothing lost.
    const currentForm = current ? null : parsedForm(args.currentContent);
    if (
      base &&
      candidate &&
      currentForm !== null &&
      bodyHoldsChanges(
        args.authoredBaseContent,
        currentForm,
        args.authoredCandidateContent,
      )
    ) {
      return {
        status: "resolved",
        content: args.currentContent,
        changedBlockIndexes: [],
        displaced: false,
      };
    }
    return { status: "preservation-required", reason: "structure" };
  }
  const baseKeys = base.map(stableBlock);
  const candidateKeys = candidate.map(stableBlock);
  const currentKeys = current.map(stableBlock);
  const baseText = comparableText(baseContent, base);
  const candidateText = comparableText(
    args.authoredCandidateContent,
    candidate,
  );
  const currentText = comparableText(args.currentContent, current);
  const comparable =
    baseText !== null && candidateText !== null && currentText !== null;
  if (comparable && holdsChanges(baseText, candidateText, currentText)) {
    return {
      status: "resolved",
      content: args.authoredCandidateContent,
      changedBlockIndexes:
        candidateKeys.length === currentKeys.length
          ? candidateKeys.flatMap((block, index) =>
              block !== currentKeys[index] ? [index] : [],
            )
          : [],
      displaced: false,
    };
  }
  if (comparable && holdsChanges(baseText, currentText, candidateText)) {
    return {
      status: "resolved",
      content: args.currentContent,
      changedBlockIndexes: [],
      displaced: false,
    };
  }
  if (base.length !== candidate.length || base.length !== current.length) {
    return { status: "preservation-required", reason: "structure" };
  }
  const changed = baseKeys.flatMap((block, index) =>
    block !== candidateKeys[index] || block !== currentKeys[index]
      ? [index]
      : [],
  );
  if (hasAmbiguousIdentity(baseKeys, candidateKeys, currentKeys, changed)) {
    return { status: "preservation-required", reason: "structure" };
  }
  const committed = args.priorIntents.filter(
    (intent) =>
      intent.canonicalChanged &&
      intent.committedRevision > args.incoming.authoredBaseRevision &&
      intent.committedRevision <= args.currentRevision,
  );
  const revisions = new Set(
    committed.map((intent) => intent.committedRevision),
  );
  if (
    revisions.size !==
    args.currentRevision - args.incoming.authoredBaseRevision
  ) {
    return { status: "preservation-required", reason: "provenance" };
  }

  const merged = [...current];
  let displaced = false;
  for (const index of changed) {
    if (candidateKeys[index] === baseKeys[index]) continue;
    if (
      currentKeys[index] === baseKeys[index] ||
      currentKeys[index] === candidateKeys[index]
    ) {
      merged[index] = candidate[index];
      continue;
    }
    const touching = committed.filter((intent) =>
      intent.affectedBlockIndexes.includes(index),
    );
    if (!touching.length) {
      return { status: "preservation-required", reason: "provenance" };
    }
    // The current block holds every touching intent's change, so the
    // incoming change replaces an overlapping one only when it orders after
    // all of them; otherwise the overlap is displaced.
    const orders = touching.map((prior) =>
      compareDocumentBodyIntents(args.incoming, prior),
    );
    if (orders.includes("same")) {
      return { status: "preservation-required", reason: "provenance" };
    }
    const incomingWins = orders.every(
      (order) =>
        order === "incoming-after" ||
        (!args.protectConcurrent && order === "incoming-concurrent-wins"),
    );
    const appendStaleSameWriterInsertions = touching.every(
      (prior) =>
        prior.writerId === args.incoming.writerId &&
        args.incoming.generation !== undefined &&
        prior.generation !== undefined &&
        args.incoming.generation > prior.generation &&
        args.incoming.authoredBaseRevision < prior.committedRevision,
    );
    const paragraph = mergePlainParagraph(
      base[index],
      candidate[index],
      current[index],
      incomingWins,
      appendStaleSameWriterInsertions,
      args.protectConcurrent,
    );
    if (paragraph) {
      merged[index] = paragraph.block;
      displaced ||= paragraph.displaced;
    } else if (incomingWins) {
      merged[index] = candidate[index];
    } else {
      displaced = true;
    }
  }
  const content = docToNfm({ type: "doc", content: merged });
  const changedBlockIndexes = merged.flatMap((block, index) =>
    stableBlock(block) !== currentKeys[index] ? [index] : [],
  );
  return { status: "resolved", content, changedBlockIndexes, displaced };
}
