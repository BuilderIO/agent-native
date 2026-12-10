import { createHash } from "node:crypto";

import { isActionContractError } from "@agent-native/core";
import {
  createReversibleWriteApprovalPolicy,
  type ActionRunContext,
  type McpScriptApprovalChange,
  type McpScriptApprovalContract,
  type McpScriptReadNote,
} from "@agent-native/core/action";
import { ForbiddenError } from "@agent-native/core/sharing";

import { documentRevisionToken } from "../server/lib/document-revision.js";
import {
  isBlocksPropertyType,
  isPrimaryBlocksField,
  parsePropertyOptions,
  parsePropertyValue,
  type DocumentPropertyType,
} from "../shared/properties.js";
import {
  currentRowRevisions,
  planRowPatches,
  type PatchDatabaseRowsMutationInput,
  type RowPatchPlanRow,
} from "./_database-row-mutation.js";
import { isSoftDeletedDatabaseDocument } from "./_database-utils.js";
import { resolveDocumentAccess } from "./_document-access.js";

interface CollectionTarget {
  spaceId: string;
  databaseId: string;
  databaseDocumentId: string;
}

type Revision = { key: string; revision: string | null };

const ROW = "content-row:";
const SCHEMA = "content-schema:";
const PAGE = "content-page:";
const GONE_COLLECTION_CODES = new Set([
  "DATABASE_NOT_FOUND",
  "TARGET_MISMATCH",
]);

const rowKey = (target: CollectionTarget, itemId: string, documentId: string) =>
  `${ROW}${JSON.stringify([target.spaceId, target.databaseId, target.databaseDocumentId, itemId, documentId])}`;
const schemaKey = (target: CollectionTarget) =>
  `${SCHEMA}${JSON.stringify([target.spaceId, target.databaseId, target.databaseDocumentId])}`;

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function collectionTarget(value: unknown): CollectionTarget | null {
  const target = record(value);
  const spaceId = text(target?.spaceId);
  const databaseId = text(target?.databaseId);
  const databaseDocumentId = text(target?.databaseDocumentId);
  return spaceId && databaseId && databaseDocumentId
    ? { spaceId, databaseId, databaseDocumentId }
    : null;
}

function pageRevision(bodyRevision: string, title: string): string {
  const titleDigest = createHash("sha256").update(title).digest("base64url");
  return `${bodyRevision}:title:${titleDigest}`;
}

function shownValue(
  json: string | undefined,
  type: DocumentPropertyType,
  optionsJson: string,
): string {
  const value = parsePropertyValue(json);
  if (value === null) return "";
  const options = parsePropertyOptions(optionsJson).options ?? [];
  const optionName = (id: unknown) =>
    options.find((option) => option.id === id)?.name ?? String(id);
  if (type === "select" || type === "status") return optionName(value);
  if (type === "multi_select") {
    return Array.isArray(value) ? value.map(optionName).join(", ") : "";
  }
  if (type === "checkbox") return value === true ? "Checked" : "Unchecked";
  if (type === "date") {
    const date = record(value);
    const start = text(date?.start);
    const end = text(date?.end);
    return start ? (end ? `${start} to ${end}` : start) : "";
  }
  if (Array.isArray(value)) return value.map(String).join(", ");
  return typeof value === "string" || typeof value === "number"
    ? String(value)
    : JSON.stringify(value);
}

function rowChanges(row: RowPatchPlanRow): McpScriptApprovalChange[] {
  const target = row.title || "Untitled";
  return [
    ...(row.newTitle !== undefined
      ? [{ target, field: "Title", now: row.title, after: row.newTitle }]
      : []),
    ...row.changes.map((change) => {
      const now = shownValue(change.now, change.type, change.optionsJson);
      const after = shownValue(change.after, change.type, change.optionsJson);
      return now === after
        ? {
            target,
            field: change.name,
            now: change.now ?? "",
            after: change.after,
          }
        : { target, field: change.name, now, after };
    }),
  ];
}

export const rowPatchNeedsApproval =
  createReversibleWriteApprovalPolicy<PatchDatabaseRowsMutationInput>(
    async (args) => {
      try {
        const plan = await planRowPatches(args);
        return plan.some(
          (row) => row.newTitle !== undefined || row.changes.length > 0,
        );
        // coercion-ok: a patch that can't be planned asks; its preview or write then refuses it.
      } catch {
        return true;
      }
    },
  );

