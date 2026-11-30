import type { AutomationEventGate } from "@agent-native/core/triggers";
import { eq } from "drizzle-orm";

import { getDb, schema } from "../db/index.js";
import {
  CONTENT_FORM_ANSWERS_PER_HOUR,
  CONTENT_RECORD_CREATED_EVENT,
  contentRecordCreatedSchema,
} from "./content-record-events.js";
import { firstRow } from "./first-row.js";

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

function logLimitRefusalOncePerHour(databaseId: string, viewId: string): void {
  const form = `${databaseId}:${viewId}`;
  const hour = Math.floor(Date.now() / HOUR_MS);
  if (refusalLoggedHour.get(form) === hour) return;
  for (const [loggedForm, loggedHour] of refusalLoggedHour) {
    if (loggedHour !== hour) refusalLoggedHour.delete(loggedForm);
  }
  refusalLoggedHour.set(form, hour);
  console.warn(
    `[content-record-events] Form view ${viewId} in collection ${databaseId} took more than ${CONTENT_FORM_ANSWERS_PER_HOUR} answers in an hour, so ${CONTENT_RECORD_CREATED_EVENT} automations aren't run for its answers until fewer arrive.`,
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
  if (
    !collection ||
    record.orgId !== collection.orgId ||
    (orgId ?? null) !== collection.orgId
  ) {
    return false;
  }
  if (record.form?.overHourlyLimit) {
    logLimitRefusalOncePerHour(record.databaseId, record.form.viewId);
    return false;
  }
  return true;
};

export function resetContentRecordAutomationGateForTests(): void {
  refusalLoggedHour.clear();
}
