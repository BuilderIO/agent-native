import { createHash } from "node:crypto";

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
  isEmptyPropertyValue,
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
  readContentFormRow,
  type ContentFormIdentity,
} from "./_content-form-questions.js";
import {
  configureContentForm,
  loadEditableContentForm,
} from "./_content-forms.js";
import { lockRowsAndAssertAgentsMayEditTabs } from "./_database-property-setup.js";
import { assertOrdinaryPropertySetupAllowed } from "./_database-setup-mutation.js";
import { parseDatabaseViewConfig, nanoid } from "./_property-utils.js";
import createDocument from "./create-document.js";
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

async function describeFormPage(input: {
  database: ContentDatabaseRow;
  view: ContentDatabaseView;
  pageDocumentId: string | null;
  seesCollection: boolean;
}): Promise<ContentFormPage> {
  const db = getDb();
  const page = input.pageDocumentId
    ? await readFormPageDocument(input.database, input.pageDocumentId)
    : null;
  const asked = new Set(
    page
      ? formPageQuestionBlocks(page.content).map((block) => block.propertyId)
      : [],
  );
  const definitions = (await collectionDefinitions(db, input.database)).filter(
    (definition) =>
      isAskable(definition) &&
      (input.seesCollection || asked.has(definition.id)),
  );
  return {
    databaseId: input.database.id,
    viewId: input.view.id,
    viewName: input.view.name,
    databaseDocumentId: input.database.documentId,
    pageDocumentId: input.pageDocumentId,
    pageAvailable: page !== null,
    canEdit: await canEditCollection(input.database),
    columns: [titleColumn(), ...definitions.map(contentFormPageColumn)],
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
        .select({ viewId: schema.contentForms.viewId })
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
        pageDocumentId: input.documentId,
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
      pageDocumentId: settings?.canvasDocumentId ?? null,
      seesCollection: true,
    }),
  };
}

function formPageDocumentId(form: ContentFormIdentity, idempotencyKey: string) {
  return `form-page-${createHash("sha256")
    .update(`${form.databaseId}\0${form.viewId}\0${idempotencyKey}`)
    .digest("base64url")
    .slice(0, 24)}`;
}

function mintQuestionBlockId() {
  return `${FORM_QUESTION_BLOCK_TYPE}-${nanoid(8).toLowerCase()}`;
}

