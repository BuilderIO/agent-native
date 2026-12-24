import {
  readAppState,
  writeAppState,
} from "@agent-native/core/application-state";
import { closeDbExec } from "@agent-native/core/db";
import { runWithRequestContext } from "@agent-native/core/server";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

import {
  getUploadRecoveryPolicy,
  snapshotRichRecordingPolicy,
  snapshotUploadRecoveryPolicy,
} from "./recording-policy.js";
import { recordingRequestScope } from "./recording-request-scope.js";
import {
  deleteRecordingChunks,
  listRecordingChunkKeys,
  sumRecordingChunkBytes,
} from "./recording-upload-state.js";

const lab = vi.hoisted(() => vi.fn());
vi.mock("@agent-native/core/labs/server", () => ({ getUserLabState: lab }));

const ownerEmail = "owner@example.test";
const personal = { ownerEmail, orgId: null };
const workspace = { ownerEmail, orgId: "org-a" };
const recording = "rec-1";
const key = "recording-chunks-rec-1-000000";

function scoped<T>(orgId: string | null | undefined, run: () => Promise<T>) {
  return runWithRequestContext(
    { userEmail: ownerEmail, ...recordingRequestScope(orgId) },
    run,
  );
}

beforeAll(async () => {
  vi.stubEnv("DATABASE_URL", "pglite:memory");
  await scoped(null, () => readAppState(key));
}, 60_000);

afterAll(async () => {
  await closeDbExec();
  vi.unstubAllEnvs();
});

it("writes, totals and removes a personal chunk without touching the same key in an org", async () => {
  await scoped("org-a", () => writeAppState(key, { bytes: 11 }));
  await scoped(null, () => writeAppState(key, { bytes: 3 }));
  expect(await listRecordingChunkKeys(personal, recording)).toEqual([key]);
  expect(await sumRecordingChunkBytes(personal, recording)).toBe(3);
  expect(await sumRecordingChunkBytes(workspace, recording)).toBe(11);
  const unknown = { ownerEmail, orgId: undefined };
  await expect(sumRecordingChunkBytes(unknown, recording)).rejects.toThrow(
    /explicit scope/,
  );
  await expect(deleteRecordingChunks(unknown, recording)).rejects.toThrow(
    /explicit scope/,
  );
  await expect(
    scoped(undefined, () => writeAppState(key, { bytes: 7 })),
  ).rejects.toThrow(/explicit personal scope/);
  expect(await scoped(null, () => readAppState(key))).toEqual({ bytes: 3 });
  expect(await deleteRecordingChunks(personal, recording)).toBe(1);
  expect(await scoped(null, () => readAppState(key))).toBeNull();
  expect(await scoped("org-a", () => readAppState(key))).toEqual({ bytes: 11 });
});

it("pins personal recovery and rich-track policies independently of other organizations", async () => {
  lab.mockResolvedValue({ enabled: true, source: "choice" });
  expect(await snapshotUploadRecoveryPolicy(ownerEmail, null, recording)).toBe(
    true,
  );
  expect(await snapshotRichRecordingPolicy(ownerEmail, null, recording)).toBe(
    true,
  );
  lab.mockResolvedValue({ enabled: false, source: "choice" });
  expect(
    await snapshotUploadRecoveryPolicy(ownerEmail, "org-a", recording),
  ).toBe(false);
  expect(
    await snapshotRichRecordingPolicy(ownerEmail, "org-a", recording),
  ).toBe(false);
  expect(await getUploadRecoveryPolicy(ownerEmail, null, recording)).toBe(true);
  expect(await getUploadRecoveryPolicy(ownerEmail, "org-a", recording)).toBe(
    false,
  );
  expect(await snapshotRichRecordingPolicy(ownerEmail, null, recording)).toBe(
    true,
  );
  await expect(
    getUploadRecoveryPolicy(ownerEmail, undefined, recording),
  ).rejects.toThrow(/explicit personal scope/);
  expect(lab).toHaveBeenCalledTimes(4);
});
