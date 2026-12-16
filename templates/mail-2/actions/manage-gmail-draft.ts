import {
  currentActionApproval,
  defineAction,
  fail,
} from "@agent-native/core/action";
import { readAppStateForCurrentTab } from "@agent-native/core/application-state";
import {
  getRequestContext,
  getRequestUserEmail,
} from "@agent-native/core/server";
import {
  customViewIdSchema,
  customViewItemIds,
} from "@agent-native/toolkit/app/house/custom-views";
import { z } from "zod";

import {
  resolveVerifiedWriteConnection,
  takeDraftWriteConnection,
} from "../server/lib/draft-write-connection.js";
import {
  type GmailConnection,
  GmailReadError,
} from "../server/lib/gmail-connection.js";
import { getGmailDraft } from "../server/lib/gmail-draft-list.js";
import {
  deleteGmailDraft,
  saveGmailDraft,
} from "../server/lib/gmail-drafts.js";
import { resolveDefaultMailAccount } from "../server/lib/mail-default-account.js";
import {
  discardDraftInCompose,
  retireAgentDraftSignal,
  showDraftInCompose,
} from "../server/lib/mail-draft-navigation.js";
import { notifyMailDraftChanged } from "../server/lib/mail-inbox-notify.js";
import {
  resolveOpenConversationThreadId,
  threadSelectionConflict,
} from "../server/lib/mail-selection-guard.js";
import {
  GmailAttachmentsSchema,
  OUTGOING_BODY_MAX_CHARS,
  GmailRecipientSchema,
} from "../shared/gmail-outbox.js";
import {
  normalizeRecipientAddress,
  splitRecipientList,
} from "../shared/mail-recipient.js";

// Accepts a bare address or the `Name <address>` form a thread shows for its
// participants, and saves the bare address.
const DraftRecipientSchema = z
  .string()
  .max(1000)
  .transform(normalizeRecipientAddress)
  .pipe(GmailRecipientSchema);
const EmailArraySchema = z.array(DraftRecipientSchema).max(100);
const EmailListSchema = z.union([
  EmailArraySchema,
  z.string().max(10_000).transform(splitRecipientList).pipe(EmailArraySchema),
]);
const OptionalEmailListSchema = z
  .union([EmailListSchema, z.null().transform(() => undefined)])
  .optional();
const EmptyOrNullSchema = z
  .union([z.string().trim().max(0), z.null()])
  .transform(() => undefined);
const OptionalAccountEmailSchema = z
  .union([z.string().trim().email(), EmptyOrNullSchema])
  .optional();
const SubjectValueSchema = z
  .string()
  .max(998)
  .refine((value) => !/[\r\n]/.test(value));
const OptionalNonEmptyStringSchema = (max: number) =>
  z.union([z.string().min(1).max(max), EmptyOrNullSchema]).optional();

