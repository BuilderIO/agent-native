import { describe, expect, it } from "vitest";

import { parseScopedAppStateSessionId } from "../application-state/session-id.js";
import {
  extensionChangeMarkerSession,
  extensionChangeMarkerValue,
  parseExtensionChangeMarker,
} from "./change-marker.js";

describe("extension change markers", () => {
  it.each(["a", "b", null])(
    "keeps storage scope %s separate from an owner-only audience",
    (ownerOrgId) => {
      const target = { owner: "Case@example.test", ownerOrgId };
      const session = extensionChangeMarkerSession(target);
      if (!session) throw new Error("Missing owner session");
      expect(parseScopedAppStateSessionId(session)).toEqual({
        identity: "case@example.test",
        orgId: ownerOrgId,
      });
      const payload = extensionChangeMarkerValue(target);
      expect(payload).toEqual({ source: "extensions", owner: target.owner });
      expect(
        parseExtensionChangeMarker(session, JSON.stringify(payload)),
      ).toEqual({ owner: target.owner });
      expect(parseExtensionChangeMarker(session, null)).toEqual({
        owner: "case@example.test",
      });
    },
  );
  it("does not treat a missing owner scope as personal or use the audience for storage", () => {
    expect(() =>
      extensionChangeMarkerSession({ owner: "user@example.test", orgId: "a" }),
    ).toThrow();
    expect(extensionChangeMarkerSession({})).toBeNull();
    expect(parseExtensionChangeMarker(undefined, "bad")).toBeNull();
  });
  it("preserves explicit organization delivery", () => {
    const org = { orgId: "a" };
    expect(extensionChangeMarkerSession(org)).toBe("__org__:a");
    expect(parseExtensionChangeMarker("__org__:a", undefined)).toEqual(org);
    expect(parseExtensionChangeMarker("__org__:", undefined)).toBeNull();
    expect(extensionChangeMarkerValue(org)).toEqual({
      source: "extensions",
      orgId: "a",
    });
  });
});
