import { ActionContractError } from "@agent-native/core/action";
import { AppConfigurationError } from "@agent-native/core/app-config";
import { beforeEach, describe, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => ({
  insert: vi.fn(),
  findById: vi.fn(),
  update: vi.fn(),
  updateSet: vi.fn(),
  snapshot: vi.fn(async () => false),
  uploadProvider: vi.fn(async () => null),
  captureError: vi.fn(),
  releaseReservation: vi.fn(),
  getAllowance: vi.fn(),
  withReservation: vi.fn(),
  writeState: vi.fn(async () => {}),
  bufferedFallbackAvailable: true,
  streamingEnabled: false,
  resolveStorage: vi.fn(),
  requireOrgAccess: vi.fn(),
  track: vi.fn(),
  findUploadedSource: vi.fn(async (): Promise<unknown> => null),
  authUserId: null as string | null,
}));

vi.mock("@agent-native/core/action", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/action")>()),
  defineAction: (action: unknown) => action,
}));
vi.mock("@agent-native/core/application-state", () => ({
  writeAppState: (...args: unknown[]) => calls.writeState(...args),
}));
vi.mock("@agent-native/core/server", () => ({
  captureError: (...args: unknown[]) => calls.captureError(...args),
}));
vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestContext: () =>
    calls.authUserId ? { authUserId: calls.authUserId } : null,
}));
vi.mock("@agent-native/core/file-upload", () => ({
  getActiveFileUploadProviderForRequest: (...args: unknown[]) =>
    calls.uploadProvider(...args),
}));
vi.mock("@agent-native/core/tracking", () => ({
  track: (...args: unknown[]) => calls.track(...args),
}));
vi.mock("../server/db/index.js", () => ({
  getDb: () => ({
    insert: () => ({ values: (...args: unknown[]) => calls.insert(...args) }),
    select: () => ({
      from: () => ({
        where: () => ({ limit: () => calls.findById() }),
      }),
    }),
    update: () => ({
      set: (...args: unknown[]) => {
        calls.updateSet(...args);
        return {
          where: (...whereArgs: unknown[]) => calls.update(...whereArgs),
        };
      },
    }),
  }),
  schema: {
    recordings: {
      id: "recordings.id",
      storageMode: "recordings.storageMode",
    },
  },
}));
vi.mock("drizzle-orm", async (importOriginal) => ({
  ...(await importOriginal<typeof import("drizzle-orm")>()),
  eq: (...args: unknown[]) => args,
}));
vi.mock("h3", async (importOriginal) => ({
  ...(await importOriginal<typeof import("h3")>()),
  createError: (options: Record<string, unknown>) =>
    Object.assign(new Error(String(options.statusMessage)), options),
}));
vi.mock("../server/lib/recording-policy.js", () => ({
  snapshotUploadRecoveryPolicy: (...args: unknown[]) => calls.snapshot(...args),
}));
vi.mock("../server/lib/hosted-clip-allowance.js", () => ({
  withReservedHostedClipAllowance: (...args: unknown[]) =>
    calls.withReservation(...args),
}));
vi.mock("../server/lib/recordings.js", () => ({
  getCurrentOwnerEmail: () => "owner@example.com",
  getDefaultRecordingVisibility: async () => "private",
  nanoid: () => "rec-1",
  requireOrganizationAccess: (...args: unknown[]) =>
    calls.requireOrgAccess(...args),
  stringifySpaceIds: () => "[]",
}));
vi.mock("../server/lib/original-capture-metadata.js", () => ({
  inheritedMotionCaptureMetadataJson: async () => null,
}));
vi.mock("./lib/recording-scope.js", () => ({
  validateRecordingScope: async () => [],
}));
vi.mock("../server/lib/video-storage.js", () => ({
  allowsSqlRecordingChunkScratch: () => calls.bufferedFallbackAvailable,
  getHostedClipRecordingAllowance: (...args: unknown[]) =>
    calls.getAllowance(...args),
  resolveClipsVideoStorage: (...args: unknown[]) =>
    calls.resolveStorage(...args),
  releaseHostedClipRecording: (...args: unknown[]) =>
    calls.releaseReservation(...args),
  STORAGE_SETUP_REQUIRED_REASON: "Storage setup required",
  HOSTED_STORAGE_UNAVAILABLE_REASON:
    "Clips hosted storage is temporarily unavailable. Try again later.",
}));
vi.mock("../server/lib/streaming-upload-mode.js", () => ({
  shouldEnableStreamingUpload: () => calls.streamingEnabled,
}));
vi.mock("../server/lib/source-fingerprint.js", () => ({
  findUploadedSourceRecording: (...args: unknown[]) =>
    calls.findUploadedSource(...args),
}));

import { personStartedContext } from "../server/lib/recording-made-by.js";
import { S3MultipartStartError } from "../server/lib/s3-upload-provider.js";
import createRecording, {
  classifyInitialUploadFailure,
} from "./create-recording";

