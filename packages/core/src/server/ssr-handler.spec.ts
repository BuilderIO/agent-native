import { H3, setCookie } from "h3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  defineAppConfig,
  resetAppConfigForTests,
} from "../app-config/index.js";
import {
  CHUNK_RECOVERY_BROWSER_CACHE_CONTROL,
  DEFAULT_SSR_CACHE_CONTROL,
  DEFAULT_SSR_CDN_CACHE_CONTROL,
  DEFAULT_SSR_NETLIFY_CDN_CACHE_CONTROL,
  SSR_MAX_AGE_HEADER,
  SSR_QUERY_CACHE_KEY_HEADER,
} from "../shared/cache-control.js";
import {
  CHUNK_RECOVERY_PATH_SUFFIX,
  CHUNK_RECOVERY_QUERY_PARAM,
  CHUNK_RECOVERY_QUERY_VALUE,
} from "../shared/route-chunk-recovery-bootstrap.js";
import {
  AGENT_NATIVE_SOCIAL_IMAGE_CACHE_BUSTER,
  AGENT_NATIVE_SOCIAL_IMAGE_PATH,
} from "../shared/social-meta.js";
import { registerErrorCaptureProvider } from "./capture-error.js";
import { getRequestUserEmail } from "./request-context.js";
import {
  createH3SSRHandler,
  DEFAULT_SSR_CACHE_HEADERS,
  DEFAULT_SPECULATION_RULES_HEADER,
  DISABLED_SSR_CACHE_HEADERS,
  SSR_CACHE_ENV_VAR,
} from "./ssr-handler.js";

const mocks = vi.hoisted(() => {
  const requestHandler = vi.fn(async (request: Request) => {
    const url = new URL(request.url);
    return new Response(`${request.method} ${url.pathname}${url.search}`, {
      headers: { "x-rr-path": url.pathname },
    });
  });
  const getSession = vi.fn(async () => null);
  const getOrgContext = vi.fn(async () => ({
    email: "",
    orgId: null,
    orgName: null,
    role: null,
  }));
  const requestHasEmbedAuthMarker = vi.fn(() => false);
  return {
    getSession,
    getOrgContext,
    requestHandler,
    requestHasEmbedAuthMarker,
  };
});

vi.mock("react-router", () => ({
  createRequestHandler: vi.fn(() => mocks.requestHandler),
}));

vi.mock("./auth.js", () => ({
  BETTER_AUTH_COOKIE_PREFIX: "an",
  COOKIE_NAME: "an_session",
  getSession: mocks.getSession,
}));

vi.mock("../org/context.js", () => ({
  getOrgContext: mocks.getOrgContext,
}));

vi.mock("./embed-session.js", () => ({
  requestHasEmbedAuthMarker: mocks.requestHasEmbedAuthMarker,
}));

function createEvent(pathname: string, method = "GET", init: RequestInit = {}) {
  const url = `http://example.test${pathname}`;
  return {
    url: new URL(url),
    req: new Request(url, { method, ...init }),
    res: { headers: new Headers() },
  };
}

function expectDefaultSsrCacheHeaders(response: Response) {
  for (const [name, value] of Object.entries(DEFAULT_SSR_CACHE_HEADERS)) {
    expect(response.headers.get(name)).toBe(value);
  }
}

function expectNoDefaultCdnCacheHeaders(response: Response) {
  expect(response.headers.get("cdn-cache-control")).toBeNull();
  expect(response.headers.get("netlify-cdn-cache-control")).toBeNull();
}

