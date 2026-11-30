import { createHash, randomUUID } from "node:crypto";

import { ActionContractError } from "@agent-native/core";
import { fail, type ActionRunContext } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import {
  AGENT_CLIENT_ID,
  hasCollabState,
  loadAwarenessRowsStrict,
  loadAwarenessRowsWith,
} from "@agent-native/core/collab";
import { getDbExec, type DbExec } from "@agent-native/core/db";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { assertAccess, resolveAccess } from "@agent-native/core/sharing";
import { and, eq, isNull, sql, type SQL } from "drizzle-orm";

import { getDb, schema } from "../server/db/index.js";
import { documentRevisionToken } from "../server/lib/document-revision.js";
import { firstRow } from "../server/lib/first-row.js";
import type {
  ContentDatabaseView,
  DocumentPropertySystemRole,
} from "../shared/api.js";
import { contentFormAnswerType } from "../shared/content-forms.js";
import { contentDatabaseFormQuestions } from "../shared/database-form.js";
import {
  FORM_QUESTION_KINDS,
  formPageSeedContent,
  isChoiceFormQuestionKind,
  NEW_FORM_QUESTION_COLUMN_ID,
  type FormPageQuestionBlock,
  type FormQuestionKind,
} from "../shared/form-canvas.js";
import type {
  ContentFormPage,
  ContentFormPageColumn,
  ContentFormPageFill,
  ContentFormPageRead,
  SharedContentFormPage,
} from "../shared/form-page-schemas.js";
import {
  FORM_QUESTION_BLOCK_TYPE,
  FORM_TITLE_QUESTION_KEY,
  formQuestionBlockRaw,
  type FormQuestionData,
} from "../shared/form-question-block.js";
import { appendNfmBlocks } from "../shared/nfm.js";
import {
  isComputedPropertyType,
  isDocumentPropertyDateValue,
  isPrimaryBlocksField,
  parsePropertyOptions,
  serializePropertyOptions,
  type DocumentPropertyOption,
  type DocumentPropertyOptionColor,
  type DocumentPropertyType,
} from "../shared/properties.js";
import {
  assertKeepsRuledOptions,
  assertNoColumnRuleOn,
  columnRuleDefinitions,
} from "./_column-rules.js";
import { lockContentDatabaseMutation } from "./_content-database-mutation-lock.js";
import {
  CONTENT_FORM_TITLE_WORDING,
  contentFormCanvasBlockQuestions,
  readContentFormRow,
  readFormPageQuestionBlocks,
  type ContentFormIdentity,
  type FormPageQuestionBlockRead,
} from "./_content-form-questions.js";
import {
  configureContentForm,
  loadEditableContentForm,
} from "./_content-forms.js";
import { lockDatabaseMemberships } from "./_database-membership-lock.js";
import {
  assertRemovedOptionsUnused,
  lockRowsAndAssertAgentsMayEditTabs,
} from "./_database-property-setup.js";
import { assertOrdinaryPropertySetupAllowed } from "./_database-setup-mutation.js";
import { flushOpenDocumentEditorToSql } from "./_document-flush.js";
import { withPositionLock } from "./_position-utils.js";
import { parseDatabaseViewConfig, nanoid } from "./_property-utils.js";
import { lockDocumentRows } from "./_row-lock-order.js";
import { propertySavesValueEditsToSource } from "./configure-document-property.js";
import createDocument from "./create-document.js";
import { lockLifecycleGroup, trashDocumentSubtree } from "./delete-document.js";
import editDocument from "./edit-document.js";

type ContentDb = ReturnType<typeof getDb>;
type ContentDatabaseRow = typeof schema.contentDatabases.$inferSelect;
type DefinitionRow = typeof schema.documentPropertyDefinitions.$inferSelect;

const OPTION_COLORS: DocumentPropertyOptionColor[] = [
  "blue",
  "green",
  "yellow",
  "orange",
  "purple",
  "pink",
  "red",
  "brown",
  "gray",
];

function isAskable(definition: DefinitionRow) {
  return (
    !definition.systemRole &&
    !isComputedPropertyType(definition.type as DocumentPropertyType)
  );
}

export function contentFormPageColumn(
  definition: DefinitionRow,
): ContentFormPageColumn {
  const type = definition.type as DocumentPropertyType;
  const options = parsePropertyOptions(definition.optionsJson);
  return {
    id: definition.id,
    name: definition.name,
    type,
    answerType: contentFormAnswerType(type),
    choices: (options.options ?? []).map((option) => ({
      id: option.id,
      label: option.name,
      color: option.color,
    })),
    primaryBody: type === "blocks" && isPrimaryBlocksField(options),
  };
}

function titleColumn(): ContentFormPageColumn {
  return {
    id: FORM_TITLE_QUESTION_KEY,
    name: CONTENT_FORM_TITLE_WORDING,
    type: "text",
    answerType: "text",
    choices: [],
    primaryBody: false,
  };
}

async function collectionDefinitions(
  db: ContentDb,
  database: ContentDatabaseRow,
) {
  return db
    .select()
    .from(schema.documentPropertyDefinitions)
    .where(
      and(
        eq(schema.documentPropertyDefinitions.databaseId, database.id),
        eq(schema.documentPropertyDefinitions.ownerEmail, database.ownerEmail),
      ),
    )
    .orderBy(schema.documentPropertyDefinitions.position);
}

const formPageColumns = {
  id: schema.documents.id,
  title: schema.documents.title,
  content: schema.documents.content,
  bodyRevision: schema.documents.bodyRevision,
  parentId: schema.documents.parentId,
  ownerEmail: schema.documents.ownerEmail,
  trashedAt: schema.documents.trashedAt,
  createdAt: schema.documents.createdAt,
  updatedAt: schema.documents.updatedAt,
  liveBodySwitchedAt: schema.documents.liveBodySwitchedAt,
};

function inPlaceFormPage<
  Page extends {
    trashedAt: string | null;
    parentId: string | null;
    ownerEmail: string;
  },
>(database: ContentDatabaseRow, page: Page | null | undefined): Page | null {
  return page &&
    page.trashedAt === null &&
    page.parentId === database.documentId &&
    page.ownerEmail === database.ownerEmail
    ? page
    : null;
}

