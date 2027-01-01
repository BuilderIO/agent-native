import { createHash } from "node:crypto";

import { drizzle } from "drizzle-orm/pglite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";
import {
  defineAppConfig,
  resetAppConfigForTests,
} from "../app-config/store.js";
import {
  PrivateBlobError,
  registerPrivateBlobProvider,
  setPrivateBlobPublicUploadFallbackEnabled,
  unregisterPrivateBlobProvider,
  type PrivateBlobHandle,
  type PrivateBlobProvider,
} from "../private-blob/index.js";
import { AppSecretDecryptionError } from "../secrets/errors.js";
import { runWithRequestContext } from "../server/request-context.js";
import { isStagedUploadHandle } from "./protocol.js";
import { stagedUploadChunks, stagedUploads } from "./schema.js";

const serverless = vi.hoisted(() => ({ value: false }));
let db: ReturnType<typeof drizzle>;
let postgres: Awaited<ReturnType<typeof createTestPglite>>;

vi.mock("../db/client.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db/client.js")>()),
  isServerlessRuntime: () => serverless.value,
}));
vi.mock("../db/create-get-db.js", () => ({ createGetDb: () => () => db }));
vi.mock("../db/ddl-guard.js", () => ({
  ensureTableExists: async (_name: string, sql: string) => {
    await postgres.exec(sql);
  },
  ensureIndexExists: async (_name: string, sql: string) => {
    await postgres.exec(sql);
  },
}));
vi.mock("../db/store-registry.js", () => ({
  defineStore: (definition: {
    migrations: Array<{ run: () => Promise<void> }>;
  }) => ({
    ready: async () => {
      for (const migration of definition.migrations) await migration.run();
    },
  }),
}));

const OWNER = "owner@example.com";
const OTHER = "other@example.com";
const HOUR = 60 * 60 * 1000;
const MIB = 1024 * 1024;

const blobs = new Map<string, Uint8Array>();
let nextBlob = 0;
const presign = { enabled: true };
const readUrlCalls: unknown[] = [];
const provider: PrivateBlobProvider = {
  id: "memory",
  name: "Memory",
  isConfigured: () => true,
  put: async (input) => {
    const id = `memory:${++nextBlob}`;
    blobs.set(id, new Uint8Array(input.data));
    return { id, provider: "memory", opaque: true, encrypted: false };
  },
  read: async (handle: PrivateBlobHandle) => {
    const data = blobs.get(handle.id);
    if (!data) throw new PrivateBlobError("missing", "not_found");
    return { data, handle };
  },
  getReadUrl: async (handle, options) => {
    readUrlCalls.push(options);
    return presign.enabled
      ? {
          url: `https://bucket.example.com/${handle.id}`,
          expiresAt: "2026-12-02T01:00:00.000Z",
        }
      : null;
  },
  delete: async (handle: PrivateBlobHandle) => ({
    deleted: blobs.delete(handle.id),
    provider: "memory",
  }),
};

function bytes(length: number, seed = 1): Uint8Array {
  const data = new Uint8Array(length);
  for (let index = 0; index < length; index++) {
    data[index] = (index * 31 + seed) % 251;
  }
  return data;
}

function sha256(data: Uint8Array): string {
  return createHash("sha256").update(data).digest("hex");
}

const as = <T>(userEmail: string, fn: () => Promise<T>) =>
  runWithRequestContext({ userEmail }, fn);

async function load() {
  return import("./store.js");
}

async function stage(
  data: Uint8Array,
  options: { now?: number; order?: "forward" | "reverse"; skip?: number } = {},
) {
  const store = await load();
  const started = await store.startStagedUpload(
    OWNER,
    {
      byteLength: data.byteLength,
      sha256: sha256(data),
      mimeType: "image/png",
      purpose: "design-export",
    },
    options.now,
  );
  if (!("uploadId" in started)) throw new Error("expected a new upload");
  const indexes = Array.from({ length: started.chunkCount }, (_, i) => i);
  if (options.order === "reverse") indexes.reverse();
  for (const index of indexes) {
    if (index === options.skip) continue;
    const start = index * started.chunkBytes;
    await store.putStagedUploadChunk(
      OWNER,
      started.uploadId,
      index,
      data.subarray(start, start + started.chunkBytes),
      options.now,
    );
  }
  return started;
}

async function kindOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    const { StagedUploadError } = await load();
    if (error instanceof StagedUploadError) return error.kind;
    throw error;
  }
  throw new Error("expected a StagedUploadError");
}

beforeEach(async () => {
  postgres = await createTestPglite({ reuseEmptyBootstrap: true });
  db = drizzle(postgres.db);
  blobs.clear();
  presign.enabled = true;
  readUrlCalls.length = 0;
  serverless.value = false;
  resetAppConfigForTests();
  defineAppConfig({ stagedUploads: { transportCeilingBytes: MIB } });
  registerPrivateBlobProvider(provider);
  setPrivateBlobPublicUploadFallbackEnabled(false);
});