describe("create-recording policy", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    calls.insert.mockResolvedValue(undefined);
    calls.findById.mockResolvedValue([]);
    calls.getAllowance.mockResolvedValue(null);
    calls.withReservation.mockImplementation((...args: unknown[]) => {
      const input = args[0] as {
        createRecording: (tx: {
          insert: (...tables: unknown[]) => {
            values: (...values: unknown[]) => Promise<unknown>;
          };
        }) => Promise<unknown>;
      };
      return input.createRecording({
        insert: () => ({
          values: (...values: unknown[]) => calls.insert(...values),
        }),
      });
    });
    calls.update.mockResolvedValue(undefined);
    calls.snapshot.mockResolvedValue(false);
    calls.requireOrgAccess.mockResolvedValue({ organizationId: "org-1" });
    calls.authUserId = null;
    calls.bufferedFallbackAvailable = true;
    calls.streamingEnabled = false;
    calls.resolveStorage.mockImplementation(async () => {
      const provider = await calls.uploadProvider();
      return {
        mode: "own",
        provider,
        hostedRemaining: 0,
        hostedLimit: 3,
        maxClipBytes: 250 * 1024 * 1024,
        maxClipDurationMs: 10 * 60 * 1000,
        reservationCreated: false,
      };
    });
    calls.track.mockReset();
  });

  it("says which storage each recording uses, with a duration cap only for hosted", async () => {
    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: { userEmail: string },
      ) => Promise<{ storageMode: string; maxClipDurationMs: number | null }>;
    };
    const context = { userEmail: "owner@example.com" };

    await expect(
      action.run({ id: "rec-own", recordingPlatform: "web" }, context),
    ).resolves.toMatchObject({ storageMode: "own", maxClipDurationMs: null });

    calls.resolveStorage.mockResolvedValueOnce({
      mode: "hosted",
      provider: await calls.uploadProvider(),
      hostedRemaining: 2,
      hostedLimit: 3,
      maxClipBytes: 250 * 1024 * 1024,
      maxClipDurationMs: 10 * 60 * 1000,
      reservationCreated: false,
    });
    calls.authUserId = "user-1";
    await expect(
      action.run({ id: "rec-hosted", recordingPlatform: "web" }, context),
    ).resolves.toMatchObject({
      storageMode: "hosted",
      maxClipDurationMs: 10 * 60 * 1000,
    });
    expect(calls.withReservation).toHaveBeenCalledWith(
      expect.objectContaining({ recordingId: "rec-hosted", userId: "user-1" }),
    );
  });

  it("hands a known file size to storage resolution and creates nothing when it is refused", async () => {
    const refusal = new ActionContractError("This video is 300 MB", {
      statusCode: 413,
      errorCode: "upload_too_large",
    });
    calls.resolveStorage.mockRejectedValueOnce(refusal);
    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: { userEmail: string },
      ) => Promise<unknown>;
    };

    await expect(
      action.run(
        { id: "rec-1", sizeBytes: 300 * 1024 * 1024 },
        { userEmail: "owner@example.com" },
      ),
    ).rejects.toBe(refusal);
    expect(calls.resolveStorage).toHaveBeenCalledWith(
      expect.objectContaining({
        intent: "new",
        recordingId: "rec-1",
        sizeBytes: 300 * 1024 * 1024,
      }),
    );
    expect(calls.insert).not.toHaveBeenCalled();
    expect(calls.writeState).not.toHaveBeenCalled();
  });

  it("saves the new recording's policy before initializing its upload", async () => {
    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: { userEmail: string },
      ) => Promise<unknown>;
    };

    await action.run(
      { id: "rec-1", recordingPlatform: "web" },
      { userEmail: "owner@example.com" },
    );

    expect(calls.snapshot).toHaveBeenCalledWith(
      "owner@example.com",
      "org-1",
      "rec-1",
    );
    expect(calls.snapshot.mock.invocationCallOrder[0]).toBeLessThan(
      calls.insert.mock.invocationCallOrder[0]!,
    );
    expect(calls.snapshot.mock.invocationCallOrder[0]).toBeLessThan(
      calls.uploadProvider.mock.invocationCallOrder[0]!,
    );
  });

  it.each(["policy read failed", "policy snapshot write failed"])(
    "does not create an orphan recording when %s",
    async (message) => {
      const error = new Error(message);
      calls.snapshot.mockRejectedValueOnce(error);
      const action = createRecording as unknown as {
        run: (
          args: Record<string, unknown>,
          context: { userEmail: string },
        ) => Promise<unknown>;
      };

      await expect(
        action.run(
          { id: "rec-1", recordingPlatform: "web" },
          { userEmail: "owner@example.com" },
        ),
      ).rejects.toMatchObject({
        actionContractError: true,
        errorCode: "recording_preparation_failed",
        statusCode: 503,
        details: { retryable: true, cleanupConfirmed: true },
      });

      expect(calls.insert).not.toHaveBeenCalled();
      expect(calls.uploadProvider).not.toHaveBeenCalled();
      expect(calls.writeState).not.toHaveBeenCalled();
    },
  );

  it("refuses to create a recording for an account other than the expected owner", async () => {
    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: { userEmail: string },
      ) => Promise<unknown>;
    };

    await expect(
      action.run(
        { id: "rec-1", expectedOwnerEmail: "someone-else@example.com" },
        { userEmail: "owner@example.com" },
      ),
    ).rejects.toMatchObject({
      errorCode: "recording_owner_mismatch",
      statusCode: 409,
    });
    expect(calls.insert).not.toHaveBeenCalled();

    await action.run(
      { id: "rec-1", expectedOwnerEmail: "Owner@Example.com" },
      { userEmail: "owner@example.com" },
    );
    expect(calls.insert).toHaveBeenCalledOnce();
  });

  it("returns the owner's uploaded clip of a fingerprinted file in the authorized organization instead of creating one", async () => {
    const sha256 = "a".repeat(64);
    calls.findUploadedSource.mockResolvedValueOnce({
      id: "rec-uploaded",
      organizationId: "org-1",
      status: "ready",
    });
    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: { userEmail: string },
      ) => Promise<unknown>;
    };

    await expect(
      action.run(
        { id: "rec-1", sourceHeadSha256: sha256 },
        { userEmail: "owner@example.com" },
      ),
    ).resolves.toEqual({
      id: "rec-uploaded",
      organizationId: "org-1",
      status: "ready",
      existingRecording: true,
    });
    expect(calls.findUploadedSource).toHaveBeenCalledWith(
      "owner@example.com",
      "org-1",
      sha256,
    );
    expect(calls.snapshot).not.toHaveBeenCalled();
    expect(calls.resolveStorage).not.toHaveBeenCalled();
    expect(calls.insert).not.toHaveBeenCalled();
  });

  it("creates the recording without storing the caller's fingerprint when nothing matches", async () => {
    const sha256 = "b".repeat(64);
    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: { userEmail: string },
      ) => Promise<unknown>;
    };

    await expect(
      action.run(
        { id: "rec-1", sourceHeadSha256: sha256 },
        { userEmail: "owner@example.com" },
      ),
    ).resolves.toMatchObject({ id: "rec-1", status: "uploading" });
    expect(calls.insert).toHaveBeenCalledWith(
      expect.objectContaining({ id: "rec-1" }),
    );
    expect(calls.insert).not.toHaveBeenCalledWith(
      expect.objectContaining({ sourceHeadSha256: sha256 }),
    );
  });

  it("records an agent's Clip as made by that agent, on the agent platform", async () => {
    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: Record<string, unknown>,
      ) => Promise<unknown>;
    };

    await action.run(
      { id: "rec-1", recordingSource: "agent_upload" },
      {
        userEmail: "owner@example.com",
        caller: "mcp",
        mcpClient: { name: "claude-code" },
      },
    );

    expect(calls.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        madeBy: "agent",
        madeByAgent: "Claude",
        recordingPlatform: "agent",
      }),
    );
    expect(calls.track).toHaveBeenCalledWith(
      "recording_created",
      expect.objectContaining({
        recording_platform: "agent",
        recording_source: "agent_upload",
      }),
      expect.anything(),
    );
  });

  it("records a person's recording as theirs and keeps its recorder platform", async () => {
    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: Record<string, unknown>,
      ) => Promise<unknown>;
    };

    await action.run(
      { id: "rec-1", recordingPlatform: "web" },
      { userEmail: "owner@example.com", caller: "frontend" },
    );

    expect(calls.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        madeBy: "person",
        madeByAgent: null,
        recordingPlatform: "web",
      }),
    );
  });

  it("records a Content page upload as a person's though it arrives over A2A", async () => {
    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: Record<string, unknown>,
      ) => Promise<unknown>;
    };

    await action.run(
      { id: "rec-1", recordingSource: "file_upload" },
      personStartedContext({
        userEmail: "owner@example.com",
        caller: "a2a",
        networkProtocol: "a2a",
      }),
    );

    expect(calls.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        madeBy: "person",
        madeByAgent: null,
        recordingPlatform: "unknown",
      }),
    );
  });

  it("leaves who made it unrecorded when the call doesn't say", async () => {
    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: Record<string, unknown>,
      ) => Promise<unknown>;
    };

    await action.run({ id: "rec-1" }, { userEmail: "owner@example.com" });

    expect(calls.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        madeBy: null,
        madeByAgent: null,
        recordingPlatform: "unknown",
      }),
    );
  });

  it("refuses another account's file before looking up its fingerprint", async () => {
    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: { userEmail: string },
      ) => Promise<unknown>;
    };

    await expect(
      action.run(
        {
          id: "rec-1",
          expectedOwnerEmail: "someone-else@example.com",
          sourceHeadSha256: "c".repeat(64),
        },
        { userEmail: "owner@example.com" },
      ),
    ).rejects.toMatchObject({ errorCode: "recording_owner_mismatch" });
    expect(calls.findUploadedSource).not.toHaveBeenCalled();
  });

  it("refuses a denied organization before returning a fingerprint match", async () => {
    calls.requireOrgAccess.mockRejectedValueOnce(
      Object.assign(new Error("Organization not found or access denied"), {
        statusCode: 403,
      }),
    );
    calls.findUploadedSource.mockResolvedValueOnce({
      id: "rec-uploaded",
      organizationId: "org-2",
      status: "ready",
    });
    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: { userEmail: string },
      ) => Promise<unknown>;
    };

    await expect(
      action.run(
        {
          id: "rec-1",
          organizationId: "org-denied",
          sourceHeadSha256: "d".repeat(64),
        },
        { userEmail: "owner@example.com" },
      ),
    ).rejects.toMatchObject({ errorCode: "organization_access_denied" });
    expect(calls.findUploadedSource).not.toHaveBeenCalled();
  });

  it("preserves an insert failure without publishing upload state", async () => {
    const error = new Error("recording insert failed");
    calls.insert.mockRejectedValueOnce(error);
    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: { userEmail: string },
      ) => Promise<unknown>;
    };

    await expect(
      action.run(
        { id: "rec-1", recordingPlatform: "web" },
        { userEmail: "owner@example.com" },
      ),
    ).rejects.toMatchObject({
      actionContractError: true,
      errorCode: "recording_create_failed",
      statusCode: 503,
      details: { retryable: true, cleanupConfirmed: true },
    });

    expect(calls.snapshot).toHaveBeenCalledOnce();
    expect(calls.resolveStorage).toHaveBeenCalledOnce();
    expect(calls.uploadProvider).toHaveBeenCalledOnce();
    expect(calls.findById).toHaveBeenCalledOnce();
    expect(calls.writeState).not.toHaveBeenCalled();
  });

  it("releases a confirmed hosted reservation when storage resolution fails", async () => {
    calls.authUserId = "user-1";
    calls.getAllowance.mockResolvedValueOnce({ status: "reserved" });
    calls.resolveStorage.mockRejectedValueOnce(
      new Error("storage resolution acknowledgement lost"),
    );
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: { userEmail: string },
      ) => Promise<unknown>;
    };

    await expect(
      action.run(
        { id: "rec-1", recordingPlatform: "web" },
        { userEmail: "owner@example.com" },
      ),
    ).rejects.toMatchObject({
      actionContractError: true,
      errorCode: "storage_status_unavailable",
      statusCode: 503,
      details: { retryable: true, cleanupConfirmed: true },
    });

    expect(calls.getAllowance).toHaveBeenCalledWith({
      recordingId: "rec-1",
      userId: "user-1",
    });
    expect(calls.releaseReservation).toHaveBeenCalledWith({
      recordingId: "rec-1",
      userId: "user-1",
      reason: "create_failed",
    });
    expect(calls.insert).not.toHaveBeenCalled();
  });

  it("keeps storage cleanup unconfirmed when a hosted allowance is already consumed", async () => {
    calls.authUserId = "user-1";
    calls.getAllowance.mockResolvedValueOnce({ status: "consumed" });
    calls.resolveStorage.mockRejectedValueOnce(
      new Error("storage resolution acknowledgement lost"),
    );
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: { userEmail: string },
      ) => Promise<unknown>;
    };

    await expect(
      action.run(
        { id: "rec-1", recordingPlatform: "web" },
        { userEmail: "owner@example.com" },
      ),
    ).rejects.toMatchObject({
      errorCode: "storage_status_unavailable",
      details: {
        recordingId: "rec-1",
        retryable: false,
        cleanupConfirmed: false,
      },
    });
    expect(calls.releaseReservation).not.toHaveBeenCalled();
  });

  it("does not retry an insert failure when a row may have committed", async () => {
    calls.authUserId = "user-1";
    calls.resolveStorage.mockResolvedValueOnce({
      mode: "hosted",
      provider: null,
      hostedRemaining: 2,
      hostedLimit: 3,
      maxClipBytes: 250 * 1024 * 1024,
      maxClipDurationMs: 10 * 60 * 1000,
      reservationCreated: true,
    });
    calls.insert.mockRejectedValueOnce(
      new Error("insert acknowledgement lost"),
    );
    calls.findById.mockResolvedValueOnce([{ id: "rec-1" }]);
    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: { userEmail: string },
      ) => Promise<unknown>;
    };

    await expect(
      action.run(
        { id: "rec-1", recordingPlatform: "web" },
        { userEmail: "owner@example.com" },
      ),
    ).rejects.toMatchObject({
      actionContractError: true,
      errorCode: "recording_create_failed",
      details: {
        recordingId: "rec-1",
        retryable: false,
        cleanupConfirmed: false,
      },
    });
    expect(calls.updateSet).not.toHaveBeenCalled();
    expect(calls.releaseReservation).not.toHaveBeenCalled();
  });

  it("releases a hosted reservation after confirming an insert left no row", async () => {
    calls.authUserId = "user-1";
    calls.resolveStorage.mockResolvedValueOnce({
      mode: "hosted",
      provider: null,
      hostedRemaining: 2,
      hostedLimit: 3,
      maxClipBytes: 250 * 1024 * 1024,
      maxClipDurationMs: 10 * 60 * 1000,
      reservationCreated: true,
    });
    calls.insert.mockRejectedValueOnce(new Error("recording insert failed"));
    calls.findById.mockResolvedValueOnce([]);
    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: { userEmail: string },
      ) => Promise<unknown>;
    };

    await expect(
      action.run(
        { id: "rec-1", recordingPlatform: "web" },
        { userEmail: "owner@example.com" },
      ),
    ).rejects.toMatchObject({
      errorCode: "recording_create_failed",
      details: { retryable: true, cleanupConfirmed: true },
    });
    expect(calls.releaseReservation).toHaveBeenCalledWith({
      recordingId: "rec-1",
      userId: "user-1",
      reason: "create_failed",
    });
  });

  it("does not retry permanent video storage configuration errors", async () => {
    calls.resolveStorage.mockRejectedValueOnce(
      new AppConfigurationError("Hosted storage is missing required settings."),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});
    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: { userEmail: string },
      ) => Promise<unknown>;
    };

    await expect(
      action.run(
        { id: "rec-1", recordingPlatform: "web" },
        { userEmail: "owner@example.com" },
      ),
    ).rejects.toMatchObject({
      actionContractError: true,
      errorCode: "storage_configuration_invalid",
      statusCode: 503,
      details: { retryable: false, cleanupConfirmed: true },
    });
    expect(calls.insert).not.toHaveBeenCalled();
  });

  it("preserves organization access denials as non-retryable 403s", async () => {
    calls.requireOrgAccess.mockRejectedValueOnce(
      Object.assign(new Error("Organization not found or access denied"), {
        statusCode: 403,
      }),
    );
    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: { userEmail: string },
      ) => Promise<unknown>;
    };

    await expect(
      action.run(
        { id: "rec-1", recordingPlatform: "web" },
        { userEmail: "owner@example.com" },
      ),
    ).rejects.toMatchObject({
      actionContractError: true,
      errorCode: "organization_access_denied",
      statusCode: 403,
      details: { retryable: false, cleanupConfirmed: true },
    });
    expect(calls.insert).not.toHaveBeenCalled();
  });

  it("keeps the intake claim unsafe when a hosted reservation cannot be released after insert failure", async () => {
    calls.authUserId = "user-1";
    calls.resolveStorage.mockResolvedValueOnce({
      mode: "hosted",
      provider: null,
      hostedRemaining: 2,
      hostedLimit: 3,
      maxClipBytes: 250 * 1024 * 1024,
      maxClipDurationMs: 10 * 60 * 1000,
      reservationCreated: true,
    });
    calls.insert.mockRejectedValueOnce(new Error("recording insert failed"));
    calls.releaseReservation.mockRejectedValueOnce(
      new Error("reservation release failed"),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});
    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: { userEmail: string },
      ) => Promise<unknown>;
    };

    await expect(
      action.run(
        { id: "rec-1", recordingPlatform: "web" },
        { userEmail: "owner@example.com" },
      ),
    ).rejects.toMatchObject({
      actionContractError: true,
      errorCode: "recording_create_failed",
      details: { retryable: false, cleanupConfirmed: false },
    });
    expect(calls.releaseReservation).toHaveBeenCalledWith({
      recordingId: "rec-1",
      userId: "user-1",
      reason: "create_failed",
    });
  });

  it("returns the inserted row id when upload-state initialization fails", async () => {
    calls.writeState
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("state store unavailable"));
    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: { userEmail: string },
      ) => Promise<unknown>;
    };

    await expect(
      action.run(
        { id: "rec-1", recordingPlatform: "web" },
        { userEmail: "owner@example.com" },
      ),
    ).rejects.toMatchObject({
      actionContractError: true,
      errorCode: "upload_state_initialization_failed",
      statusCode: 503,
      details: {
        recordingId: "rec-1",
        retryable: false,
        cleanupConfirmed: true,
      },
    });
    expect(calls.insert).toHaveBeenCalledOnce();
    expect(calls.updateSet).toHaveBeenLastCalledWith(
      expect.objectContaining({
        status: "failed",
        failureCode: "upload_state_initialization_failed",
      }),
    );
  });

  it("keeps upload-state failures typed when the failed status update also fails", async () => {
    calls.writeState
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("state store unavailable"));
    calls.update.mockRejectedValueOnce(
      new Error("recording update unavailable"),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});
    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: { userEmail: string },
      ) => Promise<unknown>;
    };

    await expect(
      action.run(
        { id: "rec-1", recordingPlatform: "web" },
        { userEmail: "owner@example.com" },
      ),
    ).rejects.toMatchObject({
      actionContractError: true,
      errorCode: "upload_state_initialization_failed",
      details: {
        recordingId: "rec-1",
        retryable: false,
        cleanupConfirmed: true,
      },
    });
    expect(calls.releaseReservation).not.toHaveBeenCalled();
  });

  it("preserves typed upload failures when failed-row persistence fails", async () => {
    calls.bufferedFallbackAvailable = false;
    calls.authUserId = "user-1";
    calls.resolveStorage.mockResolvedValueOnce({
      mode: "hosted",
      provider: null,
      hostedRemaining: 2,
      hostedLimit: 3,
      maxClipBytes: 250 * 1024 * 1024,
      maxClipDurationMs: 10 * 60 * 1000,
      reservationCreated: true,
    });
    calls.update.mockRejectedValueOnce(
      new Error("recording update unavailable"),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});
    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: { userEmail: string },
      ) => Promise<unknown>;
    };

    await expect(
      action.run(
        { id: "rec-1", recordingPlatform: "web" },
        { userEmail: "owner@example.com" },
      ),
    ).rejects.toMatchObject({
      actionContractError: true,
      errorCode: "streaming_upload_unavailable",
      details: {
        recordingId: "rec-1",
        retryable: false,
        cleanupConfirmed: true,
      },
    });
    expect(calls.releaseReservation).toHaveBeenCalledWith({
      recordingId: "rec-1",
      userId: "user-1",
      reason: "create_failed",
    });
  });

  it("preserves typed upload failures when failed app state cannot be written", async () => {
    calls.bufferedFallbackAvailable = false;
    calls.writeState
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("state store unavailable"));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: { userEmail: string },
      ) => Promise<unknown>;
    };

    await expect(
      action.run(
        { id: "rec-1", recordingPlatform: "web" },
        { userEmail: "owner@example.com" },
      ),
    ).rejects.toMatchObject({
      actionContractError: true,
      errorCode: "streaming_upload_unavailable",
      details: {
        recordingId: "rec-1",
        retryable: false,
        cleanupConfirmed: true,
      },
    });
  });

  it("keeps a transient Builder signed-URL authorization failure retryable", async () => {
    calls.bufferedFallbackAvailable = false;
    calls.streamingEnabled = true;
    calls.uploadProvider.mockResolvedValueOnce({
      id: "builder",
      resumable: {
        startSession: vi
          .fn()
          .mockRejectedValue(
            new Error(
              'Builder.io signed-URL request failed (401): {"message":"Authorization required"}',
            ),
          ),
      },
    });

    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: { userEmail: string },
      ) => Promise<unknown>;
    };

    await expect(
      action.run(
        {
          id: "rec-1",
          recordingPlatform: "web",
          requestStreaming: true,
        },
        { userEmail: "owner@example.com" },
      ),
    ).rejects.toMatchObject({
      actionContractError: true,
      errorCode: "multipart_start_failed",
      statusCode: 503,
      details: {
        recordingId: "rec-1",
        retryable: true,
        providerStatus: 401,
      },
    });

    expect(calls.update).toHaveBeenCalledOnce();
    expect(calls.updateSet).toHaveBeenCalledWith(
      expect.objectContaining({ failureCode: "multipart_start_failed" }),
    );
    expect(calls.writeState).toHaveBeenLastCalledWith(
      "recording-upload-rec-1",
      expect.objectContaining({
        status: "failed",
        storageSetupRequired: false,
      }),
    );
  });

  it("does not retry an uncertain hosted session start or release its reservation", async () => {
    calls.bufferedFallbackAvailable = false;
    calls.streamingEnabled = true;
    calls.authUserId = "user-1";
    const provider = {
      id: "clips-hosted",
      resumable: {
        startSession: vi
          .fn()
          .mockRejectedValue(
            new Error("connection lost while opening session"),
          ),
      },
    };
    calls.resolveStorage.mockResolvedValueOnce({
      mode: "hosted",
      provider,
      hostedRemaining: 2,
      hostedLimit: 3,
      maxClipBytes: 250 * 1024 * 1024,
      maxClipDurationMs: 10 * 60 * 1000,
      reservationCreated: true,
    });

    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: { userEmail: string },
      ) => Promise<unknown>;
    };

    await expect(
      action.run(
        {
          id: "rec-1",
          recordingPlatform: "web",
          requestStreaming: true,
        },
        { userEmail: "owner@example.com" },
      ),
    ).rejects.toMatchObject({
      actionContractError: true,
      errorCode: "multipart_start_failed",
      statusCode: 503,
      details: {
        recordingId: "rec-1",
        retryable: false,
        cleanupConfirmed: false,
      },
    });

    expect(calls.releaseReservation).not.toHaveBeenCalled();
  });

  it("marks upload cleanup unconfirmed when the hosted reservation cannot be released", async () => {
    calls.bufferedFallbackAvailable = false;
    calls.streamingEnabled = true;
    calls.authUserId = "user-1";
    calls.resolveStorage.mockResolvedValueOnce({
      mode: "hosted",
      provider: {
        id: "clips-hosted",
        resumable: {
          startSession: vi
            .fn()
            .mockRejectedValue(new Error("credentials are not configured")),
        },
      },
      hostedRemaining: 2,
      hostedLimit: 3,
      maxClipBytes: 250 * 1024 * 1024,
      maxClipDurationMs: 10 * 60 * 1000,
      reservationCreated: true,
    });
    calls.releaseReservation.mockRejectedValueOnce(
      new Error("reservation release failed"),
    );

    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: { userEmail: string },
      ) => Promise<unknown>;
    };

    await expect(
      action.run(
        {
          id: "rec-1",
          recordingPlatform: "web",
          requestStreaming: true,
        },
        { userEmail: "owner@example.com" },
      ),
    ).rejects.toMatchObject({
      actionContractError: true,
      errorCode: "storage_setup_required",
      details: {
        recordingId: "rec-1",
        retryable: false,
        cleanupConfirmed: false,
      },
    });
  });

  it("does not classify unavailable required streaming as missing storage", async () => {
    calls.bufferedFallbackAvailable = false;
    calls.streamingEnabled = false;
    calls.resolveStorage.mockResolvedValueOnce({
      mode: "own",
      provider: { id: "configured-provider" },
      reservationCreated: false,
    });

    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: { userEmail: string },
      ) => Promise<unknown>;
    };

    await expect(
      action.run(
        {
          id: "rec-1",
          mimeType: "audio/webm",
          recordingPlatform: "web",
          requestStreaming: true,
        },
        { userEmail: "owner@example.com" },
      ),
    ).rejects.toMatchObject({
      actionContractError: true,
      errorCode: "streaming_upload_unavailable",
      statusCode: 503,
      details: {
        recordingId: "rec-1",
        retryable: false,
        cleanupConfirmed: true,
      },
      message:
        "The current storage setup cannot start the resumable upload required by this recorder.",
    });

    expect(calls.updateSet).toHaveBeenLastCalledWith(
      expect.objectContaining({
        status: "failed",
        failureCode: "streaming_upload_unavailable",
      }),
    );
    expect(calls.writeState).toHaveBeenLastCalledWith(
      "recording-upload-rec-1",
      expect.objectContaining({
        status: "failed",
        storageSetupRequired: false,
      }),
    );
  });

  it("persists and reports hosted provider auth failures without exposing the provider error", async () => {
    calls.bufferedFallbackAvailable = false;
    calls.streamingEnabled = true;
    calls.authUserId = "user-1";
    const provider = {
      id: "clips-hosted",
      resumable: {
        startSession: vi.fn().mockRejectedValue(new S3MultipartStartError(403)),
      },
    };
    calls.resolveStorage.mockResolvedValueOnce({
      mode: "hosted",
      provider,
      hostedRemaining: 2,
      hostedLimit: 3,
      maxClipBytes: 250 * 1024 * 1024,
      maxClipDurationMs: 10 * 60 * 1000,
      reservationCreated: false,
    });

    const action = createRecording as unknown as {
      run: (
        args: Record<string, unknown>,
        context: { userEmail: string },
      ) => Promise<unknown>;
    };

    await expect(
      action.run(
        {
          id: "rec-1",
          recordingPlatform: "web",
          requestStreaming: true,
        },
        { userEmail: "owner@example.com" },
      ),
    ).rejects.toMatchObject({
      actionContractError: true,
      errorCode: "hosted_storage_unavailable",
      statusCode: 503,
      details: { retryable: true, cleanupConfirmed: true },
      message:
        "Clips hosted storage is temporarily unavailable. Try again later.",
    });

    expect(calls.updateSet).toHaveBeenLastCalledWith(
      expect.objectContaining({
        status: "failed",
        failureCode: "hosted_storage_unavailable",
        failureReason:
          "Clips hosted storage is temporarily unavailable. Try again later.",
      }),
    );
    expect(calls.captureError).toHaveBeenCalledWith(
      expect.any(S3MultipartStartError),
      expect.objectContaining({
        route: "/_agent-native/actions/create-recording",
        errorMessagePolicy: "omit",
        tags: expect.objectContaining({
          area: "clips-storage",
          errorCode: "hosted_storage_unavailable",
          providerStatus: "403",
          reportExpected: "true",
        }),
      }),
    );
  });

  it("keeps explicit Builder reauthorization failures setup-required", () => {
    expect(
      classifyInitialUploadFailure(
        Object.assign(new Error("Builder authorization expired"), {
          status: 401,
          errorCode: "builder_oauth_reauthorization_required",
        }),
      ),
    ).toMatchObject({
      failureCode: "storage_setup_required",
      httpStatus: 401,
    });
  });

  it("classifies confirmed rejected Builder credentials as setup-required", () => {
    expect(
      classifyInitialUploadFailure(
        Object.assign(new Error("Builder.io signed-URL request failed (401)"), {
          status: 401,
          errorCode: "builder_credentials_rejected",
        }),
      ),
    ).toMatchObject({
      failureCode: "storage_setup_required",
      httpStatus: 401,
    });
  });
});

