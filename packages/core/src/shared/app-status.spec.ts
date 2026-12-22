// oracle-change: only Alpha apps are labeled now, so the Preview and launch-app cases are gone.
import { describe, expect, it } from "vitest";

import { APP_STATUS, getAppStatus } from "./app-status.js";

describe("getAppStatus", () => {
  it("defaults unknown and unmapped apps to alpha", () => {
    expect(getAppStatus("mail")).toBe("alpha");
    expect(getAppStatus("slides")).toBe("alpha");
    expect(getAppStatus("not-a-real-app")).toBe("alpha");
    expect(getAppStatus(undefined)).toBe("alpha");
  });

  it("keeps Clips and Design as the only beta apps", () => {
    expect(APP_STATUS).toEqual({ clips: "beta", design: "beta" });
    expect(getAppStatus(" CLIPS ")).toBe("beta");
    expect(getAppStatus("design")).toBe("beta");
  });
});
