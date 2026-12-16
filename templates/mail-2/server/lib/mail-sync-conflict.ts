import type { MailSyncRequest } from "../../shared/mail-local-types.js";

type SyncConflictReason =
  | "mail_sync_traversal_limit"
  | "gmail_label_resolution_failed"
  | "mail_split_settings_stale"
  | "unclassified_sync_conflict";

type SyncConflictMode = MailSyncRequest["mode"] | "unknown";

export interface MailSyncConflictDiagnostic {
  event: "mail_metadata_sync_conflict";
  mode: SyncConflictMode;
  reason: SyncConflictReason;
}

export function classifyMailSyncConflict(
  errorCode: string,
  mode: string,
): MailSyncConflictDiagnostic {
  let safeMode: SyncConflictMode;
  switch (mode) {
    case "profile":
    case "page":
    case "history":
    case "thread":
    case "calendar-metadata":
      safeMode = mode;
      break;
    default:
      safeMode = "unknown";
  }

  let reason: SyncConflictReason;
  switch (errorCode) {
    case "mail_sync_traversal_limit":
    case "gmail_label_resolution_failed":
    case "mail_split_settings_stale":
      reason = errorCode;
      break;
    default:
      reason = "unclassified_sync_conflict";
  }

  return { event: "mail_metadata_sync_conflict", mode: safeMode, reason };
}
