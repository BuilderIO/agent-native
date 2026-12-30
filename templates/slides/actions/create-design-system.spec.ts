import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  enabled: vi.fn(),
  db: vi.fn(),
  insert: vi.fn(),
}));
vi.mock("@agent-native/core/feature-flags", () => ({
  isFeatureFlagEnabled: mocks.enabled,
}));
vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestUserEmail: () => "member@example.com",
  getRequestOrgId: () => "org-example",
}));
vi.mock("../server/db/index.js", () => ({
  getDb: mocks.db,
  schema: {
    designSystems: { id: "id", ownerEmail: "ownerEmail", orgId: "orgId" },
  },
}));
import action from "./create-design-system.js";
import update from "./update-design-system.js";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.db.mockReturnValue({
    select: () => ({
      from: () => ({ where: () => ({ limit: async () => [] }) }),
    }),
    insert: () => ({ values: mocks.insert }),
  });
});

function systemData(
  headingWeight: string | number,
  bodyWeight: string | number,
) {
  const colors = Object.fromEntries(
    [
      "primary",
      "secondary",
      "accent",
      "background",
      "surface",
      "text",
      "textMuted",
    ].map((key) => [key, "black"]),
  );

  return JSON.stringify({
    colors,
    typography: {
      headingFont: "Inter",
      bodyFont: "Inter",
      headingWeight,
      bodyWeight,
    },
  });
}

describe("create-design-system", () => {
  it("rejects off before reading or writing the database", async () => {
    mocks.enabled.mockResolvedValue(false);
    await expect(
      action.run({ title: "Example", data: "{}" }),
    ).rejects.toMatchObject({
      errorCode: "design_system_workflows_disabled",
      statusCode: 403,
    });
    expect(mocks.db).not.toHaveBeenCalled();
  });
  it.each([
    ["{", undefined, "data must be a valid JSON string"],
    [
      "{}",
      undefined,
      "data is missing required design system field(s): colors, typography",
    ],
    [
      systemData(0, "400"),
      undefined,
      "typography.headingWeight must be between 1 and 1000",
    ],
    [
      systemData("600", 1001),
      undefined,
      "typography.bodyWeight must be between 1 and 1000",
    ],
    [systemData(600, 400), "{", "assets must be a valid JSON string"],
  ] as const)(
    "returns a caller-readable error for %s and assets %s",
    async (data, assets, message) => {
      mocks.enabled.mockResolvedValue(true);
      const error = {
        message,
        statusCode: 400,
        errorCode: "invalid_design_system",
      };
      await expect(
        action.run({ title: "Invalid", data, assets }),
      ).rejects.toMatchObject(error);
      await expect(
        update.run({ id: "example", data, assets }),
      ).rejects.toMatchObject(error);
      expect(mocks.db).not.toHaveBeenCalled();
    },
  );
  it.each([
    ["600", "400"],
    [650, 380],
  ])(
    "saves weights %s and %s as strings on the first owned system",
    async (headingWeight, bodyWeight) => {
      mocks.enabled.mockResolvedValue(true);
      await action.run({
        title: "Example",
        data: systemData(headingWeight, bodyWeight),
      });
      const insert = mocks.insert.mock.calls.at(0);
      if (!insert) throw new Error("Expected a saved design system");
      const saved = JSON.parse(insert[0].data);
      expect(saved.typography).toEqual({
        headingFont: "Inter",
        bodyFont: "Inter",
        headingWeight: String(headingWeight),
        bodyWeight: String(bodyWeight),
      });
      expect(mocks.insert).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Example",
          ownerEmail: "member@example.com",
          orgId: "org-example",
          isDefault: true,
        }),
      );
    },
  );
});
