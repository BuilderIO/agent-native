import {
  appBasePath,
  isWorkspaceAppPath,
} from "@agent-native/core/client/api-path";
import { replace, type ShouldRevalidateFunction } from "react-router";

import { INBOX_SEARCH_QUERY_MAX_LENGTH } from "../../../shared/inbox-threads";
import { AUTO_ARCHIVED_LABEL_NAME } from "../../../shared/mail-auto-archive";
import { isMailLabEnabled } from "../../../shared/mail-labs";
import { SAMPLE_MAIL_ACCOUNT } from "../../../shared/sample-mail";
import { SAMPLE_THREAD_ID_PATTERN } from "../../../shared/sample-thread-time";
import type { AssistantAccessPlatform } from "./assistant-access-state";
import type { LocalNotificationPlatform } from "./local-notification-reply-state";
import { MAIL_INBOX_CATEGORIES } from "./mail-inbox-categories";
import { localDateKey } from "./mail-workspace-utils";
import { folderSearchSeed } from "./search-state";
import type { MailPanel } from "./types";

export const ASK_AI_THREAD_PARAM = "askAiChatThread";

export const shouldRevalidateWorkspaceRoute: ShouldRevalidateFunction = ({
  currentUrl,
  nextUrl,
  formMethod,
  defaultShouldRevalidate,
}) =>
  !formMethod && currentUrl.pathname === nextUrl.pathname
    ? false
    : defaultShouldRevalidate;

export const GMAIL_FOLDER_SEARCH: Record<string, string> = {
  starred: "is:starred",
  all: "in:anywhere",
  sent: "in:sent",
  done: "-in:inbox",
  "auto-archived": gmailLabelQuery(AUTO_ARCHIVED_LABEL_NAME),
  scheduled: "in:scheduled",
  reminders: "label:REMINDERS",
  snippets: "label:SNIPPETS",
  muted: "is:muted",
  spam: "in:spam",
  trash: "in:trash",
  ...Object.fromEntries(
    MAIL_INBOX_CATEGORIES.map(({ folderId, query }) => [folderId, query]),
  ),
};

