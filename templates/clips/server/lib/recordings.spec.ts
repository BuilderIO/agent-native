import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getDb: vi.fn(),
  getSession: vi.fn(),
  resolveAppStateOrgId: vi.fn(),
  getUserSetting: vi.fn(),
  getRequestUserEmail: vi.fn(),
  implicitServiceOrgRole: vi.fn(),
  readOrgMemberRole: vi.fn(),
  readAppState: vi.fn(),
  resolveOrgIdForEmail: vi.fn(),
}));

const tables = vi.hoisted(() => ({
  recordingViewers: {
    recordingId: "recording_viewers.recording_id",
    countedView: "recording_viewers.counted_view",
  },
  recordingViews: {
    recordingId: "recording_views.recording_id",
  },
  organizationSettings: {
    organizationId: "organization_settings.workspace_id",
    defaultVisibility: "organization_settings.default_visibility",
  },
  workspaces: {
    id: "workspaces.id",
    createdAt: "workspaces.created_at",
  },
}));

vi.mock("drizzle-orm", () => ({
  and: (...conditions: unknown[]) => ({ type: "and", conditions }),
  count: () => ({ type: "count" }),
  desc: (column: unknown) => ({ type: "desc", column }),
  eq: (left: unknown, right: unknown) => ({ type: "eq", left, right }),
  sql: (strings: TemplateStringsArray, ...values: unknown[]) => ({
    strings,
    values,
  }),
}));

vi.mock("h3", () => ({
  HTTPError: class extends Error {
    statusCode?: number;
    statusMessage?: string;
    constructor(init: { statusCode?: number; statusMessage?: string } = {}) {
      super(init.statusMessage);
      this.statusCode = init.statusCode;
      this.statusMessage = init.statusMessage;
    }
  },
}));

vi.mock("@agent-native/core/application-state", () => ({
  resolveAppStateOrgId: mocks.resolveAppStateOrgId,
  readAppState: (...args: unknown[]) => mocks.readAppState(...args),
}));

vi.mock("@agent-native/core/org", () => ({
  implicitServiceOrgRole: (...args: unknown[]) =>
    mocks.implicitServiceOrgRole(...args),
  organizations: { id: "organizations.id" },
  orgMembers: { orgId: "org_members.org_id", email: "org_members.email" },
  resolveOrgIdForEmail: (...args: unknown[]) =>
    mocks.resolveOrgIdForEmail(...args),
}));

vi.mock("@agent-native/core/server", () => ({
  getSession: (...args: unknown[]) => mocks.getSession(...args),
  readOrgMemberRole: (...args: unknown[]) => mocks.readOrgMemberRole(...args),
}));

vi.mock("@agent-native/core/settings", () => ({
  getUserSetting: (...args: unknown[]) => mocks.getUserSetting(...args),
}));

vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestUserEmail: (...args: unknown[]) =>
    mocks.getRequestUserEmail(...args),
  getRequestOrgId: vi.fn(),
}));

vi.mock("../db/index.js", () => ({
  getDb: (...args: unknown[]) => mocks.getDb(...args),
  schema: tables,
}));

import {
  countedViewCondition,
  countRecordingViews,
  getEventOwnerContext,
  getOrganizationRoleForEmail,
  getActiveOrganizationId,
  getDefaultRecordingVisibility,
  requireActiveOrganizationId,
} from "./recordings.js";

