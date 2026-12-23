import { describe, expect, it } from "vitest";

import { normalizeOptionalToolPlaceholders } from "./optional-placeholders.js";

const schema = {
  type: "object",
  properties: {
    title: { type: "string" },
    note: { type: ["string", "null"] },
    tags: { type: "array", items: { type: "string" } },
  },
};
const entry = { nullPaddingSafeEmptyFields: ["tags"] };

describe("null padding on an action with safe-empty fields", () => {
  it("strips a call padded only with nulls", () => {
    expect(
      normalizeOptionalToolPlaceholders(
        schema,
        { title: null, note: null },
        entry,
      ),
    ).toEqual({ input: {}, changed: true });
  });

  it("refuses a nullable null beside a safe empty value", () => {
    const input = { title: null, note: null, tags: [] };
    expect(
      normalizeOptionalToolPlaceholders(schema, input, entry),
    ).toMatchObject({
      input,
      changed: false,
      error: { errorCode: "ambiguous_tool_placeholders" },
    });
  });
});