async function readFormPageDocument(
  db: ContentDb,
  database: ContentDatabaseRow,
  pageDocumentId: string,
) {
  // guard:allow-unscoped — reads only the page attached to this collection's form, checked below to be in place under the collection with its owner; callers checked access to the collection or the page, and anyone who can read the form may read this page's title and body.
  const page = firstRow(
    await db
      .select(formPageColumns)
      .from(schema.documents)
      .where(eq(schema.documents.id, pageDocumentId))
      .limit(1),
  );
  return inPlaceFormPage(database, page);
}

async function readFormWithItsPage(
  db: ContentDb,
  database: ContentDatabaseRow,
  which: SQL,
) {
  // guard:allow-unscoped — reads one form of this collection with the page it points at, in one statement so the body is the one the form pointed at when read; the page counts only in place under the collection with its owner, and callers checked access to the collection or the page.
  const row = firstRow(
    await db
      .select({
        settings: schema.contentForms,
        viewConfigJson: schema.contentDatabases.viewConfigJson,
        page: formPageColumns,
      })
      .from(schema.contentForms)
      .leftJoin(
        schema.contentDatabases,
        and(
          eq(schema.contentDatabases.id, schema.contentForms.databaseId),
          isNull(schema.contentDatabases.deletedAt),
        ),
      )
      .leftJoin(
        schema.documents,
        eq(schema.documents.id, schema.contentForms.canvasDocumentId),
      )
      .where(and(eq(schema.contentForms.databaseId, database.id), which))
      .limit(1),
  );
  return row
    ? {
        settings: row.settings,
        view: row.viewConfigJson
          ? formView(row.viewConfigJson, row.settings.viewId)
          : null,
        page: inPlaceFormPage(database, row.page),
      }
    : null;
}

async function canEditCollection(database: ContentDatabaseRow) {
  const access = await resolveAccess(
    "document",
    database.documentId,
    undefined,
    { skipResourceBody: true },
  );
  return (
    access?.role === "owner" ||
    access?.role === "editor" ||
    access?.role === "admin"
  );
}

async function canViewCollection(database: ContentDatabaseRow) {
  return (
    (await resolveAccess("document", database.documentId, undefined, {
      skipResourceBody: true,
    })) !== null
  );
}

function formView(viewConfigJson: string, viewId: string) {
  const view = parseDatabaseViewConfig(viewConfigJson).views.find(
    (candidate) => candidate.id === viewId,
  );
  return view?.type === "form" ? view : null;
}

function notAFormView(viewId: string): never {
  return fail(`View "${viewId}" is not a form view of this collection.`, {
    errorCode: "not_a_form_view",
    statusCode: 400,
  });
}

function formPageFill(
  blocks: readonly FormPageQuestionBlockRead[],
  definitions: DefinitionRow[],
): ContentFormPageFill {
  try {
    const questions = contentFormCanvasBlockQuestions(blocks, definitions);
    return {
      status: "ready",
      questions: questions.map((question) => ({
        key: question.key,
        blockId: question.blockId ?? null,
        required: question.required,
      })),
    };
  } catch (error) {
    if (
      error instanceof ActionContractError &&
      error.errorCode === "form_unavailable"
    ) {
      return { status: "unavailable" };
    }
    throw error;
  }
}

async function describeFormPage(input: {
  database: ContentDatabaseRow;
  attached: Awaited<ReturnType<typeof readFormWithItsPage>>;
  seesCollection: boolean;
}): Promise<SharedContentFormPage> {
  const db = getDb();
  const pageDocumentId = input.attached?.settings.canvasDocumentId ?? null;
  const page = input.attached?.page ?? null;
  const blocks = page ? await readFormPageQuestionBlocks(page.content) : [];
  const asked = new Set(
    blocks.flatMap((block) => (block.data ? [block.data.propertyId] : [])),
  );
  const all = await collectionDefinitions(db, input.database);
  const definitions = all.filter(
    (definition) =>
      isAskable(definition) &&
      (input.seesCollection || asked.has(definition.id)),
  );
  return {
    pageDocumentId,
    pageAvailable: page !== null,
    canEdit: input.seesCollection && (await canEditCollection(input.database)),
    columns: [titleColumn(), ...definitions.map(contentFormPageColumn)],
    fill: page ? formPageFill(blocks, all) : null,
    page: page
      ? {
          title: page.title,
          content: page.content,
          revision: documentRevisionToken(page.bodyRevision, page.content),
          canOpen:
            (await resolveAccess("document", page.id, undefined, {
              skipResourceBody: true,
            })) !== null,
        }
      : null,
  };
}

function collectionFormPage(
  database: ContentDatabaseRow,
  view: ContentDatabaseView,
  described: SharedContentFormPage,
): ContentFormPage {
  return {
    databaseId: database.id,
    viewId: view.id,
    viewName: view.name,
    databaseDocumentId: database.documentId,
    ...described,
  };
}

async function liveCollection(where: ReturnType<typeof eq>) {
  return firstRow(
    await getDb()
      .select()
      .from(schema.contentDatabases)
      .where(and(where, isNull(schema.contentDatabases.deletedAt)))
      .limit(1),
  );
}

async function readFormPageOfDocument(
  documentId: string,
): Promise<ContentFormPageRead> {
  const access = await assertAccess("document", documentId, "viewer");
  const parentId: unknown = access.resource.parentId;
  if (typeof parentId !== "string" || !parentId) return { form: null };
  const database = await liveCollection(
    eq(schema.contentDatabases.documentId, parentId),
  );
  if (!database) return { form: null };
  const attached = await readFormWithItsPage(
    getDb(),
    database,
    eq(schema.contentForms.canvasDocumentId, documentId),
  );
  const view = attached?.view;
  if (!view) return { form: null };
  const seesCollection = await canViewCollection(database);
  const described = await describeFormPage({
    database,
    attached,
    seesCollection,
  });
  return {
    form: seesCollection
      ? collectionFormPage(database, view, described)
      : described,
  };
}

async function readFormPageOfView(
  input: ContentFormIdentity,
): Promise<{ form: ContentFormPage }> {
  const database = await liveCollection(
    eq(schema.contentDatabases.id, input.databaseId),
  );
  if (!database) {
    fail(`Collection "${input.databaseId}" not found.`, {
      errorCode: "collection_not_found",
      statusCode: 404,
    });
  }
  await assertAccess("document", database.documentId, "viewer");
  const view = formView(database.viewConfigJson, input.viewId);
  if (!view) notAFormView(input.viewId);
  const attached = await readFormWithItsPage(
    getDb(),
    database,
    eq(schema.contentForms.viewId, view.id),
  );
  if (attached && !attached.view) notAFormView(input.viewId);
  return {
    form: collectionFormPage(
      database,
      view,
      await describeFormPage({ database, attached, seesCollection: true }),
    ),
  };
}

