import { getDbExec } from "@agent-native/core/db";
import { getOrgContext } from "@agent-native/core/org";
import {
  listThreads,
  searchThreads,
  type AgentChatReference,
} from "@agent-native/core/server";
import { assertAccess, ForbiddenError } from "@agent-native/core/sharing";
import { isEmailDerivedName } from "@agent-native/core/user-profile";
import { getUserProfiles } from "@agent-native/core/user-profile/server";
import { createError, type H3Event } from "h3";

import { composerReferenceMessages } from "./composer-reference-messages.js";

export async function searchConversationReferences(
  query: string,
  event?: H3Event,
) {
  if (!event)
    throw createError({
      statusCode: 401,
      statusMessage: (await composerReferenceMessages()).authentication,
    });
  const { email, orgId } = await getOrgContext(event);
  const options = { orgId, includeExternal: false, sourceAppId: "chat" };
  const search = query.trim().slice(0, 200);
  const rows = search
    ? await searchThreads(email, search, 20, options)
    : await listThreads(email, { ...options, limit: 20 });
  return rows.map((row) => ({
    id: `chat:${row.id}`,
    label: row.title || row.id,
    description: row.preview.slice(0, 500),
    refType: "chat",
    refId: row.id,
    refPath: `/chat/${encodeURIComponent(row.id)}`,
    icon: "message",
  }));
}

export async function searchPeopleReferences(query: string, event?: H3Event) {
  if (!event)
    throw createError({
      statusCode: 401,
      statusMessage: (await composerReferenceMessages()).authentication,
    });
  const { orgId } = await getOrgContext(event);
  if (!orgId) return [];
  const { rows } = await getDbExec().execute({
    sql: `SELECT DISTINCT LOWER(email) AS email
            FROM org_members
           WHERE org_id = ? AND federation_removal_pending_at IS NULL
           ORDER BY 1
           LIMIT 1000`,
    args: [orgId],
  });
  const emails = rows.map((row) => String(row.email));
  const profiles = await getUserProfiles(emails);
  const search = query.trim().slice(0, 200).toLowerCase();
  const people = [];
  for (const email of emails) {
    const name = profiles.get(email)?.name?.trim();
    const named = !!name && !isEmailDerivedName(name, email);
    if (
      search &&
      !email.includes(search) &&
      !(named && name.toLowerCase().includes(search))
    )
      continue;
    people.push({
      id: `person:${email}`,
      label: named ? name : email,
      ...(named ? { description: email.slice(0, 500) } : {}),
      refType: "person",
      refId: email,
      icon: "user",
    });
    if (people.length === 20) break;
  }
  return people;
}

export async function validateConversationReferences(
  references: readonly AgentChatReference[],
) {
  for (const reference of references) {
    if (reference.type !== "mention" || reference.refType !== "chat") continue;
    if (!reference.refId)
      throw createError({
        statusCode: 400,
        statusMessage: (await composerReferenceMessages()).invalid,
      });
    try {
      await assertAccess("chat_thread", reference.refId, "viewer", undefined, {
        skipResourceBody: true,
      });
    } catch (error) {
      if (error instanceof ForbiddenError)
        throw new ForbiddenError(
          (await composerReferenceMessages()).unavailable,
        );
      throw error;
    }
  }
}
