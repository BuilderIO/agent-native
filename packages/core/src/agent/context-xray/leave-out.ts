import { getRequestRunContext } from "../../server/request-context.js";

const LEAVE_OUT_SEGMENT_PREFIX = "leave-out:";

export const CONTEXT_LEAVE_OUT_ITEM_PATTERN = /^[a-z][a-z0-9-]{1,63}$/;

export function contextLeaveOutSegmentId(item: string): string {
  return `${LEAVE_OUT_SEGMENT_PREFIX}${item}`;
}

export function contextLeaveOutItem(segmentId: string): string | null {
  if (!segmentId.startsWith(LEAVE_OUT_SEGMENT_PREFIX)) return null;
  const item = segmentId.slice(LEAVE_OUT_SEGMENT_PREFIX.length);
  return CONTEXT_LEAVE_OUT_ITEM_PATTERN.test(item) ? item : null;
}

export function isContextLeftOut(item: string): boolean {
  return getRequestRunContext()?.contextLeaveOut?.has(item) ?? false;
}
