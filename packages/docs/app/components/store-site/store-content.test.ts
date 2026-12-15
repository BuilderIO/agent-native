import { describe, expect, it } from "vitest";

import { apps, appsInGroup, appGroups } from "./store-content";

describe("Store categories", () => {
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
