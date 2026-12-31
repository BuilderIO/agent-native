// Read exports as text only. No browser profile, HTML document or network access.
export type ImportedItem = {
  url: string;
  title: string;
  folder?: string[];
  visitedAt?: number;
};
type Kind = "bookmarks" | "history";
type Add = (
  url: unknown,
  title: unknown,
  folder?: string[],
  micros?: unknown,
) => void;
type Bookmark = {
  type?: unknown;
  children?: unknown;
  name?: unknown;
  url?: unknown;
};
type Roots = Partial<Record<string, Bookmark>>;
type Visit = { url?: unknown; title?: unknown; time_usec?: unknown };
const maxBytes = 8 * 1024 * 1024;
const maxRows = 10_000;
const maxDepth = 24;
const unsupported =
  "Choose a Chrome Bookmarks file, bookmarks HTML export, or Takeout history JSON.";

function label(value: unknown, fallback: string) {
  if (
    typeof value !== "string" ||
    /:\/\/|[?#@]\S|(?:password|token|secret|session|cookie|code)\s*[:=]|[a-z\d_-]{32,}/i.test(
      value,
    )
  )
    return fallback;
  return (
    value
      .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ")
      .trim()
      .slice(0, 160) || fallback
  );
}

function address(value: unknown) {
  if (
    typeof value !== "string" ||
    value.length > 4096 ||
    !/^https?:\/\//i.test(value)
  )
    return null;
  const url = URL.parse(value);
  if (!url || url.username || url.password) return null;
  url.search = "";
  url.hash = "";
  let path;
  try {
    path = decodeURIComponent(url.pathname);
  } catch (error) {
    if (!(error instanceof URIError)) throw error;
    return null;
  }
  // Discard sign-in, reset, shared-secret and opaque links even when encoded.
  if (
    /%|[?#@=;]|(?:^|[\/._-])(?:auth|oauth2?|login|logout|signin|reset|password|invite|magic|token|key|session|verify|sso|callback|secret)(?:$|[\/._-])/i.test(
      path,
    ) ||
    path
      .split("/")
      .some(
        (segment) =>
          /[a-z\d_-]{32,}/i.test(segment) &&
          !/^[a-z]+(?:-[a-z]+)+$/.test(segment),
      )
  )
    return null;
  return url.href;
}

function checkDepth(depth: number) {
  if (depth > maxDepth)
    throw new Error("Choose up to 24 nested bookmark folders.");
}

function bookmarks(roots: Roots | undefined, add: Add) {
  function visit(children: unknown, folder: string[]) {
    if (!Array.isArray(children))
      throw new Error("This Chrome bookmarks folder is incomplete.");
    checkDepth(folder.length);
    for (const item of children) {
      if (item?.type === "folder") {
        visit(item.children, [...folder, label(item.name, "Untitled folder")]);
      } else {
        add(item?.type === "url" ? item.url : null, item?.name, folder);
      }
    }
  }
  if (!roots || !["bookmark_bar", "other", "synced"].some((key) => roots[key]))
    throw new Error(unsupported);
  if (roots.bookmark_bar) visit(roots.bookmark_bar.children, []);
  for (const [key, name] of [
    ["other", "Other bookmarks"],
    ["synced", "Mobile bookmarks"],
  ]) {
    if (roots[key]) visit(roots[key].children, [label(roots[key].name, name)]);
  }
}

