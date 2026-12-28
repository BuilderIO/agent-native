import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getDb: vi.fn(),
  nanoid: vi.fn(),
  requireOrganizationAccess: vi.fn(),
  writeAppState: vi.fn(),
  selectRows: [] as unknown[][],
  transactionSelectRows: [] as unknown[][],
  transactionWhereConditions: [] as unknown[],
  execute: vi.fn(),
}));

vi.mock("@agent-native/core/action", () => ({
  defineAction: (action: unknown) => action,
  defineActionErrors: (...codes: string[]) => ({
    codes,
    fail: (message: string, errorCode: string, options = {}) => {
      throw Object.assign(new Error(message), { errorCode, ...options });
    },
    noWrite: (message: string, errorCode: string, options = {}) => {
      throw Object.assign(new Error(message), { errorCode, ...options });
    },
  }),
}));

vi.mock("@agent-native/core/application-state", () => ({
  writeAppState: (...args: unknown[]) => mocks.writeAppState(...args),
}));

vi.mock("../server/lib/recordings.js", () => ({
  nanoid: () => mocks.nanoid(),
  requireOrganizationAccess: (...args: unknown[]) =>
    mocks.requireOrganizationAccess(...args),
}));

vi.mock("../server/db/index.js", () => ({
  getDb: () => mocks.getDb(),
  schema: {
    spaces: {
      id: "spaces.id",
      organizationId: "spaces.organizationId",
      name: "spaces.name",
    },
  },
}));

vi.mock("drizzle-orm", () => ({
  and: (...conditions: unknown[]) => ({ type: "and", conditions }),
  eq: (column: unknown, value: unknown) => ({ type: "eq", column, value }),
  ne: (column: unknown, value: unknown) => ({ type: "ne", column, value }),
  sql: (strings: TemplateStringsArray, ...values: unknown[]) => ({
    strings: [...strings],
    values,
  }),
}));

import createSpace from "./create-space.js";
import renameSpace from "./rename-space.js";

const currentSpace = {
  id: "space-1",
  organizationId: "org-1",
  name: "Team Swit Space 1",
  color: "#18181B",
  iconEmoji: null,
};
const duplicateSpace = {
  ...currentSpace,
  id: "space-2",
  name: "Team Swit Space 1",
};

function selectBuilder(rows: unknown[], whereConditions?: unknown[]) {
  const result = Promise.resolve(rows);
  const builder = {
    from: vi.fn(() => builder),
    where: vi.fn((condition: unknown) => {
      whereConditions?.push(condition);
      return builder;
    }),
    limit: vi.fn(() => builder),
    then: result.then.bind(result),
  };
  return builder;
}

function createDb() {
  const transaction = vi.fn(async (run: (tx: unknown) => Promise<unknown>) => {
    const tx = {
      execute: mocks.execute,
      select: vi.fn(() =>
        selectBuilder(
          mocks.transactionSelectRows.shift() ?? [],
          mocks.transactionWhereConditions,
        ),
      ),
      insert: vi.fn(() => ({ values: vi.fn().mockResolvedValue(undefined) })),
      update: vi.fn(() => ({
        set: vi.fn(() => ({ where: vi.fn().mockResolvedValue(undefined) })),
      })),
    };
    return run(tx);
  });
  const db = {
    transaction,
    select: vi.fn(() => selectBuilder(mocks.selectRows.shift() ?? [])),
    insert: vi.fn(() => ({ values: vi.fn().mockResolvedValue(undefined) })),
    update: vi.fn(() => ({
      set: vi.fn(() => ({ where: vi.fn().mockResolvedValue(undefined) })),
    })),
  };
  return { db, transaction };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.selectRows = [];
  mocks.transactionSelectRows = [];
  mocks.transactionWhereConditions = [];
  mocks.execute.mockResolvedValue(undefined);
  mocks.getDb.mockReturnValue(undefined);
  mocks.nanoid.mockReturnValue("space-new");
  mocks.requireOrganizationAccess.mockResolvedValue({
    organizationId: "org-1",
  });
  mocks.writeAppState.mockResolvedValue(undefined);
});

describe("space name uniqueness", () => {
  it("refuses creating a space whose trimmed name already exists in the organization", async () => {
    const { db } = createDb();
    mocks.getDb.mockReturnValue(db);
    mocks.transactionSelectRows = [[duplicateSpace]];

    await expect(
      createSpace.run({ name: "  team swit space 1  " }),
    ).rejects.toMatchObject({ errorCode: "space_name_taken", statusCode: 409 });

    expect(mocks.transactionWhereConditions).toEqual([
      {
        type: "and",
        conditions: [
          { type: "eq", column: "spaces.organizationId", value: "org-1" },
          {
            strings: ["lower(trim(", ")) = lower(", ")"],
            values: ["spaces.name", "team swit space 1"],
          },
        ],
      },
    ]);
    expect(mocks.execute).toHaveBeenCalledOnce();
    expect(mocks.writeAppState).not.toHaveBeenCalled();
  });

  it("refuses renaming a space to another existing name in the organization", async () => {
    const { db } = createDb();
    mocks.getDb.mockReturnValue(db);
    mocks.selectRows = [[currentSpace]];
    mocks.transactionSelectRows = [[duplicateSpace]];

    await expect(
      renameSpace.run({
        id: currentSpace.id,
        name: duplicateSpace.name.toLowerCase(),
      }),
    ).rejects.toMatchObject({ errorCode: "space_name_taken", statusCode: 409 });

    expect(mocks.transactionWhereConditions).toEqual([
      {
        type: "and",
        conditions: [
          { type: "eq", column: "spaces.organizationId", value: "org-1" },
          { type: "ne", column: "spaces.id", value: "space-1" },
          {
            strings: ["lower(trim(", ")) = lower(", ")"],
            values: ["spaces.name", "team swit space 1"],
          },
        ],
      },
    ]);
    expect(mocks.execute).toHaveBeenCalledOnce();
    expect(mocks.writeAppState).not.toHaveBeenCalled();
  });
});
