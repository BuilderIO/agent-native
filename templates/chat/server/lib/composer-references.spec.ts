import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  search: vi.fn(),
  access: vi.fn(),
  execute: vi.fn(),
  profiles: vi.fn(),
  orgId: "org-one" as string | null,
}));
vi.mock("@agent-native/core/db", () => ({
  getDbExec: () => ({ execute: mocks.execute }),
}));
vi.mock("@agent-native/core/user-profile/server", () => ({
  getUserProfiles: mocks.profiles,
}));
vi.mock("@agent-native/core/org", () => ({
  getOrgContext: async () => ({
    email: "viewer@example.test",
    orgId: mocks.orgId,
  }),
}));
vi.mock("@agent-native/core/server", () => ({
  listThreads: mocks.list,
  searchThreads: mocks.search,
}));
vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: mocks.access,
  ForbiddenError: class ForbiddenError extends Error {},
}));
vi.mock("./composer-reference-messages.js", () => ({
  composerReferenceMessages: async () => ({
    authentication: "Sign in",
    invalid: "Invalid reference",
    unavailable: "Reference unavailable",
  }),
}));
import { ForbiddenError } from "@agent-native/core/sharing";
import type { H3Event } from "h3";

import {
  searchConversationReferences,
  searchPeopleReferences,
  validateConversationReferences,
} from "./composer-references.js";
describe("conversation references", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.orgId = "org-one";
  });
  it("searches only active members of the current org by name or email", async () => {
    mocks.execute.mockResolvedValue({
      rows: [
        { email: "ada@example.test" },
        { email: "suallen@example.test" },
        ...Array.from({ length: 30 }, (_, i) => ({
          email: `bulk${i}@example.test`,
        })),
      ],
    });
    mocks.profiles.mockResolvedValue(
      new Map([
        [
          "ada@example.test",
          { email: "ada@example.test", name: "Ada Lovelace" },
        ],
        [
          "suallen@example.test",
          { email: "suallen@example.test", name: "suallen" },
        ],
      ]),
    );
    const byName = await searchPeopleReferences(" LOVELACE ", {} as H3Event);
    expect(byName).toEqual([
      {
        id: "person:ada@example.test",
        label: "Ada Lovelace",
        description: "ada@example.test",
        refType: "person",
        refId: "ada@example.test",
        icon: "user",
      },
    ]);
    const byEmail = await searchPeopleReferences("SUALLEN@", {} as H3Event);
    expect(byEmail).toEqual([
      {
        id: "person:suallen@example.test",
        label: "suallen@example.test",
        refType: "person",
        refId: "suallen@example.test",
        icon: "user",
      },
    ]);
    expect(await searchPeopleReferences("", {} as H3Event)).toHaveLength(20);
    const call = mocks.execute.mock.calls[0];
    if (!call) throw new Error("expected people search to execute a query");
    const [query] = call;
    expect(query.args).toEqual(["org-one"]);
    expect(query.sql).toContain("federation_removal_pending_at IS NULL");
    mocks.execute.mockClear();
    mocks.orgId = null;
    expect(await searchPeopleReferences("ada", {} as H3Event)).toEqual([]);
    expect(mocks.execute).not.toHaveBeenCalled();
    await expect(searchPeopleReferences("ada")).rejects.toMatchObject({
      statusCode: 401,
    });
  });
  it("uses the active organization and bounded summary search, without loading transcripts", async () => {
    mocks.search.mockResolvedValue([
      {
        id: "thread-one",
        title: "Roadmap",
        preview: "x".repeat(800),
        threadData: "private full transcript",
      },
    ]);
    const result = await searchConversationReferences("roadmap", {} as H3Event);
    expect(mocks.search).toHaveBeenCalledWith(
      "viewer@example.test",
      "roadmap",
      20,
      { orgId: "org-one", includeExternal: false, sourceAppId: "chat" },
    );
    expect(result).toEqual([
      {
        id: "chat:thread-one",
        label: "Roadmap",
        description: "x".repeat(500),
        refType: "chat",
        refId: "thread-one",
        refPath: "/chat/thread-one",
        icon: "message",
      },
    ]);
    mocks.search.mockRejectedValueOnce(new Error("read failed"));
    await expect(
      searchConversationReferences("roadmap", {} as H3Event),
    ).rejects.toThrow("read failed");
  });
  it("rechecks withdrawn access before accepting selected conversation IDs", async () => {
    mocks.access.mockRejectedValueOnce(new ForbiddenError("revoked"));
    await expect(
      validateConversationReferences([
        {
          type: "mention",
          refType: "chat",
          refId: "thread-one",
          name: "Roadmap",
          path: "/chat/thread-one",
          source: "chat",
        },
      ]),
    ).rejects.toThrow("Reference unavailable");
    expect(mocks.access).toHaveBeenCalledWith(
      "chat_thread",
      "thread-one",
      "viewer",
      undefined,
      { skipResourceBody: true },
    );
  });
});
