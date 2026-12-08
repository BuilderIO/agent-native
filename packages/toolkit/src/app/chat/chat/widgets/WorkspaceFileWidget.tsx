import { useFormatters, useT } from "@agent-native/core/client/i18n";
import { resourceDownloadUrl } from "@agent-native/core/client/resources";
import {
  IconDownload,
  IconFile,
  IconFileSpreadsheet,
  IconFileText,
} from "@tabler/icons-react";

import type { WorkspaceFileResult } from "./workspace-file-result.js";

function formatFileSize(
  sizeBytes: number,
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string,
): string {
  if (sizeBytes < 1024) return `${formatNumber(sizeBytes)} B`;
  if (sizeBytes < 1024 * 1024) {
    return `${formatNumber(sizeBytes / 1024, { maximumFractionDigits: 1 })} KB`;
  }
  return `${formatNumber(sizeBytes / 1024 / 1024, {
    maximumFractionDigits: 1,
  })} MB`;
}

function fileIcon(contentType: string) {
  if (
    contentType === "text/csv" ||
    contentType.includes("spreadsheet") ||
    contentType.includes("excel")
  ) {
    return IconFileSpreadsheet;
  }
  if (contentType.startsWith("text/") || contentType === "application/json") {
    return IconFileText;
  }
  return IconFile;
}

export function WorkspaceFileWidget({
  result,
}: {
  result: WorkspaceFileResult;
}) {
  const t = useT();
  const formatters = useFormatters();
  const formatNumber = formatters.formatNumber.bind(formatters);
  const { file } = result;
  const FileIcon = fileIcon(file.contentType);
  const href = resourceDownloadUrl(file.resourceId);

  return (
    <div className="flex items-center gap-3 rounded-lg border border-line bg-surface-raised p-3 text-fg shadow-sm">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-fill-neutral text-fg-muted">
        <FileIcon className="size-5" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">{file.name}</div>
        <div className="truncate text-xs text-fg-muted">
          {formatFileSize(file.sizeBytes, formatNumber)} · {file.path}
        </div>
      </div>
      <a
        href={href}
        download={file.name}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-fill-brand px-3 py-1.5 text-xs font-medium text-fg-on-brand no-underline transition-colors hover:bg-fill-brand/90 hover:no-underline"
      >
        <IconDownload className="size-3.5" aria-hidden="true" />
        {t("workspaceFile.download")}
      </a>
    </div>
  );
}
