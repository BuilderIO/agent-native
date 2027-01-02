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
    type: "tweet",
    id,
    url: `https://x.com/builderio/status/${id}`,
    text: `Post ${id}`,
    createdAt: "Fri Nov 20 12:00:00 +0000 2026",
    viewCount: 1000,
    likeCount: 10,
    retweetCount: 3,
    replyCount: 2,
    quoteCount: 1,
    bookmarkCount: 4,
    isReply: false,
    isRetweet: false,
    isQuote: false,
    author: { id: "1", userName: "builderio" },
    entities: { urls: [] },
    ...extra,
  };
}

function timeline(
  tweets: unknown[],
  extra: { pin?: unknown; next?: string } = {},
) {
  return {
    status: "success",
    code: 0,
    msg: "success",
    data: { pin_tweet: extra.pin ?? null, tweets },
    has_next_page: extra.next !== undefined,
    next_cursor: extra.next ?? "",
  };
}

describe("TwitterAPI.io client", () => {
  beforeEach(() => {
    credential.token = "test-token";
  });

  afterEach(() => {
    delete process.env.X_API_BASE_URL;
    vi.unstubAllGlobals();
  });

  it("parses TwitterAPI.io's createdAt format explicitly, offset included, and nothing else", () => {
    expect(parseXCreatedAt("Tue Dec 10 07:00:30 +0000 2024")).toBe(
      "2024-12-10T07:00:30.000Z",
    );
    expect(parseXCreatedAt("Tue Dec 10 07:00:30 +0130 2024")).toBe(
      "2024-12-10T05:30:30.000Z",
    );
    expect(parseXCreatedAt("2024-12-10T07:00:30.000Z")).toBeNull();
    expect(parseXCreatedAt("Tue Feb 31 07:00:30 +0000 2024")).toBeNull();
    expect(parseXCreatedAt("Tue Foo 10 07:00:30 +0000 2024")).toBeNull();
    expect(parseXCreatedAt(undefined)).toBeNull();
  });

  it("refuses a createdAt offset with 60 or more minutes or more than 14 hours", () => {
    expect(parseXCreatedAt("Tue Dec 10 07:00:30 +1400 2024")).toBe(
      "2024-12-09T17:00:30.000Z",
    );
    expect(parseXCreatedAt("Tue Dec 10 07:00:30 +0060 2024")).toBeNull();
    expect(parseXCreatedAt("Tue Dec 10 07:00:30 -0199 2024")).toBeNull();
    expect(parseXCreatedAt("Tue Dec 10 07:00:30 +1500 2024")).toBeNull();
    expect(parseXCreatedAt("Tue Dec 10 07:00:30 +1459 2024")).toBeNull();
    expect(parseXCreatedAt("Tue Dec 10 07:00:30 -1401 2024")).toBeNull();
  });

  it("maps the six counts and the links, with no unwound address, and links a quoted post", () => {
    expect(
      parseXPost(
        rawPost("5", {
          text: "Read https://www.builder.io/blog/fusion",
          entities: {
            urls: [
              {
                url: "https://t.co/a",
                expanded_url: "https://www.builder.io/blog/fusion",
                display_url: "builder.io/blog/fusion",
                indices: [5, 28],
              },
            ],
          },
          quoted_tweet: rawPost("4", {
            author: { id: "1", userName: "builderio" },
          }),
        }),
      ),
    ).toEqual({
      id: "5",
      createdAt: "2026-11-20T12:00:00.000Z",
      text: "Read https://www.builder.io/blog/fusion",
      links: [
        {
          url: "https://t.co/a",
          expandedUrl: "https://www.builder.io/blog/fusion",
          unwoundUrl: null,
          displayUrl: "builder.io/blog/fusion",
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
    // oracle-change: the client moved from X API v2 to TwitterAPI.io, so assertions on X's partial-error bodies, note_post and since_id ranges no longer apply
    expect(parseXPost(rawPost("5", { viewCount: null }))).toBeNull();
    expect(parseXPost(rawPost("5", { id: 5 }))).toBeNull();
  });

  it("looks up one account by username with the key in X-API-Key, telling a missing account from an unavailable one", async () => {
    const requests = serve((url) => {
      const name = url.searchParams.get("userName");
      if (name === "builderio") {
        return {
          body: {
            status: "success",
            msg: "success",
            data: { id: "1", userName: "builderio", name: "Builder.io" },
          },
        };
      }
      if (name === "gone") {
        return {
          body: {
            status: "success",
            msg: "success",
            data: {
              unavailable: true,
              message: "User is suspended",
              unavailableReason: "Suspended",
            },
          },
        };
      }
      return { body: { status: "error", msg: "user not found" } };
    });

    expect(await lookupXUser("test-token", "builderio")).toEqual({
      user: { id: "1", username: "builderio" },
      billed: 1,
    });
    expect(await lookupXUser("test-token", "gone")).toEqual({
      user: null,
      missing: false,
      reason: "Suspended",
      billed: 1,
    });
    expect(await lookupXUser("test-token", "nobody_here")).toEqual({
      user: null,
      missing: true,
      reason: "user not found",
      billed: 1,
    });
    expect(first(requests).url.origin).toBe("https://api.xanguard.tech");
    expect(first(requests).url.pathname).toBe("/twitter/user/info");
    expect(first(requests).apiKey).toBe("test-token");
  });

  it("honors X_API_BASE_URL when configured and strips trailing slashes", async () => {
    process.env.X_API_BASE_URL = "https://custom-x-api.example.com///";
    const requests = serve(() => ({ body: { recharge_credits: 42_000 } }));
    expect(await testXApiKey("test-token")).toEqual({ credits: 42_000 });
    expect(first(requests).url.toString()).toBe(
      "https://custom-x-api.example.com/oapi/my/info",
    );
  });

  it("names an account lookup problem unavailable only for account wording, and fails on any other reported problem", async () => {
    for (const msg of ["User is suspended", "This account is protected"]) {
      serve(() => ({ body: { status: "error", msg } }));
      expect(await lookupXUser("test-token", "someone")).toEqual({
        user: null,
        missing: false,
        reason: msg,
        billed: 1,
      });
    }
    for (const msg of [
      "upstream unavailable",
      "Internal error",
      "Upstream user lookup service unavailable",
    ]) {
      serve(() => ({ body: { status: "error", msg } }));
      await expect(lookupXUser("test-token", "someone")).rejects.toMatchObject({
        errorCode: "x_request_failed",
        billed: null,
      });
    }
  });

  it("reads a timeline page by user id and cursor without replies, telling posts from reposts and replies", async () => {
    const requests = serve(() => ({
      body: timeline(
        [
          rawPost("103"),
          rawPost("102", { isRetweet: true, viewCount: undefined }),
          rawPost("101", { isReply: true }),
        ],
        { next: "page-2" },
      ),
    }));

    const page = await listXUserPostsPage("test-token", "1", "");

    expect(Object.fromEntries(first(requests).url.searchParams)).toEqual({
      userId: "1",
      cursor: "",
      includeReplies: "false",
    });
    expect(first(requests).url.pathname).toBe("/twitter/user/last_tweets");
    expect(page.entries.map(({ kind, id }) => [kind, id])).toEqual([
      ["post", "103"],
      ["retweet", "102"],
      ["reply", "101"],
    ]);
    expect(page.nextCursor).toBe("page-2");
    expect(page.pinnedId).toBeNull();
    expect(page.billed).toBe(3);
  });

  it("adds the pinned post once, names it, and charges for it only when it isn't already on the page", async () => {
    serve(() => ({
      body: timeline([rawPost("103")], {
        pin: rawPost("50", { createdAt: "Thu Jan 01 08:00:00 +0000 2026" }),
      }),
    }));
    const page = await listXUserPostsPage("test-token", "1", "");
    expect(page.entries.map(({ id }) => id)).toEqual(["103", "50"]);
    expect(page.pinnedId).toBe("50");
    expect(page.billed).toBe(2);
    expect(page.nextCursor).toBeNull();

    serve(() => ({
      body: timeline([rawPost("103"), rawPost("102")], {
        pin: rawPost("103"),
      }),
    }));
    const again = await listXUserPostsPage("test-token", "1", "");
    expect(again.entries.map(({ id }) => id)).toEqual(["103", "102"]);
    expect(again.pinnedId).toBe("103");
    expect(again.billed).toBe(2);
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
      body: timeline([rawPost("103"), rawPost("102", { viewCount: null })]),
    }));
    await expect(
      listXUserPostsPage("test-token", "1", ""),
    ).rejects.toMatchObject({
      errorCode: "x_fields_missing",
      billed: 2,
      message: expect.stringContaining("viewCount"),
    });
    serve(() => ({
      body: timeline([rawPost("103", { createdAt: "2026-11-20T12:00:00Z" })]),
    }));
    await expect(
      listXUserPostsPage("test-token", "1", ""),
    ).rejects.toMatchObject({ errorCode: "x_fields_missing", billed: 1 });
  });

  it("names an account TwitterAPI.io can't find or won't serve, and keeps other reported problems general", async () => {
    for (const [msg, errorCode] of [
      ["user not found", "x_account_not_found"],
      ["This profile does not exist", "x_account_not_found"],
      ["User is suspended", "x_account_unavailable"],
      ["Internal error", "x_request_failed"],
      ["upstream unavailable", "x_request_failed"],
      ["Service temporarily unavailable", "x_request_failed"],
      ["Upstream user lookup service unavailable", "x_request_failed"],
    ]) {
      serve(() => ({ body: { status: "error", msg } }));
      await expect(
        listXUserPostsPage("test-token", "1", ""),
      ).rejects.toMatchObject({ errorCode, billed: null });
    }
  });

  it("keeps the whole reservation of a page without posts, a status or a cursor it promised", async () => {
    serve(() => ({ body: { status: "success", data: {} } }));
    await expect(
      listXUserPostsPage("test-token", "1", ""),
    ).rejects.toMatchObject({
      errorCode: "x_unexpected_response",
      billed: null,
    });
    serve(() => ({ body: { data: { tweets: [] } } }));
    await expect(
      listXUserPostsPage("test-token", "1", ""),
    ).rejects.toMatchObject({
      errorCode: "x_unexpected_response",
      billed: null,
    });
    serve(() => ({
      body: { ...timeline([rawPost("1")]), has_next_page: true },
    }));
    await expect(
      listXUserPostsPage("test-token", "1", ""),
    ).rejects.toMatchObject({ errorCode: "x_unexpected_response", billed: 1 });
  });

  it("refuses a page whose has_next_page is missing or not a boolean, or true without a string cursor, billing the posts it returned", async () => {
    const posts = [rawPost("1"), rawPost("2")];
    for (const body of [
      (({ has_next_page: _, ...rest }) => rest)(timeline(posts)),
      { ...timeline(posts), has_next_page: "false" },
      { ...timeline(posts), has_next_page: null },
      { ...timeline(posts), has_next_page: true, next_cursor: 7 },
    ]) {
      serve(() => ({ body }));
      await expect(
        listXUserPostsPage("test-token", "1", ""),
      ).rejects.toMatchObject({
        errorCode: "x_unexpected_response",
        billed: 2,
      });
    }
    serve(() => ({
      body: (({ next_cursor: _, ...rest }) => rest)(timeline(posts)),
    }));
    expect(
      (await listXUserPostsPage("test-token", "1", "")).nextCursor,
    ).toBeNull();
  });

  it("looks posts up by id, at most 50 a request, counting posts it left out as unavailable and skipping empty ids", async () => {
    const requests = serve(() => ({
      body: {
        status: "success",
        msg: "success",
        code: 0,
        tweets: [rawPost("2"), { ...rawPost("9"), id: "" }, rawPost("1")],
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

    serve(() => ({
      body: { status: "success", msg: "success", tweets: [rawPost("1")] },
    }));
    expect(await lookupXPosts("test-token", ["1", "2", "3", "4"])).toEqual({
      posts: [expect.objectContaining({ id: "1" })],
      unavailable: ["2", "3", "4"],
      billed: 4,
    });
    expect(first(requests).url.pathname).toBe("/twitter/tweets");
    expect(first(requests).url.searchParams.get("tweet_ids")).toBe("1,2,3");

    serve(() => ({ body: { status: "success", msg: "", tweets: [] } }));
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

  it("keeps the whole reservation of a re-read TwitterAPI.io answers with a reported problem", async () => {
    serve(() => ({ body: { status: "error", msg: "Internal error" } }));
    await expect(
      lookupXPosts(
        "test-token",
        Array.from({ length: 50 }, (_, n) => String(n + 1)),
      ),
    ).rejects.toMatchObject({ errorCode: "x_request_failed", billed: null });
  });

  it("names a missing key as not set up", async () => {
    credential.token = null;
    await expect(xBearerToken()).rejects.toMatchObject({
      errorCode: "x_bearer_token_missing",
      statusCode: 424,
      message: expect.stringContaining("TwitterAPI.io API key"),
    });
  });

  it("tells running out of credits from a refused key and a rate limit, and charges none of them", async () => {
    const cases: Array<[number, unknown, string, string]> = [
      [
        402,
        {
          error: "Unauthorized",
          message: "Credits is not enough.Please recharge",
        },
        "x_spending_limit_reached",
        "TwitterAPI.io is out of credits",
      ],
      [
        401,
        { error: "Unauthorized", message: "API key is invalid" },
        "x_token_rejected",
        "TwitterAPI.io refused the saved API key",
      ],
      [
        403,
        { error: "Forbidden", message: "API key required." },
        "x_token_rejected",
        "TwitterAPI.io refused the saved API key",
      ],
      [
        429,
        { error: "Too Many Requests", message: "Too Many Requests." },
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

  it("leaves what a request cost unknown when TwitterAPI.io's answer can't be read or it failed", async () => {
    serve(() => ({ status: 503, body: { error: "Service Unavailable" } }));
    await expect(lookupXPosts("test-token", ["1"])).rejects.toMatchObject({
      errorCode: "x_request_failed",
      billed: null,
    });
    serve(() => ({ status: 400, body: { detail: "tweet_ids is required" } }));
    await expect(lookupXPosts("test-token", ["1"])).rejects.toMatchObject({
      errorCode: "x_request_failed",
      billed: null,
      message: expect.stringContaining("tweet_ids is required"),
    });
    serve(() => ({ body: "<html>upstream reset</html>" }));
    await expect(lookupXPosts("test-token", ["1"])).rejects.toMatchObject({
      errorCode: "x_unexpected_response",
      billed: null,
    });
    serve(() => ({ body: { status: "success", data: { id: "1" } } }));
    await expect(lookupXPosts("test-token", ["1"])).rejects.toMatchObject({
      errorCode: "x_unexpected_response",
      billed: null,
    });
  });

  it("gives up on a request TwitterAPI.io hasn't answered in X_REQUEST_TIMEOUT_MS, leaving what it cost unknown", async () => {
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

  it("tests a key against the account endpoint, which returns no posts, and hands back the credits left", async () => {
    const requests = serve(() => ({ body: { recharge_credits: 250_000 } }));
    expect(await testXApiKey("test-token")).toEqual({ credits: 250_000 });
    expect(requests).toHaveLength(1);
    expect(first(requests).url.pathname).toBe("/oapi/my/info");
    for (const body of [{}, { recharge_credits: "250000" }]) {
      serve(() => ({ body }));
      await expect(testXApiKey("test-token")).rejects.toMatchObject({
        errorCode: "x_unexpected_response",
      });
    }
    serve(() => ({
      status: 401,
      body: { error: "Unauthorized", message: "API key is invalid" },
    }));
    await expect(testXApiKey("bad-token")).rejects.toMatchObject({
      errorCode: "x_token_rejected",
      message: expect.stringContaining(
        "TwitterAPI.io refused the saved API key",
      ),
    });
  });
});
