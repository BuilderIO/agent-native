import { initProseMirrorDoc, updateYFragment } from "@tiptap/y-tiptap";
import { and, desc, eq } from "drizzle-orm";
import * as Y from "yjs";

import { createContentEditorStructuralSchema } from "../../shared/content-editor-structural-schema.js";
import {
  changeHasOnePlace,
  changeSteps,
  holdsSave,
  keepsMoreOf,
  lacksPieces,
  leavesOut,
  makesNewWords,
  mergeBlocksFieldEdits,
  mergeByWord,
  putsWordsInOtherLines,
  shownOfChange,
  shownPieces,
} from "../../shared/document-intent-merge.js";
import {
  compareLiveBody,
  LIVE_BODY_FIELD,
  materializeLiveBody,
} from "../../shared/live-body.js";
import { mergeKeepingEditedBlocks } from "../../shared/marker-fallback-block-merge.js";
import { type getDb, schema } from "../db/index.js";
import { buildEditorBody } from "../live-copy/build-body.js";
import { writeAcceptedSuggestion } from "./accepted-suggestion-live-copy.js";
import {
  readDocumentBodyIntents,
  savesWithNotice,
  readSavedBodies,
} from "./document-body-intents.js";
import {
  documentContentHash,
  parseDocumentRevisionToken,
} from "./document-revision.js";

type ContentDb = ReturnType<typeof getDb>;

const MAX_UNSEEN_WRITES = 32;
const MAX_STEPS = 16;
const MAX_DISPLACED_TEXTS = 8;

type DeletedRanges = ReturnType<typeof Y.snapshot>["ds"]["clients"];

/** Whether `held` has every range of `from`; Yjs keeps held ones merged. */
function holdsDeletions(from: DeletedRanges, held: DeletedRanges): boolean {
  for (const [client, ranges] of from) {
    const known = (held.get(client) ?? []).values();
    let range = known.next().value;
    for (const { clock, len } of [...ranges].sort(
      (left, right) => left.clock - right.clock,
    )) {
      while (range && range.clock + range.len <= clock)
        range = known.next().value;
      if (
        !range ||
        range.clock > clock ||
        range.clock + range.len < clock + len
      )
        return false;
    }
  }
  return true;
}

/**
 * How much of what an editor's own doc held was taken out of `live` since, in
 * Yjs units: one for each character, line and text. Their number stays when
 * the text itself is gone. A map entry replaced since was never text.
 */
function takenOutSince(live: Y.Doc, held: Y.Snapshot): number {
  let units = 0;
  for (const [client, structs] of live.store.clients) {
    const end = held.sv.get(client) ?? 0;
    const known = [...(held.ds.clients.get(client) ?? [])]
      .sort((left, right) => left.clock - right.clock)
      .values();
    let range = known.next().value;
    for (const struct of structs) {
      const from = struct.id.clock;
      if (from >= end) break;
      if (!struct.deleted) continue;
      if (struct instanceof Y.Item && struct.parentSub !== null) continue;
      const to = Math.min(end, from + struct.length);
      units += to - from;
      while (range) {
        const past = range.clock + range.len;
        units -= Math.max(0, Math.min(to, past) - Math.max(from, range.clock));
        if (past > to) break;
        range = known.next().value;
      }
    }
  }
  return units;
}

/** The fewest units `text` has more than `rest`: its characters and lines. */
function unitsBetween(text: string, rest: string | null): number {
  const count = (content: string | null) => {
    const lines = content === null ? [] : content.split("\n");
    return {
      characters: lines.join("").length,
      lines: lines.length,
      written: lines.filter((line) => line !== "").length,
    };
  };
  const [more, less] = [count(text), count(rest)];
  const lines = Math.max(0, more.lines - less.lines);
  // A line with text is two: the line and its text.
  const written = Math.min(lines, Math.max(0, more.written - less.written));
  return more.characters - less.characters + lines + written;
}

/** Whether `live` has everything `editor` had, deletions included. */
function holdsAll(live: Y.Snapshot, editor: Y.Snapshot): boolean {
  for (const [client, clock] of editor.sv)
    if ((live.sv.get(client) ?? 0) < clock) return false;
  return holdsDeletions(editor.ds.clients, live.ds.clients);
}

/** Whether taking characters out of `text` can leave `rest`. */
function onlyLost(text: string, rest: string): boolean {
  let at = 0;
  for (const char of rest) {
    at = text.indexOf(char, at) + char.length;
    if (at < char.length) return false;
  }
  return true;
}

/**
 * Whether the live copy in `state` holds everything an editor's own doc held
 * when it read `body`, deletions included. `snapshot` is the Yjs snapshot of
 * that doc. Its text is rebuilt from the live copy and has to be `body`. What
 * someone took out since can't be read any more, so that may be missing, but no
 * more than was taken out.
 */
