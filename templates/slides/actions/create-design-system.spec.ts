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
  it.each([0, 1001])(
    "rejects an out-of-range numeric weight of %s before storage",
    async (headingWeight) => {
      mocks.enabled.mockResolvedValue(true);
      await expect(
        action.run({
          title: "Invalid",
          data: systemData(headingWeight, "400"),
        }),
      ).rejects.toThrow(/typography\.headingWeight must be between/);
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
