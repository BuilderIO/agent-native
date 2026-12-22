import { getRequestUserEmail } from "@agent-native/core/server/request-context";
import { resolveAccess } from "@agent-native/core/sharing";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { assertPreviewInvite } from "./app-preview-access";

const inviteRows = vi.hoisted(() => vi.fn());

vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestUserEmail: vi.fn(),
}));
vi.mock("@agent-native/core/sharing", () => ({ resolveAccess: vi.fn() }));
vi.mock("../db/index.js", () => ({
  schema: {
    designShares: {
      resourceId: "resource_id",
      principalType: "principal_type",
      principalId: "principal_id",
    },
  },
  getDb: () => ({
    select: () => ({
      from: () => ({ where: () => ({ limit: inviteRows }) }),
    }),
  }),
}));

function mockRole(role: "owner" | "viewer") {
  vi.mocked(resolveAccess).mockResolvedValue({ role, resource: {} } as never);
}

describe("assertPreviewInvite", () => {
  beforeEach(() => {
    vi.mocked(getRequestUserEmail).mockReturnValue("pat@example.com");
    mockRole("viewer");
    inviteRows.mockResolvedValue([]);
  });

  it("opens for an invited person", async () => {
    inviteRows.mockResolvedValue([{ id: "d1" }]);
    await expect(assertPreviewInvite("d1")).resolves.toBeUndefined();
  });

  it("opens for the owner", async () => {
    mockRole("owner");
    await expect(assertPreviewInvite("d1")).resolves.toBeUndefined();
  });

  it("refuses someone who can read the design but was not invited", async () => {
    await expect(assertPreviewInvite("d1")).rejects.toMatchObject({
      errorCode: "invite_required",
    });
  });

  it("refuses a signed-out visitor", async () => {
    vi.mocked(getRequestUserEmail).mockReturnValue(undefined);
    await expect(assertPreviewInvite("d1")).rejects.toMatchObject({
      errorCode: "sign_in_required",
    });
  });
});
