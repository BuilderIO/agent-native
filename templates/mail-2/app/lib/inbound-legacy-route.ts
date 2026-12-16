import { replace } from "react-router";

import {
  decodeInboundAccountEmail,
  inboundWorkspaceHref,
  stripRouterDataSuffix,
  normalizeMailListFilterName,
  throwInboundNotFound,
  tryDecodePathSegment,
} from "../components/mail/mail-workspace-route";
import { validateDecodedLabel } from "./inbound-folder-route";

export type LegacyDestination =
  | { kind: "home"; filters?: string }
  | { kind: "split"; split: "important" | "other" }
  | { kind: "folder"; folder: string }
  | { kind: "label"; label: string };

export const SOURCE_SYSTEM_DESTINATIONS = new Map<string, LegacyDestination>([
  // INBOX: the inbox list itself, which is this app's plain workspace.
  ["inbox", { kind: "home" }],
  // SH_IMPORTANT / SH_OTHER: the two split lists.
  ["important", { kind: "split", split: "important" }],
  ["other", { kind: "split", split: "other" }],
  // SH_ALL, SH_ARCHIVED, SH_SCHEDULED, SH_SNOOZED, SH_MUTED, SH_SNIPPETS,
  // SH_KNOWLEDGE_BASE, SENT, STARRED, SPAM, TRASH: the folder switcher's own
  // lists.
  ["all", { kind: "folder", folder: "all" }],
  ["done", { kind: "folder", folder: "done" }],
  ["scheduled", { kind: "folder", folder: "scheduled" }],
  ["reminders", { kind: "folder", folder: "reminders" }],
  ["snoozed", { kind: "folder", folder: "snoozed" }],
  ["muted", { kind: "folder", folder: "muted" }],
  ["snippets", { kind: "folder", folder: "snippets" }],
  ["knowledge-base", { kind: "folder", folder: "knowledge-base" }],
  ["sent", { kind: "folder", folder: "sent" }],
  ["starred", { kind: "folder", folder: "starred" }],
  ["spam", { kind: "folder", folder: "spam" }],
  ["trash", { kind: "folder", folder: "trash" }],
  ["draft", { kind: "folder", folder: "drafts" }],
  ["drafts", { kind: "folder", folder: "drafts" }],
  // UNREAD: the unread list, which this app shows as the list filter.
  ["unread", { kind: "home", filters: "unread" }],
]);

const SOURCE_RESERVED_SEGMENTS = new Set([
  "new",
  "~new",
  "~login",
  "invite",
  "team-settings",
  "thread",
  "in",
  "label",
  "folder",
]);

function redirectTo(
  url: URL,
  destination: LegacyDestination,
  accountEmail: string | undefined,
  tailFilters: string | null | undefined,
): Response {
  // A link's own `?account=` still names the workspace when the path carries
  // no account segment.
  const queryAccount = decodeInboundAccountEmail(
    url.searchParams.get("account") ?? undefined,
  );
  url.searchParams.delete("account");
  url.searchParams.delete("askAi");
  const href = inboundWorkspaceHref({
    search: url.search,
    accountEmail: accountEmail ?? queryAccount,
  });
  if (!href) throwInboundNotFound();
  const target = new URL(href, url.origin);
  if (destination.kind === "split") {
    target.searchParams.set("split", destination.split);
  } else if (destination.kind === "folder") {
    target.searchParams.set("folder", destination.folder);
  } else if (destination.kind === "label") {
    target.searchParams.set("folder", `label:${destination.label}`);
  }
  // The link's filter: a `:` tail is the link's own filter and replaces the
  const filters =
    tailFilters === undefined
      ? (normalizeMailListFilterName(target.searchParams.get("filters")) ??
        (destination.kind === "home" ? (destination.filters ?? null) : null))
      : tailFilters;
  if (filters) target.searchParams.set("filters", filters);
  else target.searchParams.delete("filters");
  return replace(`${target.pathname}${target.search}`);
}

function readDestinationSegment(rawSegment: string): {
  slug: string;
  filters: string | null | undefined;
} | null {
  const decoded = tryDecodePathSegment(rawSegment);
  if (!decoded.ok) return null;
  const separator = decoded.value.indexOf(":");
  const rawSlug =
    separator === -1 ? decoded.value : decoded.value.slice(0, separator);
  const rawTail =
    separator === -1 ? undefined : decoded.value.slice(separator + 1);
  const slug = validateDecodedLabel(rawSlug);
  if (slug === null) return null;
  if (SOURCE_RESERVED_SEGMENTS.has(slug.toLowerCase())) return null;
  if (rawTail === undefined) return { slug, filters: undefined };
  const tail = rawTail.split(":")[0] ?? "";
  return { slug, filters: normalizeMailListFilterName(tail) };
}

/**
 * The raw path segments after an optional account prefix, or `null` when the
 * path is malformed (an empty segment, a `//`, a trailing slash is allowed and
 * dropped, or an undecodable account segment).
 */
function readSegments(pathname: string): {
  accountEmail?: string;
  segments: string[];
} | null {
  const trimmed =
    pathname.length > 1 && pathname.endsWith("/")
      ? pathname.slice(0, -1)
      : pathname;
  if (trimmed === "/" || !trimmed.startsWith("/")) return null;
  if (trimmed.includes("//")) return null;
  const segments = trimmed.slice(1).split("/");
  const accountEmail = decodeInboundAccountEmail(segments[0]);
  if (accountEmail === undefined) return { segments };
  return { accountEmail, segments: segments.slice(1) };
}

export function inboundLegacyResponse(request: Request): Response {
  const url = new URL(request.url);
  if (/^\/builder\/?$/.test(stripRouterDataSuffix(url.pathname))) {
    return replace(`/settings/mail-settings-agent-builder${url.search}`);
  }
  const parsed = readSegments(stripRouterDataSuffix(url.pathname));
  if (!parsed) throwInboundNotFound();
  const { accountEmail, segments } = parsed;
  if (segments.length === 0) {
    // `/<account>` alone: the account-scoped workspace.
    if (!accountEmail) throwInboundNotFound();
    return redirectTo(url, { kind: "home" }, accountEmail, undefined);
  }
  if (segments.length !== 1) throwInboundNotFound();
  const rawSegment = segments[0];
  if (!rawSegment) throwInboundNotFound();
  const segment = readDestinationSegment(rawSegment);
  if (!segment) throwInboundNotFound();
  const destination: LegacyDestination = SOURCE_SYSTEM_DESTINATIONS.get(
    segment.slug.toLowerCase(),
  ) ?? {
    kind: "label",
    label: segment.slug,
  };
  return redirectTo(url, destination, accountEmail, segment.filters);
}
