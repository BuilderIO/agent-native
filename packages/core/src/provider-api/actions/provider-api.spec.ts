import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { actionCallIsRetrySafe } from "../../action-call-classification.js";
import {
  CredentialUseLedger,
  runWithCredentialUseLedger,
} from "../../credentials/use-ledger.js";
import {
  buildProviderApiAuditSummary,
  sanitizeProviderApiAuditPath,
} from "./provider-api-audit.js";
import {
  createProviderApiActions,
  createProviderApiCatalogAction,
  createProviderApiCatalogSchema,
  createProviderApiDocsAction,
  createProviderApiDocsSchema,
  createProviderApiRequestAction,
  createProviderApiRequestSchema,
} from "./provider-api.js";

// provider-api-request is privileged: it runs only for a signed-in caller.
beforeEach(() => {
  vi.stubEnv("AGENT_USER_EMAIL", "owner@example.com");
});

describe("provider API action factories", () => {
  it.each(["PROPFIND", "REPORT"])(
    "accepts %s at the action boundary while retaining conservative classification",
    (method) => {
      const request = { provider: "dav-test", method, path: "/" };
      expect(createProviderApiRequestSchema().safeParse(request).success).toBe(
        true,
      );
      const action = createProviderApiRequestAction({
        executeRequest: vi.fn(),
      });
      const effect = action.planMode?.effect;
      if (typeof effect !== "function") throw new Error("Missing classifier");
      expect(effect(request)).toBe("write");
      expect(actionCallIsRetrySafe(action, request)).toBe(false);
      expect(
        createProviderApiRequestSchema().safeParse({
          ...request,
          method: "CONNECT",
        }).success,
      ).toBe(false);
    },
  );
  it.each([
    { method: "PATCH", path: "/crm/v3/objects/deals/1" },
    { method: "POST", path: "/crm/v3/objects/contacts" },
    { method: "DELETE", path: "/crm/v3/objects/contacts/1" },
  ])(
    "refuses a HubSpot write through the agent request tool: %j",
    async ({ method, path }) => {
      const executeRequest = vi.fn();
      const action = createProviderApiRequestAction({ executeRequest });

      await expect(
        action.run({ provider: "hubspot", method, path }),
      ).rejects.toMatchObject({
        errorCode: "provider_writes_not_allowed",
        statusCode: 403,
      });
      expect(executeRequest).not.toHaveBeenCalled();
    },
  );

  it.each([
    { provider: "hubspot", method: "GET", path: "/crm/v3/objects/deals/1" },
    {
      provider: "hubspot",
      method: "POST",
      path: "/crm/v3/objects/deals/search",
    },
    { provider: "github", method: "PATCH", path: "/repos/o/r/issues/1" },
  ])(
    "still runs HubSpot reads and other providers' writes: %j",
    async (request) => {
      const response = { ok: true, status: 200, json: { ok: true } };
      const executeRequest = vi.fn(async () => response);
      const action = createProviderApiRequestAction({ executeRequest });

      await expect(action.run(request)).resolves.toBe(response);
      expect(executeRequest).toHaveBeenCalledOnce();
    },
  );

  it.each([
    { status: 200, saved: false, code: "provider_api_rejected" },
    { status: 429, saved: false, code: "http_429" },
    { status: 503, saved: false, code: "http_503" },
    { status: 200, saved: true, code: "provider_api_rejected" },
  ])(
    "rejects a failed provider outcome: %j",
    async ({ status, saved, code }) => {
      const response = {
        ok: false,
        status,
        statusText: "invalid_auth",
        json: { ok: false, error: "invalid_auth" },
      };
      const action = createProviderApiRequestAction({
        executeRequest: vi.fn(async () => (saved ? response : { response })),
      });
      await expect(
        action.run({
          provider: "slack",
          path: "/chat.postMessage",
          method: "POST",
        }),
      ).rejects.toMatchObject({
        errorCode: code,
        statusCode: status >= 400 ? status : 400,
        message: expect.stringContaining("invalid_auth"),
      });
    },
  );

  it.each([false, true])(
    "preserves a successful provider result (saved: %s)",
    async (saved) => {
      const response = {
        ok: true,
        status: 200,
        json: { ok: true, ts: "123.456" },
      };
      const result = saved ? response : { response };
      const action = createProviderApiRequestAction({
        executeRequest: vi.fn(async () => result),
      });
      await expect(
        action.run({
          provider: "slack",
          path: "/chat.postMessage",
          method: "POST",
        }),
      ).resolves.toBe(result);
    },
  );

  it("rejects a failed docs fetch instead of allowing a no-op to hide it", async () => {
    const action = createProviderApiDocsAction({
      fetchDocs: vi.fn(async () => ({
        response: { ok: false, status: 503, text: "Unavailable" },
      })),
    });
    await expect(
      action.run({ provider: "slack", url: "https://docs.example.test" }),
    ).rejects.toMatchObject({ errorCode: "http_503" });
  });

  it("defaults request providers to open strings and preserves passed provider schemas", () => {
    const defaultSchema = createProviderApiRequestSchema();
    expect(
      defaultSchema.safeParse({ provider: "custom-crm", path: "/v1" }).success,
    ).toBe(true);

    const restrictedSchema = createProviderApiRequestSchema(
      z.enum(["github", "slack"]),
    );
    expect(
      restrictedSchema.safeParse({ provider: "github", path: "/v1" }).success,
    ).toBe(true);
    expect(
      restrictedSchema.safeParse({ provider: "custom-crm", path: "/v1" })
        .success,
    ).toBe(false);
  });

  it("delegates request, catalog, and docs actions to an injected runtime", async () => {
    const runtime = {
      executeRequest: vi.fn(async (args) => ({ args })),
      listCatalog: vi.fn(async (provider?: string) => [
        { id: provider ?? "all" },
      ]),
      fetchDocs: vi.fn(async (args) => ({ args })),
    };
    const actions = createProviderApiActions(runtime);

    await expect(
      actions.request.run({ provider: "github", path: "/repos" }),
    ).resolves.toMatchObject({ args: { provider: "github", path: "/repos" } });
    await expect(actions.catalog.run({ provider: "github" })).resolves.toEqual({
      providers: [{ id: "github" }],
      guidance: expect.any(String),
    });
    await expect(actions.docs.run({ provider: "github" })).resolves.toEqual({
      args: { provider: "github" },
    });
    expect(actions.register).toBeUndefined();
  });

  it("classifies only non-persisting GET and HEAD requests as Plan-mode reads", () => {
    const action = createProviderApiRequestAction({
      executeRequest: vi.fn(),
    });
    const effect = action.planMode?.effect;
    expect(typeof effect).toBe("function");
    if (typeof effect !== "function") throw new Error("Missing classifier");

    expect(effect({ provider: "github", path: "/repos" })).toBe("read");
    expect(effect({ provider: "github", path: "/repos", method: "HEAD" })).toBe(
      "read",
    );
    expect(effect({ provider: "github", path: "/repos", method: "POST" })).toBe(
      "write",
    );
    expect(
      effect({
        provider: "github",
        path: "/repos",
        method: "GET",
        stageAs: "repos",
      }),
    ).toBe("write");
    expect(
      effect({
        provider: "github",
        path: "/repos",
        method: "GET",
        saveToFile: "repos.json",
      }),
    ).toBe("write");
    expect(action.planMode?.allowedValues).toEqual({
      method: ["GET", "HEAD"],
    });
    expect(action.planMode?.omittedProperties).toEqual([
      "stageAs",
      "saveToFile",
    ]);
  });

  it("keeps custom provider registration opt-in", () => {
    const runtime = {
      executeRequest: vi.fn(),
      listCatalog: vi.fn(),
      fetchDocs: vi.fn(),
    };
    const actions = createProviderApiActions(runtime, {
      customProviderRegistration: true,
      registration: {
        getContext: () => ({ userEmail: "ada@example.com", orgId: null }),
      },
    });
    expect(actions.register).toBeDefined();
    expect(actions.register?.http).toBe(false);
  });

  it("retains caller-provided schemas and action metadata", () => {
    const requestSchema = createProviderApiRequestSchema(z.enum(["github"]));
    const request = createProviderApiRequestAction(
      { executeRequest: vi.fn() },
      {
        schema: requestSchema,
        description: "app request",
        http: { method: "POST" },
        toolCallable: false,
        needsApproval: ({ provider }) => provider === "github",
      },
    );
    const catalog = createProviderApiCatalogAction(
      { listCatalog: vi.fn() },
      { schema: createProviderApiCatalogSchema(z.enum(["github"])) },
    );
    const docs = createProviderApiDocsAction(
      { fetchDocs: vi.fn() },
      { schema: createProviderApiDocsSchema(z.enum(["github"])) },
    );

    expect(request.tool.description).toBe("app request");
    expect(request.http).toEqual({ method: "POST" });
    expect(request.toolCallable).toBe(false);
    expect(request.needsApproval).toBeTypeOf("function");
    expect(request.audit?.recordInputs).toBe(false);
    expect(catalog.readOnly).toBe(true);
    expect(docs.readOnly).toBe(true);
  });

  it("types approval predicates from the caller's request schema output", () => {
    const requestSchema = z.object({
      provider: z.literal("figma"),
      method: z.enum(["GET", "POST"]).default("GET"),
      path: z.string().min(1),
      approvalScope: z.literal("design"),
    });
    const requiresDesignApproval = (args: z.output<typeof requestSchema>) =>
      args.approvalScope === "design" && args.method === "POST";
    const request = createProviderApiRequestAction(
      { executeRequest: vi.fn() },
      { schema: requestSchema, needsApproval: requiresDesignApproval },
    );

    expect(typeof request.needsApproval).toBe("function");
    if (typeof request.needsApproval === "function") {
      expect(
        request.needsApproval({
          provider: "figma",
          method: "POST",
          path: "/v1/files/example",
          approvalScope: "design",
        }),
      ).toBe(true);
    }
  });

  it("requires an app id and owner when staging is requested", async () => {
    const action = createProviderApiRequestAction({ executeRequest: vi.fn() });
    await expect(
      action.run({ provider: "github", path: "/repos", stageAs: "repos" }),
    ).rejects.toThrow("requires appId");

    const scoped = createProviderApiRequestAction(
      { executeRequest: vi.fn() },
      { appId: "analytics", getOwnerEmail: () => null },
    );
    await expect(
      scoped.run({ provider: "github", path: "/repos", stageAs: "repos" }),
    ).rejects.toThrow("No authenticated context");
  });
});