export async function readContentFormPage(
  input: { documentId: string } | ContentFormIdentity,
): Promise<ContentFormPageRead> {
  return "documentId" in input
    ? readFormPageOfDocument(input.documentId)
    : readFormPageOfView(input);
}

function formPageDocumentId(
  form: ContentFormIdentity,
  actor: string | null,
  key: string,
) {
  return `form-page-${createHash("sha256")
    .update(`${form.databaseId}\0${form.viewId}\0${actor ?? ""}\0${key}`)
    .digest("base64url")
    .slice(0, 24)}`;
}

function mintQuestionBlockId() {
  return `${FORM_QUESTION_BLOCK_TYPE}-${nanoid(8).toLowerCase()}`;
}

function seedQuestionBlockId(pageDocumentId: string, index: number) {
  return `${FORM_QUESTION_BLOCK_TYPE}-${createHash("sha256")
    .update(`${pageDocumentId}\0${index}`)
    .digest("hex")
    .slice(0, 10)}`;
}

function seedPageContent(
  view: ContentDatabaseView,
  definitions: DefinitionRow[],
  pageDocumentId: string,
) {
  const askedByDefault = (view.formQuestions ?? []).length === 0;
  const questions = contentDatabaseFormQuestions(
    view,
    definitions
      .filter(
        (definition) =>
          !askedByDefault || !contentFormPageColumn(definition).primaryBody,
      )
      .map((definition) => ({
        definition: {
          id: definition.id,
          type: definition.type as DocumentPropertyType,
          systemRole:
            definition.systemRole as DocumentPropertySystemRole | null,
        },
      })),
  )
    .filter((question) => question.enabled)
    .map((question) => ({
      propertyId: question.key,
      required: question.required,
    }));
  return formPageSeedContent(questions, (index) =>
    seedQuestionBlockId(pageDocumentId, index),
  );
}

async function readBackFormPage(form: ContentFormIdentity, documentId: string) {
  const read = await readFormPageOfView(form);
  if (read.form.pageDocumentId !== documentId) {
    fail("This form's page could not be read back.", {
      errorCode: "form_unavailable",
      statusCode: 409,
    });
  }
  return read.form;
}

async function attachedFormPage(
  database: ContentDatabaseRow,
  form: ContentFormIdentity,
) {
  const settings = await readContentFormRow(getDb(), form);
  return settings?.canvasDocumentId
    ? readFormPageDocument(getDb(), database, settings.canvasDocumentId)
    : null;
}

interface SeedPage {
  title: string;
  content: string;
}

function neverUsedSeedPage(
  page: NonNullable<Awaited<ReturnType<typeof readFormPageDocument>>>,
  seed: SeedPage,
) {
  return (
    page.content === seed.content &&
    page.title === seed.title &&
    page.bodyRevision === 0 &&
    page.updatedAt === page.createdAt &&
    page.liveBodySwitchedAt === null
  );
}

function openBySomeone(
  present: Awaited<ReturnType<typeof loadAwarenessRowsWith>>,
) {
  return present.some(
    (row) => !row.cleared && row.clientId !== AGENT_CLIENT_ID,
  );
}

async function openOrSavedCollaboratively(exec: DbExec, documentId: string) {
  if (openBySomeone(await loadAwarenessRowsWith(exec, documentId))) {
    return true;
  }
  const saved = await exec.execute({
    sql: "SELECT 1 FROM _collab_docs WHERE doc_id = ? LIMIT 1",
    args: [documentId],
  });
  return saved.rows.length > 0;
}

async function discardUnusedSeedPage(
  database: ContentDatabaseRow,
  pageDocumentId: string,
  seed: SeedPage,
  ctx: ActionRunContext | undefined,
) {
  if (
    openBySomeone(await loadAwarenessRowsStrict(pageDocumentId)) ||
    (await hasCollabState(pageDocumentId))
  ) {
    return;
  }
  const discarded = await getDb().transaction(async (transaction) => {
    const tx = transaction as unknown as ContentDb;
    await lockContentDatabaseMutation(tx, database.id);
    const before = await readFormPageDocument(tx, database, pageDocumentId);
    if (!before) return false;
    const locks = await lockLifecycleGroup(tx, {
      operation: "trash",
      roots: [{ id: before.id, ownerEmail: before.ownerEmail }],
      alsoLockDatabaseIds: [database.id],
    });
    const page = await readFormPageDocument(tx, database, pageDocumentId);
    if (
      !page ||
      !neverUsedSeedPage(page, seed) ||
      (await openOrSavedCollaboratively(getDbExec(), page.id))
    ) {
      return false;
    }
    const attached = firstRow(
      await tx
        .select({ viewId: schema.contentForms.viewId })
        .from(schema.contentForms)
        .where(
          and(
            eq(schema.contentForms.databaseId, database.id),
            eq(schema.contentForms.canvasDocumentId, page.id),
          ),
        )
        .limit(1),
    );
    if (attached) return false;
    // guard:allow-unscoped — looks for any child of a page this call made, whoever owns the child, only to leave the page alone when it has one.
    const child = firstRow(
      await tx
        .select({ id: schema.documents.id })
        .from(schema.documents)
        .where(eq(schema.documents.parentId, page.id))
        .limit(1),
    );
    if (child) return false;
    await trashDocumentSubtree(
      tx,
      page.id,
      page.ownerEmail,
      undefined,
      locks,
      ctx?.caller,
      ctx,
    );
    return true;
  });
  if (discarded) await writeAppState("refresh-signal", { ts: Date.now() });
}

