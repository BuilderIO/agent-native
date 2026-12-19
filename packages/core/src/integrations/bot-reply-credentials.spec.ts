import { describe, expect, it } from "vitest";

import {
  getRequestContext,
  runWithRequestContext,
} from "../server/request-context.js";
import { withBotReplyCredentials } from "./bot-reply-credentials.js";
import type { PlatformAdapter, PlatformRunProgress } from "./types.js";

const incoming = {
  platform: "fake",
  externalThreadId: "thread-1",
  text: "hi",
  timestamp: 1,
  platformContext: {},
};

function replyPlatform() {
  return getRequestContext()?.integrationReplyPlatform;
}

function recordingAdapter(seen: Record<string, unknown>): PlatformAdapter {
  const progress: PlatformRunProgress = {
    responseTargetRef: "first",
    onEvent() {
      seen.onEvent = replyPlatform();
    },
    async complete() {
      seen.complete = replyPlatform();
      progress.responseTargetRef = "second";
      return { status: "delivered" };
    },
    async fail() {
      seen.fail = replyPlatform();
    },
  };
  return {
    platform: "fake",
    label: "Fake",
    getRequiredEnvKeys: () => [],
    handleVerification: async () => ({ handled: false }),
    verifyWebhook: async () => true,
    parseIncomingMessage: async () => null,
    async hydrateIncomingMessage(message) {
      seen.hydrateIncomingMessage = replyPlatform();
      return message;
    },
    async hydrateIncomingIdentity(message) {
      seen.hydrateIncomingIdentity = replyPlatform();
      return message;
    },
    async sendResponse() {
      seen.sendResponse = replyPlatform();
      return { status: "delivered" };
    },
    async sendSystemNotice() {
      seen.sendSystemNotice = replyPlatform();
    },
    async postProcessingPlaceholder() {
      seen.postProcessingPlaceholder = replyPlatform();
      return null;
    },
    async startRunProgress() {
      seen.startRunProgress = replyPlatform();
      return progress;
    },
    async resumeRunProgress() {
      seen.resumeRunProgress = replyPlatform();
      return progress;
    },
    async sendMessageToTarget() {
      seen.sendMessageToTarget = replyPlatform();
    },
    formatAgentResponse: (text) => ({ text, platformContext: {} }),
    async getStatus() {
      seen.getStatus = replyPlatform();
      return {
        platform: "fake",
        label: "Fake",
        enabled: true,
        configured: true,
      };
    },
  };
}

describe("withBotReplyCredentials", () => {
  it("marks the adapter's reply calls and progress updates with the platform, and nothing else", async () => {
    const seen: Record<string, unknown> = {};
    const adapter = withBotReplyCredentials(recordingAdapter(seen), "fake");
    const message = { text: "hello", platformContext: {} };

    await runWithRequestContext(
      { userEmail: "owner@example.test", isIntegrationCaller: true },
      async () => {
        await adapter.hydrateIncomingMessage?.(incoming);
        await adapter.hydrateIncomingIdentity?.(incoming);
        await adapter.sendResponse(message, incoming);
        await adapter.sendSystemNotice?.(incoming, "notice");
        await adapter.postProcessingPlaceholder?.(incoming);
        const progress = await adapter.startRunProgress?.(incoming);
        const resumed = await adapter.resumeRunProgress?.(incoming, {
          kind: "fake",
          streamTs: "1",
        });
        await progress?.onEvent({ type: "text", text: "working" });
        await progress?.complete(message);
        await resumed?.fail?.("failed");
        await adapter.sendMessageToTarget?.(message, { destination: "999" });
        await adapter.getStatus();
        seen.afterReply = replyPlatform();
      },
    );

    expect(seen).toEqual({
      hydrateIncomingMessage: "fake",
      hydrateIncomingIdentity: "fake",
      sendResponse: "fake",
      sendSystemNotice: "fake",
      postProcessingPlaceholder: "fake",
      startRunProgress: "fake",
      resumeRunProgress: "fake",
      onEvent: "fake",
      complete: "fake",
      fail: "fake",
      sendMessageToTarget: undefined,
      getStatus: undefined,
      afterReply: undefined,
    });
  });

  it("keeps the rest of the request context and the progress's current values", async () => {
    const seen: Record<string, unknown> = {};
    const adapter = withBotReplyCredentials(recordingAdapter(seen), "fake");
    let context: Record<string, unknown> | undefined;
    const base = recordingAdapter(seen);
    const wrapped = withBotReplyCredentials(
      {
        ...base,
        async sendResponse() {
          const current = getRequestContext();
          context = {
            userEmail: current?.userEmail,
            orgId: current?.orgId,
            isIntegrationCaller: current?.isIntegrationCaller,
            integrationReplyPlatform: current?.integrationReplyPlatform,
          };
          return { status: "delivered" };
        },
      },
      "fake",
    );

    const progress = await runWithRequestContext(
      {
        userEmail: "owner@example.test",
        orgId: "org-a",
        isIntegrationCaller: true,
      },
      async () => {
        await wrapped.sendResponse(
          { text: "hello", platformContext: {} },
          incoming,
        );
        return adapter.startRunProgress?.(incoming);
      },
    );

    expect(context).toEqual({
      userEmail: "owner@example.test",
      orgId: "org-a",
      isIntegrationCaller: true,
      integrationReplyPlatform: "fake",
    });
    expect(progress?.responseTargetRef).toBe("first");
    await progress?.complete({ text: "done", platformContext: {} });
    expect(progress?.responseTargetRef).toBe("second");
  });
});