const SaveDraftFieldsSchema = {
  to: EmailListSchema.describe(
    "To recipients. Use an address the user gave earlier in this chat, else one from search-mail-contacts or the thread's participants; an empty list leaves it blank and is only for when none exists.",
  ),
  cc: OptionalEmailListSchema.describe(
    "Cc recipients. Omit to leave blank on create or keep the saved Cc on update; an empty list clears it.",
  ),
  bcc: OptionalEmailListSchema.describe(
    "Bcc recipients. Omit to leave blank on create or keep the saved Bcc on update; an empty list clears it.",
  ),
  from: z
    .union([z.string().trim().email().max(320), EmptyOrNullSchema])
    .optional()
    .describe(
      "Sendable identity alias to send from, read from get-mail-identity-aliases. Omit to use the account's default identity.",
    ),
  subject: SubjectValueSchema.describe("Draft subject, without line breaks."),
  bodyText: z
    .union([z.string(), z.null().transform(() => undefined)])
    .optional()
    .describe("Plain-text body of the draft."),
  body: z
    .union([z.string(), z.null().transform(() => undefined)])
    .optional()
    .describe("Alias for bodyText."),
  bodyHtml: z
    .union([z.string(), z.null().transform(() => undefined)])
    .optional()
    .describe("Rich-text body paired with the plain-text alternative."),
  attachments: GmailAttachmentsSchema.optional(),
  expectedAttachmentFingerprint: z
    .union([z.string().regex(/^[0-9a-f]{64}$/), EmptyOrNullSchema])
    .optional(),
  expectedMessageId: OptionalNonEmptyStringSchema(256),
  threadId: OptionalNonEmptyStringSchema(256).describe(
    "Gmail thread ID when saving a reply or forward draft. Reply headers are read from the thread when omitted.",
  ),
  userNamedThread: z
    .boolean()
    .optional()
    .describe(
      "True when the user identified this thread in this turn, by position, sender or subject ('the first email'), even if you looked up its id; otherwise a thread other than the open one asks for confirmation.",
    ),
  inReplyToRfc822Id: z
    .union([
      z
        .string()
        .trim()
        .min(1)
        .max(900)
        .refine((value) => /^[\x21-\x7e]+$/.test(value)),
      EmptyOrNullSchema,
    ])
    .optional()
    .describe("RFC 822 Message-ID header for the message being replied to."),
  references: z
    .union([
      z
        .string()
        .trim()
        .min(1)
        .max(8192)
        .refine((value) => /^[\x20-\x7e\t]+$/.test(value))
        .refine((value) =>
          value.split(/[ \t]+/).every((item) => item.length <= 900),
        ),
      EmptyOrNullSchema,
    ])
    .optional()
    .describe("RFC 822 References header for a threaded draft."),
};

// A thread id alone is enough: saveGmailDraft reads the reply headers from the
// thread (create) or reuses the saved draft's (update).
function namesThreadForHeaders(input: {
  threadId?: string | undefined;
  inReplyToRfc822Id?: string | undefined;
  references?: string | undefined;
}): boolean {
  return Boolean(
    input.threadId || (!input.inReplyToRfc822Id && !input.references),
  );
}

const DRAFT_CHANGE_TITLE_MAX = 180;

function draftChange(
  verb: "created" | "updated",
  input: { subject: string; to: readonly string[] },
  draftId: string,
) {
  const subject = input.subject.trim();
  const recipient = input.to[0]?.trim() ?? "";
  return {
    verb,
    kind: "email-draft",
    title: (subject || recipient || draftId).slice(0, DRAFT_CHANGE_TITLE_MAX),
    ...(subject && recipient ? { detail: recipient } : {}),
  };
}

const CreateDraftSchema = z
  .object({
    operation: z.literal("create").describe("Create a Gmail draft."),
    customViewId: customViewIdSchema
      .optional()
      .describe(
        "Active Mail Custom View containing this reply thread. The draft appears below that row.",
      ),
    id: EmptyOrNullSchema.optional(),
    draftId: EmptyOrNullSchema.optional(),
    accountEmail: OptionalAccountEmailSchema.describe(
      "Connected Gmail account that owns the draft. Omit it to use the account last used in Mail (else the first connected account); the result names the account used.",
    ),
    ...SaveDraftFieldsSchema,
    to: OptionalEmailListSchema.describe(
      "To recipients. For a reply, pass threadId and omit this to address it to whoever a reply to that thread's last message goes to; otherwise use an address the user gave earlier in this chat, else one from search-mail-contacts. An empty list leaves it blank.",
    ),
    subject: z
      .union([SubjectValueSchema, z.null().transform(() => "")])
      .optional()
      .transform((value) => value ?? "")
      .describe("Draft subject, without line breaks."),
    bodyText: z
      .union([z.string(), z.null().transform(() => undefined)])
      .optional()
      .describe(
        "Plain-text body of the draft. Omit to start with a blank body.",
      ),
    clientCreateId: z
      .union([z.string().regex(/^[A-Za-z0-9-]{8,64}$/), EmptyOrNullSchema])
      .optional()
      .describe(
        "Stable id for one create intent; stored on the draft so a retry can find it.",
      ),
    createRetry: z
      .boolean()
      .optional()
      .describe(
        "True when an earlier create with this client id may have landed; the draft it made is updated instead of duplicated.",
      ),
  })
  .strict()
  .refine(namesThreadForHeaders, {
    message: "Reply headers need the Gmail thread ID they belong to.",
    path: ["threadId"],
  })
  .refine((input) => input.to !== undefined || Boolean(input.threadId), {
    message:
      "Pass to, or pass the Gmail threadId of the conversation you are replying to.",
    path: ["to"],
  });