export async function createContentFormPage(
  input: ContentFormIdentity & { idempotencyKey?: string | undefined },
  ctx?: ActionRunContext,
): Promise<{ documentId: string; created: boolean; form: ContentFormPage }> {
  const { database, view } = await loadEditableContentForm(input);
  const form = { databaseId: database.id, viewId: view.id };
  const attached = await withPositionLock(
    `contentFormPage:${database.id}:${view.id}`,
    async () => {
      const actor = editContext(ctx).userEmail ?? null;
      const keyedPageId = input.idempotencyKey
        ? formPageDocumentId(form, actor, input.idempotencyKey)
        : null;
      const definitions = await collectionDefinitions(getDb(), database);
      const existing = await attachedFormPage(database, form);
      if (existing) {
        if (keyedPageId && keyedPageId !== existing.id) {
          await discardUnusedSeedPage(
            database,
            keyedPageId,
            {
              title: view.name,
              content: seedPageContent(view, definitions, keyedPageId),
            },
            ctx,
          );
        }
        return {
          documentId: existing.id,
          created: false,
          form: await readBackFormPage(form, existing.id),
        };
      }
      const pageDocumentId =
        keyedPageId ?? formPageDocumentId(form, actor, randomUUID());
      const seed = {
        title: view.name,
        content: seedPageContent(view, definitions, pageDocumentId),
      };
      const created = await createDocument.run(
        {
          id: pageDocumentId,
          title: seed.title,
          parentId: database.documentId,
          content: seed.content,
          preserveLeadingTitleHeading: false,
        },
        ctx,
      );
      let settings: Awaited<ReturnType<typeof configureContentForm>>;
      try {
        settings = await configureContentForm(
          { ...form, canvasDocumentId: created.id, keepLivePage: true },
          ctx,
        );
      } catch (error) {
        if (error instanceof ActionContractError) {
          await discardUnusedSeedPage(database, created.id, seed, ctx);
        }
        throw error;
      }
      if (settings.canvasDocumentId !== created.id) {
        await discardUnusedSeedPage(database, created.id, seed, ctx);
        if (!settings.canvasDocumentId) {
          fail(
            "The form's page was made, but the form could not be pointed at it.",
            { errorCode: "form_unavailable", statusCode: 409 },
          );
        }
        return {
          documentId: settings.canvasDocumentId,
          created: false,
          form: await readBackFormPage(form, settings.canvasDocumentId),
        };
      }
      return {
        documentId: created.id,
        created: true,
        form: await readBackFormPage(form, created.id),
      };
    },
  );
  await ensureContentFormResponseColumn(database);
  return attached;
}

export const CONTENT_FORM_RESPONSE_COLUMN_NAME = "Form";

function uniquePropertyName(wanted: string, taken: readonly string[]) {
  const names = new Set(taken.map((name) => name.trim().toLowerCase()));
  let name = wanted;
  for (let copy = 2; names.has(name.toLowerCase()); copy += 1) {
    name = `${wanted} ${copy}`;
  }
  return name;
}

export async function ensureContentFormResponseColumnLocked(
  tx: ContentDb,
  database: Pick<ContentDatabaseRow, "id" | "ownerEmail" | "orgId">,
): Promise<{ id: string; name: string; added: boolean }> {
  const definitions = await tx
    .select({
      id: schema.documentPropertyDefinitions.id,
      name: schema.documentPropertyDefinitions.name,
      type: schema.documentPropertyDefinitions.type,
      position: schema.documentPropertyDefinitions.position,
    })
    .from(schema.documentPropertyDefinitions)
    .where(eq(schema.documentPropertyDefinitions.databaseId, database.id));
  const existing = definitions.find(
    (definition) => definition.type === "form_response",
  );
  if (existing) return { id: existing.id, name: existing.name, added: false };
  const name = uniquePropertyName(
    CONTENT_FORM_RESPONSE_COLUMN_NAME,
    definitions.map((definition) => definition.name),
  );
  const now = new Date().toISOString();
  const id = nanoid();
  await tx.insert(schema.documentPropertyDefinitions).values({
    id,
    ownerEmail: database.ownerEmail,
    orgId: database.orgId,
    databaseId: database.id,
    name,
    description: "",
    type: "form_response",
    visibility: "hide_when_empty",
    optionsJson: serializePropertyOptions({}),
    position:
      Math.max(-1, ...definitions.map((definition) => definition.position)) + 1,
    createdAt: now,
    updatedAt: now,
  });
  return { id, name, added: true };
}

export async function ensureContentFormResponseColumn(
  database: ContentDatabaseRow,
): Promise<{ id: string; name: string }> {
  const ensured = await getDb().transaction(async (transaction) => {
    const tx = transaction as unknown as ContentDb;
    await lockContentDatabaseMutation(tx, database.id);
    return ensureContentFormResponseColumnLocked(tx, database);
  });
  if (ensured.added) await writeAppState("refresh-signal", { ts: Date.now() });
  return { id: ensured.id, name: ensured.name };
}

function questionError(
  errorCode: string,
  message: string,
  statusCode = 400,
  details?: Record<string, unknown>,
): never {
  throw new ActionContractError(message, {
    errorCode,
    statusCode,
    ...(details ? { details } : {}),
  });
}

async function requireFormPage(
  database: ContentDatabaseRow,
  form: ContentFormIdentity,
) {
  const page = await attachedFormPage(database, form);
  if (!page) {
    questionError(
      "form_page_missing",
      "This form has no page yet. Make one with create-content-form-page first.",
      409,
    );
  }
  await assertAccess("document", page.id, "editor");
  return page;
}

interface PageQuestion extends FormPageQuestionBlock {
  data: FormQuestionData;
}

async function pageQuestions(content: string): Promise<PageQuestion[]> {
  return (await readFormPageQuestionBlocks(content)).flatMap(
    ({ blockId, raw, data }) =>
      blockId && data
        ? [{ blockId, propertyId: data.propertyId, raw, data }]
        : [],
  );
}

async function requireQuestionOnPage(
  database: ContentDatabaseRow,
  form: ContentFormIdentity,
  propertyId: string,
) {
  const asking = async (content: string) =>
    (await pageQuestions(content)).filter(
      (block) => block.propertyId === propertyId,
    );
  let page = await requireFormPage(database, form);
  let blocks = await asking(page.content);
  if (blocks.length === 0) {
    const flushed = await flushOpenDocumentEditorToSql({
      documentId: page.id,
      ownerEmail: page.ownerEmail,
    });
    if (flushed.status !== "no_open_editor") {
      page = await requireFormPage(database, form);
      blocks = await asking(page.content);
    }
  }
  const first = firstRow(blocks);
  if (!first) {
    questionError(
      "question_not_on_page",
      "The form's page doesn't ask this question, so a form action can't change its column. Use configure-document-property for the collection's other columns.",
      404,
    );
  }
  return { page, block: first };
}