describe("provider API requests in a run shared with the org", () => {
  it.each([
    { provider: "stripe", method: "POST", path: "/customers" },
    { provider: "github", method: "DELETE", path: "/repos/o/r" },
    { provider: "github", path: "/repos", stageAs: "repos" },
    { provider: "github", path: "/repos", saveToFile: "repos.json" },
  ])(
    "refuses a request that writes, stages or saves before sending it: %j",
    async (request) => {
      const executeRequest = vi.fn();
      const action = createProviderApiRequestAction(
        { executeRequest },
        { appId: "analytics", getOwnerEmail: () => "viewer@example.com" },
      );
      const ledger = new CredentialUseLedger({ readsOnly: true });

      await expect(
        runWithCredentialUseLedger(ledger, () => action.run(request)),
      ).rejects.toMatchObject({
        errorCode: "provider_effect_in_shared_run",
        statusCode: 403,
      });
      expect(executeRequest).not.toHaveBeenCalled();
      expect(ledger.uses).toEqual([
        { kind: "provider-effect", provider: request.provider },
      ]);
    },
  );

  it.each([
    { provider: "posthog", method: "GET", path: "/api/projects/1/insights/" },
    { provider: "posthog", method: "POST", path: "/api/projects/1/query/" },
  ])("sends reads, including a listed read-only query: %j", async (request) => {
    const response = { ok: true, status: 200, json: { ok: true } };
    const executeRequest = vi.fn(async () => response);
    const action = createProviderApiRequestAction({ executeRequest });
    const ledger = new CredentialUseLedger({ readsOnly: true });

    await expect(
      runWithCredentialUseLedger(ledger, () => action.run(request)),
    ).resolves.toBe(response);
    expect(executeRequest).toHaveBeenCalledOnce();
    expect(ledger.uses).toEqual([]);
  });

  it("still sends writes outside a shared run", async () => {
    const response = { ok: true, status: 200, json: { ok: true } };
    const executeRequest = vi.fn(async () => response);
    const action = createProviderApiRequestAction({ executeRequest });
    const request = { provider: "stripe", method: "POST", path: "/customers" };

    await expect(
      runWithCredentialUseLedger(new CredentialUseLedger(), () =>
        action.run(request),
      ),
    ).resolves.toBe(response);
    await expect(action.run(request)).resolves.toBe(response);
    expect(executeRequest).toHaveBeenCalledTimes(2);
  });
});

