import { describe, expect, it } from "vitest";

import {
  actionChangeDedupeKey,
  actionChangeMarkerSession,
  actionChangeMarkerValue,
  parseActionChangeMarker,
} from "./action-change-marker.js";

describe("action change markers", () => {
  it("round-trips the originating browser source through durable sync", () => {
    const marker = actionChangeMarkerValue({
      actionName: "update-project",
      owner: "owner@example.com",
      requestSource: "browser-tab-1",
    });

    expect(parseActionChangeMarker("owner@example.com", marker)).toEqual({
      actionName: "update-project",
      owner: "owner@example.com",
      orgId: undefined,
      requestSource: "browser-tab-1",
    });
  });

  it("uses the marker nonce as a stable fast-path dedupe identity", () => {
    const target = {
      actionName: "update-project",
      owner: "owner@example.com",
      nonce: "marker-123",
    };

    expect(actionChangeDedupeKey(target, `action|${target.nonce}`)).toBe(
      "action|marker-123|update-project|owner@example.com|",
    );
    expect(
      parseActionChangeMarker(
        "owner@example.com",
        actionChangeMarkerValue(target),
      ),
    ).toEqual(expect.objectContaining({ nonce: "marker-123" }));
  });

  it("round-trips the resource an action changed so collaborators can be notified", () => {
    const target = {
      actionName: "update-document",
      owner: "owner@example.com",
      resourceType: "document",
      resourceId: "doc-1",
    };

    expect(
      parseActionChangeMarker(
        "owner@example.com",
        actionChangeMarkerValue(target),
      ),
    ).toEqual(expect.objectContaining(target));
    expect(actionChangeDedupeKey(target, "action|n")).toBe(
      "action|n|update-document|owner@example.com||document|doc-1",
    );
  });

  it("stores pending resource markers in distinct actor slots", () => {
    const target = {
      actionName: "update-document",
      owner: "owner@example.com",
      requestSource: "browser-tab-1",
      resourceType: "document",
      resourceId: "doc-1",
    };
    const session = actionChangeMarkerSession(target, "org-a");

    expect(session).not.toBe(actionChangeMarkerSession(target, "org-b"));
    expect(session).not.toBe(actionChangeMarkerSession(target, null));
    expect(session).not.toBe(
      actionChangeMarkerSession({ ...target, resourceId: "doc-2" }, "org-a"),
    );
    expect(session).not.toBe(
      actionChangeMarkerSession(
        { ...target, requestSource: "browser-tab-2" },
        "org-a",
      ),
    );
    expect(actionChangeMarkerSession(target, "org-a")).toBe(session);
    expect(
      parseActionChangeMarker(session, { actionName: "update-document" }),
    ).toEqual(
      expect.objectContaining({
        actionName: "update-document",
        owner: "owner@example.com",
      }),
    );
  });

  it("ignores a half-specified resource", () => {
    const marker = actionChangeMarkerValue({
      actionName: "update-document",
      owner: "owner@example.com",
      resourceType: "document",
    });

    expect(marker).not.toHaveProperty("resourceType");
    expect(
      parseActionChangeMarker("owner@example.com", {
        ...marker,
        resourceType: "document",
      }),
    ).not.toHaveProperty("resourceType");
  });
});