function editContext(ctx: ActionRunContext | undefined): ActionRunContext {
  const userEmail = ctx?.userEmail ?? getRequestUserEmail();
  return { ...ctx, caller: "tool", ...(userEmail ? { userEmail } : {}) };
}

function pageEditKey(parts: readonly unknown[]) {
  return `form-page-edit:${createHash("sha256")
    .update(JSON.stringify(parts))
    .digest("base64url")
    .slice(0, 43)}`;
}

const PAGE_EDIT_ATTEMPTS = 3;

const STALE_PAGE_READS = new Set([
  "DOCUMENT_REVISION_CONFLICT",
  "STALE_BASE_REVISION",
]);

function formPageNotChanged(cause: string | null): never {
  questionError(
    "form_page_not_changed",
    "The form's page kept changing while this was being saved, so nothing on it changed. Read it again and retry.",
    409,
    { cause },
  );
}

async function editFormPage(
  database: ContentDatabaseRow,
  form: ContentFormIdentity,
  change: (
    content: string,
    blocks: PageQuestion[],
  ) => Promise<PlannedPageEdit | null> | PlannedPageEdit | null,
  ctx: ActionRunContext | undefined,
  request: { purpose: string; key: string },
): Promise<{ pageDocumentId: string }> {
  for (let attempt = 0; ; attempt++) {
    const page = await requireFormPage(database, form);
    const planned = await change(
      page.content,
      await pageQuestions(page.content),
    );
    if (!planned) return { pageDocumentId: page.id };
    const last = attempt === PAGE_EDIT_ATTEMPTS - 1;
    let result: Awaited<ReturnType<typeof editDocument.run>>;
    try {
      result = await editDocument.run(
        {
          id: page.id,
          baseRevision: documentRevisionToken(page.bodyRevision, page.content),
          idempotencyKey: pageEditKey([
            form.databaseId,
            form.viewId,
            request.purpose,
            request.key,
            attempt,
          ]),
          ...(planned.initialize !== undefined
            ? { initializeContent: planned.initialize }
            : { edits: planned.edits }),
        },
        editContext(ctx),
      );
    } catch (error) {
      if (
        error instanceof ActionContractError &&
        STALE_PAGE_READS.has(error.errorCode)
      ) {
        if (last) formPageNotChanged(error.errorCode);
        continue;
      }
      throw error;
    }
    const outcome = (result as { receipt?: { outcome?: string } }).receipt
      ?.outcome;
    if (outcome === "applied" || outcome === "displaced-preserved") {
      const after = await attachedFormPage(database, form);
      if (after && planned.landed(await pageQuestions(after.content))) {
        return { pageDocumentId: page.id };
      }
    }
    if (last) formPageNotChanged(outcome ?? null);
  }
}

interface PlannedPageEdit {
  edits: Array<{ find: string; replace: string }>;
  initialize?: string;
  landed: (blocks: PageQuestion[]) => boolean;
}

function cleanChoices(choices: readonly string[] | undefined) {
  const seen = new Set<string>();
  return (choices ?? []).flatMap((choice) => {
    const name = choice.trim();
    const key = name.toLocaleLowerCase();
    if (!name || seen.has(key)) return [];
    seen.add(key);
    return [name];
  });
}

function newChoiceOptions(choices: string[]): DocumentPropertyOption[] {
  return choices.map((name, index) => ({
    id: `opt_${nanoid(10)}`,
    name,
    color: OPTION_COLORS[index % OPTION_COLORS.length] ?? "gray",
  }));
}

async function readDefinition(
  db: ContentDb,
  database: ContentDatabaseRow,
  id: string,
) {
  return firstRow(
    await db
      .select()
      .from(schema.documentPropertyDefinitions)
      .where(
        and(
          eq(schema.documentPropertyDefinitions.id, id),
          eq(schema.documentPropertyDefinitions.databaseId, database.id),
          eq(
            schema.documentPropertyDefinitions.ownerEmail,
            database.ownerEmail,
          ),
        ),
      )
      .limit(1),
  );
}

async function createQuestionColumn(
  database: ContentDatabaseRow,
  column: {
    propertyId: string;
    wording: string;
    kind: FormQuestionKind;
    choices: string[];
  },
): Promise<{ definition: DefinitionRow; created: boolean }> {
  assertOrdinaryPropertySetupAllowed(database, column.kind);
  const result = await getDb().transaction(async (transaction) => {
    const tx = transaction as unknown as ContentDb;
    await lockContentDatabaseMutation(tx, database.id);
    // guard:allow-unscoped — looks a caller-chosen column id up across collections only to refuse one another collection already uses.
    const taken = firstRow(
      await tx
        .select()
        .from(schema.documentPropertyDefinitions)
        .where(eq(schema.documentPropertyDefinitions.id, column.propertyId))
        .limit(1),
    );
    if (taken) {
      if (taken.databaseId === database.id && taken.type === column.kind) {
        return { definition: taken, created: false };
      }
      questionError(
        "column_id_taken",
        `The column id "${column.propertyId}" is already used. Leave propertyId out to get a new one.`,
        409,
      );
    }
    const maxPosition = firstRow(
      await tx
        .select({ max: sql<unknown>`COALESCE(MAX(position), -1)` })
        .from(schema.documentPropertyDefinitions)
        .where(eq(schema.documentPropertyDefinitions.databaseId, database.id)),
    );
    const now = new Date().toISOString();
    const inserted = firstRow(
      await tx
        .insert(schema.documentPropertyDefinitions)
        .values({
          id: column.propertyId,
          ownerEmail: database.ownerEmail,
          orgId: database.orgId,
          databaseId: database.id,
          name: column.wording,
          description: "",
          type: column.kind,
          visibility: "always_show",
          optionsJson: serializePropertyOptions(
            isChoiceFormQuestionKind(column.kind)
              ? { options: newChoiceOptions(column.choices) }
              : {},
          ),
          position: Number(maxPosition?.max ?? -1) + 1,
          createdAt: now,
          updatedAt: now,
        })
        .returning(),
    );
    if (!inserted) {
      questionError(
        "column_not_saved",
        "The new column couldn't be saved.",
        500,
      );
    }
    return { definition: inserted, created: true };
  });
  if (result.created) await writeAppState("refresh-signal", { ts: Date.now() });
  return result;
}

