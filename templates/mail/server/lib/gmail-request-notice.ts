import { z } from "zod";

import {
  executeProviderApiRequest,
  getMailProviderApiRuntime,
  type ProviderApiRequestArgs,
} from "./provider-api.js";

type GmailRequest = Pick<
  ProviderApiRequestArgs,
  "method" | "body" | "auth" | "accountId" | "connectionId"
>;

type GmailItems = {
  user: string;
  kind: "messages" | "threads" | "drafts";
  ids: string[];
  /** What the write does, with `{}` for the items. */
  doing: string;
};

const NOUNS = {
  messages: ["email", "emails"],
  threads: ["conversation", "conversations"],
  drafts: ["draft", "drafts"],
} as const;

const CHANGES = new Map([
  ["trash", "Moves {} to the trash"],
  ["untrash", "Takes {} out of the trash"],
  ["modify", "Changes the labels of {}"],
]);

const BATCH_CHANGES = new Map([
  ["batchDelete", "Permanently deletes {}"],
  ["batchModify", "Changes the labels of {}"],
]);

const READ_TIMEOUT_MS = 5_000;
const MAX_ITEMS_READ = 5;
const GMAIL_ID = /^[A-Za-z0-9_-]+$/;

const batchBodySchema = z.object({ ids: z.array(z.string()) });
const draftBodySchema = z.object({
  id: z.string(),
  message: z.unknown().optional(),
});

const messageSchema = z.object({
  payload: z.object({
    headers: z
      .array(z.object({ name: z.string(), value: z.string() }))
      .default([]),
  }),
});
const threadSchema = z.object({ messages: z.array(messageSchema).min(1) });
const draftSchema = z.object({ message: messageSchema });
const resultSchema = z.object({
  response: z.object({ ok: z.literal(true), json: z.unknown() }),
});

/** Which emails a Gmail write touches, or null when it names none. */
function gmailItems(
  { method, body }: GmailRequest,
  segments: string[],
): GmailItems | null {
  const [root, user, kind, id, change, ...rest] = segments;
  if (root !== "users" || !user || !id || rest.length > 0) return null;
  if (kind !== "messages" && kind !== "threads" && kind !== "drafts") {
    return null;
  }
  if (method === "DELETE") {
    return change
      ? null
      : { user, kind, ids: [id], doing: "Permanently deletes {}" };
  }
  if (method !== "POST") return null;
  const json = () => (typeof body === "string" ? JSON.parse(body) : body);
  if (kind === "drafts") {
    if (id !== "send" || change) return null;
    const draft = draftBodySchema.parse(json());
    // A message sent along replaces what the draft says, so the stored draft
    // is not what goes out.
    if (draft.message !== undefined) return null;
    return { user, kind, ids: [draft.id], doing: "Sends {}" };
  }
  if (!change) {
    const doing = kind === "messages" ? BATCH_CHANGES.get(id) : undefined;
    if (!doing) return null;
    const { ids } = batchBodySchema.parse(json());
    return { user, kind, ids: [...new Set(ids)], doing };
  }
  const doing = CHANGES.get(change);
  return doing ? { user, kind, ids: [id], doing } : null;
}

