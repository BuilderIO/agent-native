import { CONTENT_CLIP_COMMENT_KEY_USED } from "../../shared/content-clip-contract";

export function newCommentKey(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  let key = Date.now().toString(36);
  while (key.length < 24) key += Math.random().toString(36).slice(2);
  return key.slice(0, 64);
}

export function isCommentKeyUsed(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "errorCode" in error &&
    error.errorCode === CONTENT_CLIP_COMMENT_KEY_USED
  );
}
