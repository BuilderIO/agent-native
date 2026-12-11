import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetAppConfigForTests } from "../app-config/index.js";

// The desktop magic-link landing is the page a person sees after clicking the
// email link. It lives outside auth.spec.ts so it runs in the mutation sandbox.

vi.mock("../db/ddl-guard.js", () => ({
  ensureColumnExists: vi.fn().mockResolvedValue(undefined),
  ensureIndexExists: vi.fn().mockResolvedValue(undefined),
  ensureIndexExistsConcurrently: vi.fn().mockResolvedValue(undefined),
  ensureTableExists: vi.fn().mockResolvedValue(undefined),
}));

const AUTH_PUBLIC_PATHS_REGISTRY_KEY = Symbol.for(
  "@agent-native/core/auth.publicPaths",
);
const DESKTOP_CALLBACK_PATH = "/_agent-native/auth/magic-link/desktop-callback";

function clearAuthPublicPathRegistry(): void {
  const globalState = globalThis as unknown as {
    [key: symbol]: unknown;
  };
  delete globalState[AUTH_PUBLIC_PATHS_REGISTRY_KEY];
}

function jsonResponse(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function createMockApp(): any {
  return { use: vi.fn() };
}

function createMockEvent(opts?: {
  query?: Record<string, string>;
  headers?: Record<string, string>;
  path?: string;
}): any {
  const query = opts?.query || {};
  const headers = opts?.headers || {};
  const qs = new URLSearchParams(query).toString();
  const pathname = opts?.path || "/";
  const url = qs ? `${pathname}?${qs}` : pathname;
  const requestHeaders = new Headers({ host: "localhost", ...headers });
  return {
    req: {
      method: "GET",
      url: `http://localhost${url}`,
      headers: requestHeaders,
    },
    url: new URL(`http://localhost${url}`),
    res: { headers: new Headers(), status: 200 },
    node: {
      req: { headers: { host: "localhost", ...headers }, url, method: "GET" },
      res: { setHeader: vi.fn(), getHeader: vi.fn(), appendHeader: vi.fn() },
    },
    headers: requestHeaders,
    context: {},
    path: url,
    _cookies: {},
  };
}

function createPostEvent(path: string, request: Request): any {
  const requestHeaders = Object.fromEntries(request.headers.entries());
  const event = createMockEvent({ path, headers: requestHeaders });
  event.req = request;
  event.headers = request.headers;
  event.node.req.method = "POST";
  event.node.req.headers = requestHeaders;
  return event;
}

function createJsonPostEvent(path: string, body: unknown): any {
  return createPostEvent(
    path,
    new Request(`http://localhost${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
}

function createFormPostEvent(path: string, body: Record<string, string>): any {
  return createPostEvent(
    path,
    new Request(`http://localhost${path}`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(body),
    }),
  );
}

const showBuilderDisclosure = vi.hoisted(() => ({ value: false }));
vi.mock("./builder-signup-experiment.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./builder-signup-experiment.js")>()),
  prepareMagicLinkLandingBuilderSignup: vi.fn(
    async () => showBuilderDisclosure.value,
  ),
}));

describe("desktop magic-link landing page", () => {
  let originalEnv: NodeJS.ProcessEnv;

  beforeEach(() => {
    originalEnv = { ...process.env };
    clearAuthPublicPathRegistry();
  });

  afterEach(() => {
    clearAuthPublicPathRegistry();
    resetAppConfigForTests();
    process.env = originalEnv;
    showBuilderDisclosure.value = false;
    vi.doUnmock("./better-auth-instance.js");
    vi.doUnmock("../db/client.js");
    vi.doUnmock("../org/context.js");
    vi.resetModules();
  });

  async function landingPage(acceptLanguage?: string) {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("RESEND_API_KEY", "resend-example-key");
    const getSession = vi.fn(async () => null);
    vi.doMock("./better-auth-instance.js", () => ({
      getBetterAuth: vi.fn(async () => ({
        handler: vi.fn(),
        api: {
          getSession,
          signInEmail: vi.fn(),
          signInMagicLink: vi.fn(async () => ({ status: true })),
          signUpEmail: vi.fn(),
          signOut: vi.fn(),
        },
      })),
      getBetterAuthSync: vi.fn(() => ({ api: { getSession } })),
    }));
    vi.doMock("../db/client.js", () => ({
      getEnclosingTransactionDbExec: () => undefined,
      getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
      getRefusedLocalDatabaseSource: () => null,
      isLocalDatabase: () => true,
      retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
    }));
    vi.doMock("../org/context.js", () => ({
      resolveOrgIdForEmailViaEvent: vi.fn(async () => null),
    }));
    const { autoMountAuth } = await import("./auth.js");
    const app = createMockApp();
    await autoMountAuth(app);
    const handlerFor = (path: string) =>
      app.use.mock.calls.find((call: any[]) => call[0] === path)?.[1];
    const flow = await handlerFor("/_agent-native/auth/magic-link")(
      createJsonPostEvent("/_agent-native/auth/magic-link", {
        email: "person@example.com",
        callbackURL: DESKTOP_CALLBACK_PATH,
      }),
    );
    const response: Response = await handlerFor(
      "/_agent-native/auth/magic-link/desktop-landing",
    )(
      createMockEvent({
        path: "/_agent-native/auth/magic-link/desktop-landing",
        query: {
          token: "link-token",
          callbackURL:
            `${DESKTOP_CALLBACK_PATH}?flow_id=${flow.flowId}` +
            `&verifier=${flow.verifier}`,
        },
        ...(acceptLanguage
          ? { headers: { "accept-language": acceptLanguage } }
          : {}),
      }),
    );
    return { response, html: await response.text() };
  }

  it("renders the styled, localized confirmation page instead of raw HTML", async () => {
    const { response, html } = await landingPage();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-security-policy")).toContain(
      "style-src 'nonce-",
    );
    expect(html).toMatch(/<style nonce="[^"]+">/);
    expect(html).toContain('<main class="auth-card">');
    expect(html).toContain("<h1>Confirm this email link</h1>");
    expect(html).toContain(
      "Some email security checks open links automatically.",
    );
    expect(html).toContain('<button type="submit">Continue</button>');
    expect(html).toContain('name="token" value="link-token"');
    expect(html).not.toContain('class="legal-note"');

    const { html: spanish } = await landingPage("es");
    expect(spanish).toContain('<html lang="es-ES" dir="ltr">');
    expect(spanish).toContain("Confirma este enlace de correo");
  });

  it("shows the Builder sign-up terms when the link creates a Builder account", async () => {
    showBuilderDisclosure.value = true;
    const { html } = await landingPage();
    expect(html).toContain('class="legal-note"');
    expect(html).toContain("You also create a Builder.io account");
    expect(html).toContain("Privacy Policy");
  });
});
