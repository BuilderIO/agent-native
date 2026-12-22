import { callAction } from "@agent-native/core/client/hooks";
import { beforeEach, expect, it, vi } from "vitest";

import { recordedToast as toast } from "@/test-support/sonner-shaped-toast";

import { runApplyToSource, type ApplyToSourceArgs } from "./apply-to-source";

vi.mock("@agent-native/core/client/hooks", () => ({
  callAction: vi.fn(),
  actionErrorCode: vi.fn(),
}));
vi.mock("@agent-native/toolkit/ui/base-ui/toast", async () => {
  const { sonnerShapedToast } =
    await import("@/test-support/sonner-shaped-toast");
  const recorded = (() => ({ toast: { error: vi.fn(), success: vi.fn() } }))();
  return { toast: sonnerShapedToast(recorded.toast) };
});

const revision = {
  designId: "design",
  connectionId: "connection",
  path: "screen.css",
  versionHash: "1".repeat(64),
};
function sourceArgs() {
  return {
    activeLocalhostConnectionId: revision.connectionId,
    activeLocalhostRelPath: revision.path,
    snapshot: {
      url: "http://localhost/screen.css",
      html: "",
      sourceRevision: revision,
    },
    onWritten: vi.fn(),
    canEditDesign: true,
    id: revision.designId,
    latestActiveContentRef: { current: "body { margin: 0; }" },
    requestLocalhostWrite: vi.fn<ApplyToSourceArgs["requestLocalhostWrite"]>(),
    setApplyToSourcePending: vi.fn(),
    stripEditorOnlyAttributes: (value: string) => value,
    t: (key: string) => key,
  } satisfies ApplyToSourceArgs;
}

beforeEach(() => vi.clearAllMocks());

it.each([
  { sourceReadError: "Disconnected" },
  { sourceRevision: { ...revision, designId: "other" } },
  { sourceRevision: { ...revision, connectionId: "other" } },
  { sourceRevision: { ...revision, path: "other.css" } },
])(
  "requires a verified opening revision for the requested target (%j)",
  (snapshot) => {
    const args = sourceArgs();
    runApplyToSource({
      ...args,
      snapshot: {
        url: args.snapshot.url,
        html: args.snapshot.html,
        ...snapshot,
      },
    });
    expect(toast.error).toHaveBeenCalledOnce();
    expect(args.requestLocalhostWrite).not.toHaveBeenCalled();
    expect(callAction).not.toHaveBeenCalled();
  },
);

it.each([{ written: false }, { versionHash: "" }, { relPath: "other.css" }])(
  "does not advance the revision on an unconfirmed receipt (%j)",
  async (overrides) => {
    const args = sourceArgs();
    vi.mocked(callAction).mockResolvedValueOnce({
      designId: revision.designId,
      relPath: revision.path,
      written: true,
      versionHash: "2".repeat(64),
      ...overrides,
    });
    runApplyToSource(args);
    const consent = args.requestLocalhostWrite.mock.lastCall?.[0];
    if (!consent) throw new Error("Expected write consent to be requested");
    consent.onGranted({
      grantId: "grant",
      rootPath: "/project",
      grantedUntil: "2099-01-01T00:00:00.000Z",
    });
    await vi.waitFor(() =>
      expect(args.setApplyToSourcePending).toHaveBeenLastCalledWith(false),
    );
    expect(args.onWritten).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledOnce();
  },
);