// list-gmail-drafts, view-screen and navigate all call this id `draftId`, while
// a create returns it as `draft.id`; accept either name.
const ExistingDraftIdSchema = {
  id: OptionalNonEmptyStringSchema(256).describe("Gmail draft ID."),
  draftId: OptionalNonEmptyStringSchema(256).describe(
    "Same as id: the draftId list-gmail-drafts returns.",
  ),
};
const ExistingDraftAccountSchema = OptionalAccountEmailSchema.describe(
  "Connected Gmail account that owns the draft. Omit it to use the account last used in Mail (else the first connected account).",
);
const namesOneDraftId = (input: {
  id?: string | undefined;
  draftId?: string | undefined;
}) =>
  Boolean(input.id) !== Boolean(input.draftId) ||
  (Boolean(input.id) && input.id === input.draftId);
const namesOneDraftIdIssue = {
  message: "Pass the Gmail draft ID as id (or draftId).",
  path: ["id"],
};

function requireDraftId(input: {
  id?: string | undefined;
  draftId?: string | undefined;
}): string {
  const id = input.id ?? input.draftId;
  if (!id) {
    fail("Pass the Gmail draft ID as id.", {
      errorCode: "invalid_input",
      statusCode: 400,
    });
  }
  return id;
}

const UpdateDraftSchema = z
  .object({
    operation: z.literal("update").describe("Update an existing Gmail draft."),
    accountEmail: ExistingDraftAccountSchema,
    ...ExistingDraftIdSchema,
    ...SaveDraftFieldsSchema,
  })
  .strict()
  .refine(namesOneDraftId, namesOneDraftIdIssue)
  .refine((input) => input.bodyText !== undefined || input.body !== undefined, {
    message: "Plain-text body of the draft is required.",
    path: ["bodyText"],
  })
  .refine(namesThreadForHeaders, {
    message: "RFC 822 reply headers require a thread ID.",
    path: ["threadId"],
  });

const DeleteDraftSchema = z
  .object({
    operation: z.literal("delete").describe("Delete a Gmail draft."),
    accountEmail: ExistingDraftAccountSchema,
    ...ExistingDraftIdSchema,
    expectedMessageId: OptionalNonEmptyStringSchema(256),
  })
  .strict()
  .refine(namesOneDraftId, namesOneDraftIdIssue);

export const ManageGmailDraftSchema = z
  .discriminatedUnion("operation", [
    CreateDraftSchema,
    UpdateDraftSchema,
    DeleteDraftSchema,
  ])
  .transform((value) => {
    if (value.operation === "delete") return value;
    const bodyText = value.bodyText ?? value.body;
    return {
      ...value,
      ...(bodyText !== undefined ? { bodyText } : {}),
    };
  });

