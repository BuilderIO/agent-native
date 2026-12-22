import { H3Event } from "h3";
import { beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({
  value: null as { email: string } | null,
}));
const putChunk = vi.hoisted(() => vi.fn());
const start = vi.hoisted(() => vi.fn());

vi.mock("../server/auth.js", () => ({
  getSession: async () => session.value,
}));
vi.mock("./store.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./store.js")>()),
  getStagedUploadLimits: () => ({
    transportCeilingBytes: 1024 * 1024,
    maxUploadBytes: 50 * 1024 * 1024,
  }),
  putStagedUploadChunk: putChunk,
  startStagedUpload: start,
}));

async function send(path: string, init?: RequestInit) {
  const { createStagedUploadHandler } = await import("./route.js");
  const event = new H3Event(new Request(`http://test/${path}`, init));
  const body = await createStagedUploadHandler()(event);
  return { status: event.res.status ?? 200, headers: event.res.headers, body };
}

beforeEach(() => {
  session.value = { email: "owner@example.com" };
  putChunk.mockReset().mockResolvedValue(undefined);
  start.mockReset();
});

describe("staged upload routes", () => {
  it("requires a signed-in user", async () => {
    session.value = null;
    const response = await send("limits");
    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({ error: "forbidden" });
  });

  it("reports the host limits", async () => {
    const response = await send("limits");
    expect(response.body).toEqual({
      transportCeilingBytes: 1024 * 1024,
      maxUploadBytes: 50 * 1024 * 1024,
    });
  });

  it("passes raw chunk bytes through unchanged", async () => {
    const bytes = new Uint8Array([0, 255, 128, 10, 13, 0xc3, 0x28]);
    const response = await send("chunk?uploadId=abc&index=2", {
      method: "PUT",
      headers: { "content-type": "application/octet-stream" },
      body: bytes,
    });
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ index: 2 });
    expect(putChunk).toHaveBeenCalledTimes(1);
    const [owner, uploadId, index, data] = putChunk.mock.calls[0] ?? [];
    expect([owner, uploadId, index]).toEqual(["owner@example.com", "abc", 2]);
    expect(Array.from(data as Uint8Array)).toEqual(Array.from(bytes));
  });

  it("refuses a chunk larger than the chunk size before storing it", async () => {
    const response = await send("chunk?uploadId=abc&index=0", {
      method: "PUT",
      headers: { "content-type": "application/octet-stream" },
      body: new Uint8Array(1024 * 1024),
    });
    expect(response.status).toBe(413);
    expect(response.body).toMatchObject({ error: "too_large" });
    expect(putChunk).not.toHaveBeenCalled();
  });

  it("answers a store refusal with its kind and status", async () => {
    const { StagedUploadError } = await import("./store.js");
    start.mockRejectedValue(
      new StagedUploadError("quota_exceeded", "Too many staged bytes."),
    );
    const response = await send("start", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ byteLength: 1 }),
    });
    expect(response.status).toBe(413);
    expect(response.body).toEqual({
      error: "quota_exceeded",
      message: "Too many staged bytes.",
    });
  });

  it("answers 405 for the wrong method on a known route", async () => {
    const response = await send("start");
    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("POST");
  });
});