export function liveCopyHeld(
  state: Uint8Array,
  snapshot: Uint8Array,
  body: string,
): boolean {
  const live = new Y.Doc({ gc: false });
  const shown = new Y.Doc();
  try {
    Y.applyUpdate(live, state);
    const theirs = Y.decodeSnapshot(snapshot);
    const ours = Y.snapshot(live);
    if (!holdsAll(ours, theirs)) return false;
    Y.createDocFromSnapshot(live, theirs, shown);
    const text = materializeLiveBody(shown);
    const parity = compareLiveBody(text, body);
    if (parity === "match" || parity === "equivalent") return true;
    const takenOut = takenOutSince(live, theirs);
    if (takenOut === 0) return false;
    const bare = (content: string) =>
      content.replace(/<empty-block\s*\/>/g, "");
    // Someone replaced every line since.
    if (text.kind === "uninitialized")
      return unitsBetween(bare(body), null) <= takenOut;
    if (text.kind !== "body") return false;
    const [had, left] = [bare(body), bare(text.markdown)];
    return onlyLost(had, left) && unitsBetween(had, left) <= takenOut;
  } catch {
    // coercion-ok: a proof that can't be read proves nothing, so the save merges
    return false;
  } finally {
    shown.destroy();
    live.destroy();
  }
}

/**
 * Whether a part of the change from `was` to `typed` that `page` lacks was in
 * the live copy's text when a saved body took its place. That text is a
 * recovery entry, whatever wrote it first: the same text isn't kept twice.
 */
export async function wentToHistory(args: {
  db: ContentDb;
  ownerEmail: string;
  documentId: string;
  was: string;
  typed: string;
  page: string;
}): Promise<boolean> {
  if (shownOfChange(args.page, args.was, args.typed) === "all") return false;
  const versions = schema.documentVersions;
  const displaced = await args.db
    .select({ content: versions.content })
    .from(versions)
    .where(
      and(
        eq(versions.ownerEmail, args.ownerEmail),
        eq(versions.documentId, args.documentId),
        eq(versions.checkpointKind, "recovery"),
      ),
    )
    .orderBy(desc(versions.createdAt))
    .limit(MAX_DISPLACED_TEXTS);
  return displaced.some(({ content }) =>
    keepsMoreOf(content, args.page, args.was, args.typed),
  );
}

/** `page` with the change an outside write made from `was` to `after`. */
function addOutsideChange(
  was: string,
  after: string,
  page: string,
): { content: string; setAside: boolean } | null {
  // A paragraph typed in while another writer deleted it stays.
  const kept = mergeKeepingEditedBlocks({
    baseContent: was,
    candidateContent: page,
    currentContent: after,
    keepDeleted: true,
  });
  if (kept && !makesNewWords(kept.content, after, page)) return kept;
  const byWord = mergeByWord(was, after, page);
  if (byWord && (!byWord.setAside || byWord.clashes)) return byWord;
  if (putsWordsInOtherLines(page, was, after)) return byWord;
  const merged = mergeBlocksFieldEdits(was, after, page);
  return merged.moved || makesNewWords(merged.content, after, page)
    ? byWord
    : { content: merged.content, setAside: false };
}

/**
 * The live copy's own text, plus each write it hasn't taken in since the
 * revision its marker names. Agents, imports and restores write past the live
 * copy, so those go in here. An editor's save is in there already when the
 * live copy was proven to hold it, or when all its words show. Null when
 * History doesn't account for every step from the marker to the saved page, or
 * when an editor's save is neither. A change with no clear place is left out,
 * and `setAside` says so until a proven save without it has told someone.
 */