function collectionReadNotes(
  result: unknown,
  args: unknown,
): McpScriptReadNote[] {
  const read = record(result);
  const database = record(read?.database);
  const contract = record(read?.mutationContract);
  const databaseId = text(database?.id) ?? "unknown";
  const title = text(database?.title) ?? "Untitled collection";
  const target = collectionTarget(contract?.target);
  const schemaRevision = text(contract?.schemaRevision);
  const membership: McpScriptReadNote = {
    key: `content-rows:${databaseId}`,
    label: `rows of ${title} the read matched`,
    revision: null,
  };
  if (!target || !schemaRevision) return [membership];
  const notes: McpScriptReadNote[] = [
    {
      key: schemaKey(target),
      label: `${title} properties`,
      revision: schemaRevision,
    },
    membership,
  ];
  const items = list(read?.items).map(record);
  for (const row of items) {
    const document = record(row?.document);
    const itemId = text(row?.id);
    const documentId = text(document?.id);
    if (!itemId || !documentId) continue;
    notes.push({
      key: rowKey(target, itemId, documentId),
      label: text(document?.title) ?? "Untitled",
      revision: text(row?.rowRevision),
    });
  }
  const carriesText =
    record(args)?.includePageText === true ||
    items.some((row) => row?.excerpt !== undefined) ||
    list(read?.properties).some((property) => {
      const definition = record(record(property)?.definition);
      return (
        typeof definition?.type === "string" &&
        isBlocksPropertyType(definition.type as DocumentPropertyType) &&
        !isPrimaryBlocksField(record(definition.options) ?? {})
      );
    });
  if (carriesText) {
    notes.push({
      key: `content-text:${databaseId}`,
      label: `${title} text`,
      revision: null,
    });
  }
  const carriesDerivedValues = list(read?.properties).some((property) => {
    const type = record(record(property)?.definition)?.type;
    return type === "formula" || type === "rollup";
  });
  if (carriesDerivedValues) {
    notes.push({
      key: `content-derived:${databaseId}`,
      label: `${title} formula and rollup values`,
      revision: null,
    });
  }
  return notes;
}

function pageReadNotes(result: unknown, args: unknown): McpScriptReadNote[] {
  const page = record(result);
  const id = text(page?.id);
  if (!id) return [];
  const title = typeof page?.title === "string" ? page.title : "";
  const bodyRevision = text(page?.revision);
  const label = title || "Untitled";
  const notes: McpScriptReadNote[] = [
    {
      key: `${PAGE}${id}`,
      label,
      revision: bodyRevision ? pageRevision(bodyRevision, title) : null,
    },
  ];
  if (
    list(page?.properties).length > 0 ||
    text(record(args)?.databaseId) !== null
  ) {
    notes.push({
      key: `content-page-properties:${id}`,
      label: `${label} properties`,
      revision: null,
    });
  }
  return notes;
}

const searchReadNotes =
  (action: string, label: string) => (): McpScriptReadNote[] => [
    { key: `content-search:${action}`, label, revision: null },
  ];

async function currentPageRevision(documentId: string): Promise<string | null> {
  const access = await resolveDocumentAccess(documentId);
  if (!access || access.resource.trashedAt) return null;
  if (await isSoftDeletedDatabaseDocument(documentId)) return null;
  const page: { title: string; bodyRevision: number; content: string } =
    access.resource;
  return pageRevision(
    documentRevisionToken(page.bodyRevision, page.content),
    page.title,
  );
}

function keyParts(key: string, prefix: string): string[] {
  if (!key.startsWith(prefix)) return [];
  let parts: unknown;
  try {
    parts = JSON.parse(key.slice(prefix.length));
    // coercion-ok: a key that isn't JSON wasn't written by these notes, so it's left unverified.
  } catch {
    return [];
  }
  return Array.isArray(parts) &&
    parts.every((part) => typeof part === "string" && part.length > 0)
    ? (parts as string[])
    : [];
}

