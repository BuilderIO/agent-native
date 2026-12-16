import { randomUUID } from "node:crypto";

import { ssrfSafeFetch } from "@agent-native/core/extensions/url-safety";

import { isValidRecipientAddress } from "../../shared/mail-recipient.js";
import {
  GmailReadError,
  requestGmailJson,
  type GmailConnection,
} from "./gmail-connection.js";
import { sendGmailMessageForeground } from "./gmail-outbox.js";

const UNSUBSCRIBE_TIMEOUT_MS = 10_000;
const ONE_CLICK_BODY = "List-Unsubscribe=One-Click";

export type UnsubscribeTarget =
  | { kind: "one-click"; url: string }
  | { kind: "mailto"; to: string; subject: string; body: string }
  | { kind: "link"; url: string };

/** Split a `List-Unsubscribe` header into its `<...>` destinations. */
export function parseListUnsubscribe(header: string): string[] {
  const bracketed = [...header.matchAll(/<([^>]*)>/g)].map((match) =>
    match[1]!.trim(),
  );
  const parts = bracketed.length ? bracketed : header.split(",");
  return parts.map((part) => part.trim()).filter(Boolean);
}

function parseMailto(value: string): UnsubscribeTarget | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "mailto:") return null;
  const to = decodeURIComponent(url.pathname).split(",")[0]?.trim() ?? "";
  if (!to || !isValidRecipientAddress(to)) return null;
  return {
    kind: "mailto",
    to,
    subject: url.searchParams.get("subject")?.trim() || "unsubscribe",
    body: url.searchParams.get("body") ?? "",
  };
}

/**
 * One-click HTTPS POST when the sender declares it, then the mailto address,
 * then the plain https link for the reader to open.
 */
