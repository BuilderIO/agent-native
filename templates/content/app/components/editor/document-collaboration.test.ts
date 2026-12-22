import { describe, expect, it } from "vitest";

import {
  isViewOnlyGitHubPage,
  shouldUseLiveDocumentCollaboration,
} from "./document-collaboration";

describe("document collaboration host policy", () => {
  it("uses the live transport in the signed-in Content editor", () => {
    expect(
      shouldUseLiveDocumentCollaboration({
        isLocalFileDocument: false,
        mcpDirectoryWidgetReadOnly: false,
      }),
    ).toBe(true);
  });

  it("uses the saved snapshot for a verified directory widget read", () => {
    expect(
      shouldUseLiveDocumentCollaboration({
        isLocalFileDocument: false,
        mcpDirectoryWidgetReadOnly: true,
      }),
    ).toBe(false);
  });

  it("shows a GitHub-synced page from its saved body", () => {
    expect(
      shouldUseLiveDocumentCollaboration({
        isLocalFileDocument: false,
        isViewOnlyGitHubDocument: true,
        mcpDirectoryWidgetReadOnly: false,
      }),
    ).toBe(false);
  });

  it("treats only view-only GitHub pages as read-only", () => {
    expect(
      isViewOnlyGitHubPage({ mode: "github", url: "https://github.com/a/b" }),
    ).toBe(true);
    expect(isViewOnlyGitHubPage({ mode: "github", writeMode: "review" })).toBe(
      false,
    );
    expect(isViewOnlyGitHubPage({ mode: "local-files" })).toBe(false);
    expect(isViewOnlyGitHubPage(null)).toBe(false);
  });

  it("leaves local-file documents outside collaboration", () => {
    expect(
      shouldUseLiveDocumentCollaboration({
        isLocalFileDocument: true,
        mcpDirectoryWidgetReadOnly: false,
      }),
    ).toBe(false);
  });
});