export interface AddContentFormQuestionInput extends ContentFormIdentity {
  wording?: string | undefined;
  kind?: FormQuestionKind | undefined;
  choices?: string[] | undefined;
  propertyId?: string | undefined;
  required?: boolean | undefined;
  help?: string | undefined;
  placeholder?: string | undefined;
  after?: string | undefined;
  placeOnPage?: boolean | undefined;
  idempotencyKey?: string | undefined;
}

function afterBlock(blocks: PageQuestion[], after: string) {
  return blocks.find(
    (block) => block.propertyId === after || block.blockId === after,
  );
}

function keyedQuestionHash(
  part: "column" | "block",
  databaseId: string,
  actor: string | null,
  key: string,
) {
  return createHash("sha256")
    .update(`${part}\0${databaseId}\0${actor ?? ""}\0${key}`)
    .digest("hex");
}

export async function addContentFormQuestion(
  input: AddContentFormQuestionInput,
  ctx?: ActionRunContext,
) {
  const { database, view } = await loadEditableContentForm(input);
  const form = { databaseId: database.id, viewId: view.id };
  const placeOnPage = input.placeOnPage !== false;
  const wording = input.wording?.trim() ?? "";
  if (input.kind) {
    if (!wording) {
      questionError("wording_required", "A new question needs its wording.");
    }
    if (
      input.propertyId &&
      !NEW_FORM_QUESTION_COLUMN_ID.test(input.propertyId)
    ) {
      questionError(
        "invalid_column_id",
        "propertyId for a new question must be 12 to 64 letters, digits, - or _.",
      );
    }
  } else if (!input.propertyId) {
    questionError(
      "question_column_required",
      "Give kind and wording for a new question, or propertyId for a column the collection has.",
    );
  }
  let existingColumn: ContentFormPageColumn | null = null;
  if (!input.kind && input.propertyId) {
    if (input.propertyId === FORM_TITLE_QUESTION_KEY) {
      existingColumn = titleColumn();
    } else {
      const definition = await readDefinition(
        getDb(),
        database,
        input.propertyId,
      );
      if (!definition || !isAskable(definition)) {
        questionError(
          "column_not_askable",
          `This collection has no column "${input.propertyId}" a form can ask about.`,
        );
      }
      existingColumn = contentFormPageColumn(definition);
    }
  }
  const actor = editContext(ctx).userEmail ?? null;
  const keyed = input.idempotencyKey
    ? {
        propertyId: keyedQuestionHash(
          "column",
          database.id,
          actor,
          input.idempotencyKey,
        ).slice(0, 24),
        blockId: `${FORM_QUESTION_BLOCK_TYPE}-${keyedQuestionHash(
          "block",
          database.id,
          actor,
          input.idempotencyKey,
        ).slice(0, 10)}`,
      }
    : null;
  if (placeOnPage) {
    const page = await requireFormPage(database, form);
    const blocks = await pageQuestions(page.content);
    if (input.after && !afterBlock(blocks, input.after)) {
      questionError(
        "question_not_on_page",
        `The form's page has no question "${input.after}" to put this one after.`,
      );
    }
    const asked = existingColumn;
    if (
      asked &&
      !input.idempotencyKey &&
      blocks.some((block) => block.propertyId === asked.id)
    ) {
      questionError(
        "question_already_asked",
        `The form already asks "${asked.name}".`,
        409,
      );
    }
  }
  let column: ContentFormPageColumn;
  let createdColumn = false;
  if (input.kind) {
    const made = await createQuestionColumn(database, {
      propertyId: input.propertyId ?? keyed?.propertyId ?? nanoid(),
      wording,
      kind: input.kind,
      choices: cleanChoices(input.choices),
    });
    column = contentFormPageColumn(made.definition);
    createdColumn = made.created;
  } else if (existingColumn) {
    column = existingColumn;
  } else {
    questionError(
      "question_column_required",
      "Give kind and wording for a new question, or propertyId for a column the collection has.",
    );
  }
  if (!placeOnPage) {
    return { column, createdColumn, blockId: null, pageDocumentId: null };
  }
  let blockId: string | null = null;
  try {
    const { pageDocumentId } = await editFormPage(
      database,
      form,
      (content, blocks) => {
        const existing = blocks.find((block) => block.propertyId === column.id);
        if (existing) {
          if (!input.kind && !input.idempotencyKey) {
            questionError(
              "question_already_asked",
              `The form already asks "${column.name}".`,
              409,
            );
          }
          blockId = existing.blockId;
          return null;
        }
        const placed =
          keyed && !blocks.some((block) => block.blockId === keyed.blockId)
            ? keyed.blockId
            : mintQuestionBlockId();
        blockId = placed;
        const landed = (after: PageQuestion[]) =>
          after.some(
            (block) =>
              block.blockId === placed && block.propertyId === column.id,
          );
        const raw = formQuestionBlockRaw(placed, {
          propertyId: column.id,
          required: input.required ?? false,
          ...(input.help?.trim() ? { help: input.help.trim() } : {}),
          ...(input.placeholder?.trim()
            ? { placeholder: input.placeholder.trim() }
            : {}),
        });
        const after = input.after ? afterBlock(blocks, input.after) : undefined;
        if (input.after && !after) {
          questionError(
            "question_not_on_page",
            `The form's page has no question "${input.after}" to put this one after.`,
          );
        }
        if (after) {
          return {
            edits: [{ find: after.raw, replace: `${after.raw}\n${raw}` }],
            landed,
          };
        }
        if (!content.trim()) return { edits: [], initialize: raw, landed };
        return {
          edits: [{ find: content, replace: appendNfmBlocks(content, raw) }],
          landed,
        };
      },
      ctx,
      { purpose: "add", key: input.idempotencyKey ?? randomUUID() },
    );
    return { column, createdColumn, blockId, pageDocumentId };
  } catch (error) {
    if (!createdColumn) throw error;
    const reason = error instanceof Error ? error.message : String(error);
    questionError(
      "question_not_placed",
      `The column "${column.name}" was added, but the question couldn't be put on the form's page: ${reason} Add it again with propertyId "${column.id}" to place it.`,
      409,
      {
        propertyId: column.id,
        createdColumn: true,
        cause:
          error instanceof ActionContractError ? error.errorCode : "unknown",
      },
    );
  }
}

