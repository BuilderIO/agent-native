import { beforeEach, describe, expect, it, vi } from "vitest";

import { runWithRequestContext } from "../server/request-context.js";
import {
  listAutomationsForOwner,
  setAutomationEnabledForOwner,
} from "./routes.js";

const resourceListAllOwnersMock = vi.hoisted(() => vi.fn());
const resourceGetByPathMock = vi.hoisted(() => vi.fn());
const resourcePutMock = vi.hoisted(() => vi.fn());
const refreshEventSubscriptionsMock = vi.hoisted(() => vi.fn());
const getOrgContextMock = vi.hoisted(() => vi.fn());
const dbExecuteMock = vi.hoisted(() => vi.fn());
const resolveAutomationAccessMock = vi.hoisted(() => vi.fn());

vi.mock("../automations/access.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../automations/access.js")>();
  return { ...actual, resolveAutomationAccess: resolveAutomationAccessMock };
});

vi.mock("../resources/store.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../resources/store.js")>();
  return {
    ...actual,
    SHARED_OWNER: "__shared__",
    resourceListAllOwners: resourceListAllOwnersMock,
    resourceGetByPath: resourceGetByPathMock,
    resourcePut: async () => undefined,
    resourcePutIfCurrent: resourcePutMock,
  };
});

vi.mock("./dispatcher.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./dispatcher.js")>();
  return {
    ...actual,
    refreshEventSubscriptions: refreshEventSubscriptionsMock,
  };
});

vi.mock("../org/context.js", () => ({
  getOrgContext: (...args: unknown[]) => getOrgContextMock(...args),
}));

vi.mock("../db/client.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../db/client.js")>();
  return {
    ...actual,
    getDbExec: () => ({ execute: dbExecuteMock }),
  };
});

