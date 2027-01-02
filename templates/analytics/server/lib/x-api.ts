import { resolveCredential } from "./credentials";
import { requireRequestCredentialContext } from "./credentials-context";

export const DEFAULT_X_API_BASE_URL = "https://api.xanguard.tech";

export function xApiBaseUrl(): string {
  const configured = process.env.X_API_BASE_URL?.trim();
  if (!configured) return DEFAULT_X_API_BASE_URL;
  return configured.replace(/\/+$/, "");
}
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
  const ctx = requireRequestCredentialContext("TWITTER_BEARER_TOKEN");
  const token = await resolveCredential("TWITTER_BEARER_TOKEN", ctx);
  if (!token) {
    throw xError(
      "No TwitterAPI.io API key is saved. Add one under Data Sources → X / Twitter.",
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

function refusalDetail(body: Record<string, unknown> | null, status: number) {
  if (!body) return `HTTP ${status}`;
  const detail = body.detail;
  return (
    textOf(body.message) ??
    textOf(body.msg) ??
    textOf(detail) ??
    (detail === undefined ? undefined : JSON.stringify(detail)) ??
    textOf(body.error) ??
    `HTTP ${status}`
  );
}

async function send(
  token: string,
  path: string,
  params: Record<string, string>,
  signal?: AbortSignal,
): Promise<Record<string, unknown>> {
  const url = new URL(`${xApiBaseUrl()}${path}`);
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
      `TwitterAPI.io ${path} didn't answer within ${X_REQUEST_TIMEOUT_MS / 1000} seconds.`,
      "x_request_timed_out",
      null,
    );
  }
  const decoded = decode(text);
  const body = decoded && isRecord(decoded.body) ? decoded.body : null;
  if (res.ok) {
    if (!body) {
      throw xError(
        `TwitterAPI.io ${path} answered with a body that is not a JSON object.`,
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
      `TwitterAPI.io is out of credits, so it stopped serving reads. Top up in your TwitterAPI.io dashboard: ${detail}`,
      "x_spending_limit_reached",
      0,
      res.status,
    );
  }
  if (res.status === 401 || res.status === 403) {
    throw xError(
      `TwitterAPI.io refused the saved API key. Check it in your TwitterAPI.io dashboard: ${detail}`,
      "x_token_rejected",
      0,
      res.status,
    );
  }
  if (res.status === 429) {
    throw xError(
      `TwitterAPI.io rate-limited the request: ${detail}`,
      "x_rate_limited",
      0,
      res.status,
    );
  }
  throw xError(
    `TwitterAPI.io ${path} returned ${res.status}: ${detail}`,
    "x_request_failed",
    null,
    res.status,
  );
}

function failedMessage(body: Record<string, unknown>): string | null {
  return body.status === "error"
    ? (textOf(body.msg) ?? textOf(body.message) ?? "no detail")
    : null;
}

function requireSuccess(path: string, body: Record<string, unknown>): void {
  const failed = failedMessage(body);
  if (failed !== null) {
    throw xError(
      `TwitterAPI.io ${path} reported a problem: ${failed}`,
      "x_request_failed",
      null,
    );
  }
  if (body.status !== "success") {
    throw xError(
      `TwitterAPI.io ${path} answered without a success or error status.`,
      "x_unexpected_response",
      null,
    );
  }
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const CREATED_AT =
  /^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) ([A-Z][a-z]{2}) (\d{1,2}) (\d{2}):(\d{2}):(\d{2}) ([+-])(\d{2})(\d{2}) (\d{4})$/;

export function parseXCreatedAt(value: unknown): string | null {
  const match = typeof value === "string" ? CREATED_AT.exec(value) : null;
  if (!match) return null;
  const [, monthName, day, hour, minute, second, sign, offH, offM, year] =
    match;
  const month = MONTHS.indexOf(String(monthName));
  if (
    month === -1 ||
    Number(offM) >= 60 ||
    Number(offH) * 60 + Number(offM) > 14 * 60
  ) {
    return null;
  }
  const local = Date.UTC(
    Number(year),
    month,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second),
  );
  const check = new Date(local);
  if (
    check.getUTCDate() !== Number(day) ||
    check.getUTCHours() !== Number(hour) ||
    check.getUTCMinutes() !== Number(minute) ||
    check.getUTCSeconds() !== Number(second)
  ) {
    return null;
  }
  const offset =
    (sign === "-" ? -1 : 1) * (Number(offH) * 60 + Number(offM)) * 60_000;
  return new Date(local - offset).toISOString();
}

