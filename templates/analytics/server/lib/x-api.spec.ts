import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const credential = vi.hoisted(() => ({ token: "test-token" as string | null }));

vi.mock("./credentials", () => ({
  resolveCredential: async () => credential.token,
}));
vi.mock("./credentials-context", () => ({
  requireRequestCredentialContext: () => ({ email: "alice@example.test" }),
}));

const {
  listXUserPostsPage,
  lookupXPosts,
  lookupXUser,
  parseXCreatedAt,
  parseXPost,
  testXApiKey,
  X_REQUEST_TIMEOUT_MS,
  xBearerToken,
} = await import("./x-api");

type Handler = (url: URL) => { status?: number; body: unknown };

function first<T>(items: readonly T[]): T {
  const [item] = items;
  if (item === undefined) throw new Error("expected at least one item");
  return item;
}

function serve(handler: Handler) {
  const requests: Array<{ url: URL; apiKey: string | null }> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: URL, init?: RequestInit) => {
      const url = new URL(input);
      requests.push({
        url,
        apiKey: new Headers(init?.headers).get("x-api-key"),
      });
      const { status = 200, body } = handler(url);
      return new Response(
        typeof body === "string" ? body : JSON.stringify(body),
        { status },
      );
    }),
  );
  return requests;
}

function rawPost(id: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    url: `https://x.com/builderio/status/${id}`,
    text: `Post ${id}`,
    created_at: "2026-11-20T12:00:00Z",
    collected_at: "2026-11-26T08:00:00Z",
    author_id: "1",
    views: 1000,
    likes: 10,
    retweets: 3,
    replies: 2,
    quotes: 1,
    bookmarks: 4,
    is_reply: false,
    is_retweet: false,
    is_quote: false,
    author: { id: "1", handle: "builderio" },
    ...extra,
  };
}

function timeline(tweets: unknown[], extra: { next?: string } = {}) {
  return {
    data: tweets,
    items: tweets.length,
    credits_charged: tweets.length,
    balance_remaining: 1000,
    cache: "miss",
    request_id: "00000000-0000-4000-8000-000000000000",
    ...(extra.next === undefined ? {} : { next_cursor: extra.next }),
  };
}

function refusal(code: string, message: string, reason?: string) {
  return {
    error: { code, message, ...(reason ? { reason } : {}) },
    request_id: "00000000-0000-4000-8000-000000000000",
  };
}

