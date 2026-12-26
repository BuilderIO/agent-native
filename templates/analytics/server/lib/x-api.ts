import { resolveCredential } from "./credentials";
import { requireRequestCredentialContext } from "./credentials-context";

const API_BASE = "https://api.xdataapi.io";
export const X_POST_READ_USD = 0.00015;
export const X_USER_READ_USD = 0.00018;
export const X_TIMELINE_PAGE_SIZE = 20;
export const X_LOOKUP_BATCH_SIZE = 50;
export const X_REQUEST_TIMEOUT_MS = 60_000;

export type XUser = { id: string; username: string };

export type XPostLink = {
  url: string | null;
  expandedUrl: string | null;
  unwoundUrl: string | null;
  displayUrl: string | null;
};

export type XPostMetrics = {
  views: number;
  likes: number;
  reposts: number;
  replies: number;
  quotes: number;
  bookmarks: number;
};

export type XPost = {
  id: string;
  createdAt: string;
  text: string;
  links: XPostLink[];
  metrics: XPostMetrics;
};

export type XRequestError = Error & {
  errorCode: string;
  statusCode?: number;
  billed: number | null;
};

function xError(
  message: string,
  errorCode: string,
  billed: number | null,
  statusCode?: number,
): XRequestError {
  return Object.assign(new Error(message), {
    errorCode,
    billed,
    ...(statusCode ? { statusCode } : {}),
  });
}

export function isXSpendingLimitError(error: unknown): boolean {
  return (
    (error as { errorCode?: unknown } | null)?.errorCode ===
    "x_spending_limit_reached"
  );
}

export function xErrorBilled(error: unknown): number | null {
  const billed = (error as { billed?: unknown } | null)?.billed;
  return typeof billed === "number" ? billed : null;
}

export function compareXIds(a: string, b: string): number {
  if (a.length !== b.length) return a.length - b.length;
  return a < b ? -1 : a > b ? 1 : 0;
}

