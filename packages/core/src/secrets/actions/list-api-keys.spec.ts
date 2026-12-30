import { expect, it } from "vitest";

import listApiKeys from "./list-api-keys.js";

it("tells an agent when no credential switch is offered", () => {
  expect(listApiKeys.tool.description).toContain(
    '`inUse` is absent when "Restrict personal API keys" keeps the caller\'s own key unused, or when their own key is a pre-organization solo row',
  );
});
