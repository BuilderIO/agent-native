import { describe, expect, it } from "vitest";

import { workspaceAppRoute } from "./workspace-app-route";

describe("workspace app routes", () => {
  // oracle-change: workspaceAppCatalogRoute was deleted with its only caller
  // gone (ENG-14478); Dispatch's own entry now links to its registry address.
  it.each(["notes", "sales ops", "nested/path", "dispatch"])(
    "keeps %s on its encoded app route",
    (id) => {
      expect(workspaceAppRoute(id)).toBe(`/apps/${encodeURIComponent(id)}`);
    },
  );
});