function rowNoteKey(key: string) {
  const [spaceId, databaseId, databaseDocumentId, itemId, documentId, ...rest] =
    keyParts(key, ROW);
  return spaceId &&
    databaseId &&
    databaseDocumentId &&
    itemId &&
    documentId &&
    rest.length === 0
    ? {
        target: { spaceId, databaseId, databaseDocumentId },
        itemId,
        documentId,
      }
    : null;
}

function schemaNoteKey(key: string): CollectionTarget | null {
  const [spaceId, databaseId, databaseDocumentId, ...rest] = keyParts(
    key,
    SCHEMA,
  );
  return spaceId && databaseId && databaseDocumentId && rest.length === 0
    ? { spaceId, databaseId, databaseDocumentId }
    : null;
}

async function collectionRevisions(
  target: CollectionTarget,
  rows: Array<{ itemId: string; documentId: string }>,
) {
  try {
    return await currentRowRevisions(target, rows);
  } catch (error) {
    if (
      error instanceof ForbiddenError ||
      (isActionContractError(error) &&
        GONE_COLLECTION_CODES.has(error.errorCode))
    ) {
      return null;
    }
    throw error;
  }
}

async function recheck(
  notes: readonly McpScriptReadNote[],
): Promise<Revision[]> {
  const current: Revision[] = [];
  const collections = new Map<
    string,
    {
      target: CollectionTarget;
      schemaKeys: string[];
      rows: Array<{ key: string; itemId: string; documentId: string }>;
    }
  >();
  const collection = (target: CollectionTarget) => {
    const id = JSON.stringify([
      target.spaceId,
      target.databaseId,
      target.databaseDocumentId,
    ]);
    const entry = collections.get(id) ?? { target, schemaKeys: [], rows: [] };
    collections.set(id, entry);
    return entry;
  };
  for (const note of notes) {
    if (note.key.startsWith(PAGE)) {
      current.push({
        key: note.key,
        revision: await currentPageRevision(note.key.slice(PAGE.length)),
      });
      continue;
    }
    const row = rowNoteKey(note.key);
    if (row) {
      collection(row.target).rows.push({
        key: note.key,
        itemId: row.itemId,
        documentId: row.documentId,
      });
      continue;
    }
    const schemaTarget = schemaNoteKey(note.key);
    if (schemaTarget) collection(schemaTarget).schemaKeys.push(note.key);
  }
  for (const { target, schemaKeys, rows } of collections.values()) {
    const found = await collectionRevisions(target, rows);
    for (const key of schemaKeys) {
      current.push({ key, revision: found?.schemaRevision ?? null });
    }
    for (const row of rows) {
      current.push({
        key: row.key,
        revision: found?.rows.get(row.itemId) ?? null,
      });
    }
  }
  return current;
}

function writtenNotes(
  args: PatchDatabaseRowsMutationInput,
  result: unknown,
): McpScriptReadNote[] {
  const receipt = record(record(result)?.receipt);
  if (record(receipt?.idempotency)?.result !== "applied") return [];
  const target =
    collectionTarget(receipt?.target) ?? collectionTarget(args.target);
  if (!target) return [];
  return list(receipt?.rows).flatMap((entry) => {
    const row = record(entry);
    const itemId = text(row?.itemId);
    const documentId = text(row?.documentId);
    const after = text(record(row?.revisions)?.after);
    return row?.outcome === "updated" && itemId && documentId && after
      ? [
          {
            key: rowKey(target, itemId, documentId),
            label: text(record(row.readback)?.title) ?? "Patched row",
            revision: after,
          },
        ]
      : [];
  });
}

export const rowPatchScriptApproval: McpScriptApprovalContract<PatchDatabaseRowsMutationInput> =
  {
    async preview(args, ctx: ActionRunContext) {
      return (await planRowPatches(args, ctx)).flatMap(rowChanges);
    },
    freshness: {
      reads: {
        "get-content-database": collectionReadNotes,
        "get-document": pageReadNotes,
        "search-content-database-rows": searchReadNotes(
          "search-content-database-rows",
          "rows matching a search",
        ),
        "search-documents": searchReadNotes(
          "search-documents",
          "pages matching a search",
        ),
      },
      recheck,
      written: writtenNotes,
    },
  };