afterEach(async () => {
  unregisterPrivateBlobProvider("memory");
  setPrivateBlobPublicUploadFallbackEnabled(true);
  resetAppConfigForTests();
  await postgres.close();
});

describe("staged uploads", () => {
  it("reads chunks back in index order whatever order they arrived in", async () => {
    const data = bytes(2 * MIB + 123);
    const started = await stage(data, { order: "reverse" });
    expect(started.chunkCount).toBe(3);
    const store = await load();
    const { handle } = await store.finishStagedUpload(OWNER, started.uploadId);
    expect(isStagedUploadHandle(handle)).toBe(true);

    const read = await as(OWNER, () => store.readStagedUpload(handle));
    expect(read.byteLength).toBe(data.byteLength);
    expect(read.sha256).toBe(sha256(data));
    expect(read.mimeType).toBe("image/png");
    expect(Buffer.compare(read.bytes, Buffer.from(data))).toBe(0);
  });

  it("refuses to finish while a chunk is missing", async () => {
    const started = await stage(bytes(2 * MIB), { skip: 1 });
    const store = await load();
    expect(
      await kindOf(store.finishStagedUpload(OWNER, started.uploadId)),
    ).toBe("incomplete");
  });

  it("refuses a read whose chunk blob has gone from storage", async () => {
    const started = await stage(bytes(2 * MIB));
    const store = await load();
    const { handle } = await store.finishStagedUpload(OWNER, started.uploadId);
    const [firstBlob] = blobs.keys();
    if (!firstBlob) throw new Error("expected a stored chunk");
    blobs.delete(firstBlob);
    expect(await kindOf(as(OWNER, () => store.readStagedUpload(handle)))).toBe(
      "incomplete",
    );
  });

  it("rejects bytes that don't match the declared hash and deletes them", async () => {
    const store = await load();
    const data = bytes(MIB);
    const started = await store.startStagedUpload(OWNER, {
      byteLength: data.byteLength,
      sha256: sha256(bytes(MIB, 2)),
      mimeType: "image/png",
      purpose: "design-export",
    });
    if (!("uploadId" in started)) throw new Error("expected a new upload");
    for (let index = 0; index < started.chunkCount; index++) {
      const start = index * started.chunkBytes;
      await store.putStagedUploadChunk(
        OWNER,
        started.uploadId,
        index,
        data.subarray(start, start + started.chunkBytes),
      );
    }
    expect(
      await kindOf(store.finishStagedUpload(OWNER, started.uploadId)),
    ).toBe("hash_mismatch");
    expect(blobs.size).toBe(0);
    expect(await db.select().from(stagedUploads)).toEqual([]);
  });

  it("binds uploads to their owner", async () => {
    const started = await stage(bytes(1000));
    const store = await load();
    expect(
      await kindOf(
        store.putStagedUploadChunk(OTHER, started.uploadId, 0, bytes(1000)),
      ),
    ).toBe("forbidden");
    expect(
      await kindOf(store.finishStagedUpload(OTHER, started.uploadId)),
    ).toBe("forbidden");
    const { handle } = await store.finishStagedUpload(OWNER, started.uploadId);
    expect(await kindOf(as(OTHER, () => store.readStagedUpload(handle)))).toBe(
      "forbidden",
    );
    await expect(
      as(OTHER, () => store.deleteStagedUploads([handle])),
    ).rejects.toBeInstanceOf(store.StagedUploadDeleteError);
    expect(blobs.size).toBe(1);
  });

  it("refuses expired uploads even before the sweep runs", async () => {
    const twoHoursAgo = Date.now() - 2 * HOUR;
    const started = await stage(bytes(1000), { now: twoHoursAgo });
    const store = await load();
    const { handle } = await store.finishStagedUpload(
      OWNER,
      started.uploadId,
      twoHoursAgo,
    );
    expect(await kindOf(as(OWNER, () => store.readStagedUpload(handle)))).toBe(
      "expired",
    );
    expect(
      await kindOf(
        store.putStagedUploadChunk(OWNER, started.uploadId, 0, bytes(1000)),
      ),
    ).toBe("expired");
  });

  it("caps each user's outstanding staged bytes", async () => {
    defineAppConfig({ stagedUploads: { perUserQuotaBytes: 1500 } });
    await stage(bytes(1000));
    const store = await load();
    const request = {
      byteLength: 1000,
      sha256: sha256(bytes(1000, 9)),
      mimeType: "image/png",
      purpose: "design-export",
    };
    expect(await kindOf(store.startStagedUpload(OWNER, request))).toBe(
      "quota_exceeded",
    );
    await expect(
      store.startStagedUpload(OTHER, request),
    ).resolves.toHaveProperty("uploadId");
  });

  it("refuses a file over the configured maximum", async () => {
    defineAppConfig({ stagedUploads: { maxUploadBytes: 999 } });
    const store = await load();
    expect(
      await kindOf(
        store.startStagedUpload(OWNER, {
          byteLength: 1000,
          sha256: sha256(bytes(1000)),
          mimeType: "image/png",
          purpose: "design-export",
        }),
      ),
    ).toBe("too_large");
  });

  it("returns the existing handle when the owner stages the same bytes again", async () => {
    const data = bytes(1000);
    const started = await stage(data);
    const store = await load();
    const { handle } = await store.finishStagedUpload(OWNER, started.uploadId);
    const again = await store.startStagedUpload(OWNER, {
      byteLength: data.byteLength,
      sha256: sha256(data),
      mimeType: "image/png",
      purpose: "design-export",
    });
    expect(again).toMatchObject({ handle });
    expect(blobs.size).toBe(1);

    const otherUser = await store.startStagedUpload(OTHER, {
      byteLength: data.byteLength,
      sha256: sha256(data),
      mimeType: "image/png",
      purpose: "design-export",
    });
    expect(otherUser).toHaveProperty("uploadId");
  });

  it("fails start with storage_unavailable when no private storage is connected", async () => {
    unregisterPrivateBlobProvider("memory");
    const store = await load();
    expect(
      await kindOf(
        store.startStagedUpload(OWNER, {
          byteLength: 1000,
          sha256: sha256(bytes(1000)),
          mimeType: "image/png",
          purpose: "design-export",
        }),
      ),
    ).toBe("storage_unavailable");
  });

  it("fails start with storage_unavailable naming a storage key it can't decrypt", async () => {
    unregisterPrivateBlobProvider("memory");
    const unreadable = new AppSecretDecryptionError({
      key: "S3_SECRET_ACCESS_KEY",
    });
    registerPrivateBlobProvider({
      ...provider,
      id: "s3",
      isConfigured: () => false,
      isConfiguredForRequest: async () => {
        throw unreadable;
      },
    });
    const store = await load();
    const error = await store
      .startStagedUpload(OWNER, {
        byteLength: 1000,
        sha256: sha256(bytes(1000)),
        mimeType: "image/png",
        purpose: "design-export",
      })
      .catch((caught: unknown) => caught);
    unregisterPrivateBlobProvider("s3");
    expect(error).toBeInstanceOf(store.StagedUploadError);
    expect(error).toMatchObject({
      kind: "storage_unavailable",
      message: unreadable.message,
      cause: unreadable,
    });
  });

  it("deletes an owner's uploads and their blobs on request", async () => {
    const started = await stage(bytes(2 * MIB));
    const store = await load();
    const { handle } = await store.finishStagedUpload(OWNER, started.uploadId);
    await as(OWNER, () => store.deleteStagedUploads([handle]));
    expect(blobs.size).toBe(0);
    expect(await db.select().from(stagedUploads)).toEqual([]);
    expect(await kindOf(as(OWNER, () => store.readStagedUpload(handle)))).toBe(
      "not_found",
    );
  });

  it("sweeps expired uploads and their blobs and keeps live ones", async () => {
    const expired = await stage(bytes(2 * MIB), { now: Date.now() - 2 * HOUR });
    const live = await stage(bytes(1000, 5));
    const store = await load();
    const result = await store.sweepExpiredStagedUploads();
    expect(result).toEqual({
      chunksRemoved: 3,
      uploadsRemoved: 1,
      failedChunks: 0,
    });
    expect(blobs.size).toBe(1);
    const rows = await db.select({ id: stagedUploads.id }).from(stagedUploads);
    expect(rows).toEqual([{ id: live.uploadId }]);
    const chunks = await db
      .select({ uploadId: stagedUploadChunks.uploadId })
      .from(stagedUploadChunks);
    expect(chunks).toEqual([{ uploadId: live.uploadId }]);
    expect(expired.chunkCount).toBe(3);
  });

  it("reports a sweep whose blob deletion failed and keeps the row for a retry", async () => {
    await stage(bytes(1000), { now: Date.now() - 2 * HOUR });
    const store = await load();
    blobs.clear();
    await expect(store.sweepExpiredStagedUploads()).rejects.toThrow(
      /could not delete 1 expired chunk blob/,
    );
    expect(await db.select().from(stagedUploadChunks)).toHaveLength(1);
  });
});

