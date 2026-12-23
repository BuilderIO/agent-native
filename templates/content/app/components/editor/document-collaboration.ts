import type { DocumentSourceInfo } from "@shared/api";

export function isViewOnlyGitHubPage(
  source: DocumentSourceInfo | null | undefined,
): boolean {
  return source?.mode === "github" && source.writeMode !== "review";
}

export function shouldUseLiveDocumentCollaboration({
  isLocalFileDocument,
  isViewOnlyGitHubDocument = false,
  mcpDirectoryWidgetReadOnly,
}: {
  isLocalFileDocument: boolean;
  /** Only sync writes these bodies, so the saved body is always current. */
  isViewOnlyGitHubDocument?: boolean;
  mcpDirectoryWidgetReadOnly: boolean;
}): boolean {
  return (
    !isLocalFileDocument &&
    !isViewOnlyGitHubDocument &&
    !mcpDirectoryWidgetReadOnly
  );
}