describe("recording_created", () => {
  const action = createRecording as unknown as {
    run: (
      args: Record<string, unknown>,
      context: { userEmail: string },
    ) => Promise<unknown>;
  };
  const createdCalls = () =>
    calls.track.mock.calls.filter(([name]) => name === "recording_created");

  beforeEach(() => {
    vi.clearAllMocks();
    calls.insert.mockResolvedValue(undefined);
    calls.update.mockResolvedValue(undefined);
    calls.snapshot.mockResolvedValue(false);
    calls.bufferedFallbackAvailable = true;
    calls.streamingEnabled = false;
    calls.track.mockReset();
  });

  it("fires once after the row is inserted, naming the recording's platform", async () => {
    await action.run(
      { id: "rec-1", recordingPlatform: "desktop", hasCamera: true },
      { userEmail: "owner@example.com" },
    );

    expect(createdCalls()).toEqual([
      [
        "recording_created",
        {
          app_name: "clips",
          template_name: "clips",
          output_id: "rec-1",
          output_type: "clip",
          recording_attempt_id: "rec-1",
          recording_platform: "desktop",
          recording_source: "recorder",
          has_audio: true,
          has_camera: true,
        },
        expect.objectContaining({ userId: "owner@example.com" }),
      ],
    ]);
    expect(calls.insert.mock.invocationCallOrder[0]).toBeLessThan(
      calls.track.mock.invocationCallOrder[0]!,
    );
  });

  it("names the caller's take and source when given", async () => {
    await action.run(
      {
        id: "rec-2",
        recordingPlatform: "mobile",
        recordingSource: "local_copy_upload",
        recordingAttemptId: "local-7",
      },
      { userEmail: "owner@example.com" },
    );

    expect(createdCalls()[0][1]).toMatchObject({
      output_id: "rec-2",
      recording_attempt_id: "local-7",
      recording_platform: "mobile",
      recording_source: "local_copy_upload",
    });
  });

  it("treats desktop and extension rows without a source as recorder captures, and nothing else", async () => {
    await action.run(
      { id: "rec-ext", recordingPlatform: "extension" },
      { userEmail: "owner@example.com" },
    );
    await action.run(
      { id: "rec-web", recordingPlatform: "web" },
      { userEmail: "owner@example.com" },
    );
    await action.run(
      {
        id: "rec-desk",
        recordingPlatform: "desktop",
        recordingSource: "file_upload",
      },
      { userEmail: "owner@example.com" },
    );

    expect(
      createdCalls().map(([, props]) => [
        props.output_id,
        props.recording_source,
      ]),
    ).toEqual([
      ["rec-ext", "recorder"],
      ["rec-web", "unknown"],
      ["rec-desk", "file_upload"],
    ]);
  });

  it("attributes the native mobile app's captures by its app name, on the row and every event", async () => {
    calls.bufferedFallbackAvailable = false;

    await expect(
      action.run(
        {
          id: "rec-mob",
          sourceAppName: "Agent-Native Mobile",
          titleSource: "upload",
        },
        { userEmail: "owner@example.com" },
      ),
    ).rejects.toMatchObject({ statusCode: 503 });

    expect(calls.insert.mock.calls[0][0]).toMatchObject({
      recordingPlatform: "mobile",
    });
    expect(createdCalls()[0][1]).toMatchObject({
      recording_platform: "mobile",
      recording_source: "recorder",
    });
    const failed = calls.track.mock.calls.find(
      ([name]) => name === "recording_failed",
    );
    expect(failed?.[1]).toMatchObject({ recording_platform: "mobile" });
  });

  it("keeps an explicit platform over the app name, and leaves other apps alone", async () => {
    await action.run(
      {
        id: "rec-a",
        sourceAppName: "Agent-Native Mobile",
        recordingPlatform: "web",
      },
      { userEmail: "owner@example.com" },
    );
    await action.run(
      { id: "rec-b", sourceAppName: "Zoom" },
      { userEmail: "owner@example.com" },
    );

    expect(
      createdCalls().map(([, props]) => [
        props.output_id,
        props.recording_platform,
      ]),
    ).toEqual([
      ["rec-a", "web"],
      ["rec-b", "unknown"],
    ]);
  });

  it("reports a recording with no platform as unknown, not a guess", async () => {
    await action.run({ id: "rec-1" }, { userEmail: "owner@example.com" });

    expect(createdCalls()[0][1]).toMatchObject({
      recording_platform: "unknown",
    });
  });

  it("does not fire when no row is created", async () => {
    calls.insert.mockRejectedValueOnce(new Error("recording insert failed"));
    await expect(
      action.run(
        { id: "rec-1", recordingPlatform: "web" },
        { userEmail: "owner@example.com" },
      ),
    ).rejects.toMatchObject({
      errorCode: "recording_create_failed",
      details: { cleanupConfirmed: true },
    });

    calls.snapshot.mockRejectedValueOnce(new Error("policy read failed"));
    await expect(
      action.run(
        { id: "rec-1", recordingPlatform: "web" },
        { userEmail: "owner@example.com" },
      ),
    ).rejects.toMatchObject({
      errorCode: "recording_preparation_failed",
      details: { cleanupConfirmed: true },
    });

    await expect(
      action.run(
        { id: "rec-1", expectedOwnerEmail: "someone-else@example.com" },
        { userEmail: "owner@example.com" },
      ),
    ).rejects.toMatchObject({ errorCode: "recording_owner_mismatch" });

    expect(createdCalls()).toHaveLength(0);
  });

  it("reports unavailable required streaming after creating the row", async () => {
    calls.bufferedFallbackAvailable = false;

    await expect(
      action.run(
        { id: "rec-1", recordingPlatform: "extension" },
        { userEmail: "owner@example.com" },
      ),
    ).rejects.toMatchObject({ statusCode: 503 });

    const names = calls.track.mock.calls.map(([name]) => name);
    expect(names).toEqual(["recording_created", "recording_failed"]);
    expect(calls.track.mock.calls[1][1]).toMatchObject({
      failure_code: "streaming_upload_unavailable",
      recording_platform: "extension",
    });
  });

  it("still creates the recording when tracking throws", async () => {
    calls.track.mockImplementation(() => {
      throw new Error("tracker down");
    });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    await expect(
      action.run(
        { id: "rec-1", recordingPlatform: "web" },
        { userEmail: "owner@example.com" },
      ),
    ).resolves.toMatchObject({ id: "rec-1" });
    expect(calls.writeState).toHaveBeenCalledWith(
      "recording-upload-rec-1",
      expect.objectContaining({ status: "uploading" }),
    );
    warn.mockRestore();
  });
});
