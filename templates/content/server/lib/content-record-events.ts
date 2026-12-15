import {
  currentActionAutomation,
  currentActionOriginCaller,
  type ActionRunContext,
} from "@agent-native/core/action";
import { emitAsync, registerEvent } from "@agent-native/core/event-bus";
import {
  getIntegrationRequestContext,
  getRequestRunContext,
} from "@agent-native/core/server/request-context";
import { z } from "zod";

import {
  CONTENT_FORM_SENDER_KINDS,
  type ContentFormSenderKind,
} from "../../shared/content-forms.js";

export const CONTENT_RECORD_CREATED_EVENT = "content.record.created";

export const CONTENT_RECORD_ORIGINS = [
  "app",
  "agent",
  "slack",
  "form",
  "import",
  "duplicate",
  "sync",
  "automation",
] as const;
export type ContentRecordOrigin = (typeof CONTENT_RECORD_ORIGINS)[number];

export const CONTENT_FORM_ANSWERS_PER_HOUR = 100;

export const contentRecordCreatedSchema = z.object({
  databaseId: z.string(),
  databaseDocumentId: z.string(),
  orgId: z.string().nullable(),
  itemId: z.string(),
  documentId: z.string(),
  origin: z.enum(CONTENT_RECORD_ORIGINS),
  form: z
    .object({
      viewId: z.string(),
      sender: z.enum(CONTENT_FORM_SENDER_KINDS),
      overHourlyLimit: z.boolean(),
    })
    .nullable(),
});
export type ContentRecordCreatedPayload = z.infer<
  typeof contentRecordCreatedSchema
>;

registerEvent({
  name: CONTENT_RECORD_CREATED_EVENT,
  description: `A new record was added to a Content collection, once per record, after it was saved. origin says how: "app" (a person in Content), "agent", "slack", "form" (answered through one of the collection's forms), "import", "duplicate", "sync" (a connected source) or "automation" (made during an automation run, so no automation runs for it). orgId is the organization the collection belonged to when the record was saved, or null. form is null unless the record came through a form; then it names the Form view, whether its sender signed in, and overHourlyLimit: whether that form had taken more than ${CONTENT_FORM_ANSWERS_PER_HOUR} answers in the hour up to this one, so no automation runs for it. Forms for the organization only are never over the limit. It never carries answers or an anonymous sender's identity: read the record with its databaseId and documentId.`,
  payloadSchema: contentRecordCreatedSchema,
  example: {
    databaseId: "collection_123",
    databaseDocumentId: "page_456",
    orgId: "org_678",
    itemId: "item_789",
    documentId: "page_012",
    origin: "form",
    form: { viewId: "view_345", sender: "anonymous", overHourlyLimit: false },
  },
});

const AGENT_CALLERS: ReadonlySet<string> = new Set([
  "tool",
  "mcp",
  "webmcp",
  "a2a",
]);

export type ContentRecordOriginContext = Pick<ActionRunContext, "caller">;

export function contentRecordOrigin(
  ctx: ContentRecordOriginContext | undefined,
  door: "direct" | "form" | "duplicate" | "import",
): ContentRecordOrigin {
  if (door === "duplicate" || door === "import") return door;
  if (getIntegrationRequestContext()?.incoming.platform === "slack") {
    return "slack";
  }
  if (door === "form") return "form";
  const agent =
    Boolean(getRequestRunContext()?.runId) ||
    (ctx?.caller !== undefined && AGENT_CALLERS.has(ctx.caller));
  return agent ? "agent" : "app";
}

export interface CreatedContentRecord {
  database: {
    id: string;
    documentId: string;
    ownerEmail: string;
    orgId: string | null;
    systemRole: string | null;
  };
  itemId: string;
  documentId: string;
}

export interface CreatedContentRecordForm {
  viewId: string;
  sender: ContentFormSenderKind;
  overHourlyLimit: boolean;
}

export function contentRecordCreatedEventId(itemId: string): string {
  return `${CONTENT_RECORD_CREATED_EVENT}:${itemId}`;
}

export function contentRecordEventOrigin(
  origin: ContentRecordOrigin,
): ContentRecordOrigin {
  const automationRun =
    currentActionAutomation() !== undefined ||
    currentActionOriginCaller() === "automation";
  return automationRun ? "automation" : origin;
}

export async function announceContentRecordsCreated(
  records: readonly CreatedContentRecord[],
  origin: ContentRecordOrigin,
  form: CreatedContentRecordForm | null = null,
): Promise<void> {
  const eventOrigin = contentRecordEventOrigin(origin);
  for (const record of records) {
    if (record.database.systemRole !== null) continue;
    const payload: ContentRecordCreatedPayload = {
      databaseId: record.database.id,
      databaseDocumentId: record.database.documentId,
      orgId: record.database.orgId,
      itemId: record.itemId,
      documentId: record.documentId,
      origin: eventOrigin,
      form,
    };
    try {
      await emitAsync(CONTENT_RECORD_CREATED_EVENT, payload, {
        owner: record.database.ownerEmail,
        eventId: contentRecordCreatedEventId(record.itemId),
      });
    } catch (error) {
      console.error(
        `[content-record-events] ${CONTENT_RECORD_CREATED_EVENT} for record ${record.itemId} in collection ${record.database.id} was saved but not delivered to every subscriber:`,
        error,
      );
    }
  }
}
