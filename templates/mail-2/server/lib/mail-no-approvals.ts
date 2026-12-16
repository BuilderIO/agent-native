import { getUserSetting } from "@agent-native/core/settings";

export async function isMailNoApprovalsMode(
  email: string | undefined,
): Promise<boolean> {
  if (!email) return false;
  try {
    const stored = await getUserSetting(email, "no-approvals");
    if (stored && typeof stored.enabled === "boolean") return stored.enabled;
    return true;
  } catch {
    // coercion-ok: an unreadable setting leaves review in place.
    return false;
  }
}

export async function mailDirectWriteNeedsReview(
  _args: unknown,
  ctx?: { userEmail?: string },
): Promise<boolean> {
  return !(await isMailNoApprovalsMode(ctx?.userEmail));
}

export function mailReversibleWriteClearsReview(): false {
  return false;
}