export function gmailLabelQuery(name: string): string {
  return `label:"${name.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

export function isRemoteMailFolder(folderId: string | null): boolean {
  return Boolean(
    folderId &&
    ![
      "starred",
      "sent",
      "done",
      "spam",
      "trash",
      "drafts",
      "knowledge-base",
    ].includes(folderId),
  );
}

const MAIL_LIST_FILTERS: ReadonlyArray<readonly [string, string]> = [
  ["important", "IMPORTANT"],
  ["starred", "STARRED"],
  ["unread", "UNREAD"],
  ["noreply", "SH_NO_REPLY"],
];

export function normalizeMailListFilterName(
  value: string | null | undefined,
): string | null {
  const name = value?.trim().toLowerCase() ?? "";
  return MAIL_LIST_FILTERS.some(([urlName]) => urlName === name) ? name : null;
}

export function parseMailListFilters(searchParams: URLSearchParams): string[] {
  const name = normalizeMailListFilterName(searchParams.get("filters"));
  const id = MAIL_LIST_FILTERS.find(([urlName]) => urlName === name)?.[1];
  return id ? [id] : [];
}

function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  const parsed = new Date(year, month - 1, day, 12);
  return (
    parsed.getFullYear() === year &&
    parsed.getMonth() === month - 1 &&
    parsed.getDate() === day
  );
}

function readRouteThreadId(value: string | null): string | null {
  if (!value?.trim() || value.length > 512 || /\p{Cc}/u.test(value))
    return null;
  return value;
}

function isSampleMailRoute(searchParams: URLSearchParams): boolean {
  const accountEmail = searchParams.get("account")?.trim().toLowerCase();
  if (accountEmail) return accountEmail === SAMPLE_MAIL_ACCOUNT;
  if (searchParams.get("sample") === "1") return true;
  const threadId =
    searchParams.get("thread") ??
    searchParams.get("threadId") ??
    searchParams.get("selected");
  return threadId !== null && SAMPLE_THREAD_ID_PATTERN.test(threadId.trim());
}

export function canOpenMailCalendar(
  searchParams: URLSearchParams,
  labEnabled = isMailLabEnabled("calendar"),
): boolean {
  return (
    searchParams.get("calendarConnect") === "1" ||
    labEnabled ||
    (!appBasePath() && !isWorkspaceAppPath("/calendar-2"))
  );
}

export function resolveWorkspacePanel(
  searchParams: URLSearchParams,
  calendarLab?: boolean,
): MailPanel {
  const requestedPanel = searchParams.get("panel");
  if (requestedPanel === "settings") return "settings";
  if (
    requestedPanel === "calendar" &&
    canOpenMailCalendar(searchParams, calendarLab)
  )
    return "calendar";
  return "contact";
}

export function parseWorkspaceRoute(
  searchParams: URLSearchParams,
  queryText: string,
  searchPath: MailSearchPath = { kind: "none" },
  compactViewport = false,
  defaultAskAiOpen = false,
) {
  const rawSplitId = searchParams.get("split")?.trim();
  const sampleMode = isSampleMailRoute(searchParams);
  const assistantAccessPlatform: AssistantAccessPlatform =
    searchParams.get("platform") === "ios"
      ? "ios"
      : searchParams.get("platform") === "android"
        ? "android"
        : "desktop";
  const selectedAccountEmail = searchParams.get("account") ?? "";
  const pathThreadId =
    searchPath.kind === "search" ? (searchPath.threadId ?? null) : null;
  const threadId =
    readRouteThreadId(searchParams.get("thread")) ??
    readRouteThreadId(searchParams.get("threadId")) ??
    pathThreadId;
  const selectedId =
    readRouteThreadId(searchParams.get("selected")) ?? threadId;
  const sampleThreadSplit = sampleMode
    ? /^sample-(important|other)-/.exec(threadId ?? selectedId ?? "")?.[1]
    : undefined;
  const splitId =
    rawSplitId && rawSplitId.length <= 256 && !/\p{Cc}/u.test(rawSplitId)
      ? rawSplitId
      : (sampleThreadSplit ?? "important");
  const searchOpen =
    searchParams.get("search") === "1" ||
    queryText.length > 0 ||
    searchPath.kind === "search";
  const composeOpen = searchParams.get("compose") === "1";
  const localNotificationQuickReplyOpen =
    sampleMode && searchParams.get("notification") === "quick-reply";
  const localStandardNotification =
    sampleMode && searchParams.get("notification") === "standard";
  const localNotificationPlatform: LocalNotificationPlatform =
    searchParams.get("platform") === "android" ? "android" : "ios";
  const activePanel = resolveWorkspacePanel(searchParams);
  const rawReturnPanel = searchParams.get("panelReturn");
  const returnPanel: "settings" | "contact" | "calendar" =
    rawReturnPanel === "settings" || rawReturnPanel === "calendar"
      ? rawReturnPanel
      : "contact";
  const calendarFolderRoute =
    searchParams.get("folder") === "label:calendar-2" &&
    canOpenMailCalendar(searchParams);
  const destination: "calendar" | "mail" =
    (searchParams.get("destination") === "calendar" || calendarFolderRoute) &&
    canOpenMailCalendar(searchParams)
      ? "calendar"
      : "mail";
  const folderId = calendarFolderRoute ? null : searchParams.get("folder");
  const listFilters = parseMailListFilters(searchParams);
  const splitIdWithFolders =
    !rawSplitId && folderId === "all" ? "inbox" : splitId;
  const askAiParam = searchParams.get("askAi");
  const askAiOpen =
    askAiParam === "1" ||
    (askAiParam === null &&
      defaultAskAiOpen &&
      !compactViewport &&
      assistantAccessPlatform === "desktop" &&
      destination === "mail" &&
      !threadId &&
      !searchOpen &&
      !composeOpen &&
      !folderId &&
      !searchParams.get("panel") &&
      !searchParams.get("draftId") &&
      !searchParams.get("selectedDraft"));
  const draftsFolderOpen = destination === "mail" && folderId === "drafts";
  const folderLabelId = folderId?.startsWith("label:")
    ? folderId.slice("label:".length)
    : null;
  const seededSearch =
    queryText.trim() !== "" && folderSearchSeed(folderId) !== "";
  const systemFolderQuery =
    folderId && !seededSearch ? (GMAIL_FOLDER_SEARCH[folderId] ?? null) : null;
  const selectedDraftId = searchParams.get("selectedDraft");
  const openedDraftId = searchParams.get("draftId");
  const rawCalendarDate = searchParams.get("date") ?? "";
  const calendarDate = isCalendarDate(rawCalendarDate)
    ? rawCalendarDate
    : localDateKey(new Date());
  const calendarView: "week" | "day" =
    searchParams.get("view") === "week" ? "week" : "day";

  return {
    splitId: splitIdWithFolders,
    sampleMode,
    assistantAccessPlatform,
    selectedAccountEmail,
    threadId,
    selectedId,
    searchOpen,
    askAiOpen,
    composeOpen,
    localNotificationQuickReplyOpen,
    localStandardNotification,
    localNotificationPlatform,
    activePanel,
    returnPanel,
    destination,
    folderId,
    listFilters,
    draftsFolderOpen,
    folderLabelId,
    systemFolderQuery,
    selectedDraftId,
    openedDraftId,
    calendarDate,
    calendarView,
  };
}

export type InboundThreadSplit = "important" | "other";

export function isInboundThreadSplit(
  value: unknown,
): value is InboundThreadSplit {
  return value === "important" || value === "other";
}

type DecodedPathSegment = { ok: true; value: string } | { ok: false };

/**
 * Decodes one percent-encoded path segment without throwing. The union result
 * keeps "this segment is not decodable" distinguishable from a decoded value,
 * so a malformed segment answers 404 instead of being coerced into one.
 */
export function tryDecodePathSegment(value: string): DecodedPathSegment {
  try {
    return { ok: true, value: decodeURIComponent(value) };
  } catch {
    return { ok: false };
  }
}

/**
 * HTTP Responses are React Router's transport for expected route failures.
 * Error subclasses are sanitized during server rendering and lose the status
 * before hydration, so they cannot carry an expected not-found boundary.
 */
export function throwInboundNotFound(): never {
  throw new Response("Not Found", { status: 404, statusText: "Not Found" });
}

export function decodeInboundThreadId(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const decoded = tryDecodePathSegment(value);
  if (!decoded.ok) return undefined;
  if (!decoded.value.trim() || decoded.value.length > 512) return undefined;
  if (/\p{Cc}/u.test(decoded.value)) return undefined;
  return decoded.value;
}

export const MAIL_SEARCH_QUERY_MAX_LENGTH = INBOX_SEARCH_QUERY_MAX_LENGTH;

/**
 * The committed-search path is the canonical addressable form of a search:
 * `/search/<encoded query>` with an optional `/thread/<id>` tail. `kind:
 * "none"` means the path is some other route; `kind: "invalid"` means it looks
 * like a committed search but cannot be decoded safely, which must answer 404
 * rather than fall back to the unfiltered inbox.
 */
export type MailSearchPath =
  | { kind: "none" }
  | { kind: "invalid" }
  | {
      kind: "search";
      query: string;
      accountEmail?: string;
      threadId?: string;
    };

/**
 * Decodes one raw query segment exactly once. Returns `undefined` for malformed
 * or non-UTF-8 escapes, empty/whitespace-only text, control characters, and a
 * query longer than the action accepts, so the caller rejects the route instead
 * of issuing a different search than the URL names.
 */
export function decodeInboundSearchQuery(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length === 0) return undefined;
  const decoded = tryDecodePathSegment(value);
  if (!decoded.ok) return undefined;
  if (decoded.value.length === 0) return undefined;
  if (decoded.value.length > MAIL_SEARCH_QUERY_MAX_LENGTH) return undefined;
  if (/\p{Cc}/u.test(decoded.value)) return undefined;
  if (!decoded.value.trim()) return undefined;
  return decoded.value;
}

function readMailSearchSegments(
  rawSegments: string[],
  accountEmail?: string,
): MailSearchPath {
  if (rawSegments[0] !== "search") return { kind: "none" };
  const [rawQuery, ...rest] = rawSegments.slice(1);
  // malformed route: `/search` (and `/search/`) opens search with an empty
  // field. It must never issue an unfiltered inbox request.
  if (rawQuery === undefined)
    return {
      kind: "search",
      query: "",
      ...(accountEmail ? { accountEmail } : {}),
    };
  const query = decodeInboundSearchQuery(rawQuery);
  if (query === undefined) return { kind: "invalid" };
  let threadId: string | undefined;
  if (rest.length > 0) {
    if (rest.length !== 2 || rest[0] !== "thread") return { kind: "invalid" };
    threadId = decodeInboundThreadId(rest[1]);
    if (threadId === undefined) return { kind: "invalid" };
  }
  return {
    kind: "search",
    query,
    ...(accountEmail ? { accountEmail } : {}),
    ...(threadId ? { threadId } : {}),
  };
}

/**
 * Classifies a raw pathname as a committed search. Splitting happens before any
 * decoding, so an encoded separator stays inside one query segment; an
 * unencoded separator changes the route structure and is rejected.
 */
export function stripMailAppBasePath(
  pathname: string,
  basePath: string = appBasePath(),
): string {
  const normalized = basePath.replace(/\/+$/, "");
  if (!normalized || normalized === "/") return pathname;
  if (pathname === normalized) return "/";
  if (pathname.startsWith(`${normalized}/`)) {
    return pathname.slice(normalized.length) || "/";
  }
  return pathname;
}

export function readMailSearchPath(pathname: string): MailSearchPath {
  const relativePathname = stripMailAppBasePath(pathname);
  const trimmed =
    relativePathname.length > 1 && relativePathname.endsWith("/")
      ? relativePathname.slice(0, -1)
      : relativePathname;
  if (trimmed === "/") return { kind: "none" };
  if (!trimmed.startsWith("/") || trimmed.includes("//"))
    return { kind: "invalid" };
  const rawSegments = trimmed.slice(1).split("/");
  if (rawSegments.some((segment) => segment.length === 0))
    return { kind: "invalid" };
  const accountEmail = decodeInboundAccountEmail(rawSegments[0]);
  const segments =
    accountEmail === undefined ? rawSegments : rawSegments.slice(1);
  return readMailSearchSegments(segments, accountEmail);
}

/**
 * The open conversation the browser location already names, read straight off
 * the URL rather than the deferred React route state. A row opened with
 * `updateParams` pushes the thread to the location synchronously but commits
 * the search params inside a transition, so a triage key pressed in that window
 * must not fall back to the list cursor.
 */
export function readOpenThreadIdFromLocation(
  location: { pathname: string; search: string } | null | undefined,
): string | null {
  if (!location) return null;
  const params = new URLSearchParams(location.search);
  const fromQuery =
    readRouteThreadId(params.get("thread")) ??
    readRouteThreadId(params.get("threadId"));
  if (fromQuery) return fromQuery;
  const path = readMailSearchPath(location.pathname);
  return path.kind === "search" ? (path.threadId ?? null) : null;
}

/** Serializes the canonical path for a committed search. */
export function buildMailSearchPath(input: {
  query: string;
  threadId?: string | undefined;
}): string {
  const path = input.query
    ? `/search/${encodeURIComponent(input.query).replaceAll(".", "%2E")}`
    : "/search";
  return input.threadId
    ? `${path}/thread/${encodeURIComponent(input.threadId).replaceAll(".", "%2E")}`
    : path;
}

/**
 * True when a submitted query can be serialized into the canonical search path
 * without the route rejecting it: bounded length, no control characters and
 * valid UTF-16 (`encodeURIComponent` throws on unpaired surrogates). Invalid
 * input must stay in the working workspace rather than navigate to a 404.
 */
export function isPublishableMailSearchQuery(value: string): boolean {
  if (value.length === 0 || value.length > MAIL_SEARCH_QUERY_MAX_LENGTH)
    return false;
  if (/\p{Cc}/u.test(value)) return false;
  if (value === "." || value === "..") return false;
  try {
    encodeURIComponent(value);
  } catch {
    return false;
  }
  return true;
}

/**
 * Href for a submitted search: the canonical path plus the safe workspace
 * parameters. Legacy `q` state and the duplicate `search` flag are dropped.
 * Stale `thread`/`selected` params are dropped when no new thread is requested;
 * a requested thread moves into the path tail so the URL has one representation.
 */
export function mailSearchHref(input: {
  query: string;
  search: string;
  accountEmail?: string | undefined;
  threadId?: string | undefined;
  selectedId?: string | undefined;
}): string {
  const params = new URLSearchParams(input.search);
  params.delete("q");
  params.delete("search");
  if (input.accountEmail) {
    params.delete("account");
    params.set("account", input.accountEmail);
  }
  params.delete("thread");
  params.delete("threadId");
  params.delete("selected");
  if (input.selectedId) params.set("selected", input.selectedId);
  const tailThreadId =
    input.threadId === "." || input.threadId === ".."
      ? undefined
      : input.threadId;
  if (input.threadId && !tailThreadId) params.set("thread", input.threadId);
  const query = params.toString();
  return `${buildMailSearchPath({
    query: input.query,
    threadId: tailThreadId,
  })}${query ? `?${query}` : ""}`;
}

/**
 * Canonical href for a legacy `/search?q=<query>` link, or undefined when the
 * URL carries no usable `q` (absent, blank, over-long or unserializable), in
 * which case the blank search stays as is. Other params are preserved.
 */
export function mailSearchQueryParamHref(
  url: URL,
  accountEmail?: string | undefined,
): string | undefined {
  const query = url.searchParams.get("q")?.trim() ?? "";
  if (!isPublishableMailSearchQuery(query)) return undefined;
  const threadId =
    readRouteThreadId(url.searchParams.get("thread")) ??
    readRouteThreadId(url.searchParams.get("threadId")) ??
    undefined;
  return mailSearchHref({ query, search: url.search, accountEmail, threadId });
}

/**
 * Href for the explicit blank committed search (`/search`). Clearing a
 * committed query keeps search open with an empty field, and drops the thread
 * tail because a blank search has no query to anchor a thread to.
 */
export function mailSearchBlankHref(search: string): string {
  const params = new URLSearchParams(search);
  params.delete("q");
  params.delete("search");
  params.delete("thread");
  params.delete("threadId");
  params.delete("selected");
  const query = params.toString();
  return `/search${query ? `?${query}` : ""}`;
}

/** Href back to the plain workspace when a committed search is closed. */
export function mailSearchExitHref(search: string): string {
  const params = new URLSearchParams(search);
  params.delete("q");
  params.delete("search");
  const query = params.toString();
  return `/home${query ? `?${query}` : ""}`;
}

const ACCOUNT_EMAIL_SEGMENT =
  /^[^\s/@]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/;

/**
 * Decodes one raw path segment into an account email. Returns `undefined` for
 * malformed percent-encoding, a segment that is not exactly an email address,
 * or an implausibly long value, so the caller answers 404 instead of treating a
 * stray first segment as an account selection.
 */
export function decodeInboundAccountEmail(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length === 0) return undefined;
  const decoded = tryDecodePathSegment(value);
  if (!decoded.ok) return undefined;
  if (decoded.value.length > 254 || /\p{Cc}/u.test(decoded.value))
    return undefined;
  return ACCOUNT_EMAIL_SEGMENT.test(decoded.value) ? decoded.value : undefined;
}

/**
 * Splits an account-prefixed pathname into its decoded account email and the
 * remaining raw segments. Returns `null` unless the path is a well-formed
 * `/<email>/...` shape with no empty segments, so an unknown route cannot fall
 * through to another account.
 */
/**
 * A client navigation asks the server for `<path>.data`, and a loader can see
 * that request path. It is transport, not a destination: `/inbox.data` is the
 * `/inbox` link, so every inbound path parser reads the path without it.
 */
export function stripRouterDataSuffix(pathname: string): string {
  const trimmed =
    pathname.length > 1 && pathname.endsWith("/")
      ? pathname.slice(0, -1)
      : pathname;
  if (!trimmed.endsWith(".data")) return stripMailAppBasePath(pathname);
  const stripped = trimmed.slice(0, -".data".length);
  const withoutData =
    stripped === "" || stripped.endsWith("/") ? pathname : stripped;
  return stripMailAppBasePath(withoutData);
}

export function readInboundAccountPath(
  rawPathname: string,
): { accountEmail: string; segments: string[] } | null {
  const pathname = stripRouterDataSuffix(rawPathname);
  const trimmed =
    pathname.length > 1 && pathname.endsWith("/")
      ? pathname.slice(0, -1)
      : pathname;
  if (!trimmed.startsWith("/") || trimmed.includes("//")) return null;
  const segments = trimmed.slice(1).split("/");
  if (segments.some((segment) => segment.length === 0)) return null;
  const accountEmail = decodeInboundAccountEmail(segments[0]);
  if (accountEmail === undefined) return null;
  return { accountEmail, segments };
}

/**
 * Maps the supported inbound paths (`/thread/:id`, `/inbox/:split`,
 * `/inbox/:split/thread/:id`) onto the canonical `/home` workspace query,
 * preserving `sample` and other safe query parameters. Returns `null` for an
 * unsupported split or a malformed thread id so the route can answer 404
 * instead of silently showing the default inbox.
 */
export function inboundWorkspaceHref(input: {
  search: string;
  accountEmail?: string | undefined;
  rawThreadId?: string | undefined;
  rawSplitId?: string | undefined;
}): string | null {
  let threadId: string | undefined;
  if (input.rawThreadId !== undefined) {
    threadId = decodeInboundThreadId(input.rawThreadId);
    if (threadId === undefined) return null;
  }
  let splitId: InboundThreadSplit | undefined;
  if (input.rawSplitId !== undefined) {
    if (!isInboundThreadSplit(input.rawSplitId)) return null;
    splitId = input.rawSplitId;
  }
  const params = new URLSearchParams(input.search);
  // Legacy `?q=` state is dropped here; a committed search lives in the
  // canonical `/search/<encoded query>` path instead (see `mailSearchHref`).
  for (const key of [
    "q",
    "destination",
    "thread",
    "threadId",
    "selected",
    "folder",
    "search",
    "compose",
    "draftId",
    "selectedDraft",
  ])
    params.delete(key);
  if (input.accountEmail !== undefined) {
    params.delete("account");
    params.set("account", input.accountEmail);
  }
  if (splitId !== undefined) params.set("split", splitId);
  if (threadId !== undefined) params.set("thread", threadId);
  const query = params.toString();
  return `/home${query ? `?${query}` : ""}`;
}

/**
 * The subset of React Router's loader args the inbound routes read. Declared
 * here so the route loaders and their tests share one shape.
 */
export interface InboundWorkspaceRouteArgs {
  params: { id?: string; split?: string };
  request: Request;
}

/**
 * Route-loader response for an inbound link: a replacing redirect to the
 * canonical workspace query, or a 404 when the path is not a supported link.
 */
export function inboundWorkspaceLoaderResponse(input: {
  search: string;
  accountEmail?: string | undefined;
  rawThreadId?: string | undefined;
  rawSplitId?: string | undefined;
}): Response {
  const href = inboundWorkspaceHref(input);
  if (!href) throwInboundNotFound();
  return replace(href);
}
