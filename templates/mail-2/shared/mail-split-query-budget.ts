import type {
  MailAutoLabelMapping,
  MailSplitDefinition,
} from "./mail-local-types.js";
import {
  compileMailProviderCandidateQuery,
  compileMailProviderQuery,
  type MailProviderLabel,
} from "./mail-provider-query.js";

/**
 * The provider caps the length of the query string it will execute for a mailbox. Gmail's budget is
 * larger than the other provider's, but the budget is expressed per provider so the guard can move
 * with the provider without changing the maths.
 */
export const MAIL_SPLIT_QUERY_BUDGET_GOOGLE = 7800;
export const MAIL_SPLIT_QUERY_BUDGET_OTHER = 3000;

export type MailSplitQueryProvider = "google" | "other";

export interface MailSplitQueryContext {
  labels?: readonly MailProviderLabel[] | undefined;
  autoLabels?: readonly MailAutoLabelMapping[] | undefined;
  mine?: readonly string[] | undefined;
  provider?: MailSplitQueryProvider | undefined;
}

/** The settings a split needs to build its provider query. */
export type MailSplitQueryDefinition = Pick<
  MailSplitDefinition,
  "type" | "query" | "isDisabled"
> & {
  /** Stable split identity, when the caller has the full definition. */
  id?: string | undefined;
  externalId?: string | undefined;
};

export function mailSplitQueryBudget(
  provider: MailSplitQueryProvider = "google",
): number {
  return provider === "google"
    ? MAIL_SPLIT_QUERY_BUDGET_GOOGLE
    : MAIL_SPLIT_QUERY_BUDGET_OTHER;
}

/**
 * Replace lone surrogates with U+FFFD so the query can be encoded. A code
 * point is copied through only when it is a valid surrogate pair.
 */
function replaceLoneSurrogates(query: string): string {
  let result = "";
  for (let index = 0; index < query.length; index += 1) {
    const code = query.charCodeAt(index);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = query.charCodeAt(index + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        result += query.charAt(index) + query.charAt(index + 1);
        index += 1;
      } else {
        result += "\uFFFD";
      }
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      result += "\uFFFD";
    } else {
      result += query.charAt(index);
    }
  }
  return result;
}

/**
 * The provider measures the percent-encoded query, so multi-byte and reserved
 * characters count for more than one. Encoding throws on a lone surrogate; the
 * raw UTF-16 length is a lower bound (a multi-byte character is one code unit
 * but several encoded characters), so it can never stand in for the measure.
 * Fall back to the well-formed replacement instead of undercounting.
 */
export function mailSplitQueryLength(query: string): number {
  if (!query) return 0;
  try {
    return encodeURIComponent(query).length;
  } catch {
    return encodeURIComponent(replaceLoneSurrogates(query)).length;
  }
}

/**
 * The list query the sync path would execute for one split. This mirrors
 * `configuredListQuery` + `compileConfiguredListQuery` in
 * `server/lib/mail-cache-sync.ts`: built-in splits resolve to the shared inbox
 * query, while custom and reminder splits compile their local expression with
 * the account's label catalog and auto-label mappings, so a stored
 * `label:Label_x` is charged for the resolved label name the provider receives.
 */
export function mailSplitProviderQuery(
  split: MailSplitQueryDefinition,
  labels: readonly MailProviderLabel[] = [],
  autoLabels: readonly MailAutoLabelMapping[] = [],
  mine: readonly string[] = [],
): string {
  if (
    split.type === "important" ||
    split.type === "other" ||
    split.type === "inbox"
  ) {
    return "in:inbox";
  }
  const raw = split.query.trim() || "in:inbox -in:inbox";
  return (
    split.type === "custom" || split.type === "reminders"
      ? compileMailProviderCandidateQuery
      : compileMailProviderQuery
  )(raw, labels, autoLabels, mine);
}

/**
 * Percent-encoded length of the query the provider would execute for one split.
 * A label that cannot be resolved cannot be executed either; the sync path
 * reports that separately, so fall back to the stored expression's encoded
 * length rather than turning a save into a compile error.
 */
export function mailSplitProviderQueryLength(
  split: MailSplitQueryDefinition,
  labels: readonly MailProviderLabel[] = [],
  autoLabels: readonly MailAutoLabelMapping[] = [],
  mine: readonly string[] = [],
): number {
  try {
    return mailSplitQueryLength(
      mailSplitProviderQuery(split, labels, autoLabels, mine),
    );
  } catch {
    return mailSplitQueryLength(split.query.trim() || "in:inbox -in:inbox");
  }
}

/** Splits that are disabled never issue a provider request. */
function enabledSplits(
  splits: readonly MailSplitQueryDefinition[],
): MailSplitQueryDefinition[] {
  return splits.filter((split) => !split.isDisabled);
}

interface ExecutableSplit {
  identity: string | null;
  length: number;
}

/**
 * Enabled splits with their executable provider-query length and stable
 * identity. Splits that carry no identity fall back to their position so a
 * save can still be compared against the same slot it replaces.
 */
function executableEnabledSplits(
  splits: readonly MailSplitQueryDefinition[],
  context: MailSplitQueryContext,
): ExecutableSplit[] {
  return enabledSplits(splits).map((split) => ({
    identity: split.externalId ?? split.id ?? null,
    length: mailSplitProviderQueryLength(
      split,
      context.labels,
      context.autoLabels,
      context.mine,
    ),
  }));
}

/**
 * True when any enabled split's executable provider query is over the budget.
 * Disabled splits are ignored because the provider never runs them.
 */
export function mailSplitQueryBudgetExceeded(
  splits: readonly MailSplitQueryDefinition[],
  context: MailSplitQueryContext = {},
): boolean {
  const budget = mailSplitQueryBudget(context.provider);
  return enabledSplits(splits).some(
    (split) =>
      mailSplitProviderQueryLength(
        split,
        context.labels,
        context.autoLabels,
        context.mine,
      ) > budget,
  );
}

/**
 * A save is only refused when it leaves an enabled split whose executable
 * provider query is over budget and longer than the query it replaces. Splits
 * are matched by their stable external id, falling back to position for
 * definitions that carry none, so a new over-budget split is refused even when
 * another split is already larger, while shrinking an oversized query stays
 * possible so the user can recover.
 */
export function mailSplitSaveExceedsBudget(
  current: readonly MailSplitQueryDefinition[],
  next: readonly MailSplitQueryDefinition[],
  context: MailSplitQueryContext = {},
): boolean {
  const budget = mailSplitQueryBudget(context.provider);
  const currentSplits = executableEnabledSplits(current, context);
  const previousByIdentity = new Map<string, number>();
  const previousByIndex = new Map<number, number>();
  currentSplits.forEach((entry, index) => {
    previousByIndex.set(index, entry.length);
    if (entry.identity) previousByIdentity.set(entry.identity, entry.length);
  });

  return executableEnabledSplits(next, context).some((entry, index) => {
    if (entry.length <= budget) return false;
    const previousLength = entry.identity
      ? (previousByIdentity.get(entry.identity) ?? 0)
      : (previousByIndex.get(index) ?? 0);
    return entry.length > previousLength;
  });
}
