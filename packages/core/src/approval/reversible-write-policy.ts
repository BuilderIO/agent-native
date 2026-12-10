import type { ActionRunContext } from "../action.js";

const ASK_BEFORE_REVERSIBLE_WRITES_SETTING_KEY = "ask-before-reversible-writes";

/**
 * Marks a `needsApproval` predicate as a reversible-write policy whose MCP
 * approval asks inline in a client-showable form and never emits a review-page
 * link.
 */
export const REVERSIBLE_WRITE_INLINE_APPROVAL_KEY = Symbol.for(
  "agent-native.approval.reversibleWriteInlineForm",
);

async function askBeforeReversibleWritesIsOff(email: string): Promise<boolean> {
  try {
    const { getUserSetting } = await import("../settings/user-settings.js");
    const stored = await getUserSetting(
      email,
      ASK_BEFORE_REVERSIBLE_WRITES_SETTING_KEY,
    );
    return stored == null || stored.enabled === false;
  } catch {
    // coercion-ok: an unreadable setting fails closed and leaves approval on.
    return false;
  }
}

/**
 * Whether reversible writes run without an approval prompt for `email`:
 * - `ask-before-reversible-writes` unset (default) or `{ enabled: false }`: `true`.
 * - `ask-before-reversible-writes` `{ enabled: true }`: `false`, unless
 *   no-approvals mode is on (`isNoApprovalsMode`), which always wins.
 * - Missing email: `false`. An unreadable or malformed
 *   `ask-before-reversible-writes` counts as on (fails closed).
 */
export async function isReversibleWriteNoApprovalsMode(
  email: string | undefined,
): Promise<boolean> {
  if (!email) return false;
  if (await askBeforeReversibleWritesIsOff(email)) return true;
  const { isNoApprovalsMode } = await import("./no-approvals-mode.js");
  return isNoApprovalsMode(email);
}

export type ReversibleWriteApprovalPredicate<TArgs = unknown> = ((
  args: TArgs,
  ctx?: Pick<ActionRunContext, "userEmail">,
) => Promise<boolean>) & {
  readonly [REVERSIBLE_WRITE_INLINE_APPROVAL_KEY]: true;
};

/**
 * Shared `needsApproval` predicate for reversible writes:
 * - Asks only when the user turned on `ask-before-reversible-writes` and
 *   no-approvals mode is off, or when email is absent / the setting cannot
 *   be read.
 * - Runs immediately otherwise, including by default.
 * - Marked so MCP asks inline in a form prompt, never via a review-page link.
 */
export const reversibleWriteNeedsApproval: ReversibleWriteApprovalPredicate =
  Object.assign(
    async (
      _args: unknown,
      ctx?: Pick<ActionRunContext, "userEmail">,
    ): Promise<boolean> =>
      !(await isReversibleWriteNoApprovalsMode(ctx?.userEmail)),
    { [REVERSIBLE_WRITE_INLINE_APPROVAL_KEY]: true as const },
  );

/**
 * Builds a reversible-write `needsApproval` predicate with an optional
 * per-call condition, evaluated only when `reversibleWriteNeedsApproval`
 * would ask.
 */
export function createReversibleWriteApprovalPolicy<TArgs = unknown>(
  shouldAsk?: (
    args: TArgs,
    ctx?: Pick<ActionRunContext, "userEmail">,
  ) => boolean | Promise<boolean>,
): ReversibleWriteApprovalPredicate<TArgs> {
  return Object.assign(
    async (
      args: TArgs,
      ctx?: Pick<ActionRunContext, "userEmail">,
    ): Promise<boolean> => {
      if (await isReversibleWriteNoApprovalsMode(ctx?.userEmail)) return false;
      if (!shouldAsk) return true;
      return Boolean(await shouldAsk(args, ctx));
    },
    { [REVERSIBLE_WRITE_INLINE_APPROVAL_KEY]: true as const },
  );
}

/**
 * Whether an action's `needsApproval` predicate uses the reversible-write
 * inline MCP form policy instead of a review-page link.
 */
export function isReversibleWriteInlineApprovalAction(
  entry:
    | {
        needsApproval?: unknown;
        userTurn?: unknown;
        requiresUserTurn?: unknown;
      }
    | undefined,
): boolean {
  if (
    !entry ||
    entry.requiresUserTurn === true ||
    entry.userTurn === "approval"
  ) {
    return false;
  }
  const gate = entry.needsApproval;
  return (
    typeof gate === "function" &&
    (gate as unknown as Record<symbol, unknown>)[
      REVERSIBLE_WRITE_INLINE_APPROVAL_KEY
    ] === true
  );
}
