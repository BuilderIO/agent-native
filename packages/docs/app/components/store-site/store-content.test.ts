import { describe, expect, it } from "vitest";

import {
  apps,
  appsInGroup,
  appGroups,
  appScreenshots,
  featuredApps,
  morePicks,
  homeRows,
  groupForApp,
  relatedApps,
} from "./store-content";

describe("Store categories", () => {
  it("keeps both coding apps in the first developer rows alongside featured apps", () => {
    expect(featuredApps.map((app) => app.id)).toEqual([
      "excalidraw",
      "t3",
      "figcraft",
    ]);
    expect(
      appsInGroup("develop")
        .slice(0, 2)
        .map((app) => app.id),
    ).toEqual(["t3", "opencode"]);
  });
  it("features every store section on the home page with distinct apps and artwork", () => {
    const shown = [...featuredApps, ...morePicks, ...homeRows];
    expect(new Set(shown.map(groupForApp))).toEqual(
      new Set(appGroups.map((group) => group.id)),
    );
    expect(new Set(shown.map((app) => app.id)).size).toBe(12);
    for (const app of shown)
      expect(appScreenshots(app).length).toBeGreaterThan(0);
  });
  it("recommends a sibling and two other categories without repeating the current app", () => {
    for (const app of apps) {
      const picks = relatedApps(app);
      expect(picks.map((pick) => pick.id)).not.toContain(app.id);
      expect(new Set(picks.map(groupForApp)).size).toBe(3);
      expect(picks.slice(0, 1).map(groupForApp)).toEqual([groupForApp(app)]);
    }
  });
  it("mixes creative tools after removing the promos", () => {
    const remaining = apps.filter(
      (app) => !["figcraft", "photocraft", "excalidraw"].includes(app.id),
    );
    expect(
      appsInGroup("creative", remaining)
        .slice(0, 6)
        .map((app) => app.id),
    ).toEqual([
      "vectorcraft",
      "squoosh",
      "filmcraft",
      "svgedit",
      "lightcraft",
      "jspaint",
    ]);
  });
  it("keeps every app once even when one group runs out", () => {
    const ids = appGroups
      .flatMap((group) => appsInGroup(group.id))
      .map((app) => app.id);
    expect(ids.sort()).toEqual(apps.map((app) => app.id).sort());
  });
});