describe("automations route helpers", () => {
  const owner = "alice@example.com";
  const event = {} as any;

  beforeEach(() => {
    vi.clearAllMocks();
    resourceListAllOwnersMock.mockResolvedValue([]);
    resourceGetByPathMock.mockResolvedValue(null);
    resourcePutMock.mockImplementation(async (write) => ({
      ...write,
      id: write.expectedId,
    }));
    refreshEventSubscriptionsMock.mockResolvedValue(undefined);
    getOrgContextMock.mockResolvedValue({ orgId: "org-1" });
    dbExecuteMock.mockResolvedValue({ rows: [] });
    resolveAutomationAccessMock.mockResolvedValue(null);
  });

  it("lists personal and shared jobs with run status fields", async () => {
    resourceListAllOwnersMock.mockResolvedValue([
      {
        id: "owned",
        owner,
        path: "jobs/owned.md",
        content: `---
schedule: "0 9 * * 1-5"
timezone: UTC
enabled: true
model: claude-sonnet-4-5
mcpTools: ["mcp__calendar__list_events"]
runAs: creator
deliveryPlatform: email
deliveryDestination: steve@example.com
lastRun: 2026-06-18T15:00:00.000Z
lastStatus: error
lastError: "Calendar token expired"
nextRun: 2026-06-19T16:00:00.000Z
createdBy: ${owner}
---

Check the calendar.`,
      },
      {
        id: "shared",
        owner: "__shared__",
        path: "jobs/shared.md",
        content: `---
schedule: ""
enabled: true
triggerType: event
event: test.event.fired
mode: agentic
createdBy: bob@example.com
---

Shared body.`,
      },
      {
        id: "other",
        owner: "bob@example.com",
        path: "jobs/other.md",
        content: "hidden",
      },
      {
        id: "other-org-legacy",
        owner: "__shared__",
        path: "jobs/other-org-legacy.md",
        content: `---
schedule: "0 10 * * *"
enabled: true
createdBy: bob@example.com
orgId: org-2
---

Hidden legacy organization job.`,
      },
    ]);

    const result = await listAutomationsForOwner(event, owner);

    expect(result.map((item) => item.name)).toEqual(["owned", "shared"]);
    expect(result[0]).toMatchObject({
      scope: "personal",
      enabled: true,
      lastStatus: "error",
      lastError: "Calendar token expired",
      lastRun: "2026-06-18T15:00:00.000Z",
      scheduleDescription: "Every weekday at 9 AM (UTC)",
      model: "claude-sonnet-4-5",
      mcpTools: ["mcp__calendar__list_events"],
      runAs: "creator",
      deliveryPlatform: "email",
      deliveryDestination: "steve@example.com",
      canUpdate: true,
    });
    expect(result[0].nextRun).toBeTruthy();
    expect(result[0].nextRun).not.toBe("2026-06-19T16:00:00.000Z");
    expect(result[1]).toMatchObject({
      scope: "personal",
      triggerType: "event",
      event: "test.event.fired",
      canUpdate: false,
    });
    expect(result[1].orgId).toBeUndefined();
  });

  it.each(["org-1", "org-2"])(
    "lists a personal job with execution org %s in personal history",
    async (orgId) => {
      const resource = {
        id: "personal-with-org",
        owner,
        path: "jobs/digest.md",
        content: `---
schedule: "0 9 * * *"
enabled: true
orgId: ${orgId}
---

Send a digest.`,
      };
      resourceListAllOwnersMock.mockResolvedValue([resource]);

      const [automation] = await listAutomationsForOwner(event, owner);

      expect(automation).toMatchObject({
        owner,
        orgId,
        scope: "personal",
        canUpdate: true,
      });
      expect(await listAutomationsForOwner(event, "bob@example.com")).toEqual(
        [],
      );

      resourceGetByPathMock.mockResolvedValue(resource);
      expect(
        await setAutomationEnabledForOwner(event, owner, {
          owner,
          path: resource.path,
          enabled: false,
        }),
      ).toMatchObject({ owner, orgId, scope: "personal", enabled: false });
    },
  );

  it("uses organization history for legacy shared jobs with an org id", async () => {
    resourceListAllOwnersMock.mockResolvedValue([
      {
        id: "shared-with-org",
        owner: "__shared__",
        path: "jobs/digest.md",
        content: `---
schedule: "0 9 * * *"
enabled: true
orgId: org-1
---

Send a digest.`,
      },
    ]);

    const [automation] = await listAutomationsForOwner(event, owner);

    expect(automation).toMatchObject({
      owner: "__shared__",
      orgId: "org-1",
      scope: "organization",
    });
  });

  it("fails closed for organization automations without an app owner", async () => {
    const organizationOwner = "__organization__:org-1";
    const organizationResource = {
      id: "organization",
      owner: organizationOwner,
      path: "jobs/organization.md",
      content: `---
schedule: ""
enabled: true
triggerType: event
event: test.event.fired
mode: agentic
createdBy: bob@example.com
orgId: "org-1"
runAs: creator
---

Organization body.`,
    };
    resourceListAllOwnersMock.mockResolvedValue([
      organizationResource,
      {
        id: "other-organization",
        owner: "__organization__:org-2",
        path: "jobs/other.md",
        content: "hidden",
      },
    ]);
    dbExecuteMock.mockResolvedValue({ rows: [{ role: "admin" }] });

    const result = await listAutomationsForOwner(event, owner);

    expect(result.map((item) => item.name)).toEqual(["organization"]);
    expect(result[0]).toMatchObject({
      owner: organizationOwner,
      scope: "organization",
      canUpdate: false,
      triggerType: "event",
    });

    resourceGetByPathMock.mockResolvedValue(organizationResource);
    await expect(
      setAutomationEnabledForOwner(event, owner, {
        owner: organizationOwner,
        path: "jobs/organization.md",
        enabled: false,
      }),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(resourceGetByPathMock).toHaveBeenCalledWith(
      organizationOwner,
      "jobs/organization.md",
    );
    expect(resourcePutMock).not.toHaveBeenCalled();
  });

  it("lists manual automations without automatic trigger fields", async () => {
    resourceListAllOwnersMock.mockResolvedValue([
      {
        id: "manual",
        owner,
        path: "jobs/on-demand.md",
        content: `---
schedule: "0 9 * * *"
timezone: UTC
enabled: true
triggerType: manual
event: stale.event
condition: stale condition
nextRun: 2030-01-01T09:00:00.000Z
mode: agentic
createdBy: ${owner}
---

Run on demand.`,
      },
    ]);

    const [automation] = await listAutomationsForOwner(event, owner);

    expect(automation).toMatchObject({
      triggerType: "manual",
      enabled: true,
    });
    expect(automation).not.toHaveProperty("event");
    expect(automation).not.toHaveProperty("schedule");
    expect(automation).not.toHaveProperty("timezone");
    expect(automation).not.toHaveProperty("scheduleDescription");
    expect(automation).not.toHaveProperty("condition");
    expect(automation).not.toHaveProperty("nextRun");
  });

  it("lists and updates automations for the active organization only", async () => {
    const organizationOwner = "__organization__:org-1";
    const organizationResource = {
      id: "organization",
      owner: organizationOwner,
      path: "jobs/organization.md",
      content: `---
schedule: ""
enabled: true
triggerType: event
event: test.event.fired
mode: agentic
createdBy: bob@example.com
orgId: "org-1"
appId: mail
runAs: creator
---

Organization body.`,
    };
    resourceListAllOwnersMock.mockResolvedValue([
      organizationResource,
      {
        id: "other-organization",
        owner: "__organization__:org-2",
        path: "jobs/other.md",
        content: "hidden",
      },
    ]);
    dbExecuteMock.mockResolvedValue({ rows: [{ role: "admin" }] });

    const result = await listAutomationsForOwner(event, owner);

    expect(result.map((item) => item.name)).toEqual(["organization"]);
    expect(result[0]).toMatchObject({
      owner: organizationOwner,
      canUpdate: true,
      triggerType: "event",
    });

    resourceGetByPathMock.mockResolvedValue(organizationResource);
    await setAutomationEnabledForOwner(event, owner, {
      owner: organizationOwner,
      path: "jobs/organization.md",
      enabled: false,
    });
    expect(resourceGetByPathMock).toHaveBeenCalledWith(
      organizationOwner,
      "jobs/organization.md",
    );
    expect(resourcePutMock).toHaveBeenCalledWith(
      expect.objectContaining({
        owner: organizationOwner,
        path: "jobs/organization.md",
        content: expect.stringContaining("enabled: false"),
      }),
    );
  });

  it("does not let a delegated owner update another member's shared automation", async () => {
    const resource = {
      id: "shared",
      owner: "__shared__",
      path: "jobs/shared.md",
      content: `---
schedule: "0 9 * * *"
enabled: true
createdBy: bob@example.com
orgId: org-1
appId: mail
---

Run the shared automation.`,
    };
    resourceListAllOwnersMock.mockResolvedValue([resource]);
    resourceGetByPathMock.mockResolvedValue(resource);
    dbExecuteMock.mockResolvedValue({ rows: [{ role: "admin" }] });

    await runWithRequestContext(
      {
        a2aIdentityAssurance: "org-member",
        userEmail: owner,
        orgId: "org-1",
      },
      async () => {
        const [listed] = await listAutomationsForOwner(event, owner);
        expect(listed.canUpdate).toBe(false);
        await expect(
          setAutomationEnabledForOwner(event, owner, {
            owner: "__shared__",
            path: resource.path,
            enabled: false,
          }),
        ).rejects.toMatchObject({ statusCode: 403 });
      },
    );
    expect(resourcePutMock).not.toHaveBeenCalled();
  });

  it("toggles a personal automation and refreshes event subscriptions", async () => {
    resourceGetByPathMock.mockResolvedValue({
      id: "owned",
      owner,
      path: "jobs/owned.md",
      content: `---
schedule: ""
enabled: true
triggerType: event
event: test.event.fired
mode: agentic
createdBy: ${owner}
---

Check the event.`,
    });

    const result = await setAutomationEnabledForOwner(event, owner, {
      owner,
      path: "jobs/owned.md",
      enabled: false,
    });

    expect(resourceGetByPathMock).toHaveBeenCalledWith(owner, "jobs/owned.md");
    expect(resourcePutMock).toHaveBeenCalledWith(
      expect.objectContaining({
        owner,
        path: "jobs/owned.md",
        content: expect.stringContaining("enabled: false"),
      }),
    );
    expect(refreshEventSubscriptionsMock).toHaveBeenCalled();
    expect(result.enabled).toBe(false);
  });

  it("preserves a legacy scheduled job classification when toggled", async () => {
    resourceGetByPathMock.mockResolvedValue({
      id: "legacy",
      owner,
      path: "jobs/legacy.md",
      content: `---
schedule: "0 9 * * *"
enabled: true
model: "claude-sonnet-4-5"
---

Run the legacy job.`,
    });

    await setAutomationEnabledForOwner(event, owner, {
      owner,
      path: "jobs/legacy.md",
      enabled: false,
    });

    const updatedContent = resourcePutMock.mock.calls[0][0].content as string;
    expect(updatedContent).toContain("enabled: false");
    expect(updatedContent).toContain('model: "claude-sonnet-4-5"');
    expect(updatedContent).not.toContain("triggerType:");
    expect(
      updatedContent.indexOf('model: "claude-sonnet-4-5"'),
    ).toBeGreaterThan(updatedContent.indexOf("enabled: false"));
  });

  it.each([false, true])(
    "preserves the in-flight marker or rejects a stale resume (settled: %s)",
    async (settled) => {
      const running = {
        id: "running",
        owner,
        path: "jobs/running.md",
        updatedAt: "running-version",
        content: [
          "---",
          "enabled: false",
          "pausedReason: missing_tools",
          "lastStatus: running",
          "lastHistoryId: current-firing",
          "---",
          "Run the automation.",
        ].join("\n"),
      };
      const paused = {
        ...running,
        updatedAt: "paused-version",
        content: running.content
          .replace("missing_tools", "write_tool_outcome_unknown")
          .replace("lastStatus: running", "lastStatus: paused"),
      };
      let stored = running;
      resourceGetByPathMock.mockResolvedValue(running);
      resourcePutMock.mockImplementationOnce(async (write) => {
        if (settled) stored = paused;
        if (write.expectedContent !== stored.content) return null;
        stored = { ...stored, content: write.content };
        return stored;
      });
      const resume = setAutomationEnabledForOwner(event, owner, {
        owner,
        path: running.path,
        enabled: true,
      });
      if (settled) {
        await expect(resume).rejects.toMatchObject({ statusCode: 409 });
        expect(stored).toEqual(paused);
        expect(refreshEventSubscriptionsMock).not.toHaveBeenCalled();
      } else {
        await expect(resume).resolves.toMatchObject({ enabled: true });
        expect(stored.content).toContain("lastStatus: running");
        expect(stored.content).toContain("lastHistoryId: current-firing");
      }
    },
  );

  it("rejects shared automation updates from non-creators who are not org admins", async () => {
    resourceGetByPathMock.mockResolvedValue({
      id: "shared",
      owner: "__shared__",
      path: "jobs/shared.md",
      content: `---
schedule: "0 9 * * *"
enabled: true
createdBy: bob@example.com
orgId: org-1
---

Shared body.`,
    });
    dbExecuteMock.mockResolvedValue({ rows: [] });

    await expect(
      setAutomationEnabledForOwner(event, owner, {
        owner: "__shared__",
        path: "jobs/shared.md",
        enabled: false,
      }),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(resourcePutMock).not.toHaveBeenCalled();
  });
});