export async function livePageWithUnseenWrites(args: {
  db: ContentDb;
  ownerEmail: string;
  documentId: string;
  live: string;
  /** `named` when an editor names it because the live copy has no marker. */
  marker: { revision: string; body: string; named?: boolean };
  current: { content: string; bodyRevision: number };
}): Promise<{ content: string; setAside: boolean } | null> {
  const { current, live } = args;
  const marker = parseDocumentRevisionToken(args.marker.revision);
  if (
    !marker ||
    marker.contentHash !== documentContentHash(args.marker.body) ||
    marker.revision > current.bodyRevision ||
    current.bodyRevision - marker.revision > MAX_UNSEEN_WRITES
  )
    return null;
  if (
    marker.revision === current.bodyRevision &&
    args.marker.body !== current.content
  )
    return null;
  const first = args.marker.named
    ? Math.max(0, marker.revision - MAX_UNSEEN_WRITES)
    : marker.revision;
  if (first === current.bodyRevision) return { content: live, setAside: false };
  const [intents, saved] = await Promise.all([
    readDocumentBodyIntents({
      db: args.db,
      ownerEmail: args.ownerEmail,
      documentId: args.documentId,
      afterRevision: marker.revision,
      throughRevision: current.bodyRevision,
    }),
    readSavedBodies({
      db: args.db,
      ownerEmail: args.ownerEmail,
      documentId: args.documentId,
      revisions: Array.from(
        { length: current.bodyRevision - first + 1 },
        (_, index) => first + index,
      ),
    }),
  ]);
  const taken = new Set(
    intents
      .filter((intent) => intent.canonicalChanged && intent.liveSynced)
      .map((intent) => intent.committedRevision),
  );
  const told = await savesWithNotice({
    db: args.db,
    ownerEmail: args.ownerEmail,
    documentId: args.documentId,
    saves: intents.filter((intent) => taken.has(intent.committedRevision)),
  });
  // An editor can name a body the live copy never took in. It didn't when an
  // outside write before that body doesn't show.
  for (let r = first + 1; r <= marker.revision; r += 1) {
    const step = saved.get(r);
    const was = saved.get(r - 1);
    if (!step || step.fromEditor !== false) continue;
    if (!was || shownOfChange(live, was.content, step.content) !== "all")
      return null;
  }
  if (marker.revision === current.bodyRevision)
    return { content: live, setAside: false };
  const from = saved.get(marker.revision);
  if (!from || from.disputed || from.content !== args.marker.body) return null;
  if (saved.get(current.bodyRevision)?.content !== current.content) return null;
  let page = live;
  // Pieces of outside writes with no place, until someone is told.
  let untold: Array<{ was: string; after: string; pieces: number[] }> = [];
  let before = args.marker.body;
  for (let r = marker.revision + 1; r <= current.bodyRevision; r += 1) {
    const step = saved.get(r);
    if (!step || step.disputed || step.fromEditor === null) return null;
    const was = before;
    const after = step.content;
    before = after;
    if (step.fromEditor) {
      if (taken.has(r)) {
        // Only a save that gave a notice settles what it left out. A piece it
        // had is missing here for another reason, and nobody knows of that.
        if (told.has(r))
          untold = untold
            .map((write) => {
              const lacks = lacksPieces(after, write.was, write.after);
              return {
                ...write,
                pieces: write.pieces.filter((piece) => !lacks[piece]),
              };
            })
            .filter((write) => write.pieces.length > 0);
        continue;
      }
      if (holdsSave(page, was, after)) continue;
      return null;
    }
    // An editor can have taken this write in itself, or part of it.
    const shown = shownOfChange(page, was, after);
    if (shown === "all") continue;
    const merged =
      shown === "some" || !changeHasOnePlace(page, was, after)
        ? null
        : addOutsideChange(was, after, page);
    const whole =
      merged &&
      !merged.setAside &&
      !leavesOut(merged.content, page, was, after);
    if (merged) page = merged.content;
    if (whole) continue;
    // What has no place stays in History, in the row of this write.
    const now = shownPieces(page, was, after);
    const lacks = lacksPieces(page, was, after);
    const indexes = [...now.keys()];
    const pieces = [
      indexes.filter((index) => lacks[index]),
      indexes.filter((index) => now[index] !== "all"),
    ].find((some) => some.length > 0);
    untold.push({ was, after, pieces: pieces ?? indexes });
  }
  return { content: page, setAside: untold.length > 0 };
}

let editorSchema:
  | ReturnType<typeof createContentEditorStructuralSchema>
  | undefined;

/**
 * The update that brings `live`, which reads `shown`, to `page`; null when it
 * can't show that.
 */
export function updateToPage(
  live: Y.Doc,
  shown: string,
  page: string,
): Uint8Array | null {
  editorSchema ??= createContentEditorStructuralSchema();
  const built = buildEditorBody(page, editorSchema);
  if (built.kind !== "built") return null;
  const schema = editorSchema;
  const steps = changeSteps(shown, page);
  const copy = new Y.Doc();
  try {
    Y.applyUpdate(copy, Y.encodeStateAsUpdate(live));
    // Someone may be typing right beside a change, so each goes in on its own.
    let before = buildEditorBody(shown, schema);
    for (const step of steps.length > MAX_STEPS ? [] : steps) {
      const after = buildEditorBody(step, schema);
      if (
        before.kind !== "built" ||
        after.kind !== "built" ||
        !writeAcceptedSuggestion(copy, schema, {
          before: before.root,
          after: after.root,
        })
      )
        break;
      before = after;
    }
    const fragment = copy.getXmlFragment(LIVE_BODY_FIELD);
    const { meta } = initProseMirrorDoc(fragment, schema);
    updateYFragment(copy, fragment, built.root, meta);
    return Y.encodeStateAsUpdate(copy);
  } finally {
    copy.destroy();
  }
}
