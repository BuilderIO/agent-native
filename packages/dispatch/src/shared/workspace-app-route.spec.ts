import { describe, expect, it } from "vitest";

import { workspaceAppRoute } from "./workspace-app-route";

describe("workspace app routes", () => {
  // oracle-change: workspaceAppCatalogRoute was deleted along with its last caller.
  it.each(["notes", "sales ops", "nested/path", "dispatch"])(
    "keeps %s on its encoded app route",
    (id) => {
      expect(workspaceAppRoute(id)).toBe(`/apps/${encodeURIComponent(id)}`);
    },
  );
});
