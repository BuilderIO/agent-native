import { seedXmlFragmentIfEmpty } from "@agent-native/core/collab";
import type { Schema } from "@tiptap/pm/model";
import { prosemirrorToYXmlFragment } from "@tiptap/y-tiptap";
import { and, eq, inArray } from "drizzle-orm";
import * as Y from "yjs";

import { isSoftDeletedDatabaseDocument } from "../../actions/_database-utils.js";
import { hasSemanticCollaborationContent } from "../../shared/collab-seed.js";
import { createContentEditorStructuralSchema } from "../../shared/content-editor-structural-schema.js";
import {
  compareLiveBody,
  LIVE_BODY_FIELD,
  materializeLiveBody,
} from "../../shared/live-body.js";
import { getDb, schema } from "../db/index.js";
import { contentLiveCopy } from "../live-copy/binding.js";
import { buildEditorBody } from "../live-copy/build-body.js";
import { documentRevisionToken } from "./document-revision.js";
import { firstRow } from "./first-row.js";

export const MAX_SERVER_SEEDED_BODY_BYTES = 256 * 1024;

const SOURCES_WITHOUT_LIVE_EDITING = new Set(["local-files", "github"]);
const UNHYDRATED_BODY_STATUSES = ["pending", "hydrating"];

type BodyMark = { bodyRevision: number; updatedAt: string };

let structuralSchema: Schema | undefined;

function editorSchema(): Schema {
  structuralSchema ??= createContentEditorStructuralSchema();
  return structuralSchema;
}

function utf8Bytes(value: string): number {
  return new TextEncoder().encode(value).byteLength;
}

async function bodyAwaitsHydration(documentId: string): Promise<boolean> {
  // guard:allow-unscoped — the collab route checked editor access to this page before it asked for a seed.
  const unhydrated = await getDb()
    .select({ id: schema.contentDatabaseItems.id })
    .from(schema.contentDatabaseItems)
    .where(
      and(
        eq(schema.contentDatabaseItems.documentId, documentId),
        inArray(
          schema.contentDatabaseItems.bodyHydrationStatus,
          UNHYDRATED_BODY_STATUSES,
        ),
      ),
    )
    .limit(1);
  return unhydrated.length > 0;
}

async function refusesServerSeed(documentId: string): Promise<boolean> {
  const refusals = await Promise.all([
    contentLiveCopy.appliesTo(documentId),
    bodyAwaitsHydration(documentId),
    isSoftDeletedDatabaseDocument(documentId),
  ]);
  return refusals.some(Boolean);
}

async function readSeedableBody(
  documentId: string,
): Promise<(BodyMark & { content: string }) | null> {
  // guard:allow-unscoped — the collab route checked editor access to this page before it asked for a seed.
  const rows = await getDb()
    .select({
      content: schema.documents.content,
      bodyRevision: schema.documents.bodyRevision,
      updatedAt: schema.documents.updatedAt,
      sourceMode: schema.documents.sourceMode,
      trashedAt: schema.documents.trashedAt,
    })
    .from(schema.documents)
    .where(eq(schema.documents.id, documentId))
    .limit(1);
  const page = firstRow(rows);
  if (
    !page ||
    page.trashedAt ||
    (page.sourceMode !== null &&
      SOURCES_WITHOUT_LIVE_EDITING.has(page.sourceMode))
  ) {
    return null;
  }
  return page;
}

async function bodyStillAt(
  documentId: string,
  mark: BodyMark,
): Promise<boolean> {
  // guard:allow-unscoped — the collab route checked editor access to this page before it asked for a seed.
  const rows = await getDb()
    .select({
      bodyRevision: schema.documents.bodyRevision,
      updatedAt: schema.documents.updatedAt,
      trashedAt: schema.documents.trashedAt,
    })
    .from(schema.documents)
    .where(eq(schema.documents.id, documentId))
    .limit(1);
  const page = firstRow(rows);
  return (
    page !== undefined &&
    !page.trashedAt &&
    page.bodyRevision === mark.bodyRevision &&
    page.updatedAt === mark.updatedAt
  );
}

export function seedUpdateForBody(body: string): Uint8Array | null {
  if (
    body.length > MAX_SERVER_SEEDED_BODY_BYTES ||
    utf8Bytes(body) > MAX_SERVER_SEEDED_BODY_BYTES ||
    !hasSemanticCollaborationContent(body)
  ) {
    return null;
  }
  const built = buildEditorBody(body, editorSchema());
  if (built.kind !== "built") return null;
  const doc = new Y.Doc();
  try {
    prosemirrorToYXmlFragment(built.root, doc.getXmlFragment(LIVE_BODY_FIELD));
    return Y.encodeStateAsUpdate(doc);
  } finally {
    doc.destroy();
  }
}

export async function seedUnwrittenPage(documentId: string): Promise<boolean> {
  if (await refusesServerSeed(documentId)) return false;
  const page = await readSeedableBody(documentId);
  if (!page) return false;
  const update = seedUpdateForBody(page.content);
  if (!update) return false;
  const [unchanged, awaitsHydration] = await Promise.all([
    bodyStillAt(documentId, page),
    bodyAwaitsHydration(documentId),
  ]);
  if (!unchanged || awaitsHydration) return false;
  await seedXmlFragmentIfEmpty(documentId, update, undefined, {
    onlyIfUnwritten: true,
    resolveSeedMarker: async (seededDoc) => {
      const current = await readSeedableBody(documentId);
      if (
        !current ||
        current.bodyRevision !== page.bodyRevision ||
        current.content !== page.content
      ) {
        return null;
      }
      const copy = new Y.Doc();
      try {
        Y.applyUpdate(copy, Y.encodeStateAsUpdate(seededDoc));
        const parity = compareLiveBody(
          materializeLiveBody(copy),
          current.content,
        );
        if (parity !== "match" && parity !== "equivalent") return null;
      } finally {
        copy.destroy();
      }
      return {
        revision: documentRevisionToken(current.bodyRevision, current.content),
        body: current.content,
      };
    },
  });
  return true;
}