describe("provider API request retry safety", () => {
  const action = createProviderApiRequestAction({ executeRequest: vi.fn() });
  const retrySafe = (args: Record<string, unknown>) =>
    actionCallIsRetrySafe(action, {
      provider: "github",
      path: "/repos",
      ...args,
    });

  it("allows provider reads and re-staging under the same name", () => {
    expect(retrySafe({})).toBe(true);
    expect(retrySafe({ method: "head" })).toBe(true);
    expect(retrySafe({ stageAs: "repos" })).toBe(true);
  });

  it("forwards allowPersistentApproval so a per-request gate is not overridden", () => {
    const gated = createProviderApiRequestAction(
      { executeRequest: vi.fn() },
      { allowPersistentApproval: false },
    );
    expect(gated.allowPersistentApproval).toBe(false);
    expect(action.allowPersistentApproval).toBeUndefined();
  });

  it("refuses writes and workspace file saves, which a replay could overwrite", () => {
    expect(retrySafe({ method: "POST" })).toBe(false);
    expect(retrySafe({ saveToFile: "github/repos.json" })).toBe(false);
  });
});

describe("provider API audit summaries", () => {
  it("redacts query values and credential-like path segments", () => {
    expect(
      sanitizeProviderApiAuditPath(
        "https://api.example.test/hooks/token/0123456789abcdef0123456789abcdef?api_key=secret#fragment",
      ),
    ).toBe(
      "https://api.example.test/hooks/token/[redacted]?api_key=[redacted]",
    );
  });

  it("keeps explicit query objects out of the bounded summary", () => {
    const summary = buildProviderApiAuditSummary({
      method: "get",
      provider: "example",
      path: "/records?cursor=customer-secret",
    });
    expect(summary).toBe("GET example /records?cursor=[redacted]");
    expect(summary.length).toBeLessThanOrEqual(200);
  });
});