describe("server-staged bytes", () => {
  it("stores bytes as a finished upload the request user can read and link", async () => {
    const store = await load();
    const png = bytes(5000);
    const staged = await as(OWNER, () =>
      store.stageServerBytes(png, {
        purpose: "design-export-png",
        mimeType: "image/png",
      }),
    );
    expect(isStagedUploadHandle(staged.handle)).toBe(true);
    const read = await as(OWNER, () => store.readStagedUpload(staged.handle));
    expect(Buffer.compare(read.bytes, Buffer.from(png))).toBe(0);
    await expect(
      as(OWNER, () =>
        store.getStagedUploadReadUrl(staged.handle, {
          contentType: "image/png",
        }),
      ),
    ).resolves.toEqual({
      url: expect.stringMatching(/^https:\/\/bucket\.example\.com\//),
      expiresAt: "2026-12-02T01:00:00.000Z",
    });
    expect(readUrlCalls).toEqual([
      { expiresInSeconds: expect.any(Number), contentType: "image/png" },
    ]);
    const [{ expiresInSeconds }] = readUrlCalls as [
      { expiresInSeconds: number },
    ];
    expect(expiresInSeconds).toBeGreaterThan(3_500);
    expect(expiresInSeconds).toBeLessThanOrEqual(3_600);
  });

  it("answers null when storage can't hand out a link", async () => {
    presign.enabled = false;
    const store = await load();
    const staged = await as(OWNER, () =>
      store.stageServerBytes(bytes(10), {
        purpose: "design-export-png",
        mimeType: "image/png",
      }),
    );
    await expect(
      as(OWNER, () => store.getStagedUploadReadUrl(staged.handle)),
    ).resolves.toBeNull();
  });

  it("answers null for an upload that came in several chunks", async () => {
    const started = await stage(bytes(2 * MIB));
    const store = await load();
    const { handle } = await store.finishStagedUpload(OWNER, started.uploadId);
    await expect(
      as(OWNER, () => store.getStagedUploadReadUrl(handle)),
    ).resolves.toBeNull();
    expect(readUrlCalls).toEqual([]);
  });

  it("refuses another user's link", async () => {
    const store = await load();
    const staged = await as(OWNER, () =>
      store.stageServerBytes(bytes(10), {
        purpose: "design-export-png",
        mimeType: "image/png",
      }),
    );
    expect(
      await kindOf(
        as(OTHER, () => store.getStagedUploadReadUrl(staged.handle)),
      ),
    ).toBe("forbidden");
  });

  it("counts against the user's quota", async () => {
    defineAppConfig({ stagedUploads: { perUserQuotaBytes: 1500 } });
    await stage(bytes(1000));
    const store = await load();
    expect(
      await kindOf(
        as(OWNER, () =>
          store.stageServerBytes(bytes(1000, 3), {
            purpose: "design-export-png",
            mimeType: "image/png",
          }),
        ),
      ),
    ).toBe("quota_exceeded");
    expect(blobs.size).toBe(1);
  });

  it("fails with storage_unavailable when no private storage is connected", async () => {
    unregisterPrivateBlobProvider("memory");
    const store = await load();
    expect(
      await kindOf(
        as(OWNER, () =>
          store.stageServerBytes(bytes(10), {
            purpose: "design-export-png",
            mimeType: "image/png",
          }),
        ),
      ),
    ).toBe("storage_unavailable");
  });

  it("expires with the sweep like a browser upload", async () => {
    const store = await load();
    await as(OWNER, () =>
      store.stageServerBytes(bytes(10), {
        purpose: "design-export-png",
        mimeType: "image/png",
      }),
    );
    await store.sweepExpiredStagedUploads({ now: Date.now() + 2 * HOUR });
    expect(blobs.size).toBe(0);
    expect(await db.select().from(stagedUploads)).toEqual([]);
  });
});

describe("getTransportCeilingBytes", () => {
  it("defaults to 4 MB on serverless hosts and no ceiling elsewhere", async () => {
    resetAppConfigForTests();
    const store = await load();
    serverless.value = true;
    expect(store.getTransportCeilingBytes()).toBe(4 * MIB);
    serverless.value = false;
    expect(store.getTransportCeilingBytes()).toBeNull();
  });

  it("uses the app-config value over the runtime default", async () => {
    const store = await load();
    serverless.value = true;
    defineAppConfig({ stagedUploads: { transportCeilingBytes: 2 * MIB } });
    expect(store.getTransportCeilingBytes()).toBe(2 * MIB);
    defineAppConfig({ stagedUploads: { transportCeilingBytes: null } });
    expect(store.getTransportCeilingBytes()).toBeNull();
  });

  it("sizes chunks so their base64 form fits under the ceiling", async () => {
    const { stagedUploadChunkBytes } = await load();
    const chunk = stagedUploadChunkBytes(4 * MIB);
    expect(Math.ceil(chunk / 3) * 4).toBeLessThan(4 * MIB);
    expect(stagedUploadChunkBytes(null)).toBe(8 * MIB);
  });
});
