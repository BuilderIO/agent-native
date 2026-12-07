import { beforeEach, describe, expect, it, vi } from "vitest";

const requestUserEmailMock = vi.hoisted(() => vi.fn());
const requestOrgIdMock = vi.hoisted(() => vi.fn());
const callerOwnsOrMayStartThreadMock = vi.hoisted(() => vi.fn());
const loadContextLeaveOutMock = vi.hoisted(() => vi.fn());
const setContextLeaveOutMock = vi.hoisted(() => vi.fn());

vi.mock("../../../server/request-context.js", () => ({
  getRequestUserEmail: () => requestUserEmailMock(),
  getRequestOrgId: () => requestOrgIdMock(),
  getRequestRunContext: () => undefined,
}));
vi.mock("../../run-ownership.js", () => ({
  callerOwnsOrMayStartThread: (...args: unknown[]) =>
    callerOwnsOrMayStartThreadMock(...args),
}));
vi.mock("../directives-store.js", () => ({
  loadContextLeaveOut: (...args: unknown[]) => loadContextLeaveOutMock(...args),
  setContextLeaveOut: (...args: unknown[]) => setContextLeaveOutMock(...args),
}));

const { default: listLeaveOut } = await import("./context-leave-out-list.js");
const { default: setLeaveOut } = await import("./context-leave-out-set.js");

beforeEach(() => {
  vi.clearAllMocks();
  requestUserEmailMock.mockReturnValue("ana@example.test");
  requestOrgIdMock.mockReturnValue("org-1");
  callerOwnsOrMayStartThreadMock.mockResolvedValue(true);
  loadContextLeaveOutMock.mockResolvedValue(new Set(["pages-above", "memory"]));
  setContextLeaveOutMock.mockResolvedValue(new Set(["pages-above", "memory"]));
});

describe("context-leave-out-list", () => {
  it("is a read-only GET that only the person can call", () => {
    expect(listLeaveOut.http).toEqual({ method: "GET" });
    expect(listLeaveOut.readOnly).toBe(true);
    expect(listLeaveOut.agentTool).toBe(false);
    expect(listLeaveOut.toolCallable).toBe(false);
    expect(listLeaveOut.tool.description).toMatch(
      /^List what the signed-in user left out/,
    );
    expect(listLeaveOut.tool.parameters).toMatchObject({
      properties: { threadId: { type: "string", minLength: 1 } },
      required: ["threadId"],
    });
  });

  it("lists what the owner left out of the chat, sorted", async () => {
    await expect(listLeaveOut.run({ threadId: "anas-chat" })).resolves.toEqual({
      items: ["memory", "pages-above"],
    });
    expect(callerOwnsOrMayStartThreadMock).toHaveBeenCalledWith(
      "ana@example.test",
      "anas-chat",
    );
    expect(loadContextLeaveOutMock).toHaveBeenCalledWith(
      "anas-chat",
      "ana@example.test",
    );
  });

  it("needs a signed-in user who owns the chat or may start it", async () => {
    requestUserEmailMock.mockReturnValueOnce(undefined);
    await expect(
      listLeaveOut.run({ threadId: "anas-chat" }),
    ).rejects.toMatchObject({ statusCode: 401 });

    callerOwnsOrMayStartThreadMock.mockResolvedValueOnce(false);
    await expect(
      listLeaveOut.run({ threadId: "rowans-chat" }),
    ).rejects.toMatchObject({ statusCode: 404 });
    expect(loadContextLeaveOutMock).not.toHaveBeenCalled();
  });
});

describe("context-leave-out-set", () => {
  it("is a write only the person can make, and changes nothing outside the chat", () => {
    expect(setLeaveOut.agentTool).toBe(false);
    expect(setLeaveOut.toolCallable).toBe(false);
    expect(setLeaveOut.mcpAnnotations).toEqual({
      readOnlyHint: false,
      destructiveHint: false,
      openWorldHint: false,
    });
    expect(setLeaveOut.tool.description).toMatch(
      /^Leave one item out of a chat's context/,
    );
    expect(setLeaveOut.tool.parameters).toMatchObject({
      properties: {
        threadId: { type: "string", minLength: 1 },
        item: { type: "string", pattern: "^[a-z][a-z0-9-]{1,63}$" },
        leftOut: { type: "boolean" },
      },
      required: ["threadId", "item", "leftOut"],
    });
  });

  it("saves the change for the owner in their organization and returns the chat's list, sorted", async () => {
    await expect(
      setLeaveOut.run({ threadId: "anas-chat", item: "memory", leftOut: true }),
    ).resolves.toEqual({ items: ["memory", "pages-above"] });
    expect(callerOwnsOrMayStartThreadMock).toHaveBeenCalledWith(
      "ana@example.test",
      "anas-chat",
    );
    expect(setContextLeaveOutMock).toHaveBeenCalledWith({
      threadId: "anas-chat",
      item: "memory",
      leftOut: true,
      ownerEmail: "ana@example.test",
      orgId: "org-1",
    });
  });

  it("saves with no organization when the request has none", async () => {
    requestOrgIdMock.mockReturnValueOnce(undefined);
    await setLeaveOut.run({
      threadId: "anas-chat",
      item: "memory",
      leftOut: false,
    });
    expect(setContextLeaveOutMock).toHaveBeenCalledWith(
      expect.objectContaining({ leftOut: false, orgId: null }),
    );
  });

  it("needs a signed-in user who owns the chat or may start it", async () => {
    requestUserEmailMock.mockReturnValueOnce(undefined);
    await expect(
      setLeaveOut.run({ threadId: "anas-chat", item: "memory", leftOut: true }),
    ).rejects.toMatchObject({ statusCode: 401 });

    callerOwnsOrMayStartThreadMock.mockResolvedValueOnce(false);
    await expect(
      setLeaveOut.run({
        threadId: "rowans-chat",
        item: "memory",
        leftOut: true,
      }),
    ).rejects.toMatchObject({ statusCode: 404 });
    expect(setContextLeaveOutMock).not.toHaveBeenCalled();
  });
});