function storedValueHoldsNothing(value: unknown) {
  if (value === null || value === undefined || value === "") return true;
  if (Array.isArray(value)) return value.length === 0;
  if (isDocumentPropertyDateValue(value)) {
    return (
      !value.start.trim() &&
      !(typeof value.end === "string" && value.end.trim())
    );
  }
  return false;
}

async function assertColumnHasNoAnswers(
  tx: ContentDb,
  database: ContentDatabaseRow,
  propertyId: string,
) {
  const values = await tx
    .select({ valueJson: schema.documentPropertyValues.valueJson })
    .from(schema.documentPropertyValues)
    .where(
      and(
        eq(schema.documentPropertyValues.propertyId, propertyId),
        eq(schema.documentPropertyValues.ownerEmail, database.ownerEmail),
      ),
    );
  const answered = values.some((value) => {
    try {
      return !storedValueHoldsNothing(JSON.parse(value.valueJson));
    } catch {
      return true;
    }
  });
  if (answered) {
    questionError(
      "column_has_answers",
      "This column already holds answers, so its kind of answer stays. Ask a new question for a different kind.",
      409,
    );
  }
}

function savedViewsUsingColumn(
  database: ContentDatabaseRow,
  propertyId: string,
) {
  return parseDatabaseViewConfig(database.viewConfigJson)
    .views.filter(
      (view) =>
        view.filters.some((filter) => filter.key === propertyId) ||
        view.sorts.some((sort) => sort.key === propertyId) ||
        view.groupByPropertyId === propertyId ||
        view.datePropertyId === propertyId ||
        view.endDatePropertyId === propertyId,
    )
    .map((view) => ({ id: view.id, name: view.name }));
}

async function assertRetypeAllowed(
  tx: ContentDb,
  database: ContentDatabaseRow,
  definition: DefinitionRow,
  kind: FormQuestionKind,
) {
  if (!(FORM_QUESTION_KINDS as readonly string[]).includes(definition.type)) {
    questionError(
      "kind_fixed",
      "This column's kind of answer can't be changed from a form.",
    );
  }
  assertOrdinaryPropertySetupAllowed(database, kind);
  if (database.naturalKeyPropertyId === definition.id) {
    questionError(
      "kind_fixed",
      "This column is the collection's key, so its kind of answer stays.",
    );
  }
  const sourceField = firstRow(
    await tx
      .select({ id: schema.contentDatabaseSourceFields.id })
      .from(schema.contentDatabaseSourceFields)
      .where(eq(schema.contentDatabaseSourceFields.propertyId, definition.id))
      .limit(1),
  );
  if (sourceField) {
    questionError(
      "kind_fixed",
      "This column is filled from a source, so its kind of answer stays.",
    );
  }
  assertNoColumnRuleOn(
    await columnRuleDefinitions(tx, database.id),
    definition.id,
    "type",
  );
  const views = savedViewsUsingColumn(database, definition.id);
  if (views.length > 0) {
    questionError(
      "column_in_saved_view",
      `A saved view (${views.map((view) => view.name).join(", ")}) filters, sorts, groups or dates by this column, so its kind of answer stays. Change that view first.`,
      409,
      { viewIds: views.map((view) => view.id) },
    );
  }
  const memberships = await tx
    .select({ id: schema.contentDatabaseItems.id })
    .from(schema.contentDatabaseItems)
    .where(eq(schema.contentDatabaseItems.databaseId, database.id));
  await lockDatabaseMemberships(
    tx,
    memberships.map((membership) => membership.id),
  );
  await assertColumnHasNoAnswers(tx, database, definition.id);
}

type QuestionColumnChange = "wording" | "kind" | "choices";

function optionListKey(options: readonly DocumentPropertyOption[] = []) {
  return JSON.stringify(options.map((option) => [option.id, option.name]));
}

async function assertBlockStillAsks(
  tx: ContentDb,
  database: ContentDatabaseRow,
  form: ContentFormIdentity,
  question: { blockId: string; propertyId: string },
) {
  const settings = await readContentFormRow(tx, form);
  const pageId = settings?.canvasDocumentId;
  if (pageId) await lockDocumentRows(tx, [pageId]);
  const page = pageId ? await readFormPageDocument(tx, database, pageId) : null;
  const asks =
    !!page &&
    (await pageQuestions(page.content)).some(
      (block) =>
        block.blockId === question.blockId &&
        block.propertyId === question.propertyId,
    );
  if (!asks) {
    questionError(
      "question_not_on_page",
      "The question left the form's page, or asks for another column now, so its column wasn't changed.",
      409,
    );
  }
}

