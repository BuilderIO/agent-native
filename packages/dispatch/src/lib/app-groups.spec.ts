import { describe, expect, it } from "vitest";

import { buildAppGroups } from "./app-groups";

const labels = { pinned: "Pinned", workspace: "Apps", hosted: "Agent-Native" };
const apps = [
  { id: "mail", name: "Mail" },
  { id: "calendar", name: "Calendar" },
  { id: "slides", name: "Slides", source: "builtin" },
];
const summary = (groups: ReturnType<typeof buildAppGroups>) =>
  groups.map((group) => ({
    kind: group.kind,
    label: group.label,
    ids: group.apps.map((app) => app.id),
    emptyReason: group.emptyReason,
  }));

describe("buildAppGroups", () => {
  it("leaves out Pinned until an app is pinned", () => {
    expect(
      summary(buildAppGroups(apps, { pinnedIds: [], orderedIds: [] }, labels)),
    ).toEqual([
      {
        kind: "workspace",
        label: "Apps",
        ids: ["calendar", "mail"],
        emptyReason: null,
      },
      {
        kind: "hosted",
        label: "Agent-Native",
        ids: ["slides"],
        emptyReason: null,
      },
    ]);
  });

  it("moves pinned apps to the front in pin order and says why a group emptied", () => {
    expect(
      summary(
        buildAppGroups(
          apps,
          { pinnedIds: ["slides", "mail", "calendar"], orderedIds: [] },
          labels,
        ),
      ),
    ).toEqual([
      {
        kind: "pinned",
        label: "Pinned",
        ids: ["slides", "mail", "calendar"],
        emptyReason: null,
      },
      {
        kind: "workspace",
        label: "Apps",
        ids: [],
        emptyReason: "all-pinned",
      },
      {
        kind: "hosted",
        label: "Agent-Native",
        ids: [],
        emptyReason: "all-pinned",
      },
    ]);
  });

  it("keeps an empty workspace group and drops the hosted group when there are no hosted apps", () => {
    expect(
      summary(
        buildAppGroups([], { pinnedIds: ["mail"], orderedIds: [] }, labels),
      ),
    ).toEqual([
      { kind: "workspace", label: "Apps", ids: [], emptyReason: "no-apps" },
    ]);
  });
});
