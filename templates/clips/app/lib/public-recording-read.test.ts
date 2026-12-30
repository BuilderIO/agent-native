import { describe, expect, it } from "vitest";

import {
  PublicRecordingReadError,
  readPublicRecording,
} from "./public-recording-read";

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

describe("readPublicRecording", () => {
  it("returns a first read's server error for the page to show", async () => {
    await expect(
      readPublicRecording(reply(500, { error: "fake outage" }), false),
    ).resolves.toEqual({
      ok: false,
      status: 500,
      data: { error: "fake outage" },
    });
  });

  it.each([500, 502, 503])(
    "throws a %s once a clip is showing, so the page keeps it",
    async (status) => {
      const read = readPublicRecording(
        reply(status, { error: "fake outage" }),
        true,
      );
      await expect(read).rejects.toBeInstanceOf(PublicRecordingReadError);
      await expect(read).rejects.toMatchObject({
        status,
        message: "fake outage",
      });
    },
  );

  it("names the status when a server error has no readable body", async () => {
    await expect(
      readPublicRecording(
        new Response("<html>Bad gateway</html>", { status: 502 }),
        true,
      ),
    ).rejects.toThrow("Clip read failed with status 502");
  });

  it.each([401, 403, 404, 409, 410, 429])(
    "returns a %s refusal even while a clip is showing",
    async (status) => {
      await expect(
        readPublicRecording(reply(status, { error: "fake refusal" }), true),
      ).resolves.toEqual({
        ok: false,
        status,
        data: { error: "fake refusal" },
      });
    },
  );

  it("returns a successful read as before", async () => {
    await expect(
      readPublicRecording(reply(200, { recording: { id: "clip-1" } }), true),
    ).resolves.toEqual({
      ok: true,
      status: 200,
      data: { recording: { id: "clip-1" } },
    });
  });
});
