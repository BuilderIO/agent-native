import { randomBytes } from "node:crypto";

import {
  fail,
  isActionContractError,
  type ActionRunContext,
} from "@agent-native/core/action";
import { writeAppState } from "@agent-native/core/application-state";
import { isOrgMember } from "@agent-native/core/org";
import { runWithRequestContext } from "@agent-native/core/server";
import { getRequestContext } from "@agent-native/core/server/request-context";
import {
  assertAccess,
  resolveAccess,
  roleSatisfies,
} from "@agent-native/core/sharing";
import { and, eq, isNull } from "drizzle-orm";

import { getDb, schema } from "../server/db/index.js";
import {
  announceContentRecordsCreated,
  contentRecordOrigin,
} from "../server/lib/content-record-events.js";
import { documentAttributionActor } from "../server/lib/document-attribution.js";
import { firstRow } from "../server/lib/first-row.js";
import { boundPrivateMediaAgentLinks } from "../server/lib/private-media-agent-links.js";
import { isPublicViewerOwner } from "../server/lib/public-documents.js";
import type { ContentDatabaseView } from "../shared/api.js";
import {
  CONTENT_FORM_ANSWERING_ANONYMOUSLY,
  CONTENT_FORM_AUDIENCES,
  contentFormLinkPath,
  parseContentFormLink,
  type ContentFormAnswerEntry,
  type ContentFormAudience,
  type ContentFormProblem,
  type ContentFormRead,
  type ContentFormReceipt,
  type ContentFormRefusal,
  type ContentFormRefusalCode,
  type ContentFormSender,
  type ContentFormSettings,
  type ContentFormSubmitResult,
} from "../shared/content-forms.js";
import {
  contentFormCanvasClips,
  contentFormCanvasMediaIds,
  contentFormLinkCanvas,
  withoutUngrantedContentFormMedia,
} from "../shared/form-link-canvas.js";
import { FORM_TITLE_QUESTION_KEY } from "../shared/form-question-block.js";
import { serializePropertyOptions } from "../shared/properties.js";
import { lockContentDatabaseMutation } from "./_content-database-mutation-lock.js";
import {
  CONTENT_FORM_FLOOD_WINDOW_MS,
  CONTENT_FORM_FORM_LIMIT,
  CONTENT_FORM_SOURCE_LIMIT,
  contentFormSourceKey,
  takeContentFormFloodSlot,
} from "./_content-form-flood.js";
import {
  assertContentFormUnchanged,
  contentFormAnswerSchema,
  contentFormReceiptAnswers,
  linkContentFormQuestions,
  loadContentFormQuestions,
  publicContentFormQuestion,
  readContentFormCanvas,
  readContentFormRow,
  type AnswerableContentFormQuestion,
  type ContentFormCanvas,
  type ContentFormIdentity,
  type ContentFormRow,
} from "./_content-form-questions.js";
import {
  assertNoContentFormSubmission,
  assertSameContentFormSubmission,
  contentFormAnswersDigest,
  contentFormOverHourlyLimit,
  contentFormReceipt,
  ContentFormSubmissionExists,
  countRecentContentFormSubmissions,
  deleteContentFormDraftRow,
  insertContentFormSubmission,
  listSenderContentFormSubmissions,
  sortedContentFormEntries,
  type ContentFormSubmissionRow,
} from "./_content-form-receipts.js";
import { assertCollectionAcceptsNewRows } from "./_document-source.js";
import { nanoid, parseDatabaseViewConfig } from "./_property-utils.js";
import { lockDocumentRows } from "./_row-lock-order.js";
import {
  prepareCollectionFormRecord,
  propertyDefinitionFingerprint,
  writeCollectionFormRecord,
  type CollectionFormRecordCreated,
  type PropertyDefinitionRow,
} from "./submit-content-database-form.js";

type ContentDb = ReturnType<typeof getDb>;
type ContentDatabaseRow = typeof schema.contentDatabases.$inferSelect;

const REFUSAL_STATUS: Record<ContentFormRefusalCode, number> = {
  form_not_found: 404,
  form_unavailable: 409,
  form_closed: 403,
  sign_in_required: 401,
  organization_only: 403,
  already_answered: 409,
  too_many_submissions: 429,
  idempotency_conflict: 409,
  form_changed: 409,
  drafts_unavailable: 403,
  sender_changed: 409,
};

const SENT_RECEIPTS_LIMIT = 20;
const TITLE_MAX_LENGTH = 500;

export function refuseContentForm(
  refusal: ContentFormRefusal,
  details?: Record<string, unknown>,
): never {
  return fail(refusal.message, {
    errorCode: refusal.code,
    statusCode: REFUSAL_STATUS[refusal.code],
    ...(details ? { details } : {}),
  });
}

