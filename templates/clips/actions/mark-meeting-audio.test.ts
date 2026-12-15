import { expect, it, vi } from "vitest";

import markMeetingAudio from "./mark-meeting-audio";

const mocks = vi.hoisted(() => ({
  access: vi.fn(async () => ({
    role: "owner",
    resource: { ownerEmail: "owner@example.com", expiresAt: null },
  })),
  put: vi.fn(),
  limit: vi.fn(),
}));

vi.mock("@agent-native/core/application-state", () => ({
  appStatePut: mocks.put,
}));
vi.mock("@agent-native/core/sharing", () => ({ assertAccess: mocks.access }));
vi.mock("../server/db/index.js", async () => ({
  schema: await import("../server/db/schema.js"),
  getDb: () => ({
    select: () => ({
      from: () => ({
        innerJoin: () => ({ where: () => ({ limit: mocks.limit }) }),
      }),
    }),
  }),
}));

const target = { recordingId: "rec1", meetingId: "meeting1" };

it("requires the owner and a matching uploading meeting before marking the layout", async () => {
  mocks.limit.mockResolvedValueOnce([]);
  await expect(markMeetingAudio.run(target)).rejects.toThrow("No meeting");
  expect(mocks.access).toHaveBeenCalledWith("recording", "rec1", "owner");
  expect(mocks.put).not.toHaveBeenCalled();
  mocks.limit.mockResolvedValueOnce([{ id: "meeting1" }]);
  expect(await markMeetingAudio.run(target)).toEqual({
    ...target,
    layout: "mic-left-system-right",
  });
  expect(mocks.put).toHaveBeenCalledWith(
    "owner@example.com",
    "meeting-audio-layout-rec1",
    expect.objectContaining({ layout: "mic-left-system-right" }),
  );
});
