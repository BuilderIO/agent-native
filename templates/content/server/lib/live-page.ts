import { initProseMirrorDoc, updateYFragment } from "@tiptap/y-tiptap";
import * as Y from "yjs";

import { createContentEditorStructuralSchema } from "../../shared/content-editor-structural-schema.js";
import {
  bodyHoldsChanges,
  deletesOnly,
  mergeBlocksFieldEdits,
  showsAddedText,
} from "../../shared/document-intent-merge.js";
import {
  compareLiveBody,
  LIVE_BODY_FIELD,
  materializeLiveBody,
} from "../../shared/live-body.js";
import { mergeKeepingEditedBlocks } from "../../shared/marker-fallback-block-merge.js";
import type { getDb } from "../db/index.js";
import { buildEditorBody } from "../live-copy/build-body.js";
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

type DeletedRanges = ReturnType<typeof Y.snapshot>["ds"]["clients"];

/** How much of `from`, below `state`, `held` doesn't include. */
function missingLength(
  from: DeletedRanges,
  held: DeletedRanges,
  state?: Map<number, number>,
): number {
  let missing = 0;
  for (const [client, ranges] of from) {
    const known = [...(held.get(client) ?? [])].sort(
      (left, right) => left.clock - right.clock,
    );
    for (const { clock, len } of ranges) {
      const end = Math.min(clock + len, state?.get(client) ?? Infinity);
      let at = clock;
      for (const range of known) {
        if (range.clock > at) missing += Math.min(range.clock, end) - at;
        at = Math.max(at, range.clock + range.len);
        if (at >= end) break;
      }
      missing += Math.max(0, end - at);
    }
  }
  return missing;
}

/**
 * Whether `snapshot`, taken of an editor's own doc, is of `body`, and the live
 * copy in `state` holds all of it, deletions included. Text deleted since can't
 * be read back, so `body` may have that much more than the rest shows.
 */
export function liveCopyHeld(
  state: Uint8Array,
  snapshot: Uint8Array,
  body: string,
): boolean {
  const live = new Y.Doc({ gc: false });
  let then: Y.Doc | undefined;
  try {
    Y.applyUpdate(live, state);
    const theirs = Y.decodeSnapshot(snapshot);
    const ours = Y.snapshot(live);
    for (const [client, clock] of theirs.sv)
      if ((ours.sv.get(client) ?? 0) < clock) return false;
    if (missingLength(theirs.ds.clients, ours.ds.clients) > 0) return false;
    const deletedSince = missingLength(
      ours.ds.clients,
      theirs.ds.clients,
      theirs.sv,
    );
    then = Y.createDocFromSnapshot(live, theirs);
    const shown = materializeLiveBody(then);
    const parity = compareLiveBody(shown, body);
    if (parity === "match" || parity === "equivalent") return true;
    return (
      shown.kind === "body" &&
      deletedSince > 0 &&
      body.length - shown.markdown.length <= deletedSince &&
      deletesOnly(body, shown.markdown)
    );
  } catch {
    // coercion-ok: a proof that can't be read proves nothing, so the save merges
    return false;
  } finally {
    then?.destroy();
    live.destroy();
  }
}

/**
 * The live copy's own text, plus each write it hasn't taken in since the
 * revision its marker names. Agents, imports and restores write past the live
 * copy, so those go in here. An editor's save is in there already when the
 * live copy was proven to hold it, or when the same tab typed on since. One
 * that was never proven only counts while its change still shows.
 * Null when that leaves a doubt or a change has no clear place.
 */
export async function livePageWithUnseenWrites(args: {
  db: ContentDb;
  ownerEmail: string;
  documentId: string;
  writer?: { id: string; generation: number };
  live: string;
  marker: { revision: string; body: string };
  current: { content: string; bodyRevision: number };
}): Promise<string | null> {
  const { current, live, writer } = args;
  const marker = parseDocumentRevisionToken(args.marker.revision);
  if (
    !marker ||
    marker.contentHash !== documentContentHash(args.marker.body) ||
    marker.revision > current.bodyRevision ||
    current.bodyRevision - marker.revision > MAX_UNSEEN_WRITES
  )
    return null;
  if (marker.revision === current.bodyRevision)
    return args.marker.body === current.content ? live : null;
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
        { length: current.bodyRevision - marker.revision },
        (_, index) => marker.revision + index + 1,
      ),
    }),
  ]);
  const taken = new Set(
    intents
      .filter(
        (intent) =>
          intent.canonicalChanged &&
          (intent.liveSynced ||
            (writer !== undefined &&
              intent.writerId === writer.id &&
              intent.generation !== undefined &&
              intent.generation < writer.generation)),
      )
      .map((intent) => intent.committedRevision),
  );
  const contentAt = (revision: number) =>
    revision === marker.revision
      ? args.marker.body
      : revision === current.bodyRevision
        ? current.content
        : saved.get(revision)?.content;
  let page = live;
  for (let r = marker.revision + 1; r <= current.bodyRevision; r += 1) {
    if (taken.has(r)) continue;
    const before = contentAt(r - 1);
    const after = contentAt(r);
    if (before === undefined || after === undefined) return null;
    if (saved.get(r)?.fromEditor !== false) {
      if (!bodyHoldsChanges(before, live, after)) return null;
      continue;
    }
    // Text of this write already on the page got there some other way, such as
    // an editor that took it in itself. Adding it could repeat it.
    if (showsAddedText(page, before, after, "any")) return null;
    // A paragraph typed in while another writer deleted it stays.
    const kept = mergeKeepingEditedBlocks({
      baseContent: before,
      candidateContent: page,
      currentContent: after,
    });
    if (kept) {
      page = kept.content;
      continue;
    }
    const merged = mergeBlocksFieldEdits(before, after, page);
    if (merged.moved) return null;
    page = merged.content;
  }
  return page;
}

let editorSchema:
  | ReturnType<typeof createContentEditorStructuralSchema>
  | undefined;

/** The update that brings `live` to `page`, or null when it can't show it. */
export function updateToPage(live: Y.Doc, page: string): Uint8Array | null {
  editorSchema ??= createContentEditorStructuralSchema();
  const built = buildEditorBody(page, editorSchema);
  if (built.kind !== "built") return null;
  const copy = new Y.Doc();
  try {
    Y.applyUpdate(copy, Y.encodeStateAsUpdate(live));
    const fragment = copy.getXmlFragment(LIVE_BODY_FIELD);
    const { meta } = initProseMirrorDoc(fragment, editorSchema);
    updateYFragment(copy, fragment, built.root, meta);
    return Y.encodeStateAsUpdate(copy);
  } finally {
    copy.destroy();
  }
}