describe("getEventOwnerContext", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("refuses a conflicting personal and organization session", async () => {
    mocks.getSession.mockResolvedValueOnce({
      email: "owner@example.test",
      orgScope: "personal",
      orgId: "org-b",
    });
    await expect(
      getEventOwnerContext({} as Parameters<typeof getEventOwnerContext>[0]),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(mocks.resolveAppStateOrgId).not.toHaveBeenCalled();
  });

  it("preserves a verified personal session without choosing a default organization", async () => {
    mocks.getSession.mockResolvedValueOnce({
      email: "owner@example.test",
      orgScope: "personal",
    });
    await expect(
      getEventOwnerContext({} as Parameters<typeof getEventOwnerContext>[0]),
    ).resolves.toEqual({
      userEmail: "owner@example.test",
      orgId: null,
    });
    expect(mocks.resolveAppStateOrgId).not.toHaveBeenCalled();
  });

  it("distinguishes a personal answer from a failed organization lookup", async () => {
    const event = {} as Parameters<typeof getEventOwnerContext>[0];
    mocks.getSession.mockResolvedValue({ email: "owner@example.test" });
    mocks.resolveAppStateOrgId.mockResolvedValueOnce(null);
    await expect(getEventOwnerContext(event)).resolves.toMatchObject({
      orgId: null,
    });
    expect(mocks.resolveAppStateOrgId).toHaveBeenCalledWith(
      event,
      "owner@example.test",
    );
    const unavailable = Object.assign(new Error("Lookup failed"), {
      statusCode: 503,
    });
    mocks.resolveAppStateOrgId.mockRejectedValueOnce(unavailable);
    await expect(getEventOwnerContext(event)).rejects.toBe(unavailable);
  });

  it("returns the canonical auth id from the verified session", async () => {
    mocks.getSession.mockResolvedValue({
      email: "Owner@Example.test",
      authUserId: "better-auth-user-1",
      orgId: "org-1",
    });

    await expect(getEventOwnerContext({} as any)).resolves.toEqual({
      userEmail: "Owner@Example.test",
      orgId: "org-1",
      authUserId: "better-auth-user-1",
    });
  });
});

describe("getOrganizationRoleForEmail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.readOrgMemberRole.mockReset();
    mocks.implicitServiceOrgRole.mockReturnValue(null);
  });

  it.each(["owner", "admin"] as const)(
    "keeps a normal %s role unchanged",
    async (role) => {
      mocks.readOrgMemberRole.mockResolvedValue(role);

      await expect(
        getOrganizationRoleForEmail("org-1", "owner@example.test"),
      ).resolves.toBe(role);
    },
  );

  it.each(["owner", "admin"] as const)(
    "uses the capped member role returned for a delegated %s",
    async () => {
      mocks.readOrgMemberRole.mockResolvedValue("member");

      await expect(
        getOrganizationRoleForEmail("org-1", "owner@example.test"),
      ).resolves.toBe("member");
    },
  );

  it("preserves the implicit service-member fallback without a membership row", async () => {
    mocks.readOrgMemberRole.mockResolvedValue(null);
    mocks.implicitServiceOrgRole.mockReturnValue("member");

    await expect(
      getOrganizationRoleForEmail("org-1", "svc-transcriber@service.org-1"),
    ).resolves.toBe("member");
    expect(mocks.implicitServiceOrgRole).toHaveBeenCalledWith({
      email: "svc-transcriber@service.org-1",
      orgId: "org-1",
      requestOrgId: undefined,
    });
  });
});

function createDb(rowsByTable: { viewers?: unknown[]; views?: unknown[] }) {
  const calls: {
    tables: unknown[];
    wheres: unknown[];
  } = { tables: [], wheres: [] };
  const db = {
    select() {
      let table: unknown;
      const builder = {
        from(next: unknown) {
          table = next;
          calls.tables.push(next);
          return builder;
        },
        where(condition: unknown) {
          calls.wheres.push(condition);
          return Promise.resolve(
            table === tables.recordingViews
              ? (rowsByTable.views ?? [])
              : (rowsByTable.viewers ?? []),
          );
        },
      };
      return builder;
    },
  };
  return { db, calls };
}