const entities: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};
function decode(text: string) {
  return text.replace(
    /&(amp|lt|gt|quot|apos|#\d{1,7}|#x[\da-f]{1,6});/gi,
    (_, name) => {
      if (!name.startsWith("#")) return entities[name.toLowerCase()];
      const code = Number("0" + name.slice(1));
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "�";
    },
  );
}

function bookmarksHtml(text: string, add: Add) {
  // Chrome writes each DT as an escaped title preceded by a quoted attribute list.
  // Extract only HREF and the toolbar marker, never ICON or executable markup.
  const invalid = "This bookmarks HTML export is damaged or incomplete.";
  const folders: (string | null)[] = [];
  let pending: string | null | undefined;
  let ended = false;
  for (const match of text.matchAll(/<(\/?DL|H3|A)\b([^<>]*)>([^<]*)/gi)) {
    const [, tag, attrs, title] = match;
    if (ended) throw new Error(invalid);
    switch (tag.toUpperCase()) {
      case "DL":
        if (folders.length && pending === undefined) throw new Error(invalid);
        folders.push(pending ?? null);
        pending = undefined;
        checkDepth(folders.length - (folders[1] === null ? 2 : 1));
        break;
      case "/DL":
        if (!folders.length || pending !== undefined) throw new Error(invalid);
        folders.pop();
        ended = !folders.length;
        break;
      case "H3":
        if (!folders.length || pending !== undefined) throw new Error(invalid);
        pending =
          folders.length === 1 &&
          /\sPERSONAL_TOOLBAR_FOLDER="true"/i.test(attrs)
            ? null
            : label(decode(title), "Untitled folder");
        break;
      case "A": {
        if (!folders.length || pending !== undefined) throw new Error(invalid);
        const href = attrs.match(/^\s+HREF="([^"]*)"/i);
        add(
          href ? decode(href[1]) : null,
          decode(title),
          folders.filter((part): part is string => part !== null),
        );
        break;
      }
    }
  }
  if (!ended) throw new Error(invalid);
}

export function parseImport(
  text: string,
  existing: Record<Kind, readonly ImportedItem[]>,
) {
  if (
    text.length > maxBytes ||
    new TextEncoder().encode(text).length > maxBytes
  ) {
    throw new Error("Choose an export no larger than 8 MB.");
  }
  const source = text.trim();
  const html = /^<!DOCTYPE NETSCAPE-Bookmark-file-1>/i.test(source);
  let data: { roots?: Roots; "Browser History"?: (Visit | null)[] } | undefined;
  if (!html) {
    if (!source.startsWith("{")) throw new Error(unsupported);
    try {
      data = JSON.parse(source);
    } catch {
      throw new Error("This JSON file is incomplete or invalid.");
    }
  }
  const visits = data?.["Browser History"];
  const kind: Kind = Array.isArray(visits) ? "history" : "bookmarks";
  const key = (url: string, folder?: string[]) =>
    kind === "history" ? url : JSON.stringify([url, folder ?? []]);
  const known = new Set<string>();
  for (const item of existing[kind]) {
    const url = address(item.url);
    if (url) known.add(key(url, item.folder));
  }
  const additions = new Map<string, ImportedItem>();
  let duplicates = 0;
  let skipped = 0;
  let rows = 0;

  const add: Add = (rawUrl, title, folder, micros) => {
    if (++rows > maxRows)
      throw new Error("Choose an export with up to 10,000 links or visits.");
    const url = address(rawUrl);
    if (!url) {
      skipped++;
      return;
    }
    const item: ImportedItem = { url, title: label(title, url) };
    if (folder?.length) item.folder = folder;
    if (
      kind === "history" &&
      (typeof micros === "number" || typeof micros === "string") &&
      /^\d{1,16}$/.test(String(micros)) &&
      Number(micros) > 0
    ) {
      item.visitedAt = Math.floor(Number(micros) / 1000);
    }
    const id = key(url, folder);
    const previous = additions.get(id);
    if (known.has(id) || previous) {
      duplicates++;
      if (!previous || (previous.visitedAt ?? 0) >= (item.visitedAt ?? 0))
        return;
    }
    additions.set(id, item);
  };
  if (html) bookmarksHtml(source, add);
  else if (!Array.isArray(visits)) bookmarks(data?.roots, add);
  else
    for (const visit of visits)
      add(visit?.url, visit?.title, undefined, visit?.time_usec);

  const items = [...additions.values()];
  if (kind === "history")
    items.sort((a, b) => (b.visitedAt ?? 0) - (a.visitedAt ?? 0));
  return { kind, items, duplicates, skipped };
}
