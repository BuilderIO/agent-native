import { describe, expect, it } from "vitest";

import {
  inputSchemaVerdictData,
  recordInputSchemaVerdict,
  recordInputSchemaVerdictData,
  UninterpretedSchema,
  UnusableSchemaError,
  usableInputSchema,
} from "./unusable-schema.js";

describe("input schema verdict data", () => {
  it("is absent for a tool with no recorded verdict", () => {
    expect(inputSchemaVerdictData({ parameters: {} })).toBeUndefined();
  });

  it("reads the verdict when the tool's parameters are first read", () => {
    const tool = {
      get parameters() {
        recordInputSchemaVerdict(
          tool,
          new UnusableSchemaError(
            "/properties/x",
            "has a const no enum allows",
          ),
        );
        return {};
      },
    };

    expect(inputSchemaVerdictData(tool)).toEqual({
      path: "/properties/x",
      reason: "has a const no enum allows",
    });
  });

  it("carries an unusable schema to another tool", () => {
    const from = {};
    recordInputSchemaVerdict(from, new UnusableSchemaError("/a", "is invalid"));
    const to = { parameters: { type: "object" } };

    recordInputSchemaVerdictData(to, inputSchemaVerdictData(from)!);

    const verdict = usableInputSchema({ tool: to }, (parameters) => parameters);
    expect(verdict).toBeInstanceOf(UnusableSchemaError);
    expect(verdict).toMatchObject({ path: "/a", reason: "is invalid" });
  });

  it("carries an unread dialect to another tool", () => {
    const dialect = "https://example.com/dialect";
    const from = {};
    recordInputSchemaVerdict(from, new UninterpretedSchema({}, dialect));
    const to = { parameters: { type: "object" } };

    expect(inputSchemaVerdictData(from)).toEqual({ dialect });
    recordInputSchemaVerdictData(to, inputSchemaVerdictData(from)!);

    expect(usableInputSchema({ tool: to }, (parameters) => parameters)).toEqual(
      { type: "object", $schema: dialect },
    );
  });
});