/** Text from a mail on one line, so it can't pass for the notice's own words. */
function oneLine(text: string, maxLength = 120): string {
  const characters = Array.from(
    text.replace(/[\s\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, " ").trim(),
  );
  return characters.length > maxLength
    ? `${characters.slice(0, maxLength).join("")}…`
    : characters.join("");
}

/** The address stays visible however long the name in front of it is. */
function mailbox(value: string): string {
  const match = /^(.*)<([^<>]*)>\s*$/s.exec(value);
  if (!match) return oneLine(value);
  return `${oneLine(match[1] ?? "", 60)} <${oneLine(match[2] ?? "")}>`.trim();
}

function header(message: z.infer<typeof messageSchema>, name: string): string {
  return (
    message.payload.headers.find((entry) => entry.name.toLowerCase() === name)
      ?.value ?? ""
  );
}

/**
 * Whether Mail shows this person the mailbox the request uses. Their own
 * accounts it does; a chosen workspace connection can belong to someone else.
 */
async function opensInMail(
  request: GmailRequest,
  ownerEmail: string,
): Promise<boolean> {
  if (!request.connectionId) return true;
  const { accountId } =
    await getMailProviderApiRuntime().resolveOAuthAccessToken({
      provider: "gmail",
      connectionId: request.connectionId,
      accountId: request.accountId,
    });
  if (!accountId) return false;
  const { getClientForConnectedAccount } = await import("./google-auth.js");
  return (await getClientForConnectedAccount(ownerEmail, accountId)) !== null;
}

async function describeItem(
  request: GmailRequest,
  { user, kind }: GmailItems,
  id: string,
): Promise<string> {
  if (!GMAIL_ID.test(id)) throw new Error("Not a Gmail ID.");
  const result = resultSchema.parse(
    await executeProviderApiRequest({
      provider: "gmail",
      method: "GET",
      path: `/users/${encodeURIComponent(user)}/${kind}/${id}`,
      query: {
        format: "metadata",
        // Gmail takes no header selection for drafts.
        ...(kind === "drafts" ? {} : { metadataHeaders: ["Subject", "From"] }),
      },
      auth: request.auth,
      accountId: request.accountId,
      connectionId: request.connectionId,
      timeoutMs: READ_TIMEOUT_MS,
      signal: AbortSignal.timeout(READ_TIMEOUT_MS),
    }),
  ).response.json;
  const messages =
    kind === "threads"
      ? threadSchema.parse(result).messages
      : [
          kind === "drafts"
            ? draftSchema.parse(result).message
            : messageSchema.parse(result),
        ];
  const [first] = messages;
  if (!first) throw new Error("Gmail returned no email.");
  const subject = oneLine(header(first, "subject"));
  const count = messages.length > 1 ? ` (${messages.length} emails)` : "";
  const person =
    kind === "drafts"
      ? `To ${mailbox(header(first, "to")) || "nobody yet"}`
      : `From ${mailbox(header(first, "from")) || "an unknown sender"}`;
  return `${subject ? `“${subject}”` : "No subject"}${count}\n${person}`;
}

/**
 * What the approval page says about the emails a Gmail write touches: their
 * subject and sender, read through the same account the write uses. An email
 * that can't be read is named as such. The text is for the person who approves
 * and must not be logged or stored.
 */
export async function gmailRequestNotice(
  request: GmailRequest,
  segments: string[],
  ownerEmail: string | undefined,
): Promise<string | undefined> {
  const items = gmailItems(request, segments);
  if (!items || items.ids.length === 0) return undefined;
  if (!ownerEmail) throw new Error("No signed-in person to read email for.");
  const { ids, kind, doing } = items;
  const [one, many] = NOUNS[kind];
  const named = ids.length === 1 ? `this ${one}` : `${ids.length} ${many}`;
  const heading = `${doing.replace("{}", named)}:`;
  const opens = await opensInMail(request, ownerEmail).catch(() => null);
  if (opens === false) {
    return `${heading}\nIt belongs to a mailbox you can't open in Mail, so subject and sender aren't shown.`;
  }
  const lines = await Promise.all(
    ids.slice(0, MAX_ITEMS_READ).map(async (id) => {
      const unreadable = `The ${one} with ID ${oneLine(id, 40)} couldn't be read, so its subject and sender can't be shown.`;
      if (opens === null) return unreadable;
      return describeItem(request, items, id).catch(() => unreadable);
    }),
  );
  const more = ids.length - lines.length;
  if (more > 0) lines.push(`And ${more} more, not shown here.`);
  return `${heading}\n${lines.join("\n\n")}`;
}
