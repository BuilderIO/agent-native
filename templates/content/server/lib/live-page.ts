import { initProseMirrorDoc, updateYFragment } from "@tiptap/y-tiptap";
import * as Y from "yjs";

import { createContentEditorStructuralSchema } from "../../shared/content-editor-structural-schema.js";
import {
  changeHasOnePlace,
  changeSteps,
  holdsSave,
  leavesOut,
  makesNewWords,
  mergeBlocksFieldEdits,
  mergeByWord,
  shownOfChange,
  shownPieces,
} from "../../shared/document-intent-merge.js";
import {
  compareLiveBody,
  LIVE_BODY_FIELD,
  materializeLiveBody,
} from "../../shared/live-body.js";
import { mergeKeepingEditedBlocks } from "../../shared/marker-fallback-block-merge.js";
import type { getDb } from "../db/index.js";
import { buildEditorBody } from "../live-copy/build-body.js";
import { writeAcceptedSuggestion } from "./accepted-suggestion-live-copy.js";
import {
  readDocumentBodyIntents,
  readSavedBodies,
} from "./document-body-intents.js";
import {
  documentContentHash,
  parseDocumentRevisionToken,
} from "./document-revision.js";

type ContentDb = ReturnType<typeof getDb>;

const MAX_UNSEEN_WRITES = 32;
const MAX_STEPS = 16;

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
 * Like `liveCopyHeld`, for an editor that sent only the Yjs snapshot of its
 * doc. The text is rebuilt from the live copy as it was then. What someone took
 * out since can't be read any more, so the text may lack that, and only that.
 */
export function liveCopyHeldSnapshot(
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
    if (holdsDeletions(ours.ds.clients, theirs.ds.clients)) return false;
    // Someone replaced every line since.
    if (text.kind === "uninitialized") return true;
    if (text.kind !== "body") return false;
    const bare = (content: string) =>
      content.replace(/<empty-block\s*\/>/g, "");
    return onlyLost(bare(body), bare(text.markdown));
  } catch {
    // coercion-ok: a proof that can't be read proves nothing, so the save merges
    return false;
  } finally {
    shown.destroy();
    live.destroy();
  }
}

/**
 * Whether `editor`, the state of an editor's own doc, reads exactly `body`, and
 * the live copy in `state` holds all of it, deletions included.
 */
export function liveCopyHeld(
  state: Uint8Array,
  editor: Uint8Array,
  body: string,
): boolean {
  const live = new Y.Doc();
  const shown = new Y.Doc();
  try {
    Y.applyUpdate(live, state);
    Y.applyUpdate(shown, editor);
    if (shown.store.pendingStructs || shown.store.pendingDs) return false;
    if (!holdsAll(Y.snapshot(live), Y.snapshot(shown))) return false;
    const parity = compareLiveBody(materializeLiveBody(shown), body);
    return parity === "match" || parity === "equivalent";
  } catch {
    // coercion-ok: a proof that can't be read proves nothing, so the save merges
    return false;
  } finally {
    shown.destroy();
    live.destroy();
  }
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
        // Whoever saved this was told what it left out. A piece it had was
        // changed since.
        untold = untold
          .map((write) => {
            const saved = shownPieces(after, write.was, write.after);
            return {
              ...write,
              pieces: write.pieces.filter((piece) => saved[piece] === "all"),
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
    const pieces = now.flatMap((piece, index) =>
      piece === "all" ? [] : [index],
    );
    untold.push({
      was,
      after,
      pieces: pieces.length ? pieces : [...now.keys()],
    });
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
