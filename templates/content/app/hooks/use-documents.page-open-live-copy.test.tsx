// @vitest-environment happy-dom

import type { ContentDatabaseItem } from "@shared/api";
import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const host = vi.hoisted(() => ({
  prefetchCollabState: vi.fn(),
  openAiApp: false,
}));

vi.mock("@agent-native/core/client/collab/prefetch", () => ({
  prefetchCollabState: host.prefetchCollabState,
}));
vi.mock("@agent-native/core/client/agent-chat", () => ({
  isOpenAiMcpAppHost: () => host.openAiApp,
}));
vi.mock("@agent-native/core/client/host", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/host")>()),
  isEmbedMcpChatBridgeActive: () => false,
}));
vi.mock("@agent-native/core/client/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/hooks")>()),
  callAction: () => new Promise(() => {}),
  callActionWithRetry: () => new Promise(() => {}),
}));

import {
  startDatabaseItemPreviewReads,
  startPageOpenDocumentReads,
} from "./use-documents";

function row(documentId: string): ContentDatabaseItem {
  return {
    databaseId: "board",
    document: { id: documentId },
    properties: [],
  } as unknown as ContentDatabaseItem;
}

let queryClient: QueryClient;

beforeEach(() => {
  host.prefetchCollabState.mockReset();
  host.openAiApp = false;
  queryClient = new QueryClient();
});

afterEach(() => {
  queryClient.clear();
});

describe("a page open's live copy read", () => {
  it("starts beside the page read when a page opens", () => {
    startPageOpenDocumentReads(queryClient, "page-1");

    expect(host.prefetchCollabState).toHaveBeenCalledWith("page-1");
  });

  it("starts when a collection row opens in its panel", () => {
    startDatabaseItemPreviewReads(queryClient, row("row-1"), "board-page");

    expect(host.prefetchCollabState).toHaveBeenCalledWith("row-1");
  });

  it("waits for the open when the pointer only rests on a row", () => {
    startDatabaseItemPreviewReads(queryClient, row("row-2"), "board-page", {
      reviewReads: false,
    });

    expect(host.prefetchCollabState).not.toHaveBeenCalled();
  });

  it("isn't started inside a chat app's widget", () => {
    host.openAiApp = true;

    startPageOpenDocumentReads(queryClient, "page-2");

    expect(host.prefetchCollabState).not.toHaveBeenCalled();
  });
});
