import { SAVE_CONFLICT_ERROR_CODE } from "@agent-native/core/save-conflict";

export function staleSaveCode(error: unknown): unknown {
  if (!error || typeof error !== "object" || !("errorCode" in error)) {
    return undefined;
  }
  if (
    error.errorCode === SAVE_CONFLICT_ERROR_CODE &&
    "details" in error &&
    error.details &&
    typeof error.details === "object" &&
    "reason" in error.details &&
    typeof error.details.reason === "string"
  ) {
    return error.details.reason;
  }
  return error.errorCode;
}