export function chooseUnsubscribeTarget(input: {
  listUnsubscribe: string;
  listUnsubscribePost: boolean;
}): UnsubscribeTarget | null {
  const targets = parseListUnsubscribe(input.listUnsubscribe);
  const https = targets.find((target) => /^https:\/\//i.test(target));
  if (https && input.listUnsubscribePost)
    return { kind: "one-click", url: https };
  for (const target of targets) {
    if (!/^mailto:/i.test(target)) continue;
    const mailto = parseMailto(target);
    if (mailto) return mailto;
  }
  return https ? { kind: "link", url: https } : null;
}

/**
 * Server-side one-click unsubscribe. https only, 10 second limit, and no
 * redirect is followed: the helper refuses private addresses on the first hop
 * and a 3xx answer is a failure, never a second request.
 */
export async function postOneClickUnsubscribe(url: string): Promise<void> {
  let response: Response;
  try {
    response = await ssrfSafeFetch(
      url,
      {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: ONE_CLICK_BODY,
        signal: AbortSignal.timeout(UNSUBSCRIBE_TIMEOUT_MS),
      },
      { httpsOnly: true, followRedirects: false, requireDispatcher: true },
    );
  } catch (error) {
    const blocked =
      error instanceof Error && error.message.startsWith("SSRF blocked");
    throw new GmailReadError(
      blocked
        ? "This unsubscribe address is not allowed."
        : "The sender did not answer the unsubscribe request.",
      blocked ? "unsubscribe_url_blocked" : "unsubscribe_failed",
      blocked ? 400 : 502,
    );
  }
  await response.body?.cancel().catch(() => {});
  if (response.status < 200 || response.status >= 300) {
    throw new GmailReadError(
      "The sender refused the unsubscribe request.",
      "unsubscribe_failed",
      502,
    );
  }
}

export async function unsubscribeFromList(input: {
  ownerEmail: string;
  accountEmail: string;
  listUnsubscribe: string;
  listUnsubscribePost: boolean;
}): Promise<
  | { method: "one-click" }
  | { method: "mailto"; to: string }
  | { method: "link"; url: string }
> {
  const target = chooseUnsubscribeTarget(input);
  if (!target) {
    throw new GmailReadError(
      "This message has no usable unsubscribe address.",
      "unsubscribe_unavailable",
      422,
    );
  }
  if (target.kind === "one-click") {
    await postOneClickUnsubscribe(target.url);
    return { method: "one-click" };
  }
  if (target.kind === "link") return { method: "link", url: target.url };
  await sendGmailMessageForeground({
    ownerEmail: input.ownerEmail,
    accountEmail: input.accountEmail,
    clientMutationId: randomUUID(),
    message: {
      to: [target.to],
      cc: [],
      bcc: [],
      subject: target.subject,
      bodyText: target.body,
    },
  });
  return { method: "mailto", to: target.to };
}

const DOMAIN_PATTERN = /^(?=.{1,253}$)([a-z0-9-]+\.)+[a-z]{2,}$/i;

/**
 * A Gmail filter that sends all future mail from the sender, or the whole
 * domain, straight to Trash.
 */
export async function createBlockFilter(
  connection: GmailConnection,
  target:
    | { kind: "sender"; email: string }
    | { kind: "domain"; domain: string },
): Promise<{ filterId: string | null }> {
  const from =
    target.kind === "sender"
      ? target.email.trim().toLowerCase()
      : `@${target.domain.trim().toLowerCase()}`;
  if (target.kind === "sender" && !isValidRecipientAddress(from)) {
    throw new GmailReadError(
      "Enter a valid sender address.",
      "invalid_sender",
      400,
    );
  }
  if (target.kind === "domain" && !DOMAIN_PATTERN.test(from.slice(1))) {
    throw new GmailReadError("Enter a valid domain.", "invalid_domain", 400);
  }
  const created = (await requestGmailJson(
    connection,
    "/users/me/settings/filters",
    {},
    32 * 1024,
    {
      method: "POST",
      body: {
        criteria: { from },
        action: { addLabelIds: ["TRASH"], removeLabelIds: ["INBOX"] },
      },
    },
  )) as { id?: unknown } | undefined;
  return { filterId: typeof created?.id === "string" ? created.id : null };
}

type GmailFilter = {
  id?: unknown;
  criteria?: { from?: unknown };
  action?: { addLabelIds?: unknown; removeLabelIds?: unknown };
};

async function listGmailFilters(
  connection: GmailConnection,
): Promise<GmailFilter[]> {
  const response = (await requestGmailJson(
    connection,
    "/users/me/settings/filters",
    {},
    256 * 1024,
  )) as { filter?: GmailFilter[] } | undefined;
  return response?.filter ?? [];
}

function blockedFilterAddress(filter: GmailFilter): string | undefined {
  const { criteria, action } = filter;
  if (
    typeof criteria?.from !== "string" ||
    Object.keys(criteria).length !== 1 ||
    !Array.isArray(action?.addLabelIds) ||
    action.addLabelIds.length !== 1 ||
    action.addLabelIds[0] !== "TRASH" ||
    !Array.isArray(action.removeLabelIds) ||
    action.removeLabelIds.length !== 1 ||
    action.removeLabelIds[0] !== "INBOX" ||
    Object.keys(action).length !== 2
  ) {
    return;
  }
  const address = criteria.from.trim().toLowerCase();
  const valid = address.startsWith("@")
    ? DOMAIN_PATTERN.test(address.slice(1))
    : isValidRecipientAddress(address);
  return valid ? address : undefined;
}

export async function listBlockFilters(
  connection: GmailConnection,
): Promise<{ senders: string[] }> {
  const senders = new Set<string>();
  for (const filter of await listGmailFilters(connection)) {
    const address = blockedFilterAddress(filter);
    if (address) senders.add(address.replace(/^@/, ""));
  }
  return {
    senders: [...senders].sort((left, right) => left.localeCompare(right)),
  };
}

export async function removeBlockFilter(
  connection: GmailConnection,
  target:
    | { kind: "sender"; email: string }
    | { kind: "domain"; domain: string },
): Promise<{ removed: boolean }> {
  const from =
    target.kind === "sender"
      ? target.email.trim().toLowerCase()
      : `@${target.domain.trim().toLowerCase()}`;
  const match = (await listGmailFilters(connection)).find(
    (entry) => blockedFilterAddress(entry) === from,
  );
  if (!match || typeof match.id !== "string") return { removed: false };
  await requestGmailJson(
    connection,
    `/users/me/settings/filters/${encodeURIComponent(match.id)}`,
    {},
    32 * 1024,
    { method: "DELETE" },
  );
  return { removed: true };
}