describe("createH3SSRHandler", () => {
  beforeEach(() => {
    vi.stubEnv("AGENT_NATIVE_WORKSPACE", "");
    resetAppConfigForTests();
    defineAppConfig({ app: { homePath: "/home" } });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetAppConfigForTests();
    delete process.env.APP_BASE_PATH;
    delete process.env.VITE_APP_BASE_PATH;
    delete process.env.SENTRY_CLIENT_DSN;
    delete process.env.SENTRY_DSN;
    delete process.env.SENTRY_ENVIRONMENT;
    delete process.env.AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT;
    delete process.env.CONTEXT;
    delete process.env.NETLIFY_CONTEXT;
    delete process.env.BRANCH;
    delete process.env.VERCEL_ENV;
    delete process.env.AGENT_NATIVE_SSR_CACHE;
    delete process.env.NETLIFY;
    delete process.env.NETLIFY_LOCAL;
    delete process.env.SITE_ID;
    mocks.requestHandler.mockClear();
    mocks.getSession.mockClear();
    mocks.getOrgContext.mockClear();
    mocks.requestHasEmbedAuthMarker.mockClear();
    mocks.requestHasEmbedAuthMarker.mockReturnValue(false);
  });

  it("strips APP_BASE_PATH before handing requests to React Router", async () => {
    process.env.APP_BASE_PATH = "/mail";
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(createEvent("/mail/inbox?view=unread"));

    await expect(response.text()).resolves.toBe("GET /inbox?view=unread");
    expect(mocks.requestHandler).toHaveBeenCalledTimes(1);
  });

  it("captures SSR exceptions with request context before returning a safe 500", async () => {
    const error = new Error("render failed");
    const provider = vi.fn();
    const unregister = registerErrorCaptureProvider(
      "ssr-handler-test",
      provider,
    );
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    mocks.requestHandler.mockImplementationOnce(async () => {
      throw error;
    });
    const handler = createH3SSRHandler(() => ({})) as any;

    try {
      const response = await handler(createEvent("/recaps/recap_test"));

      expect(response.status).toBe(500);
      expect(provider).toHaveBeenCalledWith(error, {
        route: "/recaps/recap_test",
        method: "GET",
        userAgent: undefined,
        tags: { renderMode: "anonymous-public", surface: "ssr" },
        extra: {
          failureContext: expect.objectContaining({
            route: "/recaps/recap_test",
          }),
        },
      });
    } finally {
      consoleError.mockRestore();
      unregister();
    }
  });

  it("keeps the dev 500 body printable when the error names a Vite virtual module", async () => {
    const error = new Error(
      "Failed to load url /app/routes/chat.$threadId.tsx in \0virtual:react-router/server-build. Does the file exist?",
    );
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    mocks.requestHandler.mockImplementationOnce(async () => {
      throw error;
    });
    const handler = createH3SSRHandler(() => ({})) as any;

    try {
      const response = await handler(createEvent("/chat/abc"));
      const body = await response.text();

      expect(response.status).toBe(500);
      expect(body).not.toContain("\0");
      expect(body).toContain("in \\0virtual:react-router/server-build");
      expect(body).toContain("/app/routes/chat.$threadId.tsx");
    } finally {
      consoleError.mockRestore();
    }
  });

  it("escapes other C0 control bytes but keeps real whitespace intact", async () => {
    const error = new Error("broke\ton\nline\r\n\u001b[31mred\u001b[0m\u0007");
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    mocks.requestHandler.mockImplementationOnce(async () => {
      throw error;
    });
    const handler = createH3SSRHandler(() => ({})) as any;

    try {
      const body = await (await handler(createEvent("/"))).text();

      expect(body).toBe(
        "Internal Server Error: broke\ton\nline\r\n\\x1b[31mred\\x1b[0m\\x07",
      );
    } finally {
      consoleError.mockRestore();
    }
  });

  it("keeps the dev 500 path safe when an error message is not a string", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    mocks.requestHandler.mockImplementationOnce(async () => {
      throw { message: 500 };
    });
    const handler = createH3SSRHandler(() => ({})) as any;

    try {
      const response = await handler(createEvent("/chat/abc"));

      expect(response.status).toBe(500);
      await expect(response.text()).resolves.toBe("Internal Server Error: 500");
    } finally {
      consoleError.mockRestore();
    }
  });

  it("strips APP_BASE_PATH from React Router lazy route manifest paths", async () => {
    process.env.APP_BASE_PATH = "/dispatch";
    const handler = createH3SSRHandler(() => ({})) as any;

    await handler(
      createEvent(
        "/dispatch/__manifest?paths=/dispatch/apps,/dispatch/overview,/starter/home",
      ),
    );

    const request = mocks.requestHandler.mock.calls[0]?.[0] as Request;
    const url = new URL(request.url);
    expect(url.pathname).toBe("/__manifest");
    expect(url.searchParams.get("paths")).toBe("/apps,/overview,/starter/home");
  });

  it("preserves request bodies when rewriting mounted non-GET requests", async () => {
    process.env.APP_BASE_PATH = "/dispatch";
    mocks.requestHandler.mockImplementationOnce(async (request: Request) => {
      const url = new URL(request.url);
      const body = await request.text();
      return new Response(`${request.method} ${url.pathname} ${body}`);
    });
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(
      createEvent("/dispatch/apps", "POST", { body: "create=1" }),
    );

    await expect(response.text()).resolves.toBe("POST /apps create=1");
    expect(mocks.requestHandler).toHaveBeenCalledTimes(1);
  });

  it("preserves HEAD semantics under APP_BASE_PATH", async () => {
    process.env.APP_BASE_PATH = "/calendar";
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(createEvent("/calendar/settings", "HEAD"));

    expect(response.status).toBe(200);
    expect(response.headers.get("x-rr-path")).toBe("/settings");
    await expect(response.text()).resolves.toBe("");
    expect(mocks.requestHandler).toHaveBeenCalledTimes(1);
  });

  it("applies the default public SSR cache policy to anonymous HTML responses", async () => {
    mocks.requestHandler.mockResolvedValueOnce(
      new Response("<html><head></head><body>ok</body></html>", {
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
    );
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(createEvent("/"));

    expectDefaultSsrCacheHeaders(response);
    expect(response.headers.get("speculation-rules")).toBe(
      DEFAULT_SPECULATION_RULES_HEADER,
    );
    const html = await response.text();
    const handoff = html.indexOf("data-agent-native-auth-redirect");
    expect(handoff).toBeGreaterThan(html.indexOf("<head>"));
    expect(handoff).toBeLessThan(html.indexOf("</head>"));
    expect(handoff).toBeLessThan(html.indexOf("<body>"));
  });

  it("leaves shared workspace root navigation to the app instead of a second home handoff", async () => {
    vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
    defineAppConfig({
      workspace: { isWorkspace: true, authMode: "shared" },
      app: { homePath: "/home" },
    });
    mocks.requestHandler.mockResolvedValueOnce(
      new Response("<html><head></head><body>app</body></html>", {
        headers: { "content-type": "text/html" },
      }),
    );
    const handler = createH3SSRHandler(() => ({})) as any;
    const response = await handler(createEvent("/"));
    const html = await response.text();
    expect(html).not.toContain("data-agent-native-auth-redirect");
    expect(html).toContain('"appHomePath":"/home"');
    expect(response.headers.get("cache-control")).toBe(
      CHUNK_RECOVERY_BROWSER_CACHE_CONTROL,
    );
    expect(mocks.getSession).not.toHaveBeenCalled();
  });

  it("only adds the auth handoff to the public root shell", async () => {
    mocks.requestHandler.mockResolvedValueOnce(
      new Response("<html><head></head><body>app</body></html>", {
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
    );
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(createEvent("/home"));

    expect(await response.text()).not.toContain(
      "data-agent-native-auth-redirect",
    );
  });

  it("keeps a root-only workspace app at its root instead of bouncing to /home", async () => {
    resetAppConfigForTests();
    process.env.AGENT_NATIVE_WORKSPACE_APP_ID = "adoption";
    process.env.AGENT_NATIVE_WORKSPACE_APPS_JSON = JSON.stringify([
      { id: "adoption", path: "/adoption", homePath: "/" },
    ]);
    try {
      mocks.requestHandler.mockResolvedValueOnce(
        new Response("<html><head></head><body>app</body></html>", {
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
      );
      const handler = createH3SSRHandler(() => ({})) as any;

      const response = await handler(createEvent("/"));
      const html = await response.text();

      expect(html).not.toContain("data-agent-native-auth-redirect");
      expect(html).toContain('"appHomePath":"/"');
    } finally {
      delete process.env.AGENT_NATIVE_WORKSPACE_APP_ID;
      delete process.env.AGENT_NATIVE_WORKSPACE_APPS_JSON;
    }
  });

  it("narrows Netlify query variation on public SSR HTML", async () => {
    process.env.SITE_ID = "site-test";
    mocks.requestHandler.mockResolvedValueOnce(
      new Response("<html><head></head><body>ok</body></html>", {
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
    );
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(createEvent("/"));

    expect(response.headers.get("netlify-vary")).toBe("query=_routes|index");
  });

  it("normalizes recovery paths and revalidates recovery aliases in browsers", async () => {
    process.env.SITE_ID = "site-test";
    const handler = createH3SSRHandler(() => ({})) as any;
    const recoveryUrls = [
      `/page${CHUNK_RECOVERY_PATH_SUFFIX}?${CHUNK_RECOVERY_QUERY_PARAM}=first&tab=one`,
      `/page${CHUNK_RECOVERY_PATH_SUFFIX}?${CHUNK_RECOVERY_QUERY_PARAM}=second&tab=two`,
      `/page${CHUNK_RECOVERY_PATH_SUFFIX}/?${CHUNK_RECOVERY_QUERY_PARAM}=last&tab=four`,
      `/?${CHUNK_RECOVERY_QUERY_PARAM}=arbitrary&tab=three`,
    ];

    for (const recoveryUrl of recoveryUrls) {
      mocks.requestHandler.mockResolvedValueOnce(
        new Response("<html><head></head><body>ok</body></html>", {
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
      );
      const response = await handler(createEvent(recoveryUrl));
      const isRecoveryAlias = recoveryUrl.includes(CHUNK_RECOVERY_PATH_SUFFIX);
      expect(response.headers.get("cache-control")).toBe(
        isRecoveryAlias
          ? CHUNK_RECOVERY_BROWSER_CACHE_CONTROL
          : DEFAULT_SSR_CACHE_HEADERS["cache-control"],
      );
      expect(response.headers.get("cdn-cache-control")).toBe(
        isRecoveryAlias
          ? "no-store"
          : DEFAULT_SSR_CACHE_HEADERS["cdn-cache-control"],
      );
      expect(response.headers.get("netlify-cdn-cache-control")).toBe(
        isRecoveryAlias
          ? "no-store"
          : DEFAULT_SSR_CACHE_HEADERS["netlify-cdn-cache-control"],
      );
      expect(response.headers.get("netlify-vary")).toBe("query=_routes|index");
    }

    expect(mocks.requestHandler.mock.calls[0]?.[0].url).toContain("/page?");
    expect(mocks.requestHandler.mock.calls[1]?.[0].url).toContain("/page?");
    expect(mocks.requestHandler.mock.calls[2]?.[0].url).toContain("/page/?");
  });

  it("normalizes recovery aliases before React Router data suffixes", async () => {
    process.env.SITE_ID = "site-test";
    const handler = createH3SSRHandler(() => ({})) as any;
    const recoveryUrls = [
      `/page${CHUNK_RECOVERY_PATH_SUFFIX}.data`,
      `/page${CHUNK_RECOVERY_PATH_SUFFIX}/_.data`,
    ];

    for (const recoveryUrl of recoveryUrls) {
      mocks.requestHandler.mockResolvedValueOnce(
        new Response("loader data", {
          headers: { "content-type": "text/x-script" },
        }),
      );
      const response = await handler(createEvent(recoveryUrl));

      expect(response.headers.get("cache-control")).toBe(
        CHUNK_RECOVERY_BROWSER_CACHE_CONTROL,
      );
      expect(response.headers.get("cdn-cache-control")).toBe("no-store");
      expect(response.headers.get("netlify-cdn-cache-control")).toBe(
        "no-store",
      );
    }

    expect(mocks.requestHandler.mock.calls[0]?.[0].url).toContain("/page.data");
    expect(mocks.requestHandler.mock.calls[1]?.[0].url).toContain(
      "/page/_.data",
    );
  });

  it("preserves a bounded cache variant for the exact legacy recovery marker", async () => {
    process.env.SITE_ID = "site-test";
    const handler = createH3SSRHandler(() => ({})) as any;
    const legacyUrl = `/page?${CHUNK_RECOVERY_QUERY_PARAM}=${CHUNK_RECOVERY_QUERY_VALUE}&tab=one`;

    mocks.requestHandler.mockResolvedValueOnce(
      new Response("<html><head></head><body>ok</body></html>", {
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
    );
    const legacyResponse = await handler(createEvent(legacyUrl));

    expect(legacyResponse.headers.get("cache-control")).toBe(
      CHUNK_RECOVERY_BROWSER_CACHE_CONTROL,
    );
    expect(legacyResponse.headers.get("cdn-cache-control")).toBe("no-store");
    expect(legacyResponse.headers.get("netlify-cdn-cache-control")).toBe(
      "no-store",
    );
    expect(legacyResponse.headers.get("netlify-vary")).toBe(
      `query=_routes|index|${CHUNK_RECOVERY_QUERY_PARAM}`,
    );

    mocks.requestHandler.mockResolvedValueOnce(
      new Response("<html><head></head><body>ok</body></html>", {
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
    );
    const arbitraryResponse = await handler(
      createEvent(`/page?${CHUNK_RECOVERY_QUERY_PARAM}=arbitrary&tab=one`),
    );

    expect(arbitraryResponse.headers.get("cache-control")).toBe(
      DEFAULT_SSR_CACHE_HEADERS["cache-control"],
    );
    expect(arbitraryResponse.headers.get("netlify-vary")).toBe(
      "query=_routes|index",
    );

    mocks.requestHandler.mockResolvedValueOnce(
      new Response("<html><head></head><body>ok</body></html>", {
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
    );
    const duplicateMarkerResponse = await handler(
      createEvent(
        `/page?${CHUNK_RECOVERY_QUERY_PARAM}=1&${CHUNK_RECOVERY_QUERY_PARAM}=1`,
      ),
    );

    expect(duplicateMarkerResponse.headers.get("cache-control")).toBe(
      DEFAULT_SSR_CACHE_HEADERS["cache-control"],
    );
    expect(duplicateMarkerResponse.headers.get("netlify-vary")).toBe(
      "query=_routes|index",
    );
  });

  it("preserves disabled SSR caching for recovery aliases", async () => {
    process.env.AGENT_NATIVE_SSR_CACHE = "off";
    mocks.requestHandler.mockResolvedValueOnce(
      new Response("<html><head></head><body>ok</body></html>", {
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
    );
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(
      createEvent(`/page${CHUNK_RECOVERY_PATH_SUFFIX}`),
    );

    expect(response.headers.get("cache-control")).toBe(
      DISABLED_SSR_CACHE_HEADERS["cache-control"],
    );
    expect(response.headers.get("cdn-cache-control")).toBe(
      DISABLED_SSR_CACHE_HEADERS["cdn-cache-control"],
    );
    expect(response.headers.get("netlify-cdn-cache-control")).toBe(
      DISABLED_SSR_CACHE_HEADERS["netlify-cdn-cache-control"],
    );
  });

  it("preserves explicit cache policy on non-SSR recovery responses", async () => {
    mocks.requestHandler.mockResolvedValueOnce(
      new Response('{"private":true}', {
        headers: {
          "cache-control": "private, no-store",
          "content-type": "application/json",
        },
      }),
    );
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(
      createEvent(`/private-json${CHUNK_RECOVERY_PATH_SUFFIX}`),
    );

    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expectNoDefaultCdnCacheHeaders(response);
  });

  it("preserves full Netlify query variation for marked public redirects", async () => {
    process.env.SITE_ID = "site-test";
    mocks.requestHandler.mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: {
          [SSR_QUERY_CACHE_KEY_HEADER]: "query",
          "content-type": "text/html; charset=utf-8",
          location: "/library?from=home",
        },
      }),
    );
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(createEvent("/?from=home"));

    expect(response.headers.get("netlify-vary")).toBe("query");
    expect(response.headers.get(SSR_QUERY_CACHE_KEY_HEADER)).toBeNull();
  });

  it("does not expose the internal query variation marker outside Netlify", async () => {
    mocks.requestHandler.mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: {
          [SSR_QUERY_CACHE_KEY_HEADER]: "query",
          "content-type": "text/html; charset=utf-8",
        },
      }),
    );
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(createEvent("/?from=home"));

    expect(response.headers.get("netlify-vary")).toBeNull();
    expect(response.headers.get(SSR_QUERY_CACHE_KEY_HEADER)).toBeNull();
  });

  it("prefixes the default Speculation-Rules header under APP_BASE_PATH", async () => {
    process.env.APP_BASE_PATH = "/docs";
    mocks.requestHandler.mockResolvedValueOnce(
      new Response("<html><head></head><body>ok</body></html>", {
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
    );
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(createEvent("/docs"));

    expect(response.headers.get("speculation-rules")).toBe(
      '"/docs/_agent-native/speculation-rules.json"',
    );
  });

  it("overwrites explicit no-store cache policies on SSR HTML responses", async () => {
    mocks.requestHandler.mockResolvedValueOnce(
      new Response("<html><head></head><body>ok</body></html>", {
        headers: {
          "cache-control": "private, no-store",
          "content-type": "text/html; charset=utf-8",
          "set-cookie": "viewer=private; Path=/",
          vary: "Cookie, Accept-Encoding, Authorization",
        },
      }),
    );
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(createEvent("/private-html"));

    expectDefaultSsrCacheHeaders(response);
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(response.headers.get("vary")).toBe("Accept-Encoding");
  });

  it("never marks a page shared-cacheable while it carries a cookie staged by earlier middleware", async () => {
    mocks.requestHandler.mockResolvedValueOnce(
      new Response("<html><head></head><body>ok</body></html>", {
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
    );
    const app = new H3();
    app.use((event, next) => {
      setCookie(event, "an_session", "viewer-session-token", { path: "/" });
      return next();
    });
    app.all(
      "/**",
      createH3SSRHandler(() => ({})),
    );

    const response = await app.fetch(new Request("http://example.test/fleet"));

    expect(response.headers.getSetCookie()).toEqual([
      "an_session=viewer-session-token; Path=/",
    ]);
    for (const [name, value] of Object.entries(DISABLED_SSR_CACHE_HEADERS)) {
      expect(response.headers.get(name)).toBe(value);
    }
    expect(response.headers.get("netlify-vary")).toBeNull();
  });

  it("strips credential headers before React Router renders the public shell", async () => {
    mocks.requestHandler.mockImplementationOnce(
      async (request: Request) =>
        new Response(
          `<html><head></head><body>${request.headers.get("cookie") ?? "no-cookie"}:${request.headers.get("authorization") ?? "no-auth"}</body></html>`,
          { headers: { "content-type": "text/html; charset=utf-8" } },
        ),
    );
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(
      createEvent("/private", "GET", {
        headers: {
          cookie: "an_session=active",
          authorization: "Bearer private-token",
        },
      }),
    );

    expect(await response.text()).toContain("no-cookie:no-auth");
    expectDefaultSsrCacheHeaders(response);
  });

  it("renders byte-identical public HTML across the session-cookie boundary", async () => {
    const publicHtml =
      "<html><head></head><body><main>public shell</main></body></html>";
    mocks.requestHandler
      .mockResolvedValueOnce(
        new Response(publicHtml, {
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(publicHtml, {
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
      );
    const handler = createH3SSRHandler(() => ({})) as any;

    const anonymous = await handler(createEvent("/"));
    const authenticated = await handler(
      createEvent("/", "GET", { headers: { cookie: "an_session=active" } }),
    );

    expect(await anonymous.text()).toBe(await authenticated.text());
    expect(anonymous.headers.get("cache-control")).toBe(
      authenticated.headers.get("cache-control"),
    );
    expect(anonymous.headers.get("vary")).toBe(
      authenticated.headers.get("vary"),
    );
    expect(mocks.requestHandler.mock.calls).toHaveLength(2);
    for (const [request] of mocks.requestHandler.mock.calls) {
      expect((request as Request).headers.get("cookie")).toBeNull();
    }
  });

  it("replaces React Router's default no-cache policy on .data responses", async () => {
    mocks.requestHandler.mockResolvedValueOnce(
      new Response('[{"_1":2},"routes/docs.$slug"]', {
        headers: {
          "cache-control": "no-cache",
          "content-type": "text/x-script",
          "x-remix-response": "yes",
        },
      }),
    );
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(createEvent("/docs/template-calendar.data"));

    expectDefaultSsrCacheHeaders(response);
  });

  it("serves public SWR on .data even when the request carries a session cookie", async () => {
    mocks.requestHandler.mockResolvedValueOnce(
      new Response('[{"_1":2},"routes/account"]', {
        headers: {
          "cache-control": "no-cache",
          "content-type": "text/x-script",
          "x-remix-response": "yes",
        },
      }),
    );
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(
      createEvent("/account.data", "GET", {
        headers: { cookie: "an_session=active" },
      }),
    );

    expectDefaultSsrCacheHeaders(response);
    expect(response.headers.get("cache-control")).toBe(
      DEFAULT_SSR_CACHE_CONTROL,
    );
    expect(response.headers.get("cdn-cache-control")).toBe(
      DEFAULT_SSR_CDN_CACHE_CONTROL,
    );
    expect(response.headers.get("netlify-cdn-cache-control")).toBe(
      DEFAULT_SSR_NETLIFY_CDN_CACHE_CONTROL,
    );
  });

  it("overrides a route-provided private/no-store on .data with the public SWR policy when authenticated", async () => {
    mocks.requestHandler.mockResolvedValueOnce(
      new Response('[{"_1":2},"routes/private"]', {
        headers: {
          "cache-control": "private, no-store",
          "content-type": "text/x-script",
          "x-remix-response": "yes",
        },
      }),
    );
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(
      createEvent("/private.data", "GET", {
        headers: { cookie: "an_session=active" },
      }),
    );

    expectDefaultSsrCacheHeaders(response);
    expect(response.headers.get("cache-control")).toBe(
      DEFAULT_SSR_CACHE_CONTROL,
    );
  });

  it("does not replace no-cache on non-React Router .data responses", async () => {
    mocks.requestHandler.mockResolvedValueOnce(
      new Response('{"ok":true}', {
        headers: {
          "cache-control": "no-cache",
          "content-type": "application/json",
        },
      }),
    );
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(createEvent("/custom.data"));

    expect(response.headers.get("cache-control")).toBe("no-cache");
    expectNoDefaultCdnCacheHeaders(response);
  });

  it("injects the default social image into SSR HTML without one", async () => {
    mocks.requestHandler.mockResolvedValueOnce(
      new Response(
        "<html><head><title>Calendar</title></head><body>ok</body></html>",
        {
          headers: { "content-type": "text/html; charset=utf-8" },
        },
      ),
    );
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(createEvent("/"));
    const html = await response.text();
    const expectedImageUrl = `http://example.test${AGENT_NATIVE_SOCIAL_IMAGE_PATH}?v=${AGENT_NATIVE_SOCIAL_IMAGE_CACHE_BUSTER}`;

    expect(html).toContain(
      `<meta property="og:image" content="${expectedImageUrl}">`,
    );
    expect(html).toContain(
      `<meta name="twitter:image" content="${expectedImageUrl}">`,
    );
    expect(html).toContain(
      '<meta name="twitter:card" content="summary_large_image">',
    );
  });

  it("does not inject the default social image when a route provides one", async () => {
    mocks.requestHandler.mockResolvedValueOnce(
      new Response(
        '<html><head><meta property="og:image" content="https://example.test/custom.png"></head><body>ok</body></html>',
        {
          headers: { "content-type": "text/html; charset=utf-8" },
        },
      ),
    );
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(createEvent("/book/steve/meeting"));
    const html = await response.text();

    expect(html).toContain("https://example.test/custom.png");
    expect(html).not.toContain(AGENT_NATIVE_SOCIAL_IMAGE_PATH);
    expect(html).toContain(
      '<meta name="twitter:card" content="summary_large_image">',
    );
  });

  it("serves public SWR on SSR HTML even when the request carries a session cookie", async () => {
    mocks.requestHandler.mockResolvedValueOnce(
      new Response("<html><head></head><body>ok</body></html>", {
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
    );
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(
      createEvent("/slides/private", "GET", {
        headers: { cookie: "an_session=1" },
      }),
    );

    expectDefaultSsrCacheHeaders(response);
    expect(response.headers.get("cache-control")).toBe(
      DEFAULT_SSR_CACHE_CONTROL,
    );
    expect(response.headers.get("cdn-cache-control")).toBe(
      DEFAULT_SSR_CDN_CACHE_CONTROL,
    );
    expect(response.headers.get("netlify-cdn-cache-control")).toBe(
      DEFAULT_SSR_NETLIFY_CDN_CACHE_CONTROL,
    );
  });

  it("ignores a request session cookie and renders SSR HTML impersonally", async () => {
    mocks.getSession.mockResolvedValueOnce({ email: "alice@example.com" });
    mocks.requestHandler.mockImplementationOnce(async () => {
      const email = getRequestUserEmail();
      return new Response(
        `<html><head></head><body>${email ?? "anonymous"}</body></html>`,
        {
          headers: { "content-type": "text/html; charset=utf-8" },
        },
      );
    });
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(
      createEvent("/app/private", "GET", {
        headers: { cookie: "an_session=active" },
      }),
    );

    expect(await response.text()).toContain("anonymous");
    expect(mocks.getSession).not.toHaveBeenCalled();
    expectDefaultSsrCacheHeaders(response);
    expect(response.headers.get("cache-control")).toBe(
      DEFAULT_SSR_CACHE_CONTROL,
    );
  });

  it("ignores a request session cookie and renders SSR .data impersonally", async () => {
    mocks.getSession.mockResolvedValueOnce({ email: "alice@example.com" });
    mocks.requestHandler.mockImplementationOnce(async () => {
      const email = getRequestUserEmail();
      return new Response(`[{"email":${JSON.stringify(email ?? null)}}]`, {
        headers: {
          "cache-control": "no-cache",
          "content-type": "text/x-script",
          "x-remix-response": "yes",
        },
      });
    });
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(
      createEvent("/app/private.data", "GET", {
        headers: { cookie: "an_session=active" },
      }),
    );

    expect(await response.text()).toContain('"email":null');
    expect(mocks.getSession).not.toHaveBeenCalled();
    expectDefaultSsrCacheHeaders(response);
    expect(response.headers.get("cache-control")).toBe(
      DEFAULT_SSR_CACHE_CONTROL,
    );
  });

  it("keeps public SSR caching for docs anonymous session cookies", async () => {
    mocks.requestHandler.mockResolvedValueOnce(
      new Response("<html><head></head><body>ok</body></html>", {
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
    );
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(
      createEvent("/docs", "GET", {
        headers: { cookie: "an_docs_session=anonymous-session" },
      }),
    );

    expect(response.headers.get("cache-control")).toBe(
      DEFAULT_SSR_CACHE_CONTROL,
    );
    expect(mocks.getSession).not.toHaveBeenCalled();
  });

  it("keeps public SSR caching for anonymous preference cookies", async () => {
    mocks.requestHandler.mockResolvedValueOnce(
      new Response("<html><head></head><body>ok</body></html>", {
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
    );
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(
      createEvent("/docs", "GET", {
        headers: { cookie: "sidebar:state=collapsed" },
      }),
    );

    expect(response.headers.get("cache-control")).toBe(
      DEFAULT_SSR_CACHE_CONTROL,
    );
    expect(mocks.getSession).not.toHaveBeenCalled();
  });

  it("serves public SWR regardless of which cookies are present", async () => {
    mocks.requestHandler.mockResolvedValueOnce(
      new Response("<html><head></head><body>ok</body></html>", {
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
    );
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(
      createEvent("/docs", "GET", {
        headers: { cookie: "an_docs_session=anon; an_session=1" },
      }),
    );

    expectDefaultSsrCacheHeaders(response);
    expect(response.headers.get("cache-control")).toBe(
      DEFAULT_SSR_CACHE_CONTROL,
    );
    expect(mocks.getSession).not.toHaveBeenCalled();
  });

  it("overwrites explicit SSR cache policies from routes on anonymous requests", async () => {
    mocks.requestHandler.mockResolvedValueOnce(
      new Response("<html><head></head><body>ok</body></html>", {
        headers: {
          "cache-control": "private, no-store",
          "content-type": "text/html; charset=utf-8",
        },
      }),
    );
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(createEvent("/"));

    expect(response.headers.get("cache-control")).toBe(
      DEFAULT_SSR_CACHE_CONTROL,
    );
  });

  it("overrides a route-provided Cache-Control on authenticated HTML with the public SWR policy", async () => {
    mocks.requestHandler.mockResolvedValueOnce(
      new Response("<html><head></head><body>shared</body></html>", {
        headers: {
          "cache-control": "private, no-store",
          "content-type": "text/html; charset=utf-8",
        },
      }),
    );
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(
      createEvent("/share/abc", "GET", {
        headers: { cookie: "an_session=active" },
      }),
    );

    expectDefaultSsrCacheHeaders(response);
    expect(response.headers.get("cache-control")).toBe(
      DEFAULT_SSR_CACHE_CONTROL,
    );
  });

  it("does not resolve auth for anonymous SSR page requests", async () => {
    mocks.requestHandler.mockResolvedValueOnce(
      new Response("<html><head></head><body>ok</body></html>", {
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
    );
    const handler = createH3SSRHandler(() => ({})) as any;

    await handler(createEvent("/"));

    expect(mocks.getSession).not.toHaveBeenCalled();
  });

  it("ignores a request session cookie and renders SSR impersonally", async () => {
    mocks.getSession.mockResolvedValueOnce({ email: "alice@example.com" });
    mocks.requestHandler.mockImplementationOnce(async () => {
      const email = getRequestUserEmail();
      return new Response(
        `<html><head></head><body>${email ?? "anonymous"}</body></html>`,
        { headers: { "content-type": "text/html; charset=utf-8" } },
      );
    });
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(
      createEvent("/", "GET", { headers: { cookie: "an_session=1" } }),
    );

    // SSR never reads the request session: getSession is not called and a loader
    // that reads getRequestUserEmail() sees undefined despite the auth cookie.
    expect(mocks.getSession).not.toHaveBeenCalled();
    expect(await response.text()).toContain("anonymous");
  });

  it("ignores an embed-token credential and renders SSR impersonally", async () => {
    mocks.requestHasEmbedAuthMarker.mockReturnValue(true);
    mocks.getSession.mockResolvedValueOnce({ email: "alice@example.com" });
    mocks.requestHandler.mockImplementationOnce(async () => {
      const email = getRequestUserEmail();
      return new Response(
        `<html><head></head><body>${email ?? "anonymous"}</body></html>`,
        { headers: { "content-type": "text/html; charset=utf-8" } },
      );
    });
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(
      createEvent("/inbox?embedded=1&__an_embed_token=signed"),
    );

    expect(mocks.getSession).not.toHaveBeenCalled();
    expect(await response.text()).toContain("anonymous");
  });

  it("ignores an Authorization header credential and renders SSR impersonally", async () => {
    mocks.getSession.mockResolvedValueOnce({ email: "alice@example.com" });
    mocks.requestHandler.mockImplementationOnce(async () => {
      const email = getRequestUserEmail();
      return new Response(
        `<html><head></head><body>${email ?? "anonymous"}</body></html>`,
        { headers: { "content-type": "text/html; charset=utf-8" } },
      );
    });
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(
      createEvent("/inbox", "GET", {
        headers: { authorization: "Bearer signed-token" },
      }),
    );

    expect(mocks.getSession).not.toHaveBeenCalled();
    expect(await response.text()).toContain("anonymous");
  });

  it("ignores a mobile-session credential and renders SSR impersonally", async () => {
    mocks.getSession.mockResolvedValueOnce({ email: "alice@example.com" });
    mocks.requestHandler.mockImplementationOnce(async () => {
      const email = getRequestUserEmail();
      return new Response(
        `<html><head></head><body>${email ?? "anonymous"}</body></html>`,
        { headers: { "content-type": "text/html; charset=utf-8" } },
      );
    });
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(createEvent("/inbox?_session=mobile-token"));

    expect(mocks.getSession).not.toHaveBeenCalled();
    expect(await response.text()).toContain("anonymous");
  });

  it("does not SSR framework routes under APP_BASE_PATH", async () => {
    process.env.APP_BASE_PATH = "/mail";
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(
      createEvent("/mail/_agent-native/env-status"),
    );

    expect(response.status).toBe(404);
    expect(mocks.requestHandler).not.toHaveBeenCalled();
  });

  it("tells browsers not to keep the answer for a missing file", async () => {
    const handler = createH3SSRHandler(() => ({})) as unknown as (
      event: ReturnType<typeof createEvent>,
    ) => Promise<Response>;

    const response = await handler(createEvent("/assets/removed-1a2b3c.js"));

    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("cdn-cache-control")).toBe("no-store");
    expect(response.headers.get("netlify-cdn-cache-control")).toBe("no-store");
  });

  it("prefixes root-relative links in mounted SSR HTML", async () => {
    process.env.APP_BASE_PATH = "/docs";
    mocks.requestHandler.mockResolvedValueOnce(
      new Response(
        '<a href="/templates/mail">Mail</a><img src="/logo.svg"><form action="/api/search"></form><script src="/docs/app.js"></script>',
        { headers: { "content-type": "text/html; charset=utf-8" } },
      ),
    );
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(createEvent("/docs/"));
    const html = await response.text();

    expect(html).toContain('href="/docs/templates/mail"');
    expect(html).toContain('src="/docs/logo.svg"');
    expect(html).toContain('action="/docs/api/search"');
    expect(html).toContain('src="/docs/app.js"');
  });

  it("strips the mount from React Router's root data URL", async () => {
    process.env.APP_BASE_PATH = "/docs";
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(createEvent("/docs.data"));

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("GET /.data");
  });

  it.each(["/docs.data?_routes=root", "/docs.data#root"])(
    "does not re-prefix mounted root data redirects with %s",
    async (location) => {
      process.env.APP_BASE_PATH = "/docs";
      mocks.requestHandler.mockResolvedValueOnce(
        new Response(null, { status: 302, headers: { location } }),
      );
      const handler = createH3SSRHandler(() => ({})) as any;

      const response = await handler(createEvent("/docs.data"));

      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toBe(location);
      expect(new URL(mocks.requestHandler.mock.calls[0][0].url).pathname).toBe(
        "/.data",
      );
    },
  );

  it("uses APP_BASE_PATH in React Router's mounted hydration context", async () => {
    process.env.APP_BASE_PATH = "/analytics";
    mocks.requestHandler.mockResolvedValueOnce(
      new Response(
        '<html><body><script>window.__reactRouterContext = {"basename":"/","future":{},"ssr":true};</script></body></html>',
        { headers: { "content-type": "text/html; charset=utf-8" } },
      ),
    );
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(createEvent("/analytics"));
    const html = await response.text();

    expect(html).toContain(
      'window.__reactRouterContext = {"basename":"/analytics"',
    );
    expect(html).not.toContain('window.__reactRouterContext = {"basename":"/"');
  });

  it("injects runtime browser Sentry config into SSR HTML", async () => {
    process.env.SENTRY_DSN = "https://public@example/4511270423822336";
    process.env.SENTRY_ENVIRONMENT = "production";
    mocks.requestHandler.mockResolvedValueOnce(
      new Response("<html><head></head><body>ok</body></html>", {
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
    );
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(createEvent("/"));
    const html = await response.text();

    expect(html).toContain("data-agent-native-sentry-config");
    expect(html).toContain("https://public@example/4511270423822336");
    expect(html).toContain('"sentryEnvironment":"production"');
    expect(html).toContain('"deploymentEnvironment":"production"');
  });

  it("injects deployment attribution without browser Sentry", async () => {
    process.env.CONTEXT = "deploy-preview";
    process.env.NETLIFY_CONTEXT = "production";
    process.env.BRANCH = "feature/auth";
    process.env.SENTRY_DSN = "";
    process.env.SENTRY_CLIENT_DSN = "";
    mocks.requestHandler.mockResolvedValueOnce(
      new Response("<html><head></head><body>ok</body></html>", {
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
    );
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(createEvent("/"));
    const html = await response.text();

    expect(html).toContain("data-agent-native-sentry-config");
    expect(html).toContain('"deploymentEnvironment":"preview"');
    expect(html).not.toContain("sentryDsn");
  });

  it("prefixes mounted SSR redirects", async () => {
    process.env.APP_BASE_PATH = "/docs";
    mocks.requestHandler.mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: { location: "/login" },
      }),
    );
    const handler = createH3SSRHandler(() => ({})) as any;

    const response = await handler(createEvent("/docs/private"));

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/docs/login");
  });

  describe(`${SSR_CACHE_ENV_VAR} deployment override`, () => {
    function mockHtmlResponse(extraHeaders: Record<string, string> = {}) {
      mocks.requestHandler.mockResolvedValueOnce(
        new Response("<html><head></head><body>ok</body></html>", {
          headers: {
            "content-type": "text/html; charset=utf-8",
            ...extraHeaders,
          },
        }),
      );
    }

    function mockDataResponse(extraHeaders: Record<string, string> = {}) {
      mocks.requestHandler.mockResolvedValueOnce(
        new Response('[{"_1":2},"routes/docs.$slug"]', {
          headers: {
            "content-type": "text/x-script",
            "x-remix-response": "yes",
            ...extraHeaders,
          },
        }),
      );
    }

    function expectCacheHeaders(
      response: Response,
      expected: string,
      netlifyExpected = expected,
    ) {
      expect(response.headers.get("cache-control")).toBe(expected);
      expect(response.headers.get("cdn-cache-control")).toBe(expected);
      expect(response.headers.get("netlify-cdn-cache-control")).toBe(
        netlifyExpected,
      );
    }

    it("disables SSR caching on HTML when set to off", async () => {
      process.env.AGENT_NATIVE_SSR_CACHE = "off";
      mockHtmlResponse({
        "set-cookie": "viewer=private; Path=/",
        vary: "Cookie, Accept-Encoding, Authorization",
      });
      const handler = createH3SSRHandler(() => ({})) as any;

      const response = await handler(createEvent("/"));

      expectCacheHeaders(response, DISABLED_SSR_CACHE_HEADERS["cache-control"]);
      expect(response.headers.get("set-cookie")).toBeNull();
      expect(response.headers.get("vary")).toBe("Accept-Encoding");
    });

    it("disables SSR caching on .data when set to off", async () => {
      process.env.AGENT_NATIVE_SSR_CACHE = "off";
      mockDataResponse({
        "cache-control": "no-cache",
        "set-cookie": "viewer=private; Path=/",
        vary: "Cookie",
      });
      const handler = createH3SSRHandler(() => ({})) as any;

      const response = await handler(
        createEvent("/docs/template-calendar.data", "GET", {
          headers: { cookie: "an_session=active" },
        }),
      );

      expectCacheHeaders(response, DISABLED_SSR_CACHE_HEADERS["cache-control"]);
      expect(response.headers.get("set-cookie")).toBeNull();
      expect(response.headers.get("vary")).toBeNull();
    });

    it("still renders the anonymous shell when caching is disabled", async () => {
      process.env.AGENT_NATIVE_SSR_CACHE = "off";
      mocks.getSession.mockResolvedValueOnce({ email: "alice@example.com" });
      mocks.requestHandler.mockImplementationOnce(async (request: Request) => {
        const email = getRequestUserEmail();
        return new Response(
          `<html><head></head><body>${email ?? "anonymous"}:${request.headers.get("cookie") ?? "no-cookie"}</body></html>`,
          { headers: { "content-type": "text/html; charset=utf-8" } },
        );
      });
      const handler = createH3SSRHandler(() => ({})) as any;

      const response = await handler(
        createEvent("/app/private", "GET", {
          headers: { cookie: "an_session=active" },
        }),
      );

      expect(await response.text()).toContain("anonymous:no-cookie");
      expect(mocks.getSession).not.toHaveBeenCalled();
    });

    it("applies a shortened freshness window when set to a duration", async () => {
      process.env.AGENT_NATIVE_SSR_CACHE = "30s";
      mockHtmlResponse();
      const handler = createH3SSRHandler(() => ({})) as any;

      const response = await handler(createEvent("/"));

      expectCacheHeaders(
        response,
        "public, max-age=30, stale-while-revalidate=30, stale-if-error=3600",
        "public, durable, s-maxage=30, stale-while-revalidate=30, stale-if-error=3600",
      );
    });

    it("applies the shortened freshness window to .data responses too", async () => {
      process.env.AGENT_NATIVE_SSR_CACHE = "30s";
      mockDataResponse({ "cache-control": "no-cache" });
      const handler = createH3SSRHandler(() => ({})) as any;

      const response = await handler(createEvent("/docs/thing.data"));

      expectCacheHeaders(
        response,
        "public, max-age=30, stale-while-revalidate=30, stale-if-error=3600",
        "public, durable, s-maxage=30, stale-while-revalidate=30, stale-if-error=3600",
      );
    });

    it("shortens the window for a route that names one", async () => {
      mockHtmlResponse({
        [SSR_MAX_AGE_HEADER]: "20",
        "cache-control": "private, no-store",
      });
      const handler = createH3SSRHandler(() => ({})) as any;

      const response = await handler(createEvent("/p/doc-1"));

      expect(response.headers.get("cache-control")).toBe(
        CHUNK_RECOVERY_BROWSER_CACHE_CONTROL,
      );
      expect(response.headers.get("cdn-cache-control")).toBe(
        "public, s-maxage=20, stale-while-revalidate=20",
      );
      expect(response.headers.get("netlify-cdn-cache-control")).toBe(
        "public, durable, s-maxage=20, stale-while-revalidate=20",
      );
      expect(response.headers.get(SSR_MAX_AGE_HEADER)).toBeNull();
    });

    it("shortens the window on .data and 404 responses too", async () => {
      mockDataResponse({ [SSR_MAX_AGE_HEADER]: "20" });
      mocks.requestHandler.mockResolvedValueOnce(
        new Response("<html><body>not found</body></html>", {
          status: 404,
          headers: {
            "content-type": "text/html; charset=utf-8",
            [SSR_MAX_AGE_HEADER]: "20",
          },
        }),
      );
      const handler = createH3SSRHandler(() => ({})) as any;

      for (const path of ["/p/doc-1.data", "/p/gone"]) {
        const response = await handler(createEvent(path));
        expect(response.headers.get("netlify-cdn-cache-control")).toBe(
          "public, durable, s-maxage=20, stale-while-revalidate=20",
        );
        expect(response.headers.get(SSR_MAX_AGE_HEADER)).toBeNull();
      }
    });

    it("stores nothing for a route that names zero seconds", async () => {
      mockHtmlResponse({ [SSR_MAX_AGE_HEADER]: "0" });
      const handler = createH3SSRHandler(() => ({})) as any;

      const response = await handler(createEvent("/p/doc-1"));

      expectCacheHeaders(response, DISABLED_SSR_CACHE_HEADERS["cache-control"]);
    });

    it("never lets a route lengthen the deployment's window", async () => {
      process.env.AGENT_NATIVE_SSR_CACHE = "off";
      mockHtmlResponse({ [SSR_MAX_AGE_HEADER]: "20" });
      const handler = createH3SSRHandler(() => ({})) as any;

      const response = await handler(createEvent("/p/doc-1"));

      expectCacheHeaders(response, DISABLED_SSR_CACHE_HEADERS["cache-control"]);
    });

    it("stores nothing when a route's window doesn't parse", async () => {
      mockHtmlResponse({ [SSR_MAX_AGE_HEADER]: "soon" });
      const handler = createH3SSRHandler(() => ({})) as any;

      const response = await handler(createEvent("/p/doc-1"));

      expectCacheHeaders(response, DISABLED_SSR_CACHE_HEADERS["cache-control"]);
      expect(response.headers.get(SSR_MAX_AGE_HEADER)).toBeNull();
    });

    it("caches a 404 shell so dead links stop re-invoking the function", async () => {
      mocks.requestHandler.mockResolvedValueOnce(
        new Response("<html><body>not found</body></html>", {
          status: 404,
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
      );
      const handler = createH3SSRHandler(() => ({})) as any;

      const response = await handler(createEvent("/docs/does-not-exist"));

      expect(response.status).toBe(404);
      expectDefaultSsrCacheHeaders(response);
    });

    it("never caches a 5xx shell", async () => {
      mocks.requestHandler.mockResolvedValueOnce(
        new Response("<html><body>boom</body></html>", {
          status: 503,
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
      );
      const handler = createH3SSRHandler(() => ({})) as any;

      const response = await handler(createEvent("/docs/boom"));

      expect(response.status).toBe(503);
      expect(response.headers.get("cache-control") ?? "").not.toContain(
        "max-age",
      );
      expect(response.headers.get("netlify-cdn-cache-control")).toBeNull();
    });

    it.each(["1", "true", "on", "yes"])(
      "revalidates workspace documents with %s while retaining the deployment CDN cache",
      async (value) => {
        vi.stubEnv("AGENT_NATIVE_WORKSPACE", value);
        try {
          mockHtmlResponse();
          const handler = createH3SSRHandler(() => ({})) as any;
          const response = await handler(createEvent("/"));
          expect(response.headers.get("cache-control")).toBe(
            CHUNK_RECOVERY_BROWSER_CACHE_CONTROL,
          );
          expect(response.headers.get("cdn-cache-control")).toBe(
            DEFAULT_SSR_CDN_CACHE_CONTROL,
          );
          expect(response.headers.get("netlify-cdn-cache-control")).toBe(
            DEFAULT_SSR_NETLIFY_CDN_CACHE_CONTROL,
          );
        } finally {
          vi.unstubAllEnvs();
        }
      },
    );

    it("keeps workspace no-store responses uncached", async () => {
      vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
      try {
        process.env.AGENT_NATIVE_SSR_CACHE = "off";
        mockHtmlResponse();
        const handler = createH3SSRHandler(() => ({})) as any;
        const response = await handler(createEvent("/"));
        expectCacheHeaders(response, "no-store");
      } finally {
        vi.unstubAllEnvs();
      }
    });

    it("preserves workspace route caps and recovery cache bypass", async () => {
      vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
      try {
        const handler = createH3SSRHandler(() => ({})) as any;
        mockHtmlResponse({ [SSR_MAX_AGE_HEADER]: "20" });
        const capped = await handler(createEvent("/page"));
        expect(capped.headers.get("cache-control")).toBe(
          CHUNK_RECOVERY_BROWSER_CACHE_CONTROL,
        );
        expect(capped.headers.get("cdn-cache-control")).toBe(
          "public, s-maxage=20, stale-while-revalidate=20",
        );
        mockHtmlResponse({ [SSR_MAX_AGE_HEADER]: "0" });
        expectCacheHeaders(await handler(createEvent("/page")), "no-store");
        for (const pathname of [
          `/page${CHUNK_RECOVERY_PATH_SUFFIX}`,
          `/page${CHUNK_RECOVERY_PATH_SUFFIX}.data`,
        ]) {
          mockHtmlResponse();
          const response = await handler(createEvent(pathname));
          expect(response.headers.get("cdn-cache-control")).toBe("no-store");
          expect(response.headers.get("netlify-cdn-cache-control")).toBe(
            "no-store",
          );
        }
        mocks.requestHandler.mockResolvedValueOnce(
          new Response('{"ok":true}', {
            headers: { "content-type": "application/json" },
          }),
        );
        const json = await handler(createEvent("/plain-json"));
        expect(json.headers.get("cache-control")).toBeNull();
      } finally {
        vi.unstubAllEnvs();
      }
    });

    it("keeps the default policy byte-identical when unset", async () => {
      expect(process.env.AGENT_NATIVE_SSR_CACHE).toBeUndefined();
      mockHtmlResponse();
      const handler = createH3SSRHandler(() => ({})) as any;

      const response = await handler(createEvent("/"));

      expectDefaultSsrCacheHeaders(response);
      expectCacheHeaders(
        response,
        "public, max-age=600, stale-while-revalidate=604800, stale-if-error=3600",
        DEFAULT_SSR_NETLIFY_CDN_CACHE_CONTROL,
      );
    });

    it("falls back to the default policy on an unrecognized value", async () => {
      const consoleWarn = vi
        .spyOn(console, "warn")
        .mockImplementation(() => {});
      try {
        process.env.AGENT_NATIVE_SSR_CACHE = "banana";
        mockHtmlResponse();
        const handler = createH3SSRHandler(() => ({})) as any;

        const response = await handler(createEvent("/"));

        expectDefaultSsrCacheHeaders(response);
        expect(response.headers.get("cache-control")).not.toBe(
          DISABLED_SSR_CACHE_HEADERS["cache-control"],
        );
        expect(consoleWarn).toHaveBeenCalled();
      } finally {
        consoleWarn.mockRestore();
      }
    });
  });

  describe("document CSP", () => {
    it("does not emit CSP headers on production HTML responses", async () => {
      const previousNodeEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = "production";
      try {
        mocks.requestHandler.mockResolvedValueOnce(
          new Response("<html><head></head><body>ok</body></html>", {
            headers: { "content-type": "text/html; charset=utf-8" },
          }),
        );
        const handler = createH3SSRHandler(() => ({})) as any;

        const response = await handler(createEvent("/"));

        expect(response.headers.get("content-security-policy")).toBeNull();
        expect(
          response.headers.get("content-security-policy-report-only"),
        ).toBeNull();
      } finally {
        if (previousNodeEnv === undefined) {
          delete process.env.NODE_ENV;
        } else {
          process.env.NODE_ENV = previousNodeEnv;
        }
      }
    });

    it("removes route-provided CSP headers from production HTML responses", async () => {
      const previousNodeEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = "production";
      try {
        mocks.requestHandler.mockResolvedValueOnce(
          new Response("<html><head></head><body>ok</body></html>", {
            headers: {
              "content-type": "text/html; charset=utf-8",
              "content-security-policy": "script-src 'self'",
              "content-security-policy-report-only":
                "script-src https://www.googletagmanager.com",
            },
          }),
        );
        const handler = createH3SSRHandler(() => ({})) as any;

        const response = await handler(createEvent("/"));

        expect(response.headers.get("content-security-policy")).toBeNull();
        expect(
          response.headers.get("content-security-policy-report-only"),
        ).toBeNull();
      } finally {
        if (previousNodeEnv === undefined) {
          delete process.env.NODE_ENV;
        } else {
          process.env.NODE_ENV = previousNodeEnv;
        }
      }
    });

    it("removes route-provided CSP headers from production HEAD HTML responses", async () => {
      const previousNodeEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = "production";
      try {
        mocks.requestHandler.mockResolvedValueOnce(
          new Response("<html><head></head><body>ok</body></html>", {
            headers: {
              "content-type": "text/html; charset=utf-8",
              "content-security-policy": "script-src 'self'",
              "content-security-policy-report-only":
                "script-src https://www.googletagmanager.com",
            },
          }),
        );
        const handler = createH3SSRHandler(() => ({})) as any;

        const response = await handler(createEvent("/", "HEAD"));

        expect(response.body).toBeNull();
        expect(response.headers.get("content-security-policy")).toBeNull();
        expect(
          response.headers.get("content-security-policy-report-only"),
        ).toBeNull();
      } finally {
        if (previousNodeEnv === undefined) {
          delete process.env.NODE_ENV;
        } else {
          process.env.NODE_ENV = previousNodeEnv;
        }
      }
    });

    it("leaves CSP headers on non-HTML responses", async () => {
      const previousNodeEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = "production";
      try {
        mocks.requestHandler.mockResolvedValueOnce(
          new Response('{"ok":true}', {
            headers: {
              "content-type": "application/json",
              "content-security-policy": "default-src 'none'",
              "content-security-policy-report-only": "script-src 'none'",
            },
          }),
        );
        const handler = createH3SSRHandler(() => ({})) as any;

        const response = await handler(createEvent("/graphql"));

        expect(response.headers.get("content-security-policy")).toBe(
          "default-src 'none'",
        );
        expect(
          response.headers.get("content-security-policy-report-only"),
        ).toBe("script-src 'none'");
      } finally {
        if (previousNodeEnv === undefined) {
          delete process.env.NODE_ENV;
        } else {
          process.env.NODE_ENV = previousNodeEnv;
        }
      }
    });
  });

  describe("public HTML CORS for MCP App single-frame transplant", () => {
    const asHandler = (handler: ReturnType<typeof createH3SSRHandler>) =>
      handler as unknown as (
        event: ReturnType<typeof createEvent>,
      ) => Promise<Response>;

    it("sets Access-Control-Allow-Origin: * on 2xx/3xx HTML shells without Vary: Origin", async () => {
      mocks.requestHandler.mockResolvedValueOnce(
        new Response("<html><body>ok</body></html>", {
          status: 200,
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
      );
      const handler = asHandler(createH3SSRHandler(() => ({})));

      const response = await handler(createEvent("/home"));

      expect(response.headers.get("access-control-allow-origin")).toBe("*");
      expect(response.headers.get("vary")).toBeNull();
    });

    it("does not overwrite an existing Access-Control-Allow-Origin header", async () => {
      mocks.requestHandler.mockResolvedValueOnce(
        new Response("<html><body>ok</body></html>", {
          status: 200,
          headers: {
            "content-type": "text/html; charset=utf-8",
            "access-control-allow-origin": "https://example.com",
          },
        }),
      );
      const handler = asHandler(createH3SSRHandler(() => ({})));

      const response = await handler(createEvent("/home"));

      expect(response.headers.get("access-control-allow-origin")).toBe(
        "https://example.com",
      );
    });

    it("does not add Access-Control-Allow-Origin to non-HTML or error responses", async () => {
      mocks.requestHandler.mockResolvedValueOnce(
        new Response('{"ok":true}', {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
      const handler = asHandler(createH3SSRHandler(() => ({})));
      const jsonResponse = await handler(createEvent("/data.json"));
      expect(
        jsonResponse.headers.get("access-control-allow-origin"),
      ).toBeNull();

      mocks.requestHandler.mockResolvedValueOnce(
        new Response("<html><body>not found</body></html>", {
          status: 404,
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
      );
      const notFoundResponse = await handler(createEvent("/missing"));
      expect(
        notFoundResponse.headers.get("access-control-allow-origin"),
      ).toBeNull();
    });
  });
});