async function changeQuestionColumn(
  database: ContentDatabaseRow,
  form: ContentFormIdentity,
  question: { blockId: string; propertyId: string },
  change: {
    wording?: string | undefined;
    kind?: FormQuestionKind | undefined;
    addChoices?: string[] | undefined;
    removeChoices?: string[] | undefined;
  },
  ctx: ActionRunContext | undefined,
): Promise<QuestionColumnChange[]> {
  const { propertyId } = question;
  return getDb().transaction(async (transaction) => {
    const tx = transaction as unknown as ContentDb;
    await lockContentDatabaseMutation(tx, database.id);
    const locked = firstRow(
      await tx
        .select()
        .from(schema.contentDatabases)
        .where(eq(schema.contentDatabases.id, database.id))
        .limit(1),
    );
    const definition = locked
      ? await readDefinition(tx, locked, propertyId)
      : undefined;
    if (!locked || !definition || !isAskable(definition)) {
      questionError(
        "column_not_askable",
        "This question's column is gone.",
        404,
      );
    }
    const changed: QuestionColumnChange[] = [];
    const retype =
      change.kind !== undefined && change.kind !== definition.type
        ? change.kind
        : null;
    if (retype) {
      await assertRetypeAllowed(tx, locked, definition, retype);
      changed.push("kind");
    }
    const type = retype ?? definition.type;
    const current = parsePropertyOptions(definition.optionsJson);
    let options = retype
      ? isChoiceFormQuestionKind(type)
        ? {
            options: isChoiceFormQuestionKind(definition.type)
              ? (current.options ?? [])
              : [],
          }
        : {}
      : current;
    const remove = change.removeChoices ?? [];
    const add = cleanChoices(change.addChoices);
    if (remove.length > 0 || add.length > 0) {
      if (!isChoiceFormQuestionKind(type)) {
        questionError(
          "not_a_choice_question",
          "Only a question with choices takes choices.",
        );
      }
      const kept = (options.options ?? []).filter(
        (option) => !remove.includes(option.id),
      );
      const taken = new Set(
        kept.map((option) => option.name.toLocaleLowerCase()),
      );
      const added = newChoiceOptions(
        add.filter((name) => !taken.has(name.toLocaleLowerCase())),
      ).map((option, index) => ({
        ...option,
        color:
          OPTION_COLORS[(kept.length + index) % OPTION_COLORS.length] ?? "gray",
      }));
      const next = { ...options, options: [...kept, ...added] };
      if (optionListKey(next.options) !== optionListKey(options.options)) {
        if (kept.length !== (options.options ?? []).length) {
          assertKeepsRuledOptions(
            await columnRuleDefinitions(tx, locked.id),
            propertyId,
            next.options,
          );
          await assertRemovedOptionsUnused(
            tx,
            { database: locked },
            definition,
            next,
          );
        }
        if (await propertySavesValueEditsToSource(tx, propertyId)) {
          questionError(
            "SOURCE_OPTIONS_LOCKED",
            `The choices of "${definition.name}" come from Builder. Add the choice in Builder, then refresh the source.`,
          );
        }
        options = next;
        changed.push("choices");
      }
    }
    const name =
      change.wording !== undefined && change.wording !== definition.name
        ? change.wording
        : definition.name;
    if (name !== definition.name) {
      if (definition.type === "blocks") {
        await lockRowsAndAssertAgentsMayEditTabs(tx, locked.id, ctx);
      }
      changed.push("wording");
    }
    if (changed.length === 0) return changed;
    await assertBlockStillAsks(tx, locked, form, question);
    await tx
      .update(schema.documentPropertyDefinitions)
      .set({
        name,
        type,
        optionsJson: serializePropertyOptions(options),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(schema.documentPropertyDefinitions.id, propertyId));
    return changed;
  });
}

export interface UpdateContentFormQuestionInput extends ContentFormIdentity {
  propertyId: string;
  wording?: string | undefined;
  kind?: FormQuestionKind | undefined;
  addChoices?: string[] | undefined;
  removeChoices?: string[] | undefined;
  required?: boolean | undefined;
  help?: string | null | undefined;
  placeholder?: string | null | undefined;
  idempotencyKey?: string | undefined;
}

function nextQuestionSettings(
  current: FormQuestionData,
  input: UpdateContentFormQuestionInput,
): FormQuestionData {
  const help =
    input.help === undefined ? current.help : input.help?.trim() || undefined;
  const placeholder =
    input.placeholder === undefined
      ? current.placeholder
      : input.placeholder?.trim() || undefined;
  return {
    propertyId: current.propertyId,
    required: input.required ?? current.required,
    ...(help ? { help } : {}),
    ...(placeholder ? { placeholder } : {}),
  };
}

export async function updateContentFormQuestion(
  input: UpdateContentFormQuestionInput,
  ctx?: ActionRunContext,
) {
  const { database, view } = await loadEditableContentForm(input);
  const form = { databaseId: database.id, viewId: view.id };
  const isTitle = input.propertyId === FORM_TITLE_QUESTION_KEY;
  const touchesColumn =
    input.wording !== undefined ||
    input.kind !== undefined ||
    (input.addChoices?.length ?? 0) > 0 ||
    (input.removeChoices?.length ?? 0) > 0;
  if (isTitle && touchesColumn) {
    questionError(
      "title_question_fixed",
      "The Name question asks for each record's title, so its wording and kind stay.",
    );
  }
  const wording = input.wording?.trim();
  if (input.wording !== undefined && !wording) {
    questionError("wording_required", "A question needs its wording.");
  }
  const touchesBlock =
    input.required !== undefined ||
    input.help !== undefined ||
    input.placeholder !== undefined;
  const { block } = await requireQuestionOnPage(
    database,
    form,
    input.propertyId,
  );
  const changed =
    touchesColumn && !isTitle
      ? await changeQuestionColumn(
          database,
          form,
          { blockId: block.blockId, propertyId: input.propertyId },
          {
            wording,
            kind: input.kind,
            addChoices: input.addChoices,
            removeChoices: input.removeChoices,
          },
          ctx,
        )
      : [];
  if (changed.length > 0) {
    await writeAppState("refresh-signal", { ts: Date.now() });
  }
  let question: FormQuestionData | null = null;
  if (touchesBlock) {
    try {
      await editFormPage(
        database,
        form,
        async (_content, blocks) => {
          const live = blocks.find(
            (candidate) => candidate.blockId === block.blockId,
          );
          if (!live) {
            questionError(
              "question_not_on_page",
              "The question left the form's page while it was being changed.",
              409,
            );
          }
          if (live.propertyId !== input.propertyId) {
            questionError(
              "question_moved",
              "The question now asks for a different column, so its settings weren't changed.",
              409,
              { propertyId: live.propertyId },
            );
          }
          question = nextQuestionSettings(live.data, input);
          const raw = formQuestionBlockRaw(block.blockId, question);
          return raw === live.raw
            ? null
            : {
                edits: [{ find: live.raw, replace: raw }],
                landed: (after) =>
                  after.some(
                    (candidate) =>
                      candidate.blockId === block.blockId &&
                      formQuestionBlockRaw(
                        candidate.blockId,
                        candidate.data,
                      ) === raw,
                  ),
              };
        },
        ctx,
        { purpose: "settings", key: input.idempotencyKey ?? randomUUID() },
      );
    } catch (error) {
      if (changed.length === 0) throw error;
      const reason = error instanceof Error ? error.message : String(error);
      questionError(
        "question_partly_changed",
        `The column's ${changed.join(", ")} changed, but the question's settings on the page didn't: ${reason}`,
        409,
        {
          changed,
          cause:
            error instanceof ActionContractError ? error.errorCode : "unknown",
        },
      );
    }
  }
  const definition = isTitle
    ? null
    : await readDefinition(getDb(), database, input.propertyId);
  if (!isTitle && !definition) {
    questionError("column_not_askable", "This question's column is gone.", 404);
  }
  return {
    column: definition ? contentFormPageColumn(definition) : titleColumn(),
    blockId: block.blockId,
    question,
    changed,
  };
}
