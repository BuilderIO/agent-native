import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  detectEngineFromEnv: vi.fn(() => null),
  detectEngineFromUserSecrets: vi.fn(async () => null),
  execute: vi.fn(),
  getSetting: vi.fn(async () => null),
  getUsageSummary: vi.fn(),
  listWorkspaceApps: vi.fn(),
  currentOrgId: vi.fn((): string | null => null),
  currentOwnerEmail: vi.fn(() => "owner@example.test"),
  delegatedOrgMember: false,
  isOrgMember: vi.fn(async (_orgId: string, email: string) =>
    email.toLowerCase().endsWith("@example.test"),
  ),
  registerBuiltinEngines: vi.fn(),
  dispatchConfig: {
    adminEmails: [] as string[],
    workspaceOwnerEmails: [] as string[],
    defaultOwnerEmail: undefined as string | undefined,
  },
}));

vi.mock("@agent-native/core/agent/engine", () => ({
  detectEngineFromEnv: (...args: any[]) => mocks.detectEngineFromEnv(...args),
  detectEngineFromUserSecrets: (...args: any[]) =>
    mocks.detectEngineFromUserSecrets(...args),
  getAgentEngineEntry: vi.fn(() => null),
  isAgentEngineSettingConfigured: vi.fn(() => false),
  isStoredEngineUsable: vi.fn(() => false),
  readDefaultAgentEngineSetting: (...args: any[]) => mocks.getSetting(...args),
  registerBuiltinEngines: () => mocks.registerBuiltinEngines(),
}));

vi.mock("@agent-native/core/db", () => ({
  getDbExec: () => ({
    execute: (...args: any[]) => mocks.execute(...args),
  }),
}));

vi.mock("@agent-native/core/settings", () => ({
  getSetting: (...args: any[]) => mocks.getSetting(...args),
}));

vi.mock("@agent-native/core/org", () => ({
  isOrgMember: (orgId: string, email: string) =>
    mocks.isOrgMember(orgId, email),
}));

vi.mock("@agent-native/core/server", () => ({
  getAppConfig: () => ({ dispatch: mocks.dispatchConfig }),
  getRequestContext: () =>
    mocks.delegatedOrgMember
      ? {
          a2aIdentityAssurance: "org-member",
          userEmail: mocks.currentOwnerEmail(),
          orgId: mocks.currentOrgId(),
        }
      : undefined,
  readOrgMemberRole: async (orgId: string, email: string) => {
    const result = await mocks.execute({
      sql: "SELECT role FROM org_members",
      args: [orgId, email.toLowerCase()],
    });
    const role = result.rows[0]?.role;
    if (mocks.delegatedOrgMember && (role === "owner" || role === "admin")) {
      return "member";
    }
    return typeof role === "string" ? role : null;
  },
}));

vi.mock("@agent-native/core/usage", () => ({
  builderCreditsFromCostCents: (cents: number) => cents / 4,
  deploymentUsageBilling: (billing: unknown) => billing,
  getUsageSummary: (...args: any[]) => mocks.getUsageSummary(...args),
  usageBillingForEngine: (engineName?: string | null) =>
    engineName === "builder"
      ? {
          unit: "builder-credits",
          label: "Builder.io credit spend",
          shortLabel: "Credits",
          source: "builder-agent-credits",
        }
      : {
          unit: "usd",
          label: "Estimated spend",
          shortLabel: "Cost",
          source: "estimated-provider-cost",
        },
  MIXED_USAGE_BILLING: {
    unit: "mixed",
    label: "Builder credits and provider cost",
    shortLabel: "Mixed",
    source: "mixed-provider-usage",
  },
  UNKNOWN_USAGE_BILLING: {
    unit: "unknown",
    label: "Unknown billing unit",
    shortLabel: "Unknown",
    source: "unknown",
  },
  isSelfScopedUsageRead: (ownerEmails: string[], viewerEmail: string) => {
    const viewer = viewerEmail.trim().toLowerCase();
    if (!viewer || ownerEmails.length !== 1) return false;
    return ownerEmails[0]!.trim().toLowerCase() === viewer;
  },
  usageOrgScope: (options: {
    orgId: string | null | undefined;
    selfScoped: boolean;
  }) => {
    const trimmed = options.orgId?.trim();
    if (!trimmed) return { where: "", args: [] };
    return options.selfScoped
      ? { where: "(org_id = ? OR org_id IS NULL)", args: [trimmed] }
      : { where: "org_id = ?", args: [trimmed] };
  },
}));

vi.mock("./app-creation-store.js", () => ({
  listWorkspaceApps: (...args: any[]) => mocks.listWorkspaceApps(...args),
}));

vi.mock("./dispatch-store.js", () => ({
  currentOrgId: () => mocks.currentOrgId(),
  currentOwnerEmail: () => mocks.currentOwnerEmail(),
}));

const { listDispatchUsageMetrics } = await import("./usage-metrics-store.js");

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
  mocks.currentOrgId.mockReturnValue(null);
  mocks.currentOwnerEmail.mockReturnValue("owner@example.test");
  mocks.delegatedOrgMember = false;
  mocks.dispatchConfig.adminEmails = [];
  mocks.dispatchConfig.workspaceOwnerEmails = [];
  mocks.dispatchConfig.defaultOwnerEmail = undefined;
});

