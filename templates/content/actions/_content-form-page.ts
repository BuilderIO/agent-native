import { createHash, randomUUID } from "node:crypto";

import { ActionContractError } from "@agent-native/core";
import { fail, type ActionRunContext } from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { assertAccess, resolveAccess } from "@agent-native/core/sharing";
import { and, eq, isNull, sql } from "drizzle-orm";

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
  formPageQuestionBlocks,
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
} from "../shared/form-page-schemas.js";
import {
  FORM_QUESTION_BLOCK_TYPE,
  FORM_TITLE_QUESTION_KEY,
  formQuestionBlockRaw,
  readFormQuestionData,
  type FormQuestionData,
} from "../shared/form-question-block.js";
import { parseRegistryBlockData } from "../shared/nfm-registry.js";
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
  loadContentFormQuestions,
  readContentFormRow,
  type ContentFormIdentity,
  type ContentFormRow,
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

async function readFormPageDocument(
  database: ContentDatabaseRow,
  pageDocumentId: string,
) {
  const db = getDb();
  // guard:allow-unscoped — reads the form's own page only to tell whether it is still in place under its collection; callers checked access to the collection or the page.
  const page = firstRow(
    await db
      .select({
        id: schema.documents.id,
        content: schema.documents.content,
        bodyRevision: schema.documents.bodyRevision,
        parentId: schema.documents.parentId,
        ownerEmail: schema.documents.ownerEmail,
        trashedAt: schema.documents.trashedAt,
      })
      .from(schema.documents)
      .where(eq(schema.documents.id, pageDocumentId))
      .limit(1),
  );
  if (
    !page ||
    page.trashedAt !== null ||
    page.parentId !== database.documentId ||
    page.ownerEmail !== database.ownerEmail
  ) {
    return null;
  }
  return page;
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

function formView(database: ContentDatabaseRow, viewId: string) {
  const view = parseDatabaseViewConfig(database.viewConfigJson).views.find(
    (candidate) => candidate.id === viewId,
  );
  return view?.type === "form" ? view : null;
}

async function formPageFill(input: {
  database: ContentDatabaseRow;
  view: ContentDatabaseView;
  definitions: DefinitionRow[];
  settings: ContentFormRow | undefined;
}): Promise<ContentFormPageFill> {
  try {
    const { questions } = await loadContentFormQuestions({
      ...input,
      channel: "collection",
    });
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
  view: ContentDatabaseView;
  settings: ContentFormRow | undefined;
  seesCollection: boolean;
}): Promise<ContentFormPage> {
  const db = getDb();
  const pageDocumentId = input.settings?.canvasDocumentId ?? null;
  const page = pageDocumentId
    ? await readFormPageDocument(input.database, pageDocumentId)
    : null;
  const asked = new Set(
    page
      ? formPageQuestionBlocks(page.content).map((block) => block.propertyId)
      : [],
  );
  const all = await collectionDefinitions(db, input.database);
  const definitions = all.filter(
    (definition) =>
      isAskable(definition) &&
      (input.seesCollection || asked.has(definition.id)),
  );
  return {
    databaseId: input.database.id,
    viewId: input.view.id,
    viewName: input.view.name,
    databaseDocumentId: input.database.documentId,
    pageDocumentId,
    pageAvailable: page !== null,
    canEdit: await canEditCollection(input.database),
    columns: [titleColumn(), ...definitions.map(contentFormPageColumn)],
    fill: page
      ? await formPageFill({
          database: input.database,
          view: input.view,
          definitions: all,
          settings: input.settings,
        })
      : null,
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

export async function readContentFormPage(
  input: { documentId: string } | ContentFormIdentity,
): Promise<{ form: ContentFormPage | null }> {
  if ("documentId" in input) {
    const access = await assertAccess("document", input.documentId, "viewer");
    const parentId: unknown = access.resource.parentId;
    if (typeof parentId !== "string" || !parentId) return { form: null };
    const database = await liveCollection(
      eq(schema.contentDatabases.documentId, parentId),
    );
    if (!database) return { form: null };
    const db = getDb();
    const settings = firstRow(
      await db
        .select()
        .from(schema.contentForms)
        .where(
          and(
            eq(schema.contentForms.databaseId, database.id),
            eq(schema.contentForms.canvasDocumentId, input.documentId),
          ),
        )
        .limit(1),
    );
    const view = settings ? formView(database, settings.viewId) : null;
    if (!view) return { form: null };
    return {
      form: await describeFormPage({
        database,
        view,
        settings,
        seesCollection: await canViewCollection(database),
      }),
    };
  }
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
  const view = formView(database, input.viewId);
  if (!view) {
    fail(`View "${input.viewId}" is not a form view of this collection.`, {
      errorCode: "not_a_form_view",
      statusCode: 400,
    });
  }
  const settings = await readContentFormRow(getDb(), {
    databaseId: database.id,
    viewId: view.id,
  });
  return {
    form: await describeFormPage({
      database,
      view,
      settings,
      seesCollection: true,
    }),
  };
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

/** A retried creation must send create-document the same body, block IDs included. */
function seedQuestionBlockId(pageDocumentId: string, index: number) {
  return `${FORM_QUESTION_BLOCK_TYPE}-${createHash("sha256")
    .update(`${pageDocumentId}\0${index}`)
    .digest("hex")
    .slice(0, 10)}`;
}

async function readBackFormPage(form: ContentFormIdentity, documentId: string) {
  const read = await readContentFormPage(form);
  if (!read.form || read.form.pageDocumentId !== documentId) {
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
    ? readFormPageDocument(database, settings.canvasDocumentId)
    : null;
}

/** Trashes a page this caller made for the form that another caller's page beat to it. */
async function discardUnattachedPage(
  database: ContentDatabaseRow,
  form: ContentFormIdentity,
  pageDocumentId: string,
  ctx: ActionRunContext | undefined,
) {
  const page = await readFormPageDocument(database, pageDocumentId);
  if (!page) return;
  const settings = await readContentFormRow(getDb(), form);
  if (settings?.canvasDocumentId === page.id) return;
  await getDb().transaction(async (transaction) => {
    const tx = transaction as unknown as ContentDb;
    const locks = await lockLifecycleGroup(tx, {
      operation: "trash",
      roots: [{ id: page.id, ownerEmail: page.ownerEmail }],
    });
    await trashDocumentSubtree(
      tx,
      page.id,
      page.ownerEmail,
      undefined,
      locks,
      ctx?.caller,
      ctx,
    );
  });
  await writeAppState("refresh-signal", { ts: Date.now() });
}

export async function createContentFormPage(
  input: ContentFormIdentity & { idempotencyKey?: string | undefined },
  ctx?: ActionRunContext,
): Promise<{ documentId: string; created: boolean; form: ContentFormPage }> {
  const { database, view } = await loadEditableContentForm(input);
  const form = { databaseId: database.id, viewId: view.id };
  // Serializes this process's callers; attaching below keeps a page another
  // process attached first, so a caller that loses there trashes its own.
  return withPositionLock(
    `contentFormPage:${database.id}:${view.id}`,
    async () => {
      const actor = editContext(ctx).userEmail ?? null;
      const keyedPageId = input.idempotencyKey
        ? formPageDocumentId(form, actor, input.idempotencyKey)
        : null;
      const attached = await attachedFormPage(database, form);
      if (attached) {
        if (keyedPageId && keyedPageId !== attached.id) {
          await discardUnattachedPage(database, form, keyedPageId, ctx);
        }
        return {
          documentId: attached.id,
          created: false,
          form: await readBackFormPage(form, attached.id),
        };
      }
      const definitions = await collectionDefinitions(getDb(), database);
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
      const pageDocumentId =
        keyedPageId ?? formPageDocumentId(form, actor, randomUUID());
      const created = await createDocument.run(
        {
          id: pageDocumentId,
          title: view.name,
          parentId: database.documentId,
          content: formPageSeedContent(questions, (index) =>
            seedQuestionBlockId(pageDocumentId, index),
          ),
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
        // A refusal is final, so the page would stay behind unattached. Any
        // other failure leaves it for a retry with the same key to attach.
        if (error instanceof ActionContractError) {
          await discardUnattachedPage(database, form, created.id, ctx);
        }
        throw error;
      }
      if (settings.canvasDocumentId !== created.id) {
        await discardUnattachedPage(database, form, created.id, ctx);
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

/**
 * The blocks on the form's page that ask for this column, first one first.
 * The editor puts a new question on the page before its save reaches SQL, so
 * a miss asks an open editor to save before it refuses.
 */
async function requireQuestionOnPage(
  database: ContentDatabaseRow,
  form: ContentFormIdentity,
  propertyId: string,
) {
  const asking = (content: string) =>
    formPageQuestionBlocks(content).filter(
      (block) => block.propertyId === propertyId,
    );
  let page = await requireFormPage(database, form);
  let blocks = asking(page.content);
  if (blocks.length === 0) {
    const flushed = await flushOpenDocumentEditorToSql({
      documentId: page.id,
      ownerEmail: page.ownerEmail,
    });
    if (flushed.status !== "no_open_editor") {
      page = await requireFormPage(database, form);
      blocks = asking(page.content);
    }
  }
  const [first] = blocks;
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

/** edit-document keys are at most 200 characters and name one logical edit. */
function pageEditKey(parts: readonly unknown[]) {
  return `form-page-edit:${createHash("sha256")
    .update(JSON.stringify(parts))
    .digest("base64url")
    .slice(0, 43)}`;
}

const PAGE_EDIT_ATTEMPTS = 3;

async function editFormPage(
  database: ContentDatabaseRow,
  form: ContentFormIdentity,
  change: (
    content: string,
    blocks: FormPageQuestionBlock[],
  ) => Promise<PlannedPageEdit | null> | PlannedPageEdit | null,
  ctx: ActionRunContext | undefined,
  request: { purpose: string; key: string },
): Promise<{ pageDocumentId: string }> {
  for (let attempt = 0; ; attempt++) {
    const page = await requireFormPage(database, form);
    const planned = await change(
      page.content,
      formPageQuestionBlocks(page.content),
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
        !last &&
        error instanceof ActionContractError &&
        error.errorCode === "DOCUMENT_REVISION_CONFLICT"
      ) {
        continue;
      }
      throw error;
    }
    const outcome = (result as { receipt?: { outcome?: string } }).receipt
      ?.outcome;
    if (outcome === "applied" || outcome === "displaced-preserved") {
      return { pageDocumentId: page.id };
    }
    // Nothing landed, so plan again from the page as it is now: the change
    // may already be there, or apply cleanly to the newer body.
    if (last) {
      questionError(
        "form_page_not_changed",
        "The form's page kept changing while this was being saved, so nothing on it changed. Read it again and retry.",
        409,
        { outcome: outcome ?? null },
      );
    }
  }
}

interface PlannedPageEdit {
  edits: Array<{ find: string; replace: string }>;
  initialize?: string;
}

async function readQuestionData(block: FormPageQuestionBlock) {
  const parsed = await parseRegistryBlockData(block.raw);
  const data =
    parsed?.type === FORM_QUESTION_BLOCK_TYPE
      ? readFormQuestionData(parsed.data)
      : null;
  if (!data) {
    questionError(
      "form_question_unreadable",
      "A question on this form's page can't be read. Fix it on the page first.",
      409,
    );
  }
  return data;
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

function afterBlock(blocks: FormPageQuestionBlock[], after: string) {
  return blocks.find(
    (block) => block.propertyId === after || block.blockId === after,
  );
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
  // Everything the page needs is checked before the column is made, so a
  // refused placement leaves no column behind.
  if (placeOnPage) {
    const page = await requireFormPage(database, form);
    const blocks = formPageQuestionBlocks(page.content);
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
      propertyId: input.propertyId ?? nanoid(),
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
        blockId = mintQuestionBlockId();
        const raw = formQuestionBlockRaw(blockId, {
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
          };
        }
        if (!content.trim()) return { edits: [], initialize: raw };
        return {
          edits: [{ find: content, replace: appendNfmBlocks(content, raw) }],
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

/** Empty only when every part of the stored value is empty, so an old range end counts as an answer. */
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
  // A value write takes its row's membership lock, so none lands between this
  // check and the new type.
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

/** Renames, retypes and edits the choices of a question's column in one commit, or changes nothing. */
async function changeQuestionColumn(
  database: ContentDatabaseRow,
  propertyId: string,
  change: {
    wording?: string | undefined;
    kind?: FormQuestionKind | undefined;
    addChoices?: string[] | undefined;
    removeChoices?: string[] | undefined;
  },
  ctx: ActionRunContext | undefined,
): Promise<QuestionColumnChange[]> {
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
  if (touchesBlock) await readQuestionData(block);
  const changed =
    touchesColumn && !isTitle
      ? await changeQuestionColumn(
          database,
          input.propertyId,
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
          const current = await readQuestionData(live);
          if (current.propertyId !== input.propertyId) {
            questionError(
              "question_moved",
              "The question now asks for a different column, so its settings weren't changed.",
              409,
              { propertyId: current.propertyId },
            );
          }
          question = nextQuestionSettings(current, input);
          const raw = formQuestionBlockRaw(block.blockId, question);
          return raw === live.raw
            ? null
            : { edits: [{ find: live.raw, replace: raw }] };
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
