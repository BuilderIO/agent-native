import { replace } from "react-router";

import {
  decodeInboundAccountEmail,
  inboundWorkspaceHref,
  readInboundAccountPath,
  stripRouterDataSuffix,
  throwInboundNotFound,
  tryDecodePathSegment,
} from "../components/mail/mail-workspace-route";
import {
  SOURCE_SYSTEM_DESTINATIONS,
  type LegacyDestination,
} from "./inbound-legacy-route";

function decodeFolder(rawSegment: string): SystemDestination | null {
  const decoded = tryDecodePathSegment(rawSegment);
  if (!decoded.ok) return null;
  const slug = decoded.value.toLowerCase();
  const destination = SOURCE_SYSTEM_DESTINATIONS.get(slug);
  return destination && destination.kind !== "label" ? destination : null;
}

function labelRedirect(
  label: string,
  requestUrl: URL,
  accountEmail: string | undefined,
): Response {
  const queryAccount = decodeInboundAccountEmail(
    requestUrl.searchParams.get("account") ?? undefined,
  );
  requestUrl.searchParams.delete("account");
  requestUrl.searchParams.delete("askAi");
  const href = inboundWorkspaceHref({
    search: requestUrl.search,
    accountEmail: accountEmail ?? queryAccount,
  });
  if (!href) throwInboundNotFound();
  const destination = new URL(href, requestUrl.origin);
  destination.searchParams.set("folder", `label:${label}`);
  return replace(`${destination.pathname}${destination.search}`);
}

/**
 * Whether an already decoded segment is a usable label name. Shared with the
 * bare-destination route, which has decoded the segment itself and must not
 * decode it again: a second `decodeURIComponent` would turn `/%2573ent` into
 * `sent` and reject the literal name `100%`, while `/label/<name>` does neither.
 */
export function validateDecodedLabel(value: string): string | null {
  const name = value.trim();
  if (!name || name.length > 200) return null;
  if (/[\/\u0000]/.test(name)) return null;
  // A residual escape means the segment was encoded twice; that is junk, not a
  // label name.
  if (/%[0-9A-Fa-f]{2}/.test(name)) return null;
  return name;
}

/**
 * A clean label name; malformed or ambiguous segments stay 404. `/label/<name>`
 * and `/<name>` accept exactly the same names and the same length.
 */
export function decodeLabel(rawSegment: string): string | null {
  const decoded = tryDecodePathSegment(rawSegment);
  if (!decoded.ok) return null;
  return validateDecodedLabel(decoded.value);
}

type SystemDestination = Exclude<LegacyDestination, { kind: "label" }>;

function folderRedirect(
  folder: SystemDestination,
  requestUrl: URL,
  accountEmail: string | undefined,
): Response {
  const queryAccount = decodeInboundAccountEmail(
    requestUrl.searchParams.get("account") ?? undefined,
  );
  requestUrl.searchParams.delete("account");
  requestUrl.searchParams.delete("askAi");
  const href = inboundWorkspaceHref({
    search: requestUrl.search,
    accountEmail: accountEmail ?? queryAccount,
  });
  if (!href) throwInboundNotFound();
  const destination = new URL(href, requestUrl.origin);
  if (folder.kind === "folder") {
    destination.searchParams.set("folder", folder.folder);
  } else if (folder.kind === "split") {
    destination.searchParams.set("split", folder.split);
  } else if (folder.filters) {
    destination.searchParams.set("filters", folder.filters);
  }
  return replace(`${destination.pathname}${destination.search}`);
}

export function inboundFolderResponse(request: Request): Response {
  const url = new URL(request.url);
  const match = /^\/(label|in|folder)\/([^/]+)\/?$/.exec(
    stripRouterDataSuffix(url.pathname),
  );
  if (!match) throwInboundNotFound();
  const prefix = match[1] ?? "";
  const rawSegment = match[2] ?? "";
  if (!prefix || !rawSegment) throwInboundNotFound();
  const queryAccount = decodeInboundAccountEmail(
    url.searchParams.get("account") ?? undefined,
  );
  const folder = decodeFolder(rawSegment);
  if (folder) return folderRedirect(folder, url, queryAccount);
  // Only `/label/<name>` names a label; `/in/` and `/folder/` stay folder links.
  if (prefix !== "label") throwInboundNotFound();
  const label = decodeLabel(rawSegment);
  if (!label) throwInboundNotFound();
  return labelRedirect(label, url, queryAccount);
}

/**
 * Account-prefixed folder link: `/<email>/label/:slug`, `/<email>/in/:folder`
 * or `/<email>/folder/:folder`. The account segment is validated here; the
 * folder then follows the same supported-folder rules as the unprefixed
 * routes.
 */
export function inboundAccountFolderResponse(request: Request): Response {
  const url = new URL(request.url);
  const parsed = readInboundAccountPath(url.pathname);
  const prefix = parsed?.segments[1];
  const rawFolder = parsed?.segments[2];
  if (!parsed || parsed.segments.length !== 3 || !prefix || !rawFolder)
    throwInboundNotFound();
  const folder = decodeFolder(rawFolder);
  if (folder) return folderRedirect(folder, url, parsed.accountEmail);
  if (prefix !== "label") throwInboundNotFound();
  const label = decodeLabel(rawFolder);
  if (!label) throwInboundNotFound();
  return labelRedirect(label, url, parsed.accountEmail);
}

export function inboundCalendarResponse(request: Request): Response {
  const url = new URL(request.url);
  const match = /^\/calendar\/(week|day)(?:\/([^/]+))?\/?$/.exec(
    stripRouterDataSuffix(url.pathname),
  );
  if (!match) throwInboundNotFound();
  const view = match[1] === "day" ? "day" : "week";
  const rawDate = tryDecodePathSegment(match[2] ?? "");
  requestUrlCleanup(url);
  const href = inboundWorkspaceHref({ search: url.search });
  if (!href) throwInboundNotFound();
  const destination = new URL(href, url.origin);
  destination.searchParams.set("destination", "calendar");
  destination.searchParams.set("view", view);
  if (rawDate.ok && /^\d{4}-\d{2}-\d{2}$/.test(rawDate.value.trim())) {
    destination.searchParams.set("date", rawDate.value.trim());
  }
  return replace(`${destination.pathname}${destination.search}`);
}

function requestUrlCleanup(url: URL) {
  url.searchParams.delete("account");
  url.searchParams.delete("askAi");
  url.searchParams.delete("destination");
}
