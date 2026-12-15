import { createHash } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./api-path.js", () => ({ agentNativePath: (path: string) => path }));

const LIMITS = { transportCeilingBytes: 1024 * 1024, maxUploadBytes: 1 << 26 };
const fetchMock = vi.fn<typeof fetch>();

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

beforeEach(() => {
  vi.resetModules();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("stageUpload", () => {
  it("hashes, uploads every chunk and returns the finished handle", async () => {
    const data = new Uint8Array(10).map((_, i) => i);
    const received = new Map<number, number[]>();
    let startBody: unknown;
    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.endsWith("/start")) {
        startBody = JSON.parse(String(init?.body));
        return json(
          {
            ...LIMITS,
            uploadId: "u1",
            chunkBytes: 4,
            chunkCount: 3,
            expiresAt: 1,
          },
          201,
        );
      }
      if (url.includes("/chunk?")) {
        const index = Number(
          new URL(url, "http://x").searchParams.get("index"),
        );
        const bytes = new Uint8Array(await (init?.body as Blob).arrayBuffer());
        received.set(index, Array.from(bytes));
        return json({ index });
      }
      return json({ handle: "staged-upload:h", expiresAt: 1 });
    });
    const { stageUpload, getTransportCeilingBytes } =
      await import("./staged-upload.js");
    const progress: number[] = [];
    const result = await stageUpload(new Blob([data], { type: "image/png" }), {
      purpose: "design-export",
      onProgress: (sent) => progress.push(sent),
    });
    expect(result).toEqual({ handle: "staged-upload:h" });
    expect(startBody).toEqual({
      byteLength: 10,
      sha256: createHash("sha256").update(data).digest("hex"),
      mimeType: "image/png",
      purpose: "design-export",
    });
    expect(received).toEqual(
      new Map([
        [0, [0, 1, 2, 3]],
        [1, [4, 5, 6, 7]],
        [2, [8, 9]],
      ]),
    );
    expect(progress.at(-1)).toBe(10);
    await expect(getTransportCeilingBytes()).resolves.toBe(1024 * 1024);
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  it("returns an existing handle without uploading again", async () => {
    fetchMock.mockResolvedValue(
      json({ ...LIMITS, handle: "staged-upload:existing", expiresAt: 1 }),
    );
    const { stageUpload } = await import("./staged-upload.js");
    await expect(
      stageUpload(new Blob(["abc"]), { purpose: "design-export" }),
    ).resolves.toEqual({ handle: "staged-upload:existing" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("throws the server's error kind", async () => {
    fetchMock.mockResolvedValue(
      json({ error: "storage_unavailable", message: "No storage." }, 503),
    );
    const { stageUpload, StagedUploadClientError } =
      await import("./staged-upload.js");
    const failure = await stageUpload(new Blob(["abc"]), {
      purpose: "design-export",
    }).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(StagedUploadClientError);
    expect(failure).toMatchObject({ kind: "storage_unavailable", status: 503 });
  });

  it("tells a non-JSON failure apart from a server error kind", async () => {
    fetchMock.mockResolvedValue(
      new Response("<html>bad gateway</html>", { status: 502 }),
    );
    const { getTransportCeilingBytes } = await import("./staged-upload.js");
    await expect(getTransportCeilingBytes()).rejects.toMatchObject({
      kind: "unexpected_response",
      status: 502,
    });
  });
});
