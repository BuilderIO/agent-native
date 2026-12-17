import { randomUUID } from "node:crypto";

import { getRequestOrgId } from "@agent-native/core/server/request-context";
import {
  getUserSettingEntry,
  mutateUserSetting,
} from "@agent-native/core/settings";
import { z } from "zod";

import {
  discoverWorkspaceDatabases,
  listDatabaseWorkspaces,
} from "./workspace-database-catalog.js";

const KEY = "calendar-2-workspace-database-attachments";
export const workspaceDatabaseBindingSchema = z
  .object({
    connectionId: z.string().trim().min(1),
    databaseId: z.string().trim().min(1),
    viewId: z.string().trim().min(1),
  })
  .strict();
type Binding = z.infer<typeof workspaceDatabaseBindingSchema>;
const attachmentSchema = workspaceDatabaseBindingSchema
  .extend({
    id: z.string().min(1),
    databaseTitle: z.string(),
    viewTitle: z.string(),
    viewType: z.string(),
    dataSourceId: z.string().min(1),
    datePropertyId: z.string().nullable(),
  })
  .strict();
export type WorkspaceDatabaseAttachment = z.infer<typeof attachmentSchema>;
const storedAttachmentSchema = attachmentSchema
  .extend({
    orgId: z.string().min(1).nullable(),
  })
  .strict();
const settingsSchema = z
  .object({ entries: z.array(storedAttachmentSchema) })
  .strict();

function owner(value: string) {
  const normalized = value.trim().toLowerCase();
  if (!normalized) throw new Error("Calendar requires an authenticated user.");
  return normalized;
}
function entries(value: Record<string, unknown> | null) {
  return value === null ? [] : settingsSchema.parse(value).entries;
}
function sameBinding(a: Binding, b: Binding) {
  return a.connectionId === b.connectionId && a.viewId === b.viewId;
}
function publicAttachment(
  value: z.infer<typeof storedAttachmentSchema>,
): WorkspaceDatabaseAttachment {
  const { orgId: _orgId, ...attachment } = value;
  return attachment;
}

/** Attachment references never grant provider access on their own. */
export async function listWorkspaceDatabaseAttachments(
  ownerEmail: string,
): Promise<WorkspaceDatabaseAttachment[]> {
  const email = owner(ownerEmail),
    orgId = getRequestOrgId() ?? null;
  const setting = await getUserSettingEntry(email, KEY, { bypassCache: true });
  const saved = setting.found
    ? settingsSchema.parse(setting.value).entries
    : [];
  const workspaces = await listDatabaseWorkspaces(email);
  const available = new Set(workspaces.map(({ id }) => id));
  return saved
    .filter(
      (entry) => entry.orgId === orgId && available.has(entry.connectionId),
    )
    .map(publicAttachment);
}

/** Save only a live, app-granted view; repeated selection retains its identity. */
export async function attachWorkspaceDatabaseView(
  ownerEmail: string,
  input: Binding,
) {
  const email = owner(ownerEmail),
    orgId = getRequestOrgId() ?? null;
  const binding = workspaceDatabaseBindingSchema.parse(input);
  const databases = await discoverWorkspaceDatabases({
    ownerEmail: email,
    connectionId: binding.connectionId,
  });
  const database = databases.find(({ id }) => id === binding.databaseId);
  const view = database?.views.find(({ id }) => id === binding.viewId);
  if (!database || !view)
    throw new Error("This workspace view is unavailable to Calendar.");
  const candidate = attachmentSchema.parse({
    ...binding,
    id: `workspace_view_${randomUUID()}`,
    databaseTitle: database.title,
    viewTitle: view.title,
    viewType: view.type,
    dataSourceId: view.dataSourceId,
    datePropertyId: view.datePropertyId,
  });
  let attachment = candidate,
    added = false;
  await mutateUserSetting(
    email,
    KEY,
    (current) => {
      const saved = entries(current);
      const existing = saved.find(
        (entry) => entry.orgId === orgId && sameBinding(entry, binding),
      );
      added = existing === undefined;
      attachment = existing ? { ...candidate, id: existing.id } : candidate;
      const replacement = { ...attachment, orgId };
      return {
        entries: existing
          ? saved.map((entry) => (entry === existing ? replacement : entry))
          : [...saved, replacement],
      };
    },
    {
      validateStoredValue: (value) => {
        settingsSchema.parse(value);
      },
    },
  );
  return { attachment, added };
}

/** Remove the current caller's reference even after access is revoked; no provider mutation. */
export async function detachWorkspaceDatabaseView(
  ownerEmail: string,
  input: Binding,
) {
  const email = owner(ownerEmail),
    orgId = getRequestOrgId() ?? null;
  const binding = workspaceDatabaseBindingSchema.parse(input);
  let removed = false;
  await mutateUserSetting(
    email,
    KEY,
    (current) => {
      const saved = entries(current);
      const kept = saved.filter(
        (entry) => entry.orgId !== orgId || !sameBinding(entry, binding),
      );
      removed = kept.length !== saved.length;
      return { entries: kept };
    },
    {
      validateStoredValue: (value) => {
        settingsSchema.parse(value);
      },
    },
  );
  return { removed };
}