async function readBackDraft(input: {
  ownerEmail: string;
  accountEmail: string;
  draftId: string;
  messageId: string | undefined;
  connection?: GmailConnection | undefined;
}) {
  try {
    const found = await getGmailDraft({
      ownerEmail: input.ownerEmail,
      accountEmail: input.accountEmail,
      draftId: input.draftId,
      metadataOnly: true,
      ...(input.connection ? { connection: input.connection } : {}),
    });
    if (input.messageId && found.messageId !== input.messageId) {
      return {
        state: "stale" as const,
        expectedMessageId: input.messageId,
        foundMessageId: found.messageId,
      };
    }
    return {
      state: "confirmed" as const,
      draftId: found.draftId,
      messageId: found.messageId,
      subject: found.subject,
      to: found.to,
    };
  } catch (error) {
    if (!(error instanceof GmailReadError)) throw error;
    return { state: "unavailable" as const, errorCode: error.errorCode };
  }
}

export default defineAction({
  description:
    "Save a Gmail draft. To open a new unsaved composer, call navigate { compose: 'new', to, subject, body? } (no grant). A signed-in MCP connector with write access can save a draft without an open Mail tab. Deleting through MCP requires approval on the Mail review page. To start a new email or reply in Mail's composer without saving a Gmail draft yet (for example 'start a new email to X about Y', 'email everyone in ...', 'heads up email to ...', 'draft a note to ...', or 'reply to this email'), call navigate with { compose: 'new', to, subject, body? } or { threadId, compose: 'reply' | 'reply-all' | 'forward', body? }. This opens a fresh unsaved composer immediately and never reuses an unrelated prior draft. Use manage-gmail-draft when the user asks to save a draft to Gmail Drafts, or to update or delete an existing Gmail draft by its draft id (the id a create returned, or the draftId list-gmail-drafts returns; a thread id is not a draft id, and delete reports deleted:false with errorCode draft_not_found when no such draft exists). To draft replies in a Mail Custom View, pass its customViewId on create and each reply appears beneath its thread. Other saved drafts open in the compose pane when Mail is open. The result includes the Gmail draft ID and a readback. To reply to the conversation the user has open, call view-screen in the same turn and use its selected thread id; a threadId that differs from the open conversation returns status confirm_thread instead of drafting unless userNamedThread is true. Saving accepts recipients, subject, optional bodyText (defaults to blank on create), and optional Gmail thread and RFC 822 reply headers; it never sends the message. Never call send-gmail-draft unless the user explicitly asks to send a reviewed draft. Before generating the text of a new draft, call get-draft-style once for the account unless the user set a tone. Use examples for style only.",
  schema: ManageGmailDraftSchema,
  needsApproval: (input, ctx) =>
    ctx?.caller === "mcp" && input.operation === "delete",
  approvalProof: "review-page",
  allowPersistentApproval: false,
  http: { method: "POST" },
  authorize: (input, ctx) => {
    if (ctx?.caller !== "mcp") return;
    const request = getRequestContext();
    if (
      typeof request?.mcpCredentialIssuedAtMs !== "number" ||
      request.verifiedServiceIdentity
    ) {
      fail("Sign in to the Mail connector to manage Gmail drafts.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    if (
      input.operation === "delete" &&
      currentActionApproval() !== "mcp-review-page"
    ) {
      fail("Approve draft deletion on the Mail review page.", {
        errorCode: "approval_required",
        statusCode: 403,
      });
    }
  },
  agentTool: true,
  mcpTool: true,
  mcpAnnotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: true,
  },
  audit: { recordInputs: false },
  persistInBrowser: false,
  run: async (input, ctx) => {
    const ownerEmail = getRequestUserEmail();
    if (!ownerEmail) {
      fail("Sign in to manage Gmail drafts.", {
        errorCode: "unauthenticated",
        statusCode: 401,
      });
    }
    if (
      input.operation !== "delete" &&
      [input.bodyText, input.bodyHtml].some(
        (body) => body !== undefined && body.length > OUTGOING_BODY_MAX_CHARS,
      )
    ) {
      fail("This message is too large to save or send.", {
        errorCode: "gmail_send_message_too_large",
        statusCode: 413,
      });
    }
    try {
      const inlineView =
        input.operation === "create" && input.customViewId
          ? await (
              await import("../server/lib/mail-custom-views.js")
            ).mailCustomViews.read(input.customViewId)
          : undefined;
      if (
        inlineView &&
        (inlineView.status !== "ok" ||
          input.operation !== "create" ||
          !input.threadId ||
          !customViewItemIds(inlineView.view).includes(input.threadId) ||
          (input.accountEmail &&
            input.accountEmail.toLowerCase() !== inlineView.view.accountEmail))
      ) {
        fail(
          "The reply thread must belong to the active Mail Custom View and account.",
          { errorCode: "draft_outside_custom_view", statusCode: 409 },
        );
      }
      if (
        !inlineView &&
        input.operation !== "delete" &&
        ctx?.caller !== "frontend" &&
        input.threadId &&
        !input.userNamedThread
      ) {
        const [selection, navigation] = await Promise.all([
          readAppStateForCurrentTab("mail-selection"),
          readAppStateForCurrentTab("navigation"),
        ]);
        const conflict = threadSelectionConflict({
          requestedThreadId: input.threadId,
          selectedThreadId: resolveOpenConversationThreadId({
            selection,
            navigation,
          }),
          userNamedThread: input.userNamedThread,
        });
        if (conflict) {
          return {
            status: "confirm_thread" as const,
            ...conflict,
            message:
              "The open conversation differs from the thread you asked to draft on. If the user identified that thread themselves, by position, sender or subject (for example 'the first email'), call again now with userNamedThread true and do not ask. Only ask which one they mean when they said 'this' or 'the open' email, or the thread id came from your own earlier call.",
          };
        }
      }
      if (input.operation === "delete") {
        const existingDraftId = requireDraftId(input);
        const deleteDefaulted = !input.accountEmail
          ? await resolveDefaultMailAccount(ownerEmail)
          : undefined;
        const deleteAccountEmail =
          deleteDefaulted?.accountEmail ?? input.accountEmail;
        if (!deleteAccountEmail) {
          fail("accountEmail is required to delete a draft.", {
            errorCode: "invalid_input",
            statusCode: 400,
          });
        }
        const deleteConnection = resolveVerifiedWriteConnection(
          deleteDefaulted,
          ownerEmail,
          deleteAccountEmail,
        );
        const { outcome } = await deleteGmailDraft({
          ownerEmail,
          accountEmail: deleteAccountEmail,
          draftId: existingDraftId,
          ...(input.expectedMessageId
            ? { expectedMessageId: input.expectedMessageId }
            : {}),
          ...(deleteConnection ? { connection: deleteConnection } : {}),
        });
        if (outcome === "not_found") {
          return {
            deleted: false as const,
            errorCode: "draft_not_found" as const,
            message: `No draft has id ${existingDraftId}. Thread ids are not draft ids: call list-gmail-drafts and pass the draftId it returns.`,
          };
        }
        const deletedDraft = {
          accountEmail: deleteAccountEmail,
          draftId: existingDraftId,
        };
        const dropped =
          ctx?.caller !== "frontend"
            ? await discardDraftInCompose(deletedDraft)
            : await retireAgentDraftSignal(deletedDraft);
        if (ctx?.caller !== "frontend")
          notifyMailDraftChanged(ownerEmail, deleteAccountEmail);
        return {
          deleted: true as const,
          draftId: existingDraftId,
          ...(dropped && !dropped.shown
            ? { uiNotifyFailure: dropped.reason }
            : {}),
        };
      }
      const viewAccount =
        inlineView?.status === "ok" ? inlineView.view.accountEmail : undefined;
      const defaulted =
        !input.accountEmail && !viewAccount
          ? await resolveDefaultMailAccount(ownerEmail)
          : undefined;
      const accountEmail =
        viewAccount ?? defaulted?.accountEmail ?? input.accountEmail;
      if (!accountEmail) {
        fail("accountEmail is required to update a draft.", {
          errorCode: "invalid_input",
          statusCode: 400,
        });
      }
      const preverifiedConnection = resolveVerifiedWriteConnection(
        defaulted,
        ownerEmail,
        accountEmail,
      );
      const resolvedBodyText = input.bodyText ?? input.body ?? "";
      const saved = await saveGmailDraft({
        ownerEmail,
        accountEmail,
        ...(preverifiedConnection ? { connection: preverifiedConnection } : {}),
        ...(input.operation === "update"
          ? { draftId: requireDraftId(input) }
          : {}),
        ...(input.operation === "create" && input.clientCreateId
          ? { clientCreateId: input.clientCreateId }
          : {}),
        ...(input.operation === "create" && input.createRetry
          ? { createRetry: true }
          : {}),
        to: input.to ?? [],
        ...(input.operation === "create" && input.to === undefined
          ? { deriveReplyRecipients: true }
          : {}),
        ...(input.cc !== undefined ? { cc: input.cc } : {}),
        ...(input.bcc !== undefined ? { bcc: input.bcc } : {}),
        ...(input.from ? { from: input.from } : {}),
        subject: input.subject ?? "",
        bodyText: resolvedBodyText,
        ...(input.bodyHtml !== undefined ? { bodyHtml: input.bodyHtml } : {}),
        ...(input.attachments ? { attachments: input.attachments } : {}),
        ...(input.expectedAttachmentFingerprint
          ? {
              expectedAttachmentFingerprint:
                input.expectedAttachmentFingerprint,
            }
          : {}),
        ...(input.expectedMessageId
          ? { expectedMessageId: input.expectedMessageId }
          : {}),
        ...(input.threadId ? { threadId: input.threadId } : {}),
        ...(input.inReplyToRfc822Id
          ? { inReplyToRfc822Id: input.inReplyToRfc822Id }
          : {}),
        ...(input.references ? { references: input.references } : {}),
      });
      const {
        draftId,
        threadId,
        attachmentFingerprint,
        messageId,
        to: savedTo,
      } = saved;
      const readbackConnection =
        takeDraftWriteConnection(saved) ?? preverifiedConnection;
      const [shown, readback] =
        ctx?.caller !== "frontend"
          ? await Promise.all([
              inlineView
                ? null
                : showDraftInCompose({
                    accountEmail,
                    draftId,
                    ...(input.threadId ? { threadId: input.threadId } : {}),
                    ...(messageId ? { messageId } : {}),
                    ...(input.threadId
                      ? { compose: "reply" as const, body: resolvedBodyText }
                      : {}),
                  }),
              readBackDraft({
                ownerEmail,
                accountEmail,
                draftId,
                messageId,
                connection: readbackConnection,
              }),
            ])
          : [null, undefined];
      if (ctx?.caller !== "frontend")
        notifyMailDraftChanged(ownerEmail, accountEmail);
      if (readback?.state === "confirmed" && readback.draftId === draftId)
        ctx?.settle?.();
      return {
        ...(readback ? { readback } : {}),
        ...(ctx?.caller !== "frontend"
          ? {
              change: draftChange(
                input.operation === "update" ? "updated" : "created",
                { subject: input.subject ?? "", to: savedTo ?? input.to ?? [] },
                draftId,
              ),
            }
          : {}),
        ...(shown ? { shown: shown.shown } : {}),
        ...(shown && !shown.shown ? { shownFailure: shown.reason } : {}),
        ...(defaulted ? { accountEmail, accountSource: defaulted.source } : {}),
        draft: {
          id: draftId,
          ...(messageId ? { messageId } : {}),
          ...(attachmentFingerprint ? { attachmentFingerprint } : {}),
          ...(threadId ? { threadId } : {}),
        },
      };
    } catch (error) {
      if (!(error instanceof GmailReadError)) throw error;
      fail(error.message, {
        errorCode: error.errorCode,
        statusCode: error.statusCode,
        ...(error instanceof GmailReadError && error.details
          ? { details: error.details }
          : {}),
      });
    }
  },
});
