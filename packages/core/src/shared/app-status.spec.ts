import { describe, expect, it } from "vitest";

import {
  APP_STATUS,
  getAppStatus,
  getWorkspaceAppStatus,
} from "./app-status.js";

describe("getAppStatus", () => {
  it("defaults unknown and unmapped apps to alpha", () => {
    expect(getAppStatus("mail")).toBe("alpha");
    expect(getAppStatus("not-a-real-app")).toBe("alpha");
    expect(getAppStatus(undefined)).toBe("alpha");
  });

  it("returns the mapped status for apps listed in APP_STATUS", () => {
    for (const [appId, status] of Object.entries(APP_STATUS)) {
      expect(getAppStatus(appId)).toBe(status);
      expect(getAppStatus(appId.toUpperCase())).toBe(status);
    }
  });

  it("labels Clips as beta", () => {
    expect(getAppStatus("clips")).toBe("beta");
  });
});

describe("getWorkspaceAppStatus", () => {
  it.each(["mail", "calendar", "content", "chat", "design", "dispatch"])(
    "shows no badge for %s",
    (appId) => expect(getWorkspaceAppStatus(appId)).toBeUndefined(),
  );

  it("keeps the Clips beta badge", () => {
    expect(getWorkspaceAppStatus(" CLIPS ")).toBe("beta");
  });

  it.each(["slides", "analytics", "forms", "plan", "assets", "tasks", "brain"])(
    "shows Preview for %s",
    (appId) => expect(getWorkspaceAppStatus(appId)).toBe("preview"),
  );
});