export async function xBearerToken(): Promise<string> {
  const ctx = requireRequestCredentialContext("XDATAAPI_API_KEY");
  const token = await resolveCredential("XDATAAPI_API_KEY", ctx);
  if (!token) {
    throw xError(
      "No xdataapi.io API key is saved. Add one under Data Sources → X / Twitter.",
      "x_bearer_token_missing",
      0,
      424,
    );
  }
  return token;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function textOf(value: unknown): string | undefined {
  return typeof value === "string" && value ? value : undefined;
}

function decode(text: string): { body: unknown } | null {
  try {
    return { body: JSON.parse(text) };
  } catch {
    // coercion-ok: callers name a body that is not JSON as an unreadable answer and keep its reservation.
    return null;
  }
}

function errorOf(body: Record<string, unknown> | null) {
  return body && isRecord(body.error) ? body.error : null;
}

function refusalDetail(body: Record<string, unknown> | null, status: number) {
  const error = errorOf(body);
  return textOf(error?.message) ?? textOf(error?.code) ?? `HTTP ${status}`;
}

type XNotFound = XRequestError & { reason: string | null; detail: string };

function notFound(error: unknown): XNotFound | null {
  return (error as { errorCode?: unknown } | null)?.errorCode === "x_not_found"
    ? (error as XNotFound)
    : null;
}

async function send(
  token: string,
  path: string,
  params: Record<string, string>,
  signal?: AbortSignal,
): Promise<Record<string, unknown>> {
  const url = new URL(`${API_BASE}${path}`);
  for (const [name, value] of Object.entries(params)) {
    url.searchParams.set(name, value);
  }
  const timeout = AbortSignal.timeout(X_REQUEST_TIMEOUT_MS);
  let res: Response;
  let text: string;
  try {
    res = await fetch(url, {
      headers: { "X-API-Key": token },
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    text = await res.text();
  } catch (error) {
    if (!timeout.aborted) throw error;
    throw xError(
      `xdataapi.io ${path} didn't answer within ${X_REQUEST_TIMEOUT_MS / 1000} seconds.`,
      "x_request_timed_out",
      null,
    );
  }
  const decoded = decode(text);
  const body = decoded && isRecord(decoded.body) ? decoded.body : null;
  if (res.ok) {
    if (!body) {
      throw xError(
        `xdataapi.io ${path} answered with a body that is not a JSON object.`,
        "x_unexpected_response",
        null,
        res.status,
      );
    }
    return body;
  }
  const detail = refusalDetail(body, res.status);
  if (res.status === 402) {
    throw xError(
      `xdataapi.io is out of credits, so it stopped serving reads. Top up in your xdataapi.io dashboard: ${detail}`,
      "x_spending_limit_reached",
      0,
      res.status,
    );
  }
  if (res.status === 401) {
    throw xError(
      `xdataapi.io refused the saved API key. Check it in your xdataapi.io dashboard: ${detail}`,
      "x_token_rejected",
      0,
      res.status,
    );
  }
  if (res.status === 404) {
    throw Object.assign(
      xError(
        `xdataapi.io ${path} found nothing: ${detail}`,
        "x_not_found",
        0,
        res.status,
      ),
      { reason: textOf(errorOf(body)?.reason) ?? null, detail },
    );
  }
  if (res.status === 429) {
    throw xError(
      `xdataapi.io rate-limited the request: ${detail}`,
      "x_rate_limited",
      0,
      res.status,
    );
  }
  throw xError(
    `xdataapi.io ${path} returned ${res.status}: ${detail}`,
    "x_request_failed",
    null,
    res.status,
  );
}

const CREATED_AT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;

export function parseXCreatedAt(value: unknown): string | null {
  if (typeof value !== "string" || !CREATED_AT.test(value)) return null;
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return null;
  const iso = new Date(time).toISOString();
  return iso.slice(0, 19) === value.slice(0, 19) ? iso : null;
}

type RawPost = {
  id?: unknown;
  text?: unknown;
  created_at?: unknown;
  is_reply?: unknown;
  is_retweet?: unknown;
  is_pinned?: unknown;
  urls?: unknown;
  quoted_tweet?: unknown;
  views?: unknown;
  likes?: unknown;
  retweets?: unknown;
  replies?: unknown;
  quotes?: unknown;
  bookmarks?: unknown;
};

function count(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0
    ? value
    : null;
}

function link(href: string): XPostLink {
  return {
    url: null,
    expandedUrl: href,
    unwoundUrl: null,
    displayUrl: null,
  };
}

function quotedLink(raw: unknown): XPostLink[] {
  if (!isRecord(raw)) return [];
  const id = textOf(raw.id);
  const author = isRecord(raw.author) ? textOf(raw.author.handle) : undefined;
  if (!id || !/^\d+$/.test(id) || !author) return [];
  return [
    {
      url: null,
      expandedUrl: `https://x.com/${encodeURIComponent(author)}/status/${id}`,
      unwoundUrl: null,
      displayUrl: null,
    },
  ];
}

function postMetrics(raw: RawPost): XPostMetrics | null {
  const views = count(raw.views);
  const likes = count(raw.likes);
  const reposts = count(raw.retweets);
  const replies = count(raw.replies);
  const quotes = count(raw.quotes);
  const bookmarks = count(raw.bookmarks);
  if (
    views === null ||
    likes === null ||
    reposts === null ||
    replies === null ||
    quotes === null ||
    bookmarks === null
  ) {
    return null;
  }
  return { views, likes, reposts, replies, quotes, bookmarks };
}

function postId(raw: RawPost): string | null {
  return typeof raw.id === "string" && /^\d+$/.test(raw.id) ? raw.id : null;
}

export function parseXPost(raw: RawPost): XPost | null {
  const id = postId(raw);
  const createdAt = parseXCreatedAt(raw.created_at);
  const metrics = postMetrics(raw);
  if (!id || !createdAt || !metrics) return null;
  const urls = Array.isArray(raw.urls)
    ? raw.urls.filter((href): href is string => typeof href === "string")
    : [];
  return {
    id,
    createdAt,
    text: typeof raw.text === "string" ? raw.text : "",
    links: [...urls.map(link), ...quotedLink(raw.quoted_tweet)],
    metrics,
  };
}

const POST_FIELDS =
  "id, created_at, views, likes, retweets, replies, quotes and bookmarks";

function fieldsMissing(
  path: string,
  missing: number,
  returned: number,
  billed: number,
): XRequestError {
  return xError(
    `xdataapi.io ${path} returned ${missing} of ${returned} posts without all of ${POST_FIELDS}. xdataapi.io may have renamed a field.`,
    "x_fields_missing",
    billed,
  );
}

function isMissingAccount(error: XNotFound): boolean {
  return error.reason === null || error.reason === "nonexistent";
}

export type XUserLookup =
  | { user: XUser; billed: number }
  | { user: null; missing: boolean; reason: string; billed: number };

export async function lookupXUser(
  token: string,
  username: string,
  signal?: AbortSignal,
): Promise<XUserLookup> {
  const path = `/v1/users/${encodeURIComponent(username)}`;
  let body: Record<string, unknown>;
  try {
    body = await send(token, path, {}, signal);
  } catch (error) {
    const absent = notFound(error);
    if (!absent) throw error;
    return {
      user: null,
      missing: isMissingAccount(absent),
      reason: absent.reason ?? absent.detail,
      billed: 1,
    };
  }
  const data = isRecord(body.data) ? body.data : null;
  const id = textOf(data?.id);
  const name = textOf(data?.handle);
  if (!id || !/^\d+$/.test(id) || !name) {
    throw xError(
      `xdataapi.io ${path} returned an account without an id or handle.`,
      "x_fields_missing",
      1,
    );
  }
  return { user: { id, username: name }, billed: 1 };
}

export type XTimelineEntry =
  | { kind: "post"; id: string; createdAt: string; post: XPost }
  | { kind: "retweet" | "reply"; id: string; createdAt: string };

export type XTimelinePage = {
  entries: XTimelineEntry[];
  pinnedId: string | null;
  nextCursor: string | null;
  billed: number;
};

function timelineFailure(error: XNotFound): XRequestError {
  if (isMissingAccount(error)) {
    return xError(
      `xdataapi.io has no account behind this id: ${error.detail}`,
      "x_account_not_found",
      0,
    );
  }
  return xError(
    `xdataapi.io won't serve this account's posts: ${error.reason}`,
    "x_account_unavailable",
    0,
  );
}

export async function listXUserPostsPage(
  token: string,
  userId: string,
  cursor: string,
  signal?: AbortSignal,
): Promise<XTimelinePage> {
  const path = `/v1/users/${encodeURIComponent(userId)}/tweets`;
  let body: Record<string, unknown>;
  try {
    body = await send(
      token,
      path,
      {
        count: String(X_TIMELINE_PAGE_SIZE),
        replies: "false",
        ...(cursor ? { cursor } : {}),
      },
      signal,
    );
  } catch (error) {
    const absent = notFound(error);
    throw absent ? timelineFailure(absent) : error;
  }
  if (!Array.isArray(body.data)) {
    throw xError(
      `xdataapi.io ${path} answered without a list of posts.`,
      "x_unexpected_response",
      null,
    );
  }
  const raws: unknown[] = body.data;
  const pin = raws.find((raw) => isRecord(raw) && raw.is_pinned === true);
  const pinnedId = isRecord(pin) ? postId(pin as RawPost) : null;
  const billed = Math.max(1, raws.length);
  const entries: XTimelineEntry[] = [];
  for (const raw of raws) {
    if (!isRecord(raw)) continue;
    const post = raw as RawPost;
    const id = postId(post);
    const createdAt = parseXCreatedAt(post.created_at);
    if (!id || !createdAt) continue;
    if (post.is_retweet === true || post.is_reply === true) {
      entries.push({
        kind: post.is_retweet === true ? "retweet" : "reply",
        id,
        createdAt,
      });
      continue;
    }
    const parsed = parseXPost(post);
    if (parsed) entries.push({ kind: "post", id, createdAt, post: parsed });
  }
  if (entries.length < raws.length) {
    throw fieldsMissing(
      path,
      raws.length - entries.length,
      raws.length,
      billed,
    );
  }
  const next = body.next_cursor;
  if (next !== undefined && !textOf(next)) {
    throw xError(
      `xdataapi.io ${path} sent a next_cursor that is not a cursor.`,
      "x_unexpected_response",
      billed,
    );
  }
  return { entries, pinnedId, nextCursor: textOf(next) ?? null, billed };
}

export async function lookupXPosts(
  token: string,
  ids: string[],
  signal?: AbortSignal,
): Promise<{ posts: XPost[]; unavailable: string[]; billed: number }> {
  if (ids.length === 0) return { posts: [], unavailable: [], billed: 0 };
  if (ids.length > X_LOOKUP_BATCH_SIZE) {
    throw xError(
      `The X client looks up at most ${X_LOOKUP_BATCH_SIZE} posts at once.`,
      "x_too_many_posts",
      0,
    );
  }
  const path = "/v1/tweets/batch";
  const body = await send(token, path, { ids: ids.join(",") }, signal);
  if (!Array.isArray(body.data)) {
    throw xError(
      `xdataapi.io ${path} answered without a list of posts.`,
      "x_unexpected_response",
      null,
    );
  }
  const billed = Math.max(1, ids.length, body.data.length);
  const asked = new Set(ids);
  const posts: XPost[] = [];
  for (const raw of body.data) {
    const post = isRecord(raw) ? parseXPost(raw as RawPost) : null;
    if (!post) throw fieldsMissing(path, 1, body.data.length, billed);
    if (asked.has(post.id)) posts.push(post);
  }
  const returned = new Set(posts.map((post) => post.id));
  return {
    posts,
    unavailable: ids.filter((id) => !returned.has(id)),
    billed,
  };
}

export async function testXApiKey(token: string): Promise<{ credits: number }> {
  const path = "/v1/me";
  const body = await send(token, path, {});
  const credits = body.balance;
  if (typeof credits !== "number" || !Number.isFinite(credits)) {
    throw xError(
      `xdataapi.io ${path} answered without a number for balance.`,
      "x_unexpected_response",
      null,
    );
  }
  return { credits };
}