const FORM_CLOSED: ContentFormRefusal = {
  code: "form_closed",
  message: "This form isn't accepting answers right now.",
};

function alreadyAnswered(submission: ContentFormSubmissionRow) {
  return {
    code: "already_answered",
    message: `You already answered this form on ${submission.createdAt.slice(0, 10)} (receipt ${submission.id}), and it takes one answer per person. What you sent is listed with the form.`,
  } satisfies ContentFormRefusal;
}

export function newContentFormLinkToken(): string {
  return randomBytes(32).toString("base64url");
}

export function assertContentFormAcceptingAnswers(
  linked: Pick<LinkedContentForm, "settings">,
) {
  if (linked.settings.acceptingAnswers !== 1) refuseContentForm(FORM_CLOSED);
}

function parseContentFormAudience(value: string): ContentFormAudience {
  const audience = CONTENT_FORM_AUDIENCES.find(
    (candidate) => candidate === value,
  );
  if (!audience) {
    // guard:allow-bare-error — invariant: configureContentForm writes only known audiences
    throw new Error(`Form audience "${value}" is not one Content knows.`);
  }
  return audience;
}

export function contentFormSettings(
  form: ContentFormIdentity,
  row: ContentFormRow | undefined,
  database: Pick<ContentDatabaseRow, "orgId">,
): ContentFormSettings {
  const canLimitToOrganization = !!database.orgId;
  if (!row) {
    return {
      ...form,
      canLimitToOrganization,
      configured: false,
      audience: "signed_in",
      oneAnswerPerPerson: false,
      acceptingAnswers: true,
      thankYouMessage: "",
      canvasDocumentId: null,
      link: null,
    };
  }
  return {
    ...form,
    canLimitToOrganization,
    configured: true,
    audience: parseContentFormAudience(row.audience),
    oneAnswerPerPerson: row.oneAnswerPerPerson === 1,
    acceptingAnswers: row.acceptingAnswers === 1,
    thankYouMessage: row.thankYouMessage,
    canvasDocumentId: row.canvasDocumentId,
    link: { token: row.linkToken, path: contentFormLinkPath(row.linkToken) },
  };
}

function invalidSettings(message: string): never {
  return fail(message, { errorCode: "invalid_form_settings", statusCode: 400 });
}

export function contentFormCollectionNotFound(databaseId: string): never {
  fail(`Collection "${databaseId}" not found.`, {
    errorCode: "collection_not_found",
    statusCode: 404,
  });
}

export function contentFormViewOf(
  database: Pick<ContentDatabaseRow, "viewConfigJson">,
  viewId: string,
) {
  const view = parseDatabaseViewConfig(database.viewConfigJson).views.find(
    (candidate) => candidate.id === viewId,
  );
  if (view?.type !== "form") {
    fail(`View "${viewId}" is not a form view of this collection.`, {
      errorCode: "not_a_form_view",
      statusCode: 400,
    });
  }
  return view;
}

export async function loadEditableContentForm(form: ContentFormIdentity) {
  const database = firstRow(
    await getDb()
      .select()
      .from(schema.contentDatabases)
      .where(
        and(
          eq(schema.contentDatabases.id, form.databaseId),
          isNull(schema.contentDatabases.deletedAt),
        ),
      )
      .limit(1),
  );
  if (!database) contentFormCollectionNotFound(form.databaseId);
  await assertAccess("document", database.documentId, "editor");
  return { database, view: contentFormViewOf(database, form.viewId) };
}

async function assertContentFormCanvas(
  db: ContentDb,
  database: ContentDatabaseRow,
  canvasDocumentId: string,
) {
  const canvas = firstRow(
    await db
      .select({
        parentId: schema.documents.parentId,
        spaceId: schema.documents.spaceId,
        ownerEmail: schema.documents.ownerEmail,
        trashedAt: schema.documents.trashedAt,
      })
      .from(schema.documents)
      .where(eq(schema.documents.id, canvasDocumentId))
      .limit(1),
  );
  if (
    !canvas ||
    canvas.trashedAt !== null ||
    canvas.parentId !== database.documentId ||
    canvas.spaceId !== database.spaceId ||
    canvas.ownerEmail !== database.ownerEmail
  ) {
    invalidSettings("A form's page must be a page inside its collection.");
  }
  const row = firstRow(
    await db
      .select({ id: schema.contentDatabaseItems.id })
      .from(schema.contentDatabaseItems)
      .where(
        and(
          eq(schema.contentDatabaseItems.databaseId, database.id),
          eq(schema.contentDatabaseItems.documentId, canvasDocumentId),
        ),
      )
      .limit(1),
  );
  if (row) invalidSettings("A collection row can't be a form's page.");
}