describe("xdataapi.io client", () => {
  beforeEach(() => {
    credential.token = "test-token";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // oracle-change: the client moved from TwitterAPI.io to xdataapi.io, whose created_at is ISO 8601 in UTC, so the TwitterAPI.io date format and its offset checks no longer apply
  it("parses xdataapi.io's created_at, ISO 8601 in UTC, and nothing else", () => {
    expect(parseXCreatedAt("2024-12-10T07:00:30Z")).toBe(
      "2024-12-10T07:00:30.000Z",
    );
    expect(parseXCreatedAt("2024-12-10T07:00:30.250Z")).toBe(
      "2024-12-10T07:00:30.250Z",
    );
    expect(parseXCreatedAt("Tue Dec 10 07:00:30 +0000 2024")).toBeNull();
    expect(parseXCreatedAt("2024-12-10T07:00:30+01:30")).toBeNull();
    expect(parseXCreatedAt("2024-02-31T07:00:30Z")).toBeNull();
    expect(parseXCreatedAt("2024-12-10T24:00:00Z")).toBeNull();
    expect(parseXCreatedAt("2024-12-10")).toBeNull();
    expect(parseXCreatedAt(undefined)).toBeNull();
  });

  // oracle-change: xdataapi.io sends each link as its expanded address only, with no t.co or display form
  it("maps the six counts and the links, with no unwound address, and links a quoted post", () => {
    expect(
      parseXPost(
        rawPost("5", {
          text: "Read https://t.co/a",
          urls: ["https://www.builder.io/blog/fusion"],
          quoted_tweet: rawPost("4", {
            author: { id: "1", handle: "builderio" },
          }),
        }),
      ),
    ).toEqual({
      id: "5",
      createdAt: "2026-11-20T12:00:00.000Z",
      text: "Read https://t.co/a",
      links: [
        {
          url: null,
          expandedUrl: "https://www.builder.io/blog/fusion",
          unwoundUrl: null,
          displayUrl: null,
        },
        {
          url: null,
          expandedUrl: "https://x.com/builderio/status/4",
          unwoundUrl: null,
          displayUrl: null,
        },
      ],
      metrics: {
        views: 1000,
        likes: 10,
        reposts: 3,
        replies: 2,
        quotes: 1,
        bookmarks: 4,
      },
    });
    expect(parseXPost(rawPost("5", { views: null }))).toBeNull();
    expect(parseXPost(rawPost("5", { id: 5 }))).toBeNull();
  });

  // oracle-change: xdataapi.io answers a missing account with 404 not_found and names why in error.reason, so lookups no longer read problem wording
  it("looks up one account by handle with the key in X-API-Key, telling a missing account from an unavailable one", async () => {
    const requests = serve((url) => {
      if (url.pathname === "/v1/users/builderio") {
        return {
          body: {
            data: { id: "1", handle: "builderio", name: "Builder.io" },
          },
        };
      }
      if (url.pathname === "/v1/users/gone") {
        return {
          status: 404,
          body: refusal("not_found", "Account suspended", "suspended"),
        };
      }
      if (url.pathname === "/v1/users/closed") {
        return {
          status: 404,
          body: refusal("not_found", "Account deactivated", "deactivated"),
        };
      }
      if (url.pathname === "/v1/users/deleted") {
        return {
          status: 404,
          body: refusal("not_found", "Account not found", "nonexistent"),
        };
      }
      return {
        status: 404,
        body: refusal("not_found", "Account not found"),
      };
    });

    expect(await lookupXUser("test-token", "builderio")).toEqual({
      user: { id: "1", username: "builderio" },
      billed: 1,
    });
    expect(await lookupXUser("test-token", "gone")).toEqual({
      user: null,
      missing: false,
      reason: "suspended",
      billed: 1,
    });
    expect(await lookupXUser("test-token", "closed")).toEqual({
      user: null,
      missing: false,
      reason: "deactivated",
      billed: 1,
    });
    expect(await lookupXUser("test-token", "deleted")).toEqual({
      user: null,
      missing: true,
      reason: "nonexistent",
      billed: 1,
    });
    expect(await lookupXUser("test-token", "nobody_here")).toEqual({
      user: null,
      missing: true,
      reason: "Account not found",
      billed: 1,
    });
    expect(first(requests).url.origin).toBe("https://api.xdataapi.io");
    expect(first(requests).url.pathname).toBe("/v1/users/builderio");
    expect(first(requests).apiKey).toBe("test-token");
  });

  it("fails an account lookup on any other refusal or an account without an id or handle", async () => {
    serve(() => ({
      status: 502,
      body: refusal("upstream_error", "X changed something"),
    }));
    await expect(lookupXUser("test-token", "someone")).rejects.toMatchObject({
      errorCode: "x_request_failed",
      billed: null,
    });
    serve(() => ({ body: { data: { id: "1", name: "Builder.io" } } }));
    await expect(lookupXUser("test-token", "someone")).rejects.toMatchObject({
      errorCode: "x_fields_missing",
      billed: 1,
    });
  });

  // oracle-change: xdataapi.io takes the user id in the path, a page size in count and replies=false, and sends no cursor for the first page
  it("reads a timeline page by user id and cursor without replies, telling posts from reposts and replies", async () => {
    const requests = serve(() => ({
      body: timeline(
        [
          rawPost("103"),
          rawPost("102", { is_retweet: true, views: undefined }),
          rawPost("101", { is_reply: true }),
        ],
        { next: "page-2" },
      ),
    }));

    const page = await listXUserPostsPage("test-token", "1", "");

    expect(Object.fromEntries(first(requests).url.searchParams)).toEqual({
      count: "20",
      replies: "false",
    });
    expect(first(requests).url.pathname).toBe("/v1/users/1/tweets");
    expect(page.entries.map(({ kind, id }) => [kind, id])).toEqual([
      ["post", "103"],
      ["retweet", "102"],
      ["reply", "101"],
    ]);
    expect(page.nextCursor).toBe("page-2");
    expect(page.pinnedId).toBeNull();
    expect(page.billed).toBe(3);

    await listXUserPostsPage("test-token", "1", "page-2");
    expect(Object.fromEntries(requests[1]?.url.searchParams ?? [])).toEqual({
      count: "20",
      replies: "false",
      cursor: "page-2",
    });
  });

  // oracle-change: xdataapi.io keeps the pinned post in its place on the page and marks it is_pinned, so the client no longer adds it
  it("names the pinned post xdataapi.io marks on the page and charges for it once", async () => {
    serve(() => ({
      body: timeline([
        rawPost("103"),
        rawPost("50", { created_at: "2026-01-01T08:00:00Z", is_pinned: true }),
      ]),
    }));
    const page = await listXUserPostsPage("test-token", "1", "");
    expect(page.entries.map(({ id }) => id)).toEqual(["103", "50"]);
    expect(page.pinnedId).toBe("50");
    expect(page.billed).toBe(2);
    expect(page.nextCursor).toBeNull();
  });

  it("charges the minimum of one post for an empty page", async () => {
    serve(() => ({ body: timeline([]) }));
    expect(await listXUserPostsPage("test-token", "1", "")).toEqual({
      entries: [],
      pinnedId: null,
      nextCursor: null,
      billed: 1,
    });
  });

  it("fails visibly, naming the fields, when posts lack them", async () => {
    serve(() => ({
      body: timeline([rawPost("103"), rawPost("102", { views: null })]),
    }));
    await expect(
      listXUserPostsPage("test-token", "1", ""),
    ).rejects.toMatchObject({
      errorCode: "x_fields_missing",
      billed: 2,
      message: expect.stringContaining("views"),
    });
    serve(() => ({
      body: timeline([
        rawPost("103", { created_at: "Fri Nov 20 12:00:00 +0000 2026" }),
      ]),
    }));
    await expect(
      listXUserPostsPage("test-token", "1", ""),
    ).rejects.toMatchObject({ errorCode: "x_fields_missing", billed: 1 });
  });

  // oracle-change: xdataapi.io answers an account it can't find or won't serve with 404 not_found and error.reason, which costs nothing
  it("names an account xdataapi.io can't find or won't serve, and keeps other failures general", async () => {
    for (const [body, errorCode] of [
      [refusal("not_found", "Account not found"), "x_account_not_found"],
      [
        refusal("not_found", "Account not found", "nonexistent"),
        "x_account_not_found",
      ],
      [
        refusal("not_found", "Account suspended", "suspended"),
        "x_account_unavailable",
      ],
    ] as const) {
      serve(() => ({ status: 404, body }));
      await expect(
        listXUserPostsPage("test-token", "1", ""),
      ).rejects.toMatchObject({ errorCode, billed: 0 });
    }
    serve(() => ({
      status: 403,
      body: refusal("access_denied", "X refuses this read now"),
    }));
    await expect(
      listXUserPostsPage("test-token", "1", ""),
    ).rejects.toMatchObject({
      errorCode: "x_request_failed",
      billed: null,
      message: expect.stringContaining("X refuses this read now"),
    });
  });

  // oracle-change: xdataapi.io has no status or has_next_page field; a page without next_cursor is the last one
  it("keeps the whole reservation of a page without a list of posts, and refuses a next_cursor that is not a cursor, billing the posts it returned", async () => {
    serve(() => ({ body: { data: {} } }));
    await expect(
      listXUserPostsPage("test-token", "1", ""),
    ).rejects.toMatchObject({
      errorCode: "x_unexpected_response",
      billed: null,
    });
    serve(() => ({ body: { tweets: [] } }));
    await expect(
      listXUserPostsPage("test-token", "1", ""),
    ).rejects.toMatchObject({
      errorCode: "x_unexpected_response",
      billed: null,
    });
    const posts = [rawPost("1"), rawPost("2")];
    for (const next_cursor of ["", 7, null, false]) {
      serve(() => ({ body: { ...timeline(posts), next_cursor } }));
      await expect(
        listXUserPostsPage("test-token", "1", ""),
      ).rejects.toMatchObject({
        errorCode: "x_unexpected_response",
        billed: 2,
      });
    }
    serve(() => ({ body: timeline(posts) }));
    expect(
      (await listXUserPostsPage("test-token", "1", "")).nextCursor,
    ).toBeNull();
  });

  // oracle-change: xdataapi.io's batch read takes ids and answers with found posts in data, so empty-id entries no longer occur
  it("looks posts up by id, at most 50 a request, counting posts it left out as unavailable", async () => {
    const requests = serve(() => ({
      body: {
        data: [rawPost("2"), rawPost("1")],
        errors: [{ input: "3", code: "not_found", message: "Not found" }],
      },
    }));
    expect(await lookupXPosts("test-token", ["1", "2", "3"])).toEqual({
      posts: [
        expect.objectContaining({ id: "2" }),
        expect.objectContaining({ id: "1" }),
      ],
      unavailable: ["3"],
      billed: 3,
    });

    serve(() => ({ body: { data: [rawPost("1")], errors: [] } }));
    expect(await lookupXPosts("test-token", ["1", "2", "3", "4"])).toEqual({
      posts: [expect.objectContaining({ id: "1" })],
      unavailable: ["2", "3", "4"],
      billed: 4,
    });
    expect(first(requests).url.pathname).toBe("/v1/tweets/batch");
    expect(first(requests).url.searchParams.get("ids")).toBe("1,2,3");

    serve(() => ({ body: { data: [], errors: [] } }));
    expect(await lookupXPosts("test-token", ["1"])).toEqual({
      posts: [],
      unavailable: ["1"],
      billed: 1,
    });

    await expect(
      lookupXPosts(
        "test-token",
        Array.from({ length: 51 }, (_, n) => String(n + 1)),
      ),
    ).rejects.toMatchObject({ errorCode: "x_too_many_posts", billed: 0 });
  });

  it("keeps the whole reservation of a re-read xdataapi.io answers without a list of posts", async () => {
    serve(() => ({ body: { data: { id: "1" } } }));
    await expect(
      lookupXPosts(
        "test-token",
        Array.from({ length: 50 }, (_, n) => String(n + 1)),
      ),
    ).rejects.toMatchObject({
      errorCode: "x_unexpected_response",
      billed: null,
    });
  });

  it("names a missing key as not set up", async () => {
    credential.token = null;
    await expect(xBearerToken()).rejects.toMatchObject({
      errorCode: "x_bearer_token_missing",
      statusCode: 424,
      message: expect.stringContaining("xdataapi.io API key"),
    });
  });

  // oracle-change: xdataapi.io refuses a key only with 401; its 403 means X refused the read, which is no key problem
  it("tells running out of credits from a refused key and a rate limit, and charges none of them", async () => {
    const cases: Array<[number, unknown, string, string]> = [
      [
        402,
        refusal("no_credits", "The balance is used up"),
        "x_spending_limit_reached",
        "xdataapi.io is out of credits",
      ],
      [
        401,
        refusal("invalid_key", "The key is wrong"),
        "x_token_rejected",
        "xdataapi.io refused the saved API key",
      ],
      [
        429,
        refusal("rate_limited", "Too many requests"),
        "x_rate_limited",
        "rate-limited",
      ],
    ];
    for (const [status, body, errorCode, message] of cases) {
      serve(() => ({ status, body }));
      await expect(
        listXUserPostsPage("test-token", "1", ""),
      ).rejects.toMatchObject({
        errorCode,
        statusCode: status,
        billed: 0,
        message: expect.stringContaining(message),
      });
    }
  });

  it("leaves what a request cost unknown when xdataapi.io's answer can't be read or it failed", async () => {
    serve(() => ({
      status: 503,
      body: refusal("busy", "Try again in 2 seconds"),
    }));
    await expect(lookupXPosts("test-token", ["1"])).rejects.toMatchObject({
      errorCode: "x_request_failed",
      billed: null,
    });
    serve(() => ({
      status: 400,
      body: refusal("bad_request", "ids is required"),
    }));
    await expect(lookupXPosts("test-token", ["1"])).rejects.toMatchObject({
      errorCode: "x_request_failed",
      billed: null,
      message: expect.stringContaining("ids is required"),
    });
    serve(() => ({ body: "<html>upstream reset</html>" }));
    await expect(lookupXPosts("test-token", ["1"])).rejects.toMatchObject({
      errorCode: "x_unexpected_response",
      billed: null,
    });
    serve(() => ({ body: { data: { id: "1" } } }));
    await expect(lookupXPosts("test-token", ["1"])).rejects.toMatchObject({
      errorCode: "x_unexpected_response",
      billed: null,
    });
  });

  it("gives up on a request xdataapi.io hasn't answered in X_REQUEST_TIMEOUT_MS, leaving what it cost unknown", async () => {
    const timeout = new AbortController();
    const timeoutSpy = vi
      .spyOn(AbortSignal, "timeout")
      .mockReturnValue(timeout.signal);
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_input: URL, init: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init.signal?.addEventListener("abort", () =>
              reject(init.signal?.reason),
            );
          }),
      ),
    );
    try {
      const pending = lookupXPosts("test-token", ["1"]);
      timeout.abort(new DOMException("timed out", "TimeoutError"));
      await expect(pending).rejects.toMatchObject({
        errorCode: "x_request_timed_out",
        billed: null,
      });
      expect(timeoutSpy).toHaveBeenCalledWith(X_REQUEST_TIMEOUT_MS);
      timeoutSpy.mockReturnValue(new AbortController().signal);
      const cancelled = new AbortController();
      const stopped = lookupXPosts("test-token", ["1"], cancelled.signal);
      cancelled.abort(new Error("run cancelled"));
      await expect(stopped).rejects.toThrow("run cancelled");
    } finally {
      timeoutSpy.mockRestore();
    }
  });

  // oracle-change: xdataapi.io reports the credits left as balance on /v1/me
  it("tests a key against the account endpoint, which returns no posts, and hands back the credits left", async () => {
    const requests = serve(() => ({
      body: { customer_id: "c1", key_prefix: "xd_", balance: 250_000 },
    }));
    expect(await testXApiKey("test-token")).toEqual({ credits: 250_000 });
    expect(requests).toHaveLength(1);
    expect(first(requests).url.pathname).toBe("/v1/me");
    for (const body of [{}, { balance: "250000" }]) {
      serve(() => ({ body }));
      await expect(testXApiKey("test-token")).rejects.toMatchObject({
        errorCode: "x_unexpected_response",
      });
    }
    serve(() => ({
      status: 401,
      body: refusal("invalid_key", "The key is wrong"),
    }));
    await expect(testXApiKey("bad-token")).rejects.toMatchObject({
      errorCode: "x_token_rejected",
      message: expect.stringContaining("xdataapi.io refused the saved API key"),
    });
  });
});