export async function createContentFormPage(
  input: ContentFormIdentity & { idempotencyKey?: string | undefined },
  ctx?: ActionRunContext,
): Promise<{ documentId: string; created: boolean; form: ContentFormPage }> {
  const { database, view } = await loadEditableContentForm(input);
  const form = { databaseId: database.id, viewId: view.id };
  const settings = await readContentFormRow(getDb(), form);
  const attached = settings?.canvasDocumentId
    ? await readFormPageDocument(database, settings.canvasDocumentId)
    : null;
  if (attached) {
    const read = await readContentFormPage(form);
    if (!read.form) {
      fail("This form's page could not be read back.", {
        errorCode: "form_unavailable",
        statusCode: 409,
      });
    }
    return { documentId: attached.id, created: false, form: read.form };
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
  const created = await createDocument.run(
    {
      ...(input.idempotencyKey
        ? { id: formPageDocumentId(form, input.idempotencyKey) }
        : {}),
      title: view.name,
      parentId: database.documentId,
      content: formPageSeedContent(questions, mintQuestionBlockId),
      preserveLeadingTitleHeading: false,
    },
    ctx,
  );
  await configureContentForm({ ...form, canvasDocumentId: created.id }, ctx);
  const read = await readContentFormPage(form);
  if (!read.form || read.form.pageDocumentId !== created.id) {
    fail("The form's page was made, but the form could not be pointed at it.", {
      errorCode: "form_unavailable",
      statusCode: 409,
    });
  }
  return { documentId: created.id, created: true, form: read.form };
}

function questionError(
  errorCode: string,
  message: string,
  statusCode = 400,
): never {
  throw new ActionContractError(message, { errorCode, statusCode });
}

async function requireFormPage(
  database: ContentDatabaseRow,
  form: ContentFormIdentity,
) {
  const settings = await readContentFormRow(getDb(), form);
  const page = settings?.canvasDocumentId
    ? await readFormPageDocument(database, settings.canvasDocumentId)
    : null;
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

function editContext(ctx: ActionRunContext | undefined): ActionRunContext {
  const userEmail = ctx?.userEmail ?? getRequestUserEmail();
  return { ...ctx, caller: "tool", ...(userEmail ? { userEmail } : {}) };
}

async function editFormPage(
  database: ContentDatabaseRow,
  form: ContentFormIdentity,
  change: (
    content: string,
    blocks: FormPageQuestionBlock[],
  ) => {
    edits: Array<{ find: string; replace: string }>;
    initialize?: string;
  } | null,
  ctx: ActionRunContext | undefined,
  idempotencyKey: string,
) {
  for (let attempt = 0; ; attempt++) {
    const page = await requireFormPage(database, form);
    const planned = change(page.content, formPageQuestionBlocks(page.content));
    if (!planned) return page.id;
    try {
      await editDocument.run(
        {
          id: page.id,
          baseRevision: documentRevisionToken(page.bodyRevision, page.content),
          idempotencyKey: `${idempotencyKey}:${attempt}`,
          ...(planned.initialize !== undefined
            ? { initializeContent: planned.initialize }
            : { edits: planned.edits }),
        },
        editContext(ctx),
      );
      return page.id;
    } catch (error) {
      if (
        attempt === 0 &&
        error instanceof ActionContractError &&
        error.errorCode === "DOCUMENT_REVISION_CONFLICT"
      ) {
        continue;
      }
      throw error;
    }
  }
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
}

export async function addContentFormQuestion(
  input: AddContentFormQuestionInput,
  ctx?: ActionRunContext,
) {
  const { database, view } = await loadEditableContentForm(input);
  const form = { databaseId: database.id, viewId: view.id };
  const placeOnPage = input.placeOnPage !== false;
  if (placeOnPage) await requireFormPage(database, form);
  let column: ContentFormPageColumn;
  let createdColumn = false;
  if (input.kind) {
    const wording = input.wording?.trim() ?? "";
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
    const made = await createQuestionColumn(database, {
      propertyId: input.propertyId ?? nanoid(),
      wording,
      kind: input.kind,
      choices: cleanChoices(input.choices),
    });
    column = contentFormPageColumn(made.definition);
    createdColumn = made.created;
  } else {
    if (!input.propertyId) {
      questionError(
        "question_column_required",
        "Give kind and wording for a new question, or propertyId for a column the collection has.",
      );
    }
    if (input.propertyId === FORM_TITLE_QUESTION_KEY) {
      column = titleColumn();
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
      column = contentFormPageColumn(definition);
    }
  }
  let blockId: string | null = null;
  const pageDocumentId = placeOnPage
    ? await editFormPage(
        database,
        form,
        (content, blocks) => {
          const existing = blocks.find(
            (block) => block.propertyId === column.id,
          );
          if (existing) {
            if (!createdColumn && !input.kind) {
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
          const after = input.after
            ? blocks.find(
                (block) =>
                  block.propertyId === input.after ||
                  block.blockId === input.after,
              )
            : undefined;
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
        `form-question:${database.id}:${column.id}`,
      )
    : null;
  return { column, createdColumn, blockId, pageDocumentId };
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
      return !isEmptyPropertyValue(JSON.parse(value.valueJson));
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

async function retypeQuestionColumn(
  database: ContentDatabaseRow,
  propertyId: string,
  kind: FormQuestionKind,
) {
  await getDb().transaction(async (transaction) => {
    const tx = transaction as unknown as ContentDb;
    await lockContentDatabaseMutation(tx, database.id);
    const definition = await readDefinition(tx, database, propertyId);
    if (!definition || !isAskable(definition)) {
      questionError(
        "column_not_askable",
        "This question's column is gone.",
        404,
      );
    }
    if (definition.type === kind) return;
    if (!(FORM_QUESTION_KINDS as readonly string[]).includes(definition.type)) {
      questionError(
        "kind_fixed",
        "This column's kind of answer can't be changed from a form.",
      );
    }
    const locked = firstRow(
      await tx
        .select({
          naturalKeyPropertyId: schema.contentDatabases.naturalKeyPropertyId,
        })
        .from(schema.contentDatabases)
        .where(eq(schema.contentDatabases.id, database.id)),
    );
    if (locked?.naturalKeyPropertyId === propertyId) {
      questionError(
        "kind_fixed",
        "This column is the collection's key, so its kind of answer stays.",
      );
    }
    const sourceField = firstRow(
      await tx
        .select({ id: schema.contentDatabaseSourceFields.id })
        .from(schema.contentDatabaseSourceFields)
        .where(eq(schema.contentDatabaseSourceFields.propertyId, propertyId))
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
      propertyId,
      "type",
    );
    await assertColumnHasNoAnswers(tx, database, propertyId);
    const current = parsePropertyOptions(definition.optionsJson);
    const options = isChoiceFormQuestionKind(kind)
      ? {
          options: isChoiceFormQuestionKind(definition.type)
            ? (current.options ?? [])
            : [],
        }
      : {};
    await tx
      .update(schema.documentPropertyDefinitions)
      .set({
        type: kind,
        optionsJson: serializePropertyOptions(options),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(schema.documentPropertyDefinitions.id, propertyId));
  });
}

async function renameQuestionColumn(
  database: ContentDatabaseRow,
  propertyId: string,
  wording: string,
  ctx: ActionRunContext | undefined,
) {
  return getDb().transaction(async (transaction) => {
    const tx = transaction as unknown as ContentDb;
    await lockContentDatabaseMutation(tx, database.id);
    const definition = await readDefinition(tx, database, propertyId);
    if (!definition || !isAskable(definition)) {
      questionError(
        "column_not_askable",
        "This question's column is gone.",
        404,
      );
    }
    if (definition.name === wording) return false;
    if (definition.type === "blocks") {
      await lockRowsAndAssertAgentsMayEditTabs(tx, database.id, ctx);
    }
    await tx
      .update(schema.documentPropertyDefinitions)
      .set({ name: wording, updatedAt: new Date().toISOString() })
      .where(eq(schema.documentPropertyDefinitions.id, propertyId));
    return true;
  });
}

async function editQuestionChoices(
  database: ContentDatabaseRow,
  propertyId: string,
  change: { add: string[]; remove: string[] },
) {
  return getDb().transaction(async (transaction) => {
    const tx = transaction as unknown as ContentDb;
    await lockContentDatabaseMutation(tx, database.id);
    const definition = await readDefinition(tx, database, propertyId);
    if (!definition || !isAskable(definition)) {
      questionError(
        "column_not_askable",
        "This question's column is gone.",
        404,
      );
    }
    if (!isChoiceFormQuestionKind(definition.type)) {
      questionError(
        "not_a_choice_question",
        "Only a question with choices takes choices.",
      );
    }
    const current = parsePropertyOptions(definition.optionsJson);
    const kept = (current.options ?? []).filter(
      (option) => !change.remove.includes(option.id),
    );
    if (change.remove.length > 0) {
      const values = await tx
        .select({ valueJson: schema.documentPropertyValues.valueJson })
        .from(schema.documentPropertyValues)
        .where(
          and(
            eq(schema.documentPropertyValues.propertyId, propertyId),
            eq(schema.documentPropertyValues.ownerEmail, database.ownerEmail),
          ),
        );
      const used = values.some((value) => {
        let parsed: unknown;
        try {
          parsed = JSON.parse(value.valueJson);
        } catch {
          return true;
        }
        const chosen = Array.isArray(parsed) ? parsed : [parsed];
        return chosen.some(
          (id) => typeof id === "string" && change.remove.includes(id),
        );
      });
      if (used) {
        questionError(
          "choice_in_use",
          "Someone already picked that choice, so it stays.",
          409,
        );
      }
      assertKeepsRuledOptions(
        await columnRuleDefinitions(tx, database.id),
        propertyId,
        kept,
      );
    }
    const taken = new Set(
      kept.map((option) => option.name.toLocaleLowerCase()),
    );
    const added = newChoiceOptions(
      cleanChoices(change.add).filter(
        (name) => !taken.has(name.toLocaleLowerCase()),
      ),
    ).map((option, index) => ({
      ...option,
      color:
        OPTION_COLORS[(kept.length + index) % OPTION_COLORS.length] ?? "gray",
    }));
    if (added.length === 0 && kept.length === (current.options ?? []).length) {
      return false;
    }
    await tx
      .update(schema.documentPropertyDefinitions)
      .set({
        optionsJson: serializePropertyOptions({
          ...current,
          options: [...kept, ...added],
        }),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(schema.documentPropertyDefinitions.id, propertyId));
    return true;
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
}

export async function updateContentFormQuestion(
  input: UpdateContentFormQuestionInput,
  ctx?: ActionRunContext,
) {
  const { database, view } = await loadEditableContentForm(input);
  const form = { databaseId: database.id, viewId: view.id };
  const isTitle = input.propertyId === FORM_TITLE_QUESTION_KEY;
  if (
    isTitle &&
    (input.wording !== undefined ||
      input.kind !== undefined ||
      input.addChoices !== undefined ||
      input.removeChoices !== undefined)
  ) {
    questionError(
      "title_question_fixed",
      "The Name question asks for each record's title, so its wording and kind stay.",
    );
  }
  let columnChanged = false;
  if (input.wording !== undefined) {
    const wording = input.wording.trim();
    if (!wording) {
      questionError("wording_required", "A question needs its wording.");
    }
    columnChanged =
      (await renameQuestionColumn(database, input.propertyId, wording, ctx)) ||
      columnChanged;
  }
  if (input.kind !== undefined) {
    await retypeQuestionColumn(database, input.propertyId, input.kind);
    columnChanged = true;
  }
  if (input.addChoices?.length || input.removeChoices?.length) {
    columnChanged =
      (await editQuestionChoices(database, input.propertyId, {
        add: input.addChoices ?? [],
        remove: input.removeChoices ?? [],
      })) || columnChanged;
  }
  if (columnChanged) await writeAppState("refresh-signal", { ts: Date.now() });
  const touchesBlock =
    input.required !== undefined ||
    input.help !== undefined ||
    input.placeholder !== undefined;
  let question: FormQuestionData | null = null;
  let blockId: string | null = null;
  if (touchesBlock) {
    const page = await requireFormPage(database, form);
    const block = formPageQuestionBlocks(page.content).find(
      (candidate) => candidate.propertyId === input.propertyId,
    );
    if (!block) {
      questionError(
        "question_not_on_page",
        "The form's page doesn't ask this question.",
        404,
      );
    }
    const current = await readQuestionData(block);
    const help =
      input.help === undefined ? current.help : input.help?.trim() || undefined;
    const placeholder =
      input.placeholder === undefined
        ? current.placeholder
        : input.placeholder?.trim() || undefined;
    const next: FormQuestionData = {
      propertyId: current.propertyId,
      required: input.required ?? current.required,
      ...(help ? { help } : {}),
      ...(placeholder ? { placeholder } : {}),
    };
    blockId = block.blockId;
    question = next;
    await editFormPage(
      database,
      form,
      (_content, blocks) => {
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
        const raw = formQuestionBlockRaw(block.blockId, next);
        return raw === live.raw
          ? null
          : { edits: [{ find: live.raw, replace: raw }] };
      },
      ctx,
      `form-question-settings:${database.id}:${block.blockId}:${JSON.stringify(next)}`,
    );
  }
  const definition = isTitle
    ? null
    : await readDefinition(getDb(), database, input.propertyId);
  if (!isTitle && !definition) {
    questionError("column_not_askable", "This question's column is gone.", 404);
  }
  return {
    column: definition ? contentFormPageColumn(definition) : titleColumn(),
    blockId,
    question,
  };
}