export interface ConfigureContentFormInput extends ContentFormIdentity {
  audience?: ContentFormAudience | undefined;
  oneAnswerPerPerson?: boolean | undefined;
  acceptingAnswers?: boolean | undefined;
  thankYouMessage?: string | undefined;
  canvasDocumentId?: string | null | undefined;
  keepLivePage?: boolean | undefined;
  rotateLink?: boolean | undefined;
}

async function isLiveContentFormCanvas(
  db: ContentDb,
  database: ContentDatabaseRow,
  documentId: string,
) {
  // guard:allow-unscoped — reads, under the collection's lock, whether the page a form already points at is still a live page inside that collection; the caller checked edit access to the collection.
  const page = firstRow(
    await db
      .select({
        parentId: schema.documents.parentId,
        ownerEmail: schema.documents.ownerEmail,
        trashedAt: schema.documents.trashedAt,
      })
      .from(schema.documents)
      .where(eq(schema.documents.id, documentId))
      .limit(1),
  );
  return (
    !!page &&
    page.trashedAt === null &&
    page.parentId === database.documentId &&
    page.ownerEmail === database.ownerEmail
  );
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

export async function configureContentForm(
  input: ConfigureContentFormInput,
  ctx?: ActionRunContext,
): Promise<ContentFormSettings> {
  const { database, view } = await loadEditableContentForm(input);
  const form = { databaseId: database.id, viewId: view.id };
  if (input.canvasDocumentId) {
    await assertAccess("document", input.canvasDocumentId, "editor");
    await assertContentFormCanvas(getDb(), database, input.canvasDocumentId);
  }
  const actor = documentAttributionActor(ctx);
  const columnAdded = await getDb().transaction(async (tx) => {
    const lockedDb = tx as unknown as ContentDb;
    await lockContentDatabaseMutation(lockedDb, database.id);
    const locked = firstRow(
      await lockedDb
        .select({
          deletedAt: schema.contentDatabases.deletedAt,
          viewConfigJson: schema.contentDatabases.viewConfigJson,
        })
        .from(schema.contentDatabases)
        .where(eq(schema.contentDatabases.id, database.id))
        .limit(1),
    );
    const lockedView = locked
      ? parseDatabaseViewConfig(locked.viewConfigJson).views.find(
          (candidate) => candidate.id === form.viewId,
        )
      : undefined;
    if (!locked || locked.deletedAt !== null || lockedView?.type !== "form") {
      fail(
        `View "${form.viewId}" is no longer a form view of this collection.`,
        {
          errorCode: "not_a_form_view",
          statusCode: 409,
        },
      );
    }
    const current = contentFormSettings(
      form,
      await readContentFormRow(lockedDb, form),
      database,
    );
    const keepsLivePage =
      input.keepLivePage === true &&
      !!current.canvasDocumentId &&
      current.canvasDocumentId !== input.canvasDocumentId &&
      (await isLiveContentFormCanvas(
        lockedDb,
        database,
        current.canvasDocumentId,
      ));
    if (input.canvasDocumentId && !keepsLivePage) {
      await lockDocumentRows(lockedDb, [input.canvasDocumentId]);
      await assertContentFormCanvas(lockedDb, database, input.canvasDocumentId);
    }
    const audience = input.audience ?? current.audience;
    const oneAnswerPerPerson =
      input.oneAnswerPerPerson ?? current.oneAnswerPerPerson;
    if (oneAnswerPerPerson && audience === "anonymous") {
      invalidSettings(
        "One answer per person needs people to sign in, so an anonymous form can't use it.",
      );
    }
    if (audience === "organization" && !database.orgId) {
      invalidSettings(
        "This collection doesn't belong to an organization, so its form can't be limited to one.",
      );
    }
    const now = new Date().toISOString();
    const values = {
      audience,
      oneAnswerPerPerson: oneAnswerPerPerson ? 1 : 0,
      acceptingAnswers:
        (input.acceptingAnswers ?? current.acceptingAnswers) ? 1 : 0,
      thankYouMessage: input.thankYouMessage ?? current.thankYouMessage,
      canvasDocumentId:
        input.canvasDocumentId === undefined || keepsLivePage
          ? current.canvasDocumentId
          : input.canvasDocumentId,
      updatedBy: actor,
      updatedAt: now,
    };
    if (!current.link) {
      await tx.insert(schema.contentForms).values({
        ...form,
        ...values,
        linkToken: newContentFormLinkToken(),
        createdAt: now,
      });
    } else {
      await tx
        .update(schema.contentForms)
        .set({
          ...values,
          ...(input.rotateLink ? { linkToken: newContentFormLinkToken() } : {}),
        })
        .where(
          and(
            eq(schema.contentForms.databaseId, form.databaseId),
            eq(schema.contentForms.viewId, form.viewId),
          ),
        );
    }
    if (!input.canvasDocumentId) return false;
    const column = await ensureContentFormResponseColumnLocked(
      lockedDb,
      database,
    );
    return column.added;
  });
  if (columnAdded) await writeAppState("refresh-signal", { ts: Date.now() });
  return contentFormSettings(
    form,
    await readContentFormRow(getDb(), form),
    database,
  );
}

export async function getContentFormSettings(
  form: ContentFormIdentity,
): Promise<ContentFormSettings> {
  const { database, view } = await loadEditableContentForm(form);
  const identity = { databaseId: database.id, viewId: view.id };
  return contentFormSettings(
    identity,
    await readContentFormRow(getDb(), identity),
    database,
  );
}

export interface LinkedContentForm {
  identity: ContentFormIdentity;
  settings: ContentFormRow;
  audience: ContentFormAudience;
  database: ContentDatabaseRow;
  databaseDocument: Pick<
    typeof schema.documents.$inferSelect,
    "hideFromSearch" | "visibility"
  >;
  view: ContentDatabaseView;
  definitions: PropertyDefinitionRow[];
}

const FORM_UNAVAILABLE: ContentFormRefusal = {
  code: "form_unavailable",
  message: "This form is no longer available.",
};

export async function resolveLinkedContentForm(
  link: string,
): Promise<LinkedContentForm> {
  const token = parseContentFormLink(link);
  const db = getDb();
  const settings = token
    ? firstRow(
        await db
          .select()
          .from(schema.contentForms)
          .where(eq(schema.contentForms.linkToken, token))
          .limit(1),
      )
    : undefined;
  if (!settings) {
    refuseContentForm({
      code: "form_not_found",
      message:
        "This form link doesn't work. Ask whoever shared it for a new link.",
    });
  }
  const database = firstRow(
    await db
      .select()
      .from(schema.contentDatabases)
      .where(
        and(
          eq(schema.contentDatabases.id, settings.databaseId),
          isNull(schema.contentDatabases.deletedAt),
        ),
      )
      .limit(1),
  );
  if (!database) refuseContentForm(FORM_UNAVAILABLE);
  const databaseDocument = firstRow(
    await db
      .select({
        hideFromSearch: schema.documents.hideFromSearch,
        visibility: schema.documents.visibility,
        trashedAt: schema.documents.trashedAt,
      })
      .from(schema.documents)
      .where(eq(schema.documents.id, database.documentId))
      .limit(1),
  );
  const view = parseDatabaseViewConfig(database.viewConfigJson).views.find(
    (candidate) => candidate.id === settings.viewId,
  );
  if (
    !databaseDocument ||
    databaseDocument.trashedAt !== null ||
    view?.type !== "form"
  ) {
    refuseContentForm(FORM_UNAVAILABLE);
  }
  const definitions = await db
    .select()
    .from(schema.documentPropertyDefinitions)
    .where(
      and(
        eq(schema.documentPropertyDefinitions.databaseId, database.id),
        eq(schema.documentPropertyDefinitions.ownerEmail, database.ownerEmail),
      ),
    )
    .orderBy(schema.documentPropertyDefinitions.position);
  return {
    identity: { databaseId: database.id, viewId: view.id },
    settings,
    audience: parseContentFormAudience(settings.audience),
    database,
    databaseDocument,
    view,
    definitions,
  };
}

function signedInSenderEmail(ctx?: ActionRunContext): string | null {
  const email = documentAttributionActor(ctx);
  return email && !isPublicViewerOwner(email) ? email : null;
}

export async function contentFormSender(
  linked: LinkedContentForm,
  ctx?: ActionRunContext,
): Promise<ContentFormAnswering> {
  if (linked.audience === "anonymous") {
    return { sender: { kind: "anonymous" }, refusal: null };
  }
  const email = signedInSenderEmail(ctx);
  if (!email) {
    return {
      sender: { kind: "anonymous" },
      refusal: {
        code: "sign_in_required",
        message: "Sign in to answer this form.",
      },
    };
  }
  const sender: ContentFormSender = { kind: "signed_in", email };
  if (
    linked.audience === "organization" &&
    !(
      linked.database.orgId && (await isOrgMember(linked.database.orgId, email))
    )
  ) {
    return {
      sender,
      refusal: {
        code: "organization_only",
        message:
          "Only members of the organization this form belongs to can answer it.",
      },
    };
  }
  return { sender, refusal: null };
}

export interface ContentFormAnswering {
  sender: ContentFormSender;
  refusal: ContentFormRefusal | null;
}

function answersAs(answeringAs: string, sender: ContentFormSender) {
  const named = answeringAs.trim().toLowerCase();
  return sender.kind === "anonymous"
    ? named === CONTENT_FORM_ANSWERING_ANONYMOUSLY
    : named === sender.email.trim().toLowerCase();
}

function senderChanged(
  answeringAs: string,
  sender: ContentFormSender,
): ContentFormRefusal {
  const nextStep =
    "Read the form again to see who you'd answer as, and check with your person before you send.";
  return {
    code: "sender_changed",
    message:
      answeringAs.trim().toLowerCase() === CONTENT_FORM_ANSWERING_ANONYMOUSLY
        ? `This form now records who you are, so nothing was read or saved. ${nextStep}`
        : `You're now answering as someone else, so nothing was read or saved. ${nextStep}`,
  };
}

export function assertContentFormAnswering(
  answering: ContentFormAnswering,
  answeringAs: string | undefined,
  compare: "recorded" | "shown" = "recorded",
): ContentFormSender {
  const { sender, refusal } = answering;
  if (refusal?.code === "sign_in_required") refuseContentForm(refusal);
  if (
    answeringAs !== undefined &&
    !(compare === "shown" && sender.kind === "anonymous") &&
    !answersAs(answeringAs, sender)
  ) {
    refuseContentForm(senderChanged(answeringAs, sender), {
      answeringAs: sender.kind,
    });
  }
  if (refusal) refuseContentForm(refusal);
  return sender;
}

async function linkFormQuestions(linked: LinkedContentForm): Promise<{
  questions: AnswerableContentFormQuestion[];
  canvas: ContentFormCanvas | null;
}> {
  const loaded = await loadContentFormQuestions({
    database: linked.database,
    view: linked.view,
    definitions: linked.definitions,
    settings: linked.settings,
    channel: "link",
  });
  return {
    questions: linkContentFormQuestions(loaded.questions),
    canvas: loaded.canvas,
  };
}

function contentFormTitle(
  linked: LinkedContentForm,
  canvas: ContentFormCanvas | null,
) {
  return canvas?.title.trim() || linked.view.name;
}

function linkCanvasForReader(
  canvas: ContentFormCanvas,
  questions: AnswerableContentFormQuestion[],
) {
  return contentFormLinkCanvas(
    canvas.content,
    questions.map((question) => question.key),
    getRequestContext()?.requestOrigin ?? null,
  );
}

async function sentBy(linked: LinkedContentForm, sender: ContentFormSender) {
  return sender.kind === "signed_in"
    ? listSenderContentFormSubmissions(
        getDb(),
        linked.identity,
        sender.email,
        SENT_RECEIPTS_LIMIT,
      )
    : [];
}

async function readClosedContentForm(
  linked: LinkedContentForm,
  sender: ContentFormSender,
  hostIsFormPage: boolean,
): Promise<ContentFormRead> {
  const canvas = linked.settings.canvasDocumentId
    ? await readContentFormCanvas(linked.database, linked.settings)
    : null;
  const sent = await sentBy(linked, sender);
  return {
    title: contentFormTitle(linked, canvas),
    canvas: null,
    media: null,
    questions: [],
    answerSchema: contentFormAnswerSchema([]),
    answering: {
      as: linked.audience === "anonymous" ? "anonymous" : "signed_in",
      canSubmit: false,
      refusal: FORM_CLOSED,
    },
    sent: sent.map((submission) => contentFormReceipt(submission)),
    hostIsFormPage,
  };
}

export async function readContentFormByLink(
  input: {
    link: string;
    answeringAs?: string | undefined;
    hostDocumentId?: string | undefined;
  },
  ctx?: ActionRunContext,
): Promise<ContentFormRead> {
  const linked = await resolveLinkedContentForm(input.link);
  const sender = assertContentFormAnswering(
    await contentFormSender(linked, ctx),
    input.answeringAs,
    "shown",
  );
  const hostIsFormPage =
    input.hostDocumentId !== undefined &&
    input.hostDocumentId === linked.settings.canvasDocumentId;
  if (linked.settings.acceptingAnswers !== 1) {
    return readClosedContentForm(linked, sender, hostIsFormPage);
  }
  const { questions, canvas } = await linkFormQuestions(linked);
  const sent = await sentBy(linked, sender);
  const latest = firstRow(sent);
  const answeringRefusal =
    linked.settings.oneAnswerPerPerson === 1 && latest
      ? alreadyAnswered(latest)
      : null;
  const shown = canvas ? await linkCanvasForReader(canvas, questions) : null;
  const media =
    canvas && shown !== null
      ? await boundPrivateMediaAgentLinks({
          documentId: canvas.documentId,
          mediaIds: contentFormCanvasMediaIds(shown),
        })
      : undefined;
  return {
    title: contentFormTitle(linked, canvas),
    canvas:
      shown === null
        ? null
        : withoutUngrantedContentFormMedia(
            shown,
            (media?.links ?? []).map((granted) => granted.src),
          ),
    media: media ? { expiresAt: media.expiresAt, links: media.links } : null,
    questions: questions.map(publicContentFormQuestion),
    answerSchema: contentFormAnswerSchema(questions),
    answering: {
      as: linked.audience === "anonymous" ? "anonymous" : "signed_in",
      canSubmit: answeringRefusal === null,
      refusal: answeringRefusal,
    },
    sent: sent.map((submission) => contentFormReceipt(submission)),
    hostIsFormPage,
  };
}

export async function readContentFormLocation(link: string): Promise<{
  databaseId: string;
  databaseDocumentId: string;
  viewId: string;
  viewName: string;
  canvasDocumentId: string | null;
} | null> {
  const linked = await resolveLinkedContentForm(link);
  const access = await resolveAccess("document", linked.database.documentId);
  if (!access || !roleSatisfies(access.role, "editor")) return null;
  return {
    databaseId: linked.database.id,
    databaseDocumentId: linked.database.documentId,
    viewId: linked.identity.viewId,
    viewName: linked.view.name,
    canvasDocumentId: linked.settings.canvasDocumentId,
  };
}

export async function readContentFormClipPage(
  link: string,
  recordingId: string,
  ctx?: ActionRunContext,
): Promise<{ documentId: string; orgId: string | null } | null> {
  const linked = await resolveLinkedContentForm(link);
  const { refusal } = await contentFormSender(linked, ctx);
  if (refusal) refuseContentForm(refusal);
  assertContentFormAcceptingAnswers(linked);
  const { questions, canvas } = await linkFormQuestions(linked);
  if (!canvas) return null;
  const shown = await linkCanvasForReader(canvas, questions);
  return (await contentFormCanvasClips(shown)).has(recordingId)
    ? { documentId: canvas.documentId, orgId: linked.database.orgId }
    : null;
}

function submittedMessage(receipt: ContentFormReceipt) {
  const thanks =
    receipt.thankYouMessage.trim() || "Thanks, your answers were sent.";
  const as =
    receipt.sender.kind === "anonymous"
      ? "anonymously"
      : `as ${receipt.sender.email}`;
  return `${thanks} Recorded ${as} (receipt ${receipt.receiptId}).`;
}

function replayedSubmission(
  submission: ContentFormSubmissionRow,
  attempt: { sender: ContentFormSender; digest: string },
): ContentFormSubmitResult {
  const receipt = contentFormReceipt(
    submission,
    assertSameContentFormSubmission(submission, attempt),
  );
  return {
    outcome: "submitted",
    replayed: true,
    message: `These answers were already sent with this idempotencyKey, so nothing new was saved. ${submittedMessage(receipt)}`,
    receipt,
  };
}

async function refuseFlood(
  linked: LinkedContentForm,
  idempotencyKey: string,
  message: string,
  retryAfterSeconds: number,
): Promise<never> {
  await assertNoContentFormSubmission(getDb(), linked.identity, idempotencyKey);
  return refuseContentForm(
    { code: "too_many_submissions", message },
    { retryAfterSeconds },
  );
}

async function assertFloodAllows(
  linked: LinkedContentForm,
  ctx: ActionRunContext | undefined,
  idempotencyKey: string,
) {
  const sourceKey = contentFormSourceKey({
    email: signedInSenderEmail(ctx),
    headers: ctx?.requestHeaders,
  });
  const slot = takeContentFormFloodSlot([
    ...(sourceKey
      ? [{ key: `source:${sourceKey}`, limit: CONTENT_FORM_SOURCE_LIMIT }]
      : []),
    {
      key: `form:${linked.identity.databaseId}:${linked.identity.viewId}`,
      limit: CONTENT_FORM_FORM_LIMIT,
    },
  ]);
  if (!slot.ok) {
    await refuseFlood(
      linked,
      idempotencyKey,
      `Too many answers were sent ${slot.key.startsWith("source:") ? "from here" : "to this form"} just now. Try again in ${slot.retryAfterSeconds} seconds.`,
      slot.retryAfterSeconds,
    );
  }
  const windowSeconds = CONTENT_FORM_FLOOD_WINDOW_MS / 1000;
  const recent = await countRecentContentFormSubmissions(
    getDb(),
    linked.identity,
    new Date(Date.now() - CONTENT_FORM_FLOOD_WINDOW_MS).toISOString(),
  );
  if (recent >= CONTENT_FORM_FORM_LIMIT) {
    await refuseFlood(
      linked,
      idempotencyKey,
      `Too many answers were sent to this form just now. Try again in ${windowSeconds} seconds.`,
      windowSeconds,
    );
  }
}

async function assertNotAnsweredYet(
  db: ContentDb,
  linked: LinkedContentForm,
  sender: ContentFormSender,
  idempotencyKey: string,
) {
  if (linked.settings.oneAnswerPerPerson !== 1 || sender.kind !== "signed_in") {
    return;
  }
  const prior = firstRow(
    await listSenderContentFormSubmissions(
      db,
      linked.identity,
      sender.email,
      1,
    ),
  );
  if (!prior) return;
  if (prior.idempotencyKey === idempotencyKey) {
    throw new ContentFormSubmissionExists(prior);
  }
  refuseContentForm(alreadyAnswered(prior), {
    receipt: contentFormReceipt(prior),
  });
}

async function assertLinkedCollectionOpen(
  linked: LinkedContentForm,
  db: ContentDb,
) {
  try {
    await assertCollectionAcceptsNewRows(linked.database.id, db);
  } catch (error) {
    if (!isActionContractError(error)) throw error;
    refuseContentForm(FORM_CLOSED);
  }
}

function splitTitleAnswer(
  questions: AnswerableContentFormQuestion[],
  entries: ReadonlyArray<readonly [string, unknown]>,
) {
  const titleQuestion = questions.find(
    (question) => question.key === FORM_TITLE_QUESTION_KEY,
  );
  const problems: ContentFormProblem[] = [];
  const propertyEntries: Array<readonly [string, unknown]> = [];
  let title: string | undefined;
  for (const entry of entries) {
    const [key, value] = entry;
    if (key.trim().toLocaleLowerCase() !== FORM_TITLE_QUESTION_KEY) {
      propertyEntries.push(entry);
      continue;
    }
    if (!titleQuestion) {
      problems.push({
        question: key,
        wording: null,
        message: `This form has no question "${key}".`,
      });
      continue;
    }
    const problem = (message: string) => {
      problems.push({
        question: titleQuestion.key,
        wording: titleQuestion.wording,
        message,
      });
    };
    if (title !== undefined) {
      problem(`"${titleQuestion.wording}" was answered more than once.`);
    } else if (value === null || value === undefined) {
      title = "";
    } else if (typeof value !== "string") {
      problem(`"${titleQuestion.wording}" needs text.`);
      title = "";
    } else if (value.trim().length > TITLE_MAX_LENGTH) {
      problem(
        `"${titleQuestion.wording}" can be at most ${TITLE_MAX_LENGTH} characters.`,
      );
      title = "";
    } else {
      title = value;
    }
  }
  return { title, propertyEntries, problems };
}

function needsChanges(
  questions: AnswerableContentFormQuestion[],
  problems: ContentFormProblem[],
): ContentFormSubmitResult {
  const order = new Map(
    questions.map((question, index) => [question.key, index]),
  );
  const sorted = [...problems].sort(
    (left, right) =>
      (order.get(left.question) ?? questions.length) -
      (order.get(right.question) ?? questions.length),
  );
  return {
    outcome: "needs_changes",
    message: [
      "Nothing was saved. Fix these answers, then send all of them again with the same idempotencyKey:",
      ...sorted.map(
        (problem) =>
          `- ${problem.wording ?? problem.question}: ${problem.message}`,
      ),
    ].join("\n"),
    problems: sorted,
  };
}

export async function submitContentFormByLink(
  input: {
    link: string;
    idempotencyKey: string;
    answers: ContentFormAnswerEntry[];
    answeringAs?: string | undefined;
  },
  ctx?: ActionRunContext,
): Promise<ContentFormSubmitResult> {
  const linked = await resolveLinkedContentForm(input.link);
  const sender = assertContentFormAnswering(
    await contentFormSender(linked, ctx),
    input.answeringAs,
  );
  const entries = input.answers.map(
    ({ question, value }) => [question, value] as const,
  );
  const attempt = {
    sender,
    digest: contentFormAnswersDigest(sortedContentFormEntries(entries)),
  };
  try {
    return await submitNewContentFormAnswers(
      linked,
      { ...attempt, entries, idempotencyKey: input.idempotencyKey },
      ctx,
    );
  } catch (error) {
    if (error instanceof ContentFormSubmissionExists) {
      return replayedSubmission(error.submission, attempt);
    }
    throw error;
  }
}

async function submitNewContentFormAnswers(
  linked: LinkedContentForm,
  attempt: {
    sender: ContentFormSender;
    digest: string;
    entries: ReadonlyArray<readonly [string, unknown]>;
    idempotencyKey: string;
  },
  ctx: ActionRunContext | undefined,
): Promise<ContentFormSubmitResult> {
  const { sender, idempotencyKey } = attempt;
  const db = getDb();
  await assertNoContentFormSubmission(db, linked.identity, idempotencyKey);
  assertContentFormAcceptingAnswers(linked);
  await assertFloodAllows(linked, ctx, idempotencyKey);
  await assertNotAnsweredYet(db, linked, sender, idempotencyKey);
  await assertLinkedCollectionOpen(linked, db);

  const { questions, canvas } = await linkFormQuestions(linked);
  const split = splitTitleAnswer(questions, attempt.entries);
  const prepared = await prepareCollectionFormRecord({
    definitions: linked.definitions,
    questions,
    title: split.title,
    entries: split.propertyEntries,
    scope: "form",
    ctx,
  });
  if (!prepared.ok || split.problems.length > 0) {
    const titleProblems = new Set(
      split.problems.map((problem) => problem.question),
    );
    return needsChanges(questions, [
      ...split.problems,
      ...(prepared.ok
        ? []
        : prepared.problems.filter(
            (problem) => !titleProblems.has(problem.question),
          )),
    ]);
  }

  const { record } = prepared;
  const { database } = linked;
  let created: CollectionFormRecordCreated & {
    inserted: {
      submission: ContentFormSubmissionRow;
      overHourlyLimit: boolean;
    };
  };
  const asCollectionOwner = {
    userEmail: database.ownerEmail,
    ...(database.orgId === null
      ? { orgScope: "personal" as const }
      : { orgId: database.orgId }),
  };
  const origin = contentRecordOrigin(ctx, "form");
  try {
    created = await runWithRequestContext(asCollectionOwner, () =>
      writeCollectionFormRecord({
        database,
        databaseDocument: linked.databaseDocument,
        definitionsFingerprint: propertyDefinitionFingerprint(
          linked.definitions,
        ),
        record,
        createdBy: sender.kind === "signed_in" ? sender.email : null,
        shareCreatedBy: database.ownerEmail,
        privateMediaActor: false,
        origin,
        assertNotSubmitted: (tx) =>
          assertNoContentFormSubmission(tx, linked.identity, idempotencyKey),
        verifyLocked: async (tx) => {
          await assertContentFormUnchanged(tx, linked.identity, {
            settings: linked.settings,
            canvas,
          });
          await assertNotAnsweredYet(tx, linked, sender, idempotencyKey);
          await assertLinkedCollectionOpen(linked, tx);
        },
        afterInsert: async (tx, inserted) => {
          const submission = await insertContentFormSubmission(tx, {
            form: linked.identity,
            created: inserted,
            channel: "link",
            sender,
            idempotencyKey,
            digest: attempt.digest,
            receipt: {
              formTitle: contentFormTitle(linked, canvas),
              answers: contentFormReceiptAnswers(questions, record),
              thankYouMessage: linked.settings.thankYouMessage,
              submittedProperties: record.submittedProperties,
              submittedContent: record.documentContent !== "",
            },
          });
          if (sender.kind === "signed_in") {
            await deleteContentFormDraftRow(tx, linked.identity, sender.email);
          }
          const overHourlyLimit = await contentFormOverHourlyLimit(
            tx,
            linked.identity,
            linked.audience,
            inserted.now,
          );
          return { submission, overHourlyLimit };
        },
      }),
    );
  } catch (error) {
    const takenKey = naturalKeyQuestion(error, questions);
    if (!takenKey) throw error;
    return needsChanges(questions, [takenKey]);
  }
  await announceContentRecordsCreated(
    [{ database, itemId: created.itemId, documentId: created.documentId }],
    origin,
    {
      viewId: linked.identity.viewId,
      sender: sender.kind,
      overHourlyLimit: created.inserted.overHourlyLimit,
    },
  );
  await runWithRequestContext(asCollectionOwner, () =>
    writeAppState("refresh-signal", { ts: Date.now() }),
  );
  const receipt = contentFormReceipt(created.inserted.submission);
  return {
    outcome: "submitted",
    replayed: false,
    message: submittedMessage(receipt),
    receipt,
  };
}

function naturalKeyQuestion(
  error: unknown,
  questions: AnswerableContentFormQuestion[],
): ContentFormProblem | null {
  if (
    !isActionContractError(error) ||
    error.errorCode !== "NATURAL_KEY_CONFLICT"
  ) {
    return null;
  }
  const question = questions.find(
    (candidate) => candidate.key === error.details?.propertyId,
  );
  return question
    ? {
        question: question.key,
        wording: question.wording,
        message: error.message,
      }
    : null;
}