describe("countRecordingViews", () => {
  it("counts one view per logged view session, not per viewer", async () => {
    const { db, calls } = createDb({
      viewers: [{ value: 7 }],
      views: [{ value: 19 }],
    });
    mocks.getDb.mockReturnValue(db);

    await expect(countRecordingViews("rec-1")).resolves.toBe(19);

    expect(calls.tables).toEqual([
      tables.recordingViewers,
      tables.recordingViews,
    ]);
    expect(calls.wheres[0]).toEqual({
      type: "and",
      conditions: [
        {
          type: "eq",
          left: tables.recordingViewers.recordingId,
          right: "rec-1",
        },
        countedViewCondition(),
      ],
    });
    expect(calls.wheres[1]).toEqual({
      type: "eq",
      left: tables.recordingViews.recordingId,
      right: "rec-1",
    });
  });

  it("falls back to the counted-viewer count for pre-migration clips", async () => {
    const { db } = createDb({ viewers: [{ value: 7 }], views: [{ value: 0 }] });
    mocks.getDb.mockReturnValue(db);

    await expect(countRecordingViews("rec-1")).resolves.toBe(7);
  });

  it("never reports fewer views than counted viewers", async () => {
    const { db } = createDb({
      viewers: [{ value: 11 }],
      views: [{ value: 4 }],
    });
    mocks.getDb.mockReturnValue(db);

    await expect(countRecordingViews("rec-1")).resolves.toBe(11);
  });

  it("returns 0 when no viewer or view rows exist", async () => {
    const { db } = createDb({});
    mocks.getDb.mockReturnValue(db);

    await expect(countRecordingViews("rec-1")).resolves.toBe(0);
  });

  it("normalizes driver-provided string counts", async () => {
    const { db } = createDb({
      viewers: [{ value: "12" }],
      views: [{ value: "3" }],
    });
    mocks.getDb.mockReturnValue(db);

    await expect(countRecordingViews("rec-1")).resolves.toBe(12);
  });
});

function mockOrganizationSettings(row: Record<string, unknown> | undefined) {
  mocks.getDb.mockReturnValue({
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => (row ? [row] : []),
        }),
      }),
    }),
  });
}

describe("getDefaultRecordingVisibility", () => {
  beforeEach(() => {
    mocks.getDb.mockClear();
    mocks.getUserSetting.mockClear();
  });

  it("prefers the personal default over the organization default", async () => {
    mocks.getRequestUserEmail.mockReturnValue("Owner@Example.test");
    mocks.getUserSetting.mockResolvedValue({
      defaultRecordingVisibility: "private",
    });
    mockOrganizationSettings({ defaultVisibility: "org", enforced: false });

    await expect(getDefaultRecordingVisibility("org-1")).resolves.toBe(
      "private",
    );
    expect(mocks.getUserSetting).toHaveBeenCalledWith(
      "owner@example.test",
      "clips-user-prefs",
    );
  });

  it("ignores the personal default while the organization enforces its own", async () => {
    mocks.getRequestUserEmail.mockReturnValue("owner@example.test");
    mocks.getUserSetting.mockResolvedValue({
      defaultRecordingVisibility: "public",
    });
    mockOrganizationSettings({ defaultVisibility: "org", enforced: true });

    await expect(getDefaultRecordingVisibility("org-1")).resolves.toBe("org");
  });

  it("uses explicit visibility without reading personal or organization defaults", async () => {
    await expect(
      getDefaultRecordingVisibility("org-1", "owner@example.com", "org"),
    ).resolves.toBe("org");
    expect(mocks.getUserSetting).not.toHaveBeenCalled();
    expect(mocks.getDb).not.toHaveBeenCalled();
  });

  it("falls back to the organization default when no preference is set", async () => {
    mocks.getRequestUserEmail.mockReturnValue("owner@example.test");
    mocks.getUserSetting.mockResolvedValue({});
    mocks.getDb.mockReturnValue({
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => [{ defaultVisibility: "org" }],
          }),
        }),
      }),
    });

    await expect(getDefaultRecordingVisibility("org-1")).resolves.toBe("org");
  });

  it("uses public when neither personal nor organization defaults exist", async () => {
    mocks.getRequestUserEmail.mockReturnValue("owner@example.com");
    mocks.getUserSetting.mockResolvedValue(null);
    mocks.getDb.mockReturnValue({
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => [],
          }),
        }),
      }),
    });

    await expect(getDefaultRecordingVisibility("org-1")).resolves.toBe(
      "public",
    );
  });

  it("propagates organization settings read failures", async () => {
    mocks.getRequestUserEmail.mockReturnValue("owner@example.com");
    mocks.getUserSetting.mockResolvedValue(null);
    const failure = new Error("database unavailable");
    mocks.getDb.mockReturnValue({
      select: () => ({
        from: () => ({
          where: () => ({
            limit: vi.fn().mockRejectedValue(failure),
          }),
        }),
      }),
    });

    await expect(getDefaultRecordingVisibility("org-1")).rejects.toBe(failure);
  });

  it("honors an explicit personal public preference", async () => {
    mocks.getRequestUserEmail.mockReturnValue("owner@example.com");
    mocks.getUserSetting.mockResolvedValue({
      defaultRecordingVisibility: "public",
    });
    mockOrganizationSettings({ defaultVisibility: "org", enforced: false });

    await expect(getDefaultRecordingVisibility("org-1")).resolves.toBe(
      "public",
    );
  });

  it("accepts the authenticated action owner when request context is empty", async () => {
    mocks.getRequestUserEmail.mockReturnValue(null);
    mocks.getUserSetting.mockResolvedValue({
      defaultRecordingVisibility: "private",
    });
    mockOrganizationSettings({ defaultVisibility: "org", enforced: false });

    await expect(
      getDefaultRecordingVisibility("org-1", "Owner@Example.test"),
    ).resolves.toBe("private");
    expect(mocks.getUserSetting).toHaveBeenCalledWith(
      "owner@example.test",
      "clips-user-prefs",
    );
  });
});

