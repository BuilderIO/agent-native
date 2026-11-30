import type { AutomationEventGate } from "@agent-native/core/triggers";
import { and, eq, gte } from "drizzle-orm";

import { getDb, schema } from "../db/index.js";
import {
  CONTENT_RECORD_CREATED_EVENT,
  contentRecordCreatedSchema,
} from "./content-record-events.js";
import { firstRow } from "./first-row.js";

export const ANONYMOUS_FORM_ANSWERS_PER_HOUR = 100;

const HOUR_MS = 60 * 60_000;

const refusalLoggedHour = new Map<string, number>();

async function collectionOrgId(
  databaseId: string,
): Promise<{ orgId: string | null } | undefined> {
  // guard:allow-unscoped — the automation dispatcher has no request user; this reads only the organization of the collection an event names.
  return firstRow(
    await getDb()
      .select({ orgId: schema.contentDatabases.orgId })
      .from(schema.contentDatabases)
      .where(eq(schema.contentDatabases.id, databaseId))
      .limit(1),
  );
}

async function anonymousFormAnswersOverHourlyCap(
  databaseId: string,
): Promise<boolean> {
  const since = new Date(Date.now() - HOUR_MS).toISOString();
  // guard:allow-unscoped — the automation dispatcher has no request user; this counts one collection's recent anonymous answers, returning no row data.
  const recent = await getDb()
    .select({ id: schema.contentFormSubmissions.id })
    .from(schema.contentFormSubmissions)
    .where(
      and(
        eq(schema.contentFormSubmissions.databaseId, databaseId),
        eq(schema.contentFormSubmissions.senderKind, "anonymous"),
        gte(schema.contentFormSubmissions.createdAt, since),
      ),
    )
    .limit(ANONYMOUS_FORM_ANSWERS_PER_HOUR + 1);
  return recent.length > ANONYMOUS_FORM_ANSWERS_PER_HOUR;
}

function logCapRefusalOncePerHour(databaseId: string): void {
  const hour = Math.floor(Date.now() / HOUR_MS);
  if (refusalLoggedHour.get(databaseId) === hour) return;
  for (const [loggedId, loggedHour] of refusalLoggedHour) {
    if (loggedHour !== hour) refusalLoggedHour.delete(loggedId);
  }
  refusalLoggedHour.set(databaseId, hour);
  console.warn(
    `[content-record-events] Collection ${databaseId} took more than ${ANONYMOUS_FORM_ANSWERS_PER_HOUR} anonymous form answers in the past hour, so ${CONTENT_RECORD_CREATED_EVENT} automations aren't run for its anonymous answers until fewer arrive.`,
  );
}

export const contentRecordAutomationGate: AutomationEventGate = async ({
  automationId,
  orgId,
  eventName,
  payload,
}) => {
  if (eventName !== CONTENT_RECORD_CREATED_EVENT) return true;
  const parsed = contentRecordCreatedSchema.safeParse(payload);
  if (!parsed.success) {
    console.error(
      `[content-record-events] Automation ${automationId} was not run for a ${CONTENT_RECORD_CREATED_EVENT} event whose payload doesn't match the event:`,
      parsed.error,
    );
    return false;
  }
  const record = parsed.data;
  if (record.origin === "automation") return false;
  const collection = await collectionOrgId(record.databaseId);
  if (!collection || (collection.orgId ?? undefined) !== orgId) return false;
  if (
    record.form?.sender === "anonymous" &&
    (await anonymousFormAnswersOverHourlyCap(record.databaseId))
  ) {
    logCapRefusalOncePerHour(record.databaseId);
    return false;
  }
  return true;
};

export function resetContentRecordAutomationGateForTests(): void {
  refusalLoggedHour.clear();
}