describe("listDispatchUsageMetrics", () => {
  it("rejects non-admin organization members with a typed 403", async () => {
    mocks.currentOrgId.mockReturnValue("org-a");
    mocks.currentOwnerEmail.mockReturnValue("member@example.test");
    mocks.execute.mockResolvedValue({ rows: [{ role: "member" }] });

    await expect(
      listDispatchUsageMetrics({ sinceDays: 30 }),
    ).rejects.toMatchObject({
      name: "ForbiddenError",
      statusCode: 403,
      message:
        "Only organization owners and admins can view workspace usage metrics.",
    });
    expect(mocks.getUsageSummary).not.toHaveBeenCalled();
    expect(mocks.listWorkspaceApps).not.toHaveBeenCalled();
  });

  it.each(["customer@customer.example", "other@example.test"])(
    "gives a non-admin the same lookup error whether or not %s is a member",
    async (userEmail) => {
      mocks.currentOrgId.mockReturnValue("org-a");
      mocks.currentOwnerEmail.mockReturnValue("member@example.test");
      mocks.execute.mockResolvedValue({ rows: [{ role: "member" }] });

      const error = await listDispatchUsageMetrics({
        sinceDays: 7,
        scope: "workspace",
        userEmail,
      }).catch((caught: unknown) => caught);

      expect(error).toMatchObject({
        errorCode: "usage_user_lookup_forbidden",
        statusCode: 403,
      });
      expect((error as Error).message).toContain(
        "own customer or billing actions",
      );
      expect(mocks.isOrgMember).not.toHaveBeenCalled();
      expect(mocks.getUsageSummary).not.toHaveBeenCalled();
    },
  );

  it("treats a delegated owner as a member for another person's usage instead of reporting them outside the org", async () => {
    mocks.currentOrgId.mockReturnValue("org-a");
    mocks.currentOwnerEmail.mockReturnValue("owner@example.test");
    mocks.delegatedOrgMember = true;
    mocks.execute.mockResolvedValue({ rows: [{ role: "owner" }] });

    const error = await listDispatchUsageMetrics({
      sinceDays: 7,
      scope: "workspace",
      userEmail: "member@example.test",
    }).catch((caught: unknown) => caught);

    expect(error).toMatchObject({
      errorCode: "usage_user_lookup_forbidden",
      statusCode: 403,
    });
    expect(mocks.isOrgMember).not.toHaveBeenCalled();
  });

  it("does not let a delegated org member read workspace usage as an owner", async () => {
    mocks.currentOrgId.mockReturnValue("org-a");
    mocks.currentOwnerEmail.mockReturnValue("member@example.test");
    mocks.delegatedOrgMember = true;
    mocks.execute.mockResolvedValue({ rows: [{ role: "owner" }] });

    await expect(
      listDispatchUsageMetrics({ scope: "workspace" }),
    ).rejects.toMatchObject({
      name: "ForbiddenError",
      statusCode: 403,
      message:
        "Only organization owners and admins can view workspace usage metrics.",
    });
    expect(
      mocks.execute.mock.calls.some(([query]) =>
        String((query as { sql?: string }).sql).includes(
          "SELECT email, role, joined_at",
        ),
      ),
    ).toBe(false);
    expect(mocks.getUsageSummary).not.toHaveBeenCalled();
  });

  it("does not let an environment admin assertion read workspace usage as an org member", async () => {
    mocks.currentOrgId.mockReturnValue("org-a");
    mocks.currentOwnerEmail.mockReturnValue("platform-admin@example.test");
    mocks.delegatedOrgMember = true;
    mocks.dispatchConfig.adminEmails = ["platform-admin@example.test"];
    mocks.execute.mockResolvedValue({ rows: [{ role: "owner" }] });

    await expect(
      listDispatchUsageMetrics({ scope: "workspace" }),
    ).rejects.toMatchObject({
      name: "ForbiddenError",
      statusCode: 403,
      message:
        "Only organization owners and admins can view workspace usage metrics.",
    });
    expect(mocks.getUsageSummary).not.toHaveBeenCalled();
    expect(mocks.listWorkspaceApps).not.toHaveBeenCalled();
  });

  it("allows a configured deployment admin to view workspace metrics", async () => {
    mocks.currentOrgId.mockReturnValue("org-a");
    mocks.currentOwnerEmail.mockReturnValue("owner@example.test");
    mocks.dispatchConfig.workspaceOwnerEmails = ["Owner@Example.Test"];
    mocks.execute.mockResolvedValue({ rows: [{ role: "member" }] });
    mocks.getUsageSummary.mockResolvedValue(null);
    mocks.listWorkspaceApps.mockResolvedValue([]);

    const metrics = await listDispatchUsageMetrics({ sinceDays: 30 });

    expect(metrics.access.viewerEmail).toBe("owner@example.test");
    expect(metrics.access.role).toBe("member");
  });

  it("keeps legacy usage billing unknown without engine metadata", async () => {
    mocks.getUsageSummary.mockResolvedValue(null);
    mocks.listWorkspaceApps.mockResolvedValue([]);
    mocks.execute.mockImplementation(async ({ sql }: { sql: string }) =>
      sql.includes("unknown_calls")
        ? { rows: [{ calls: 1, cost_x100: 1_000, unknown_calls: 1 }] }
        : { rows: [] },
    );

    const metrics = await listDispatchUsageMetrics({
      sinceDays: 30,
      scope: "me",
    });

    expect(metrics.billing.unit).toBe("unknown");
    expect(mocks.getSetting).not.toHaveBeenCalled();
  });

  it("keeps known provider and Builder usage classified as mixed", async () => {
    mocks.getUsageSummary.mockResolvedValue(null);
    mocks.listWorkspaceApps.mockResolvedValue([]);
    mocks.execute.mockImplementation(async ({ sql }: { sql: string }) =>
      sql.includes("unknown_calls")
        ? {
            rows: [
              {
                calls: 2,
                cost_x100: 2_000,
                builder_calls: 1,
                provider_calls: 1,
                unknown_calls: 0,
              },
            ],
          }
        : { rows: [] },
    );

    const metrics = await listDispatchUsageMetrics({
      sinceDays: 30,
      scope: "me",
    });

    expect(metrics.billing.unit).toBe("mixed");
    expect(mocks.getSetting).not.toHaveBeenCalled();
  });

  it("returns empty metrics when usage storage bootstrap and reads fail", async () => {
    mocks.getUsageSummary.mockRejectedValue(
      new Error("could not serialize access due to concurrent update"),
    );
    mocks.execute.mockRejectedValue(
      new Error('relation "token_usage" does not exist'),
    );
    mocks.listWorkspaceApps.mockResolvedValue([
      {
        id: "dispatch",
        name: "Dispatch",
        path: "/dispatch",
        status: "ready",
        isDispatch: true,
      },
    ]);

    const metrics = await listDispatchUsageMetrics({ sinceDays: 30 });

    expect(mocks.getUsageSummary).toHaveBeenCalledWith({
      ownerEmail: "__dispatch_metrics_init__",
      sinceMs: expect.any(Number),
    });
    expect(metrics.access).toEqual({
      viewerEmail: "owner@example.test",
      orgId: null,
      role: null,
      scope: "solo",
      totalUsers: 1,
    });
    expect(metrics.totals).toEqual({
      costCents: 0,
      calls: 0,
      chatCalls: 0,
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      activeUsers: 0,
      chatThreads: 0,
      chatMessages: 0,
      workspaceApps: 0,
    });
    expect(metrics.byUser).toEqual([]);
    expect(metrics.recent).toEqual([]);
    expect(metrics.daily).toEqual([]);
    expect(metrics.dailyAvailable).toBe(false);
    expect(metrics.appAccess).toHaveLength(1);
  });

  it("allows personal scope and hydrates a linked thread prompt", async () => {
    mocks.currentOrgId.mockReturnValue("org-a");
    mocks.currentOwnerEmail.mockReturnValue("owner@example.test");
    mocks.getUsageSummary.mockResolvedValue(null);
    mocks.listWorkspaceApps.mockResolvedValue([]);
    mocks.execute.mockImplementation(async ({ sql }: { sql: string }) => {
      if (sql.includes("SELECT id, created_at")) {
        return {
          rows: [
            {
              id: 7,
              created_at: Date.now(),
              owner_email: "owner@example.test",
              app: "dispatch",
              label: "chat",
              model: "test-model",
              input_tokens: 10,
              output_tokens: 20,
              cache_read_tokens: 0,
              cache_write_tokens: 0,
              cost_cents_x100: 250,
              thread_id: "thread-1",
              run_id: "run-1",
              task_id: null,
              source_platform: "dispatch",
              source_id: "dispatch",
            },
          ],
        };
      }
      if (sql.includes("FROM chat_threads WHERE id IN")) {
        return {
          rows: [
            {
              id: "thread-1",
              preview: "Fallback preview",
              thread_data: JSON.stringify({
                messages: [
                  {
                    message: {
                      role: "user",
                      content: "Find the repeated background work.",
                    },
                  },
                ],
              }),
            },
          ],
        };
      }
      return { rows: [] };
    });

    const metrics = await listDispatchUsageMetrics({
      sinceDays: 7,
      scope: "me",
    });

    expect(metrics.viewScope).toBe("me");
    expect(metrics.recent[0]).toMatchObject({
      prompt: "Find the repeated background work.",
      promptSource: "thread",
      threadId: "thread-1",
      runId: "run-1",
    });
    expect(
      mocks.execute.mock.calls.some(([query]) =>
        String((query as { sql?: string }).sql).includes(
          "LOWER(owner_email) = ?",
        ),
      ),
    ).toBe(true);
  });

  it("keeps an unaffiliated workspace request scoped to the signed-in user", async () => {
    mocks.getUsageSummary.mockResolvedValue(null);
    mocks.listWorkspaceApps.mockResolvedValue([]);
    mocks.execute.mockResolvedValue({ rows: [] });

    const metrics = await listDispatchUsageMetrics({
      sinceDays: 30,
      scope: "workspace",
    });

    expect(metrics.access).toMatchObject({
      viewerEmail: "owner@example.test",
      orgId: null,
      scope: "solo",
      totalUsers: 1,
    });
    const scopedTokenQueries = mocks.execute.mock.calls
      .map(([query]) => String((query as { sql?: string }).sql))
      .filter(
        (sql) => sql.includes("FROM token_usage") && sql.includes("WHERE"),
      );
    expect(scopedTokenQueries.length).toBeGreaterThan(0);
    expect(
      scopedTokenQueries.every((sql) =>
        sql.includes("LOWER(owner_email) IN (?)"),
      ),
    ).toBe(true);
  });

  it("filters workspace usage and prompts to a selected member", async () => {
    mocks.currentOrgId.mockReturnValue("org-a");
    mocks.currentOwnerEmail.mockReturnValue("owner@example.test");
    mocks.getUsageSummary.mockResolvedValue(null);
    mocks.listWorkspaceApps.mockResolvedValue([]);
    mocks.execute.mockImplementation(async ({ sql }: { sql: string }) => {
      if (sql.includes("SELECT role FROM org_members")) {
        return { rows: [{ role: "owner" }] };
      }
      if (sql.includes("SELECT email, role, joined_at")) {
        return {
          rows: [
            { email: "owner@example.test", role: "owner", joined_at: null },
            { email: "member@example.test", role: "member", joined_at: null },
          ],
        };
      }
      return { rows: [] };
    });

    const metrics = await listDispatchUsageMetrics({
      sinceDays: 30,
      scope: "workspace",
      userEmail: "member@example.test",
    });

    expect(metrics.selectedUserEmail).toBe("member@example.test");
    expect(metrics.availableUsers).toEqual([
      { email: "member@example.test", role: "member" },
      { email: "owner@example.test", role: "owner" },
    ]);
    expect(
      mocks.execute.mock.calls.some(([query]) => {
        const sql = String((query as { sql?: string }).sql);
        const args = (query as { args?: unknown[] }).args ?? [];
        return (
          sql.includes("LOWER(owner_email) = ?") &&
          args.includes("member@example.test")
        );
      }),
    ).toBe(true);
  });

  it("redirects a non-member userEmail to the app that owns customer data with a typed error", async () => {
    mocks.currentOrgId.mockReturnValue("org-a");
    mocks.currentOwnerEmail.mockReturnValue("owner@example.test");
    mocks.getUsageSummary.mockResolvedValue(null);
    mocks.listWorkspaceApps.mockResolvedValue([]);
    mocks.execute.mockImplementation(async ({ sql }: { sql: string }) => {
      if (sql.includes("SELECT role FROM org_members")) {
        return { rows: [{ role: "owner" }] };
      }
      if (sql.includes("SELECT email, role, joined_at")) {
        return {
          rows: [
            { email: "owner@example.test", role: "owner", joined_at: null },
            { email: "member@example.test", role: "member", joined_at: null },
          ],
        };
      }
      return { rows: [] };
    });

    const error = await listDispatchUsageMetrics({
      sinceDays: 7,
      scope: "workspace",
      userEmail: "customer@customer.example",
    }).catch((caught: unknown) => caught);

    expect(error).toMatchObject({
      errorCode: "usage_user_not_org_member",
      statusCode: 404,
    });
    expect((error as Error).message).toContain(
      "customer@customer.example is not a member of this organization",
    );
    expect((error as Error).message).toContain(
      "own customer or billing actions",
    );
    expect((error as Error).message).toContain("describe-workspace-apps");
  });

  it("lets an app owner inspect aggregate adoption for their own app", async () => {
    const now = Date.now();
    mocks.currentOrgId.mockReturnValue("org-a");
    mocks.currentOwnerEmail.mockReturnValue("owner@example.test");
    mocks.getUsageSummary.mockResolvedValue(null);
    mocks.listWorkspaceApps.mockResolvedValue([
      {
        id: "orders",
        name: "Orders",
        path: "/orders",
        status: "ready",
        isDispatch: false,
        owner: "owner@example.test",
        visibility: "org",
      },
      {
        id: "support",
        name: "Support",
        path: "/support",
        status: "ready",
        isDispatch: false,
        owner: "other@example.test",
        visibility: "org",
      },
    ]);
    mocks.execute.mockImplementation(
      async ({ sql, args }: { sql: string; args?: unknown[] }) => {
        if (sql.includes("SELECT role FROM org_members")) {
          return { rows: [{ role: "member" }] };
        }
        if (sql.includes("SELECT email, role, joined_at")) {
          return {
            rows: [
              {
                email: "owner@example.test",
                role: "member",
                joined_at: null,
              },
              {
                email: "member@example.test",
                role: "member",
                joined_at: null,
              },
            ],
          };
        }
        if (
          sql.includes("FROM token_usage") &&
          sql.includes("ORDER BY created_at ASC")
        ) {
          const rows = [
            {
              created_at: now - 2 * 86_400_000,
              owner_email: "owner@example.test",
              app: "orders",
              label: "customer:Acme-123",
              cost_cents_x100: 100,
            },
            {
              created_at: now - 60 * 60_000,
              owner_email: "member@example.test",
              app: "agent-native-orders",
              label: "create-order",
              cost_cents_x100: 200,
            },
            {
              created_at: now - 60 * 60_000,
              owner_email: "member@example.test",
              app: "orders",
              label: "approve-order",
              cost_cents_x100: 300,
            },
          ];
          return {
            rows: sql.includes("LOWER(app) = ?")
              ? rows.filter(
                  (row) =>
                    row.app.toLowerCase() ===
                    String(args?.at(-1) ?? "").toLowerCase(),
                )
              : rows,
          };
        }
        if (
          sql.includes("FROM token_usage") &&
          sql.includes("GROUP BY COALESCE(NULLIF(app, ''), 'unattributed')")
        ) {
          if (sql.includes("action_key")) {
            return {
              rows: [
                {
                  app: "orders",
                  action_key: "other",
                  calls: 2,
                  active_users: 2,
                  last_active_at: now - 60 * 60_000,
                },
              ],
            };
          }
          if (sql.includes("daily_active_users")) {
            return {
              rows: [
                {
                  app: "orders",
                  daily_active_users: 1,
                  weekly_active_users: 2,
                },
              ],
            };
          }
          return {
            rows: [
              {
                app: "orders",
                calls: 2,
                cost_x100: 400,
                chat_calls: 0,
                active_users: 2,
                last_active_at: now - 60 * 60_000,
              },
            ],
          };
        }
        return { rows: [] };
      },
    );

    const metrics = await listDispatchUsageMetrics({
      sinceDays: 30,
      scope: "app",
      appId: "orders",
    });

    expect(metrics).toMatchObject({
      viewScope: "app",
      selectedAppId: "orders",
      byUser: [],
      recent: [],
      monthlyByUser: [],
      availableUsers: [],
    });
    expect(metrics.totals.workspaceApps).toBe(2);
    expect(metrics.appAccess[0]).toMatchObject({
      id: "orders",
      ownerEmail: "owner@example.test",
      isOwnedByViewer: true,
      canViewUsage: true,
      usersWithUsage: 2,
      dailyActiveUsers: 1,
      weeklyActiveUsers: 2,
      usageCalls: 2,
      costCents: 4,
    });
    expect(metrics.appAccess[0].actionMetrics).toEqual([
      {
        key: "other",
        label: "other",
        calls: 2,
        activeUsers: 2,
        lastActiveAt: expect.any(Number),
      },
    ]);
    expect(metrics.byLabel).toEqual([]);
    expect(JSON.stringify(metrics)).not.toContain("Acme-123");
    expect(
      mocks.execute.mock.calls.some(([query]) =>
        String((query as { sql?: string }).sql).includes("LOWER(app) = ?"),
      ),
    ).toBe(true);
    expect(
      mocks.execute.mock.calls.some(([query]) =>
        String((query as { sql?: string }).sql).includes(
          "GROUP BY owner_email",
        ),
      ),
    ).toBe(false);
    expect(
      mocks.execute.mock.calls.some(([query]) => {
        const sql = String((query as { sql?: string }).sql);
        const args = (query as { args?: unknown[] }).args ?? [];
        return sql.includes("org_id = ?") && args.includes("org-a");
      }),
    ).toBe(true);
    expect(
      mocks.execute.mock.calls.some(([query]) =>
        String((query as { sql?: string }).sql).includes("org_id IS NULL"),
      ),
    ).toBe(false);
  });

  it("admits unattributed usage for a one-member workspace", async () => {
    mocks.currentOrgId.mockReturnValue("org-a");
    mocks.currentOwnerEmail.mockReturnValue("owner@example.test");
    mocks.getUsageSummary.mockResolvedValue(null);
    mocks.listWorkspaceApps.mockResolvedValue([]);
    mocks.execute.mockImplementation(async ({ sql }: { sql: string }) => {
      if (sql.includes("SELECT role FROM org_members")) {
        return { rows: [{ role: "owner" }] };
      }
      if (sql.includes("SELECT email, role, joined_at")) {
        return {
          rows: [
            { email: "owner@example.test", role: "owner", joined_at: null },
          ],
        };
      }
      return { rows: [] };
    });

    await listDispatchUsageMetrics({ sinceDays: 30 });

    expect(
      mocks.execute.mock.calls.some(([query]) =>
        String((query as { sql?: string }).sql).includes(
          "(org_id = ? OR org_id IS NULL)",
        ),
      ),
    ).toBe(true);
  });

  it("keeps weekly app adoption independent from a one-day lookback", async () => {
    const now = Date.now();
    mocks.currentOrgId.mockReturnValue("org-a");
    mocks.currentOwnerEmail.mockReturnValue("owner@example.test");
    mocks.getUsageSummary.mockResolvedValue(null);
    mocks.listWorkspaceApps.mockResolvedValue([
      {
        id: "orders",
        name: "Orders",
        path: "/orders",
        status: "ready",
        isDispatch: false,
        owner: "owner@example.test",
        visibility: "org",
      },
    ]);
    mocks.execute.mockImplementation(async ({ sql }: { sql: string }) => {
      if (sql.includes("SELECT role FROM org_members")) {
        return { rows: [{ role: "member" }] };
      }
      if (sql.includes("SELECT email, role, joined_at")) {
        return {
          rows: [
            { email: "owner@example.test", role: "member", joined_at: null },
            { email: "member@example.test", role: "member", joined_at: null },
          ],
        };
      }
      if (
        sql.includes("FROM token_usage") &&
        sql.includes("ORDER BY created_at ASC")
      ) {
        return {
          rows: [
            {
              created_at: now - 2 * 86_400_000,
              owner_email: "owner@example.test",
              app: "orders",
              label: "create-order",
              cost_cents_x100: 100,
            },
            {
              created_at: now - 60 * 60_000,
              owner_email: "member@example.test",
              app: "orders",
              label: "approve-order",
              cost_cents_x100: 200,
            },
          ],
        };
      }
      if (
        sql.includes("FROM token_usage") &&
        sql.includes("GROUP BY COALESCE(NULLIF(app, ''), 'unattributed')")
      ) {
        if (sql.includes("action_key")) {
          return {
            rows: [
              {
                app: "orders",
                action_key: "other",
                calls: 1,
                active_users: 1,
                last_active_at: now - 60 * 60_000,
              },
            ],
          };
        }
        if (sql.includes("daily_active_users")) {
          return {
            rows: [
              {
                app: "orders",
                daily_active_users: 1,
                weekly_active_users: 2,
              },
            ],
          };
        }
        return {
          rows: [
            {
              app: "orders",
              calls: 1,
              cost_x100: 200,
              chat_calls: 0,
              active_users: 1,
              last_active_at: now - 60 * 60_000,
            },
          ],
        };
      }
      return { rows: [] };
    });

    const metrics = await listDispatchUsageMetrics({
      sinceDays: 1,
      scope: "app",
      appId: "orders",
    });

    expect(metrics.appAccess[0]).toMatchObject({
      usageCalls: 1,
      dailyActiveUsers: 1,
      weeklyActiveUsers: 2,
    });
    expect(metrics.appAccess[0].actionMetrics).toEqual([
      expect.objectContaining({ key: "other", calls: 1 }),
    ]);
  });

  it("fails closed when app-scope organization membership cannot be read", async () => {
    mocks.currentOrgId.mockReturnValue("org-a");
    mocks.currentOwnerEmail.mockReturnValue("owner@example.test");
    mocks.getUsageSummary.mockResolvedValue(null);
    mocks.listWorkspaceApps.mockResolvedValue([
      {
        id: "orders",
        name: "Orders",
        path: "/orders",
        status: "ready",
        isDispatch: false,
        owner: "owner@example.test",
        visibility: "org",
      },
    ]);
    mocks.execute.mockImplementation(async ({ sql }: { sql: string }) => {
      if (sql.includes("SELECT email, role, joined_at")) {
        throw new Error("org member lookup failed");
      }
      return { rows: [] };
    });

    await expect(
      listDispatchUsageMetrics({ scope: "app", appId: "orders" }),
    ).rejects.toThrow("org member lookup failed");
  });

  it("denies app adoption metrics to a non-owner workspace member", async () => {
    mocks.currentOrgId.mockReturnValue("org-a");
    mocks.currentOwnerEmail.mockReturnValue("member@example.test");
    mocks.listWorkspaceApps.mockResolvedValue([
      {
        id: "orders",
        name: "Orders",
        path: "/orders",
        status: "ready",
        isDispatch: false,
        owner: "owner@example.test",
        visibility: "org",
      },
    ]);
    mocks.execute.mockImplementation(async ({ sql }: { sql: string }) => {
      if (sql.includes("SELECT role FROM org_members")) {
        return { rows: [{ role: "member" }] };
      }
      if (sql.includes("SELECT email, role, joined_at")) {
        return {
          rows: [
            { email: "owner@example.test", role: "member", joined_at: null },
            { email: "member@example.test", role: "member", joined_at: null },
          ],
        };
      }
      return { rows: [] };
    });

    await expect(
      listDispatchUsageMetrics({
        sinceDays: 30,
        scope: "app",
        appId: "orders",
      }),
    ).rejects.toMatchObject({
      name: "ForbiddenError",
      statusCode: 403,
      message:
        "Only the app owner or an organization owner or admin can view app metrics.",
    });
    expect(mocks.getUsageSummary).not.toHaveBeenCalled();
  });

  it("redacts adoption metrics for apps the personal viewer does not own", async () => {
    const now = Date.now();
    mocks.currentOrgId.mockReturnValue("org-a");
    mocks.currentOwnerEmail.mockReturnValue("member@example.test");
    mocks.getUsageSummary.mockResolvedValue(null);
    mocks.listWorkspaceApps.mockResolvedValue([
      {
        id: "orders",
        name: "Orders",
        path: "/orders",
        status: "ready",
        isDispatch: false,
        owner: "owner@example.test",
        visibility: "org",
      },
    ]);
    mocks.execute.mockImplementation(async ({ sql }: { sql: string }) => {
      if (
        sql.includes("FROM token_usage") &&
        sql.includes("ORDER BY created_at ASC")
      ) {
        return {
          rows: [
            {
              created_at: now,
              owner_email: "member@example.test",
              app: "orders",
              label: "create-order",
              cost_cents_x100: 100,
            },
          ],
        };
      }
      return { rows: [] };
    });

    const metrics = await listDispatchUsageMetrics({ scope: "me" });

    expect(metrics.appAccess[0]).toMatchObject({
      ownerEmail: null,
      isOwnedByViewer: false,
      canViewUsage: false,
      usersWithUsage: 0,
      dailyActiveUsers: 0,
      weeklyActiveUsers: 0,
      usageCalls: 0,
      chatCalls: 0,
      costCents: 0,
      lastActiveAt: null,
      actionMetrics: [],
    });
    expect(
      mocks.execute.mock.calls.some(([query]) => {
        const sql = String((query as { sql?: string }).sql);
        return sql.includes("daily_active_users") && sql.includes("org_id = ?");
      }),
    ).toBe(true);
  });

  it("does not infer monthly credits from USD usage", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-20T12:00:00Z"));
    const firstUsageAt = Date.UTC(2026, 6, 1, 12);
    const secondUsageAt = Date.UTC(2026, 6, 15, 12);
    const firstCreationAt = Date.UTC(2026, 6, 2, 12);
    const secondCreationAt = Date.UTC(2026, 6, 20, 12);

    mocks.currentOrgId.mockReturnValue("org-a");
    mocks.currentOwnerEmail.mockReturnValue("owner@example.test");
    mocks.getUsageSummary.mockResolvedValue(null);
    mocks.listWorkspaceApps.mockResolvedValue([]);
    mocks.execute.mockImplementation(async ({ sql }: { sql: string }) => {
      if (sql.includes("SELECT role FROM org_members")) {
        return { rows: [{ role: "owner" }] };
      }
      if (sql.includes("SELECT email, role, joined_at")) {
        return {
          rows: [
            { email: "owner@example.test", role: "owner", joined_at: null },
            { email: "member@example.test", role: "member", joined_at: null },
          ],
        };
      }
      if (sql.includes("FROM token_usage") && sql.includes("day_bucket")) {
        const rows = [
          {
            day_bucket: Math.floor(firstUsageAt / 86_400_000),
            owner_email: "member@example.test",
            cost_x100: 10000,
            calls: 1,
            chat_calls: 1,
            input_tokens: 10,
            output_tokens: 20,
            cache_read_tokens: 0,
            cache_write_tokens: 0,
          },
          {
            day_bucket: Math.floor(secondUsageAt / 86_400_000),
            owner_email: "member@example.test",
            cost_x100: 20000,
            calls: 1,
            chat_calls: 0,
            input_tokens: 30,
            output_tokens: 40,
            cache_read_tokens: 5,
            cache_write_tokens: 2,
          },
        ];
        if (!sql.includes("cost_cents_x100")) {
          rows.push({
            day_bucket: Math.floor(Date.UTC(2026, 6, 10, 12) / 86_400_000),
            owner_email: "other@example.test",
            cost_x100: 0,
            calls: 0,
            chat_calls: 0,
            input_tokens: 0,
            output_tokens: 0,
            cache_read_tokens: 0,
            cache_write_tokens: 0,
          });
        }
        return { rows };
      }
      if (sql.includes("FROM dispatch_audit_events")) {
        return {
          rows: [
            {
              created_at: firstCreationAt,
              owner_email: "member@example.test",
              actor: "member@example.test",
              target_id: "app-one",
            },
            {
              created_at: secondCreationAt,
              owner_email: "member@example.test",
              actor: "member@example.test",
              target_id: "app-two",
            },
          ],
        };
      }
      return { rows: [] };
    });

    const metrics = await listDispatchUsageMetrics({
      sinceDays: 60,
      scope: "workspace",
    });

    expect(metrics.monthlyByUser).toEqual([
      {
        month: "2026-07",
        ownerEmail: "member@example.test",
        costCents: 300,
        credits: null,
        calls: 2,
        chatCalls: 1,
        inputTokens: 40,
        outputTokens: 60,
        cacheReadTokens: 5,
        cacheWriteTokens: 2,
      },
    ]);
    expect(metrics.daily).toHaveLength(61);
    expect(metrics.daily[0]).toMatchObject({
      date: "2026-06-21",
      dailyActiveUsers: 0,
      weeklyActiveUsers: 0,
    });
    expect(
      metrics.daily.find((row) => row.date === "2026-07-01"),
    ).toMatchObject({
      date: "2026-07-01",
      costCents: 100,
      calls: 1,
      chatCalls: 1,
      activeUsers: 1,
      dailyActiveUsers: 1,
      weeklyActiveUsers: 1,
    });
    expect(
      metrics.daily.find((row) => row.date === "2026-07-10"),
    ).toMatchObject({
      date: "2026-07-10",
      dailyActiveUsers: 0,
      weeklyActiveUsers: 1,
    });
    expect(
      metrics.daily.find((row) => row.date === "2026-07-15"),
    ).toMatchObject({
      date: "2026-07-15",
      costCents: 200,
      calls: 1,
      chatCalls: 0,
      activeUsers: 1,
      dailyActiveUsers: 1,
      weeklyActiveUsers: 2,
    });
    expect(metrics.daily.at(-1)).toMatchObject({
      date: "2026-08-20",
      dailyActiveUsers: 0,
      weeklyActiveUsers: 0,
    });
    expect(metrics.workspaceAppCreationsByUserMonth).toEqual([
      {
        month: "2026-07",
        ownerEmail: "member@example.test",
        count: 2,
        appIds: ["app-one", "app-two"],
      },
    ]);
  });

  it("uses recorded Builder credits and estimates only unrecorded Builder rows", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-20T12:00:00Z"));
    const usageAt = Date.UTC(2026, 6, 1, 12);

    mocks.currentOrgId.mockReturnValue("org-a");
    mocks.currentOwnerEmail.mockReturnValue("owner@example.test");
    mocks.getUsageSummary.mockResolvedValue(null);
    mocks.listWorkspaceApps.mockResolvedValue([]);
    mocks.execute.mockImplementation(async ({ sql }: { sql: string }) => {
      if (sql.includes("AS builder_calls")) {
        return {
          rows: [{ builder_calls: 2, provider_calls: 0, unknown_calls: 0 }],
        };
      }
      if (sql.includes("SELECT role FROM org_members")) {
        return { rows: [{ role: "owner" }] };
      }
      if (sql.includes("SELECT email, role, joined_at")) {
        return {
          rows: [
            { email: "owner@example.test", role: "owner", joined_at: null },
          ],
        };
      }
      if (sql.includes("FROM token_usage") && sql.includes("day_bucket")) {
        return {
          rows: [
            {
              day_bucket: Math.floor(usageAt / 86_400_000),
              owner_email: "owner@example.test",
              cost_x100: 30_000,
              builder_credits: 5,
              builder_estimated_cost_x100: 400,
              unclassified_calls: 0,
              unpriced_builder_calls: 0,
              calls: 2,
              chat_calls: 1,
              input_tokens: 10,
              output_tokens: 20,
              cache_read_tokens: 0,
              cache_write_tokens: 0,
            },
          ],
        };
      }
      return { rows: [] };
    });

    const metrics = await listDispatchUsageMetrics({ scope: "workspace" });

    expect(metrics.billing.unit).toBe("builder-credits");
    expect(metrics.monthlyByUser).toMatchObject([
      {
        month: "2026-07",
        ownerEmail: "owner@example.test",
        costCents: 300,
        credits: 6,
      },
    ]);
  });

  it("keeps monthly Builder credits unknown when an unpriced row has a known floor", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-20T12:00:00Z"));
    const usageAt = Date.UTC(2026, 6, 1, 12);

    mocks.currentOrgId.mockReturnValue("org-a");
    mocks.currentOwnerEmail.mockReturnValue("owner@example.test");
    mocks.getUsageSummary.mockResolvedValue(null);
    mocks.listWorkspaceApps.mockResolvedValue([]);
    mocks.execute.mockImplementation(async ({ sql }: { sql: string }) => {
      if (sql.includes("AS builder_calls")) {
        return {
          rows: [{ builder_calls: 1, provider_calls: 0, unknown_calls: 0 }],
        };
      }
      if (sql.includes("SELECT role FROM org_members")) {
        return { rows: [{ role: "owner" }] };
      }
      if (sql.includes("SELECT email, role, joined_at")) {
        return {
          rows: [
            { email: "owner@example.test", role: "owner", joined_at: null },
          ],
        };
      }
      if (sql.includes("FROM token_usage") && sql.includes("day_bucket")) {
        return {
          rows: [
            {
              day_bucket: Math.floor(usageAt / 86_400_000),
              owner_email: "owner@example.test",
              cost_x100: 10_000,
              builder_credits: 0,
              builder_estimated_cost_x100: 10_000,
              unclassified_calls: 0,
              unpriced_builder_calls: 1,
              calls: 1,
              chat_calls: 1,
              input_tokens: 100,
              output_tokens: 10,
              cache_read_tokens: 0,
              cache_write_tokens: 0,
            },
          ],
        };
      }
      return { rows: [] };
    });

    const metrics = await listDispatchUsageMetrics({ scope: "workspace" });

    expect(metrics.monthlyByUser).toMatchObject([
      {
        month: "2026-07",
        ownerEmail: "owner@example.test",
        costCents: 100,
        credits: null,
        calls: 1,
      },
    ]);
    const query = mocks.execute.mock.calls
      .map(([input]) => (input as { sql: string }).sql)
      .find((sql) => sql.includes("AS unpriced_builder_calls"));
    expect(query).toContain("cost_source = 'unavailable'");
    expect(query).not.toContain("cost_cents_x100 <= 0");
  });

  it("preserves daily usage when the optional WAU lookback is unavailable", async () => {
    const now = Date.now();
    mocks.getUsageSummary.mockResolvedValue(null);
    mocks.listWorkspaceApps.mockResolvedValue([]);
    mocks.execute.mockImplementation(async ({ sql }: { sql: string }) => {
      if (sql.includes("FROM token_usage") && sql.includes("day_bucket")) {
        if (!sql.includes("cost_cents_x100")) {
          throw new Error("lookback unavailable");
        }
        return {
          rows: [
            {
              day_bucket: Math.floor(now / 86_400_000),
              owner_email: "owner@example.test",
              cost_x100: 100,
              calls: 1,
              chat_calls: 1,
              input_tokens: 0,
              output_tokens: 0,
              cache_read_tokens: 0,
              cache_write_tokens: 0,
            },
          ],
        };
      }
      return { rows: [] };
    });

    const metrics = await listDispatchUsageMetrics({
      sinceDays: 7,
      scope: "me",
    });

    expect(metrics.daily).toHaveLength(1);
    expect(metrics.dailyAvailable).toBe(true);
    expect(metrics.daily[0]).toMatchObject({
      dailyActiveUsers: 1,
      weeklyActiveUsers: null,
    });
  });

  it("shows WAU decay when activity is only just outside the selected window", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-20T12:00:00Z"));
    mocks.getUsageSummary.mockResolvedValue(null);
    mocks.listWorkspaceApps.mockResolvedValue([]);
    mocks.execute.mockImplementation(async ({ sql }: { sql: string }) => {
      if (sql.includes("FROM token_usage") && sql.includes("day_bucket")) {
        if (sql.includes("cost_cents_x100")) return { rows: [] };
        return {
          rows: [
            {
              day_bucket: Math.floor(Date.UTC(2026, 7, 12, 12) / 86_400_000),
              owner_email: "owner@example.test",
            },
          ],
        };
      }
      return { rows: [] };
    });

    const metrics = await listDispatchUsageMetrics({
      sinceDays: 7,
      scope: "me",
    });

    expect(metrics.daily).toHaveLength(8);
    expect(
      metrics.daily.find((row) => row.date === "2026-08-13"),
    ).toMatchObject({
      dailyActiveUsers: 0,
      weeklyActiveUsers: 1,
    });
    expect(
      metrics.daily.find((row) => row.date === "2026-08-19"),
    ).toMatchObject({
      dailyActiveUsers: 0,
      weeklyActiveUsers: 0,
    });
  });
});