describe("requireActiveOrganizationId", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("reports a first-time caller with no org as 409, not a generic 500", async () => {
    mocks.getRequestUserEmail.mockReturnValue(null);
    mocks.getDb.mockReturnValue(undefined);

    await expect(requireActiveOrganizationId()).rejects.toMatchObject({
      statusCode: 409,
    });
  });
});

function stubSelects(...results: unknown[][]) {
  const calls: unknown[] = [];
  mocks.getDb.mockReturnValue({
    select: (columns: unknown) => {
      calls.push(columns);
      const result = results.shift() ?? [];
      const builder = {
        from: () => builder,
        where: () => builder,
        orderBy: () => builder,
        limit: () => Promise.resolve(result),
      };
      return builder;
    },
  });
  return calls;
}

describe("getActiveOrganizationId legacy fallbacks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.readOrgMemberRole.mockResolvedValue(null);
    mocks.implicitServiceOrgRole.mockReturnValue(null);
    mocks.readAppState.mockResolvedValue(null);
    mocks.getUserSetting.mockResolvedValue(null);
    mocks.resolveOrgIdForEmail.mockRejectedValue(new Error("unavailable"));
  });

  it("honors a definite no-org answer instead of reviving a legacy workspace", async () => {
    // `resolveOrgIdForEmail` returns null both for no membership and for an
    // explicit Personal selection. Either way it has answered, and the
    // caller-unscoped legacy sources must not reactivate org scope.
    mocks.getRequestUserEmail.mockReturnValue("personal@example.test");
    mocks.resolveOrgIdForEmail.mockResolvedValue(null);
    mocks.readAppState.mockResolvedValue({ id: "org_legacy" });
    const calls = stubSelects([{ id: "org_legacy" }]);

    await expect(getActiveOrganizationId()).resolves.toBeNull();
    expect(mocks.readAppState).not.toHaveBeenCalled();
    expect(calls).toHaveLength(0);
  });

  it("ignores a `current-workspace` key naming a deleted organization", async () => {
    mocks.getRequestUserEmail.mockReturnValue("owner@example.test");
    mocks.readAppState.mockResolvedValue({ id: "org_deleted" });
    stubSelects([], []);

    await expect(getActiveOrganizationId()).resolves.toBeNull();
  });

  it("ignores a surviving workspace the caller is not a member of", async () => {
    mocks.getRequestUserEmail.mockReturnValue("nomember@example.test");
    stubSelects([{ id: "org_someone_else" }], [{ id: "org_someone_else" }], []);

    await expect(getActiveOrganizationId()).resolves.toBeNull();
  });

  it("still resolves a legacy workspace the caller belongs to", async () => {
    mocks.getRequestUserEmail.mockReturnValue("owner@example.test");
    mocks.readOrgMemberRole.mockResolvedValue("admin");
    stubSelects(
      [{ id: "org_legacy" }],
      [{ id: "org_legacy" }],
      [{ role: "admin" }],
    );

    await expect(getActiveOrganizationId()).resolves.toBe("org_legacy");
  });

  it("accepts an existing legacy workspace when there is no caller identity", async () => {
    mocks.getRequestUserEmail.mockReturnValue(null);
    stubSelects([{ id: "org_solo" }], [{ id: "org_solo" }]);

    await expect(getActiveOrganizationId()).resolves.toBe("org_solo");
  });
});
