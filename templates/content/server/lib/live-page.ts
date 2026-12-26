import { mergeBlocksFieldEdits } from "../../shared/document-intent-merge.js";
import { mergeKeepingEditedBlocks } from "../../shared/marker-fallback-block-merge.js";
import type { getDb } from "../db/index.js";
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

/**
 * The live copy's own text, plus each saved change it hasn't taken in since the
 * revision its marker names. A save sent once the live copy held all of its
 * editor's typing is in there already, and so are this writer's earlier saves.
 * Null when that can't be proven or a change has no clear place.
 */
export async function livePageWithUnseenWrites(args: {
  db: ContentDb;
  ownerEmail: string;
  documentId: string;
  writerId?: string;
  live: string;
  marker: { revision: string; body: string };
  current: { content: string; bodyRevision: number };
}): Promise<string | null> {
  const { current, live } = args;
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
  const intents = await readDocumentBodyIntents({
    db: args.db,
    ownerEmail: args.ownerEmail,
    documentId: args.documentId,
    afterRevision: marker.revision,
    throughRevision: current.bodyRevision,
  });
  const taken = new Set(
    intents
      .filter(
        (intent) =>
          intent.canonicalChanged &&
          (intent.liveSynced || intent.writerId === args.writerId),
      )
      .map((intent) => intent.committedRevision),
  );
  const unseen: number[] = [];
  for (let r = marker.revision + 1; r <= current.bodyRevision; r += 1)
    if (!taken.has(r)) unseen.push(r);
  const saved = await readSavedBodies({
    db: args.db,
    ownerEmail: args.ownerEmail,
    documentId: args.documentId,
    revisions: [...new Set(unseen.flatMap((r) => [r - 1, r]))],
  });
  const contentAt = (revision: number) =>
    revision === marker.revision
      ? args.marker.body
      : revision === current.bodyRevision
        ? current.content
        : saved.get(revision)?.content;
  let page = live;
  for (const revision of unseen) {
    const before = contentAt(revision - 1);
    const after = contentAt(revision);
    if (before === undefined || after === undefined) return null;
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
