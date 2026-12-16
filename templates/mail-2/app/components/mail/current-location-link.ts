import {
  decodeInboundAccountEmail,
  decodeInboundThreadId,
  readInboundAccountPath,
  readMailSearchPath,
} from "./mail-workspace-route";

const LOCATION_PARAMETERS = [
  "destination",
  "split",
  "folder",
  "filters",
  "thread",
  "threadId",
  "sample",
  "selected",
  "search",
  "compose",
  "draftId",
  "selectedDraft",
  "date",
  "view",
  "panel",
  "askAi",
] as const;

/** Builds a location link from route state, never from arbitrary query fields. */
export function currentLocationLink(input: {
  href: string;
  pathname: string;
  accountEmail: string;
  basePath?: string;
  nativeHost?: boolean;
}): string {
  const accountEmail = input.accountEmail.trim();
  const url = new URL(input.href);
  const inbound = readInboundAccountPath(input.pathname);
  const selectedAccountEmail = accountEmail || inbound?.accountEmail || "";
  const sampleMode = url.searchParams.get("sample") === "1";
  let accountSegment: string | null = null;
  if (selectedAccountEmail) {
    try {
      accountSegment = encodeURIComponent(selectedAccountEmail);
    } catch {
      throw new Error("Choose a mail account before copying its location.");
    }
    if (decodeInboundAccountEmail(accountSegment) !== selectedAccountEmail)
      throw new Error("Choose a mail account before copying its location.");
  } else if (!sampleMode) {
    throw new Error("Choose a mail account before copying its location.");
  }
  if (
    !["https:", "http:"].includes(url.protocol) ||
    url.pathname !== `${input.basePath ?? ""}${input.pathname}`
  )
    throw new Error("Open a mail view before copying its location.");
  const path = inbound
    ? `/${inbound.segments.slice(1).join("/")}`
    : input.pathname;
  const search = readMailSearchPath(path);
  const pieces = path.split("/").slice(1);
  const thread =
    pieces.length === 2 &&
    pieces[0] === "thread" &&
    decodeInboundThreadId(pieces[1]) !== undefined;
  const calendar =
    pieces.length === 3 &&
    pieces[0] === "calendar" &&
    ["day", "week"].includes(pieces[1] ?? "") &&
    /^\d{4}-\d{2}-\d{2}$/.test(pieces[2] ?? "");
  if (path !== "/home" && search.kind !== "search" && !thread && !calendar)
    throw new Error("Open a mail view before copying its location.");
  const params = new URLSearchParams();
  for (const key of LOCATION_PARAMETERS) {
    const value = url.searchParams.get(key);
    if (value !== null && (key !== "sample" || value === "1"))
      params.set(key, value);
  }
  const prefix = input.basePath ?? "";
  const accountPath = inbound
    ? `/${accountSegment ?? encodeURIComponent(inbound.accountEmail)}${path}`
    : path;
  if (!inbound && selectedAccountEmail && !sampleMode)
    params.set("account", selectedAccountEmail);
  const query = params.toString();
  return `${url.origin}${prefix}${accountPath}${query ? `?${query}` : ""}${input.nativeHost ? "#app" : ""}`;
}

export function currentLocationHtml(link: string): string {
  return link
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export function isCurrentLocationShortcut(
  event: Pick<
    KeyboardEvent,
    | "key"
    | "ctrlKey"
    | "metaKey"
    | "altKey"
    | "shiftKey"
    | "defaultPrevented"
    | "isComposing"
  >,
  platform: string,
): boolean {
  if (
    event.defaultPrevented ||
    event.isComposing ||
    event.key !== "/" ||
    event.metaKey ||
    event.shiftKey
  )
    return false;
  return platform.includes("Mac")
    ? event.ctrlKey && !event.altKey
    : event.altKey && !event.ctrlKey;
}
