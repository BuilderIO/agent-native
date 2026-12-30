import { afterEach, describe, expect, it, vi } from "vitest";

import { registerShareableResource } from "../sharing/registry.js";
import {
  AppSyncState,
  hasChangeDeliveryAccess,
  registerChangeDeliveryAccess,
  type ChangeDeliveryAccessResolver,
} from "./poll.js";
import { getRequestContext, runWithRequestContext } from "./request-context.js";

const viewer = "reader@example.test";
const ticket = {
  source: "action",
  type: "change",
  owner: viewer,
  visibility: "public",
  orgId: "a",
  resourceId: "same",
  resourceOrgId: "a",
} as const;
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("delivery of a custom row change", () => {
  it("binds live delivery and polling to the viewer and the changed row's organization", async () => {
    const resourceType = "delivery-scope";
    const snapshots: unknown[] = [];
    const policy = vi.fn<ChangeDeliveryAccessResolver>(async (id, context) => {
      const request = getRequestContext();
      snapshots.push([
        id,
        context,
        request?.userEmail,
        request?.orgId,
        request?.authCapability,
      ]);
      return context.orgId === "a" && context.userEmail === viewer;
    });
    registerChangeDeliveryAccess(resourceType, policy);
    const state = new AppSyncState();
    const a = { ...ticket, resourceType };
    const b = { ...a, resourceOrgId: "b" };
    await runWithRequestContext(
      {
        userEmail: "publisher@example.test",
        orgId: "publisher",
        authCapability: "writer",
      },
      async () => {
        expect(
          await state.resolveChangeVisibilityForUser(
            a,
            " Reader@Example.test ",
            "a",
            1000,
          ),
        ).toBe("visible");
        expect(
          await state.resolveChangeVisibilityForUser(b, viewer, "b", 1000),
        ).toBe("hidden");
      },
    );
    expect(snapshots).toEqual(
      ["a", "b"].map((orgId) => [
        "same",
        { userEmail: viewer, orgId },
        viewer,
        orgId,
        undefined,
      ]),
    );
    expect(state.canSeeChangeForUser(b, viewer, "a")).toBe(false);
    state.recordChange(a);
    state.recordChange(b);
    state.recordChange({ ...a, resourceOrgId: undefined });
    const read = (orgId: string) =>
      state.getCombinedChangesSinceForUser(0, viewer, orgId, false);
    expect((await read("a")).events).toMatchObject([
      { resourceOrgId: "a", resourceId: "same" },
    ]);
    expect((await read("b")).events).toEqual([]);
  });

  it("rejects missing or ambiguous tenant and row identities before consulting the policy", async () => {
    const policy = vi.fn(() => true);
    const resourceType = "delivery-incomplete";
    registerChangeDeliveryAccess(resourceType, policy);
    const state = new AppSyncState();
    const event = { ...ticket, resourceType };
    for (const record of [
      { ...event, resourceId: undefined },
      { ...event, resourceOrgId: undefined },
      { ...event, resourceOrgId: "b" },
      { ...event, resourceOrgId: "" },
    ]) {
      expect(state.getChangeVisibilityForUser(record, viewer, "a")).toBe(
        "hidden",
      );
      state.recordChange(record);
    }
    expect(state.getChangeVisibilityForUser(event, " ", "a")).toBe("hidden");
    expect(state.getChangeVisibilityForUser(event, viewer, undefined)).toBe(
      "hidden",
    );
    expect(
      state.getChangeVisibilityForUser(
        { ...event, resourceOrgId: " " },
        viewer,
        " ",
      ),
    ).toBe("hidden");
    expect(
      (await state.getCombinedChangesSinceForUser(0, viewer, "a", false))
        .events,
    ).toEqual([]);
    expect(policy).not.toHaveBeenCalled();
  });

  it("distinguishes a denied row from a missing decision or failed lookup even for its actor", async () => {
    const resourceType = "delivery-failure";
    registerChangeDeliveryAccess(resourceType, async (id) => {
      if (id === "throws") throw new Error("lookup failure");
      if (id === "invalid") return {} as unknown as boolean;
      return false;
    });
    const state = new AppSyncState();
    const check = (resourceId: string) =>
      state.resolveChangeVisibilityForUser(
        { ...ticket, resourceType, resourceId },
        viewer,
        "a",
        1000,
      );
    expect(await check("denied")).toBe("hidden");
    expect(await check("invalid")).toBe("unreadable");
    expect(await check("throws")).toBe("unreadable");
  });

  it("refuses invalid, conflicting or late shareable registrations", async () => {
    const policy = vi.fn(() => true);
    const register = (type: string) =>
      registerChangeDeliveryAccess(type, policy);
    expect(() => register("   ")).toThrow(
      /resource type and change-delivery resolver/,
    );
    expect(() =>
      registerChangeDeliveryAccess(
        "invalid-policy",
        null as unknown as ChangeDeliveryAccessResolver,
      ),
    ).toThrow(/resolver/);
    const resourceType = "delivery-registry";
    register(resourceType);
    register(resourceType);
    expect(hasChangeDeliveryAccess()).toBe(true);
    expect(hasChangeDeliveryAccess(resourceType)).toBe(true);
    expect(hasChangeDeliveryAccess("unknown-delivery-type")).toBe(false);
    expect(() =>
      registerChangeDeliveryAccess(resourceType, () => false),
    ).toThrow(/already registered.*delivery-registry/);
    registerShareableResource({
      type: resourceType,
      displayName: "Ticket",
      resourceTable: {},
      sharesTable: {},
      getDb: () => ({}),
    });
    expect(() => register(resourceType)).toThrow(
      /already shareable.*delivery-registry/,
    );
    const state = new AppSyncState();
    const event = { ...ticket, resourceType };
    expect(state.getChangeVisibilityForUser(event, viewer, "a")).toBe(
      "unreadable",
    );
    state.recordChange(event);
    expect(
      (await state.getCombinedChangesSinceForUser(0, viewer, "a", false))
        .events,
    ).toEqual([]);
    expect(policy).not.toHaveBeenCalled();
  });

  it("keeps a hosted feed free of custom changes while retaining ordinary notifications", () => {
    const resourceType = "delivery-hosted";
    registerChangeDeliveryAccess(resourceType, () => true);
    const state = new AppSyncState();
    vi.stubEnv("AGENT_NATIVE_REALTIME_TRANSPORT", "hosted");
    expect(() => state.recordChange({ ...ticket, resourceType })).toThrow(
      /not supported by the hosted realtime gateway/,
    );
    state.recordChange({ ...ticket, resourceType: "ordinary-event" });
    state.recordChange({ source: "settings", type: "change", owner: viewer });
    expect(state.getChangesSince(0).events).toMatchObject([
      { resourceType: "ordinary-event" },
      { source: "settings" },
    ]);
  });
});