type RawUrlEntity = {
  url?: string;
  expanded_url?: string;
  display_url?: string;
};

type RawPost = {
  id?: unknown;
  text?: unknown;
  createdAt?: unknown;
  isReply?: unknown;
  isRetweet?: unknown;
  entities?: { urls?: unknown };
  quoted_tweet?: unknown;
  viewCount?: unknown;
  likeCount?: unknown;
  retweetCount?: unknown;
  replyCount?: unknown;
  quoteCount?: unknown;
  bookmarkCount?: unknown;
};

function count(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0
    ? value
    : null;
}

function link(entity: RawUrlEntity): XPostLink {
  return {
    url: textOf(entity.url) ?? null,
    expandedUrl: textOf(entity.expanded_url) ?? null,
    unwoundUrl: null,
    displayUrl: textOf(entity.display_url) ?? null,
  };
}

function quotedLink(raw: unknown): XPostLink[] {
  if (!isRecord(raw)) return [];
  const id = textOf(raw.id);
  const author = isRecord(raw.author) ? textOf(raw.author.userName) : undefined;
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
  const views = count(raw.viewCount);
  const likes = count(raw.likeCount);
  const reposts = count(raw.retweetCount);
  const replies = count(raw.replyCount);
  const quotes = count(raw.quoteCount);
  const bookmarks = count(raw.bookmarkCount);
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
  const createdAt = parseXCreatedAt(raw.createdAt);
  const metrics = postMetrics(raw);
  if (!id || !createdAt || !metrics) return null;
  const urls = Array.isArray(raw.entities?.urls)
    ? (raw.entities.urls.filter(isRecord) as RawUrlEntity[])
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
  "id, createdAt, viewCount, likeCount, retweetCount, replyCount, quoteCount and bookmarkCount";

function fieldsMissing(
  path: string,
  missing: number,
  returned: number,
  billed: number,
): XRequestError {
  return xError(
    `TwitterAPI.io ${path} returned ${missing} of ${returned} posts without all of ${POST_FIELDS}. TwitterAPI.io may have renamed a field.`,
    "x_fields_missing",
    billed,
  );
}

function accountProblem(message: string): "missing" | "unavailable" | null {
  if (
    /\b(?:user|account|profile)\s+(?:(?:is|was|has been)\s+)?(?:not\s*found|does(?:n't| not) exist)\b/i.test(
      message,
    )
  ) {
    return "missing";
  }
  if (
    /\b(?:user|account|profile)\s+(?:(?:is|was|has been)\s+)?(?:suspended|protected|private|unavailable)\b/i.test(
      message,
    )
  ) {
    return "unavailable";
  }
  return null;
}

export type XUserLookup =
  | { user: XUser; billed: number }
  | { user: null; missing: boolean; reason: string; billed: number };

export async function lookupXUser(
  token: string,
  username: string,
  signal?: AbortSignal,
): Promise<XUserLookup> {
  const path = "/twitter/user/info";
  const body = await send(token, path, { userName: username }, signal);
  const failed = failedMessage(body);
  if (failed !== null) {
    const problem = accountProblem(failed);
    if (!problem) requireSuccess(path, body);
    return {
      user: null,
      missing: problem === "missing",
      reason: failed,
      billed: 1,
    };
  }
  requireSuccess(path, body);
  const data = isRecord(body.data) ? body.data : null;
  if (data?.unavailable === true) {
    return {
      user: null,
      missing: false,
      reason:
        textOf(data.unavailableReason) ?? textOf(data.message) ?? "unavailable",
      billed: 1,
    };
  }
  const id = textOf(data?.id);
  const name = textOf(data?.userName);
  if (!id || !/^\d+$/.test(id) || !name) {
    throw xError(
      `TwitterAPI.io ${path} returned an account without an id or userName.`,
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

function timelineFailure(path: string, message: string): XRequestError {
  const problem = accountProblem(message);
  if (problem === "missing") {
    return xError(
      `TwitterAPI.io has no account behind this id: ${message}`,
      "x_account_not_found",
      null,
    );
  }
  if (problem === "unavailable") {
    return xError(
      `TwitterAPI.io won't serve this account's posts: ${message}`,
      "x_account_unavailable",
      null,
    );
  }
  return xError(
    `TwitterAPI.io ${path} reported a problem: ${message}`,
    "x_request_failed",
    null,
  );
}

export async function listXUserPostsPage(
  token: string,
  userId: string,
  cursor: string,
  signal?: AbortSignal,
): Promise<XTimelinePage> {
  const path = "/twitter/user/last_tweets";
  const body = await send(
    token,
    path,
    { userId, cursor, includeReplies: "false" },
    signal,
  );
  const failed = failedMessage(body);
  if (failed !== null) throw timelineFailure(path, failed);
  requireSuccess(path, body);
  const data = isRecord(body.data) ? body.data : null;
  if (!data || !Array.isArray(data.tweets)) {
    throw xError(
      `TwitterAPI.io ${path} answered without a list of posts.`,
      "x_unexpected_response",
      null,
    );
  }
  const raws: unknown[] = [...data.tweets];
  const pin = isRecord(data.pin_tweet) ? (data.pin_tweet as RawPost) : null;
  const pinnedId = pin ? postId(pin) : null;
  if (
    pin &&
    !data.tweets.some((raw) => isRecord(raw) && raw.id === pin.id && pin.id)
  ) {
    raws.push(pin);
  }
  const billed = Math.max(1, raws.length);
  const entries: XTimelineEntry[] = [];
  for (const raw of raws) {
    if (!isRecord(raw)) continue;
    const post = raw as RawPost;
    const id = postId(post);
    const createdAt = parseXCreatedAt(post.createdAt);
    if (!id || !createdAt) continue;
    if (post.isRetweet === true || post.isReply === true) {
      entries.push({
        kind: post.isRetweet === true ? "retweet" : "reply",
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
  if (typeof body.has_next_page !== "boolean") {
    throw xError(
      `TwitterAPI.io ${path} didn't say whether more posts follow.`,
      "x_unexpected_response",
      billed,
    );
  }
  const nextCursor = textOf(body.next_cursor) ?? null;
  if (body.has_next_page && !nextCursor) {
    throw xError(
      `TwitterAPI.io ${path} said more posts follow but sent no cursor for them.`,
      "x_unexpected_response",
      billed,
    );
  }
  return {
    entries,
    pinnedId,
    nextCursor: body.has_next_page ? nextCursor : null,
    billed,
  };
}

export async function lookupXPosts(
  token: string,
  ids: string[],
  signal?: AbortSignal,
): Promise<{ posts: XPost[]; unavailable: string[]; billed: number }> {
  if (ids.length === 0) return { posts: [], unavailable: [], billed: 0 };
  if (ids.length > X_LOOKUP_BATCH_SIZE) {
    throw xError(
      `TwitterAPI.io looks up at most ${X_LOOKUP_BATCH_SIZE} posts at once.`,
      "x_too_many_posts",
      0,
    );
  }
  const path = "/twitter/tweets";
  const body = await send(token, path, { tweet_ids: ids.join(",") }, signal);
  requireSuccess(path, body);
  if (!Array.isArray(body.tweets)) {
    throw xError(
      `TwitterAPI.io ${path} answered without a list of posts.`,
      "x_unexpected_response",
      null,
    );
  }
  const billed = Math.max(1, ids.length, body.tweets.length);
  const asked = new Set(ids);
  const named = body.tweets.filter(
    (raw) => !(isRecord(raw) && (raw.id === "" || raw.id === undefined)),
  );
  const posts: XPost[] = [];
  for (const raw of named) {
    const post = isRecord(raw) ? parseXPost(raw as RawPost) : null;
    if (!post) throw fieldsMissing(path, 1, body.tweets.length, billed);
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
  const path = "/oapi/my/info";
  const body = await send(token, path, {});
  const credits = body.recharge_credits;
  if (typeof credits !== "number" || !Number.isFinite(credits)) {
    throw xError(
      `TwitterAPI.io ${path} answered without a number of recharge_credits.`,
      "x_unexpected_response",
      null,
    );
  }
  return { credits };
}
