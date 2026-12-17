import type {
  MailAutoLabelMapping,
  MailLabelReference,
  MailSplitDefinition,
} from "../../../shared/mail-local-types.js";

export type SplitFolderTranslator = (
  key: string,
  options?: Record<string, unknown>,
) => string;

export interface SplitFolderShortcut {
  label: string;
  keys: string[];
}

export interface SplitFolderTooltip {
  description: string;
  shortcut: SplitFolderShortcut;
}

export interface SplitLabelQuery {
  /** The part of the split query that is not an auto-label reference. */
  residue: string;
  /** Auto-label ids referenced by the query, in order. */
  ids: string[];
  /** How multiple auto-label references combine, when the query says so. */
  joinType: "AND" | "OR" | null;
}

const SPLIT_LABEL_TOKEN = /(?:splitlabel|autolabel):([a-zA-Z0-9_]+)/gi;
// The editor's canonical combined form: `(plain query) AND|OR (splitlabel:a OR
// splitlabel:b)`, or a bare `(splitlabel:a OR splitlabel:b)` group. Reading the
// join positionally keeps a literal `AND`/`OR` inside the plain query or a
// field value from being mistaken for the join.
const SPLIT_LABEL_QUERY =
  /^(?:\((.*)\)\s+(AND|OR)\s+)?\(((?:(?:splitlabel|autolabel):[a-zA-Z0-9_]+(?:\s+(?:AND|OR)\s+(?:splitlabel|autolabel):[a-zA-Z0-9_]+)*))\)$/i;
const TEMPLATE_LABEL_PREFIX = "autoLabelTemplate";

interface ParsedSplitLabelQuery {
  residue: string;
  ids: string[];
  /** Join between the plain query and the label group, when both are present. */
  residueJoinType: "AND" | "OR" | null;
  /** Join between several referenced labels inside the label group. */
  labelJoinType: "AND" | "OR" | null;
}

/**
 * Parse only the editor's canonical combined form. Label ids come from the
 * matched label group (group 3), so an `splitlabel:` token quoted inside the
 * plain query or a field value is never mistaken for a referenced label.
 */
function parseLabelGroupQuery(query: string): ParsedSplitLabelQuery {
  const trimmed = query.trim();
  const combined = trimmed.match(SPLIT_LABEL_QUERY);
  if (!combined)
    return {
      residue: trimmed,
      ids: [],
      residueJoinType: null,
      labelJoinType: null,
    };
  const ids = [...(combined[3] ?? "").matchAll(SPLIT_LABEL_TOKEN)].map(
    (match) => match[1]!,
  );
  if (ids.length === 0)
    return {
      residue: trimmed,
      ids: [],
      residueJoinType: null,
      labelJoinType: null,
    };
  const residue = (combined[1] ?? "").trim();
  const labelJoin = ids.length > 1 ? combined[3]!.match(/\s(AND|OR)\s/i) : null;
  return {
    residue,
    ids,
    residueJoinType: residue
      ? (combined[2]!.toUpperCase() as "AND" | "OR")
      : null,
    labelJoinType: labelJoin
      ? (labelJoin[1]!.toUpperCase() as "AND" | "OR")
      : null,
  };
}

/**
 * Split an auto-label split query into the plain query text and the label ids
 * it references. A query with no auto-label reference, or one that does not
 * use the editor's canonical combined form, is returned unchanged.
 */
export function parseSplitLabelQuery(query: string): SplitLabelQuery {
  const { residue, ids, residueJoinType, labelJoinType } =
    parseLabelGroupQuery(query);
  return {
    residue,
    ids,
    joinType: residue ? residueJoinType : labelJoinType,
  };
}

/**
 * The display name of an auto-label id, resolved through the mapping's
 * provider id and the account's provider labels. Undefined when the mapping
 * or the provider label is unavailable, so callers can fall back.
 */
function autoLabelName(
  id: string,
  autoLabels: readonly MailAutoLabelMapping[] | undefined,
  labels: readonly MailLabelReference[] | undefined,
): string | undefined {
  const providerId = autoLabels?.find((label) => label.id === id)?.providerId;
  if (!providerId) return undefined;
  return labels?.find((label) => label.id === providerId)?.name;
}

/**
 * The go-to chord that reaches a split: `G then i` for the inbox/Important split, `G then o` for
 * Other, and `tab` for any other split.
 */
export function splitFolderShortcut(
  splitId: string,
  translate: SplitFolderTranslator,
): SplitFolderShortcut {
  if (splitId === "important")
    return {
      label: translate("mail.inbox.splitTooltipGoToImportant"),
      keys: ["G", "then", "i"],
    };
  if (splitId === "other")
    return {
      label: translate("mail.inbox.splitTooltipGoToOther"),
      keys: ["G", "then", "o"],
    };
  return {
    label: translate("mail.inbox.splitTooltipNextSplit"),
    keys: ["tab"],
  };
}

/**
 * The hover description for a split tab. Important and Other carry fixed copy;
 * a custom split describes its own query, and an auto-label split names the
 * label it is built from (the split's own name in this app) or reports that
 * the label is gone.
 */
export function splitFolderTooltip({
  splitId,
  splitName,
  definition,
  autoLabels,
  labels,
  translate,
}: {
  splitId: string;
  splitName: string;
  definition: MailSplitDefinition | undefined;
  autoLabels: readonly MailAutoLabelMapping[] | undefined;
  labels?: readonly MailLabelReference[] | undefined;
  translate: SplitFolderTranslator;
}): SplitFolderTooltip {
  return {
    description: splitFolderDescription({
      splitId,
      splitName,
      definition,
      autoLabels,
      labels,
      translate,
    }),
    shortcut: splitFolderShortcut(splitId, translate),
  };
}

export function splitFolderDescription({
  splitId,
  splitName,
  definition,
  autoLabels,
  labels,
  translate,
}: {
  splitId: string;
  splitName: string;
  definition: MailSplitDefinition | undefined;
  autoLabels: readonly MailAutoLabelMapping[] | undefined;
  labels?: readonly MailLabelReference[] | undefined;
  translate: SplitFolderTranslator;
}): string {
  if (splitId === "important")
    return translate("mail.inbox.splitTooltipImportant");
  if (splitId === "other") return translate("mail.inbox.splitTooltipOther");
  const query = definition?.query.trim() ?? "";
  if (!query) return splitName;
  const { residue, ids, residueJoinType, labelJoinType } =
    parseLabelGroupQuery(query);
  if (ids.length === 0) return query;
  if (ids.every((id) => id.startsWith(TEMPLATE_LABEL_PREFIX)))
    return translate("mail.inbox.splitTooltipIssue");
  const present = ids.filter((id) =>
    autoLabels?.some((label) => label.id === id),
  );
  if (present.length === 0 && residue === "")
    return translate(
      ids.length > 1
        ? "mail.inbox.splitTooltipDeleted_other"
        : "mail.inbox.splitTooltipDeleted_one",
    );
  const names = present
    .map((id) => autoLabelName(id, autoLabels, labels))
    .filter((name): name is string => Boolean(name));
  // Name every referenced label when we can; otherwise the split's own name is
  // the only name available, and a join operator without a name would dangle.
  // The label group keeps its own AND/OR; the residue keeps its own join.
  const labelText =
    names.length > 0 && names.length === present.length
      ? names.join(` ${labelJoinType ?? "OR"} `)
      : splitName;
  if (!residue) return labelText;
  const labelGroup = present.length > 1 ? `(${labelText})` : labelText;
  return `${residue} ${residueJoinType ?? "OR"} ${labelGroup}`;
}

export function splitOwnLabelIds(
  definition: MailSplitDefinition | undefined,
  autoLabels: readonly MailAutoLabelMapping[] | undefined,
): string[] {
  const query = definition?.query.trim() ?? "";
  const autoLabelIds = query ? parseLabelGroupQuery(query).ids : [];
  return [
    ...(definition?.labelIds ?? []),
    ...autoLabelIds.flatMap((id) => {
      const providerId = autoLabels?.find(
        (label) => label.id === id,
      )?.providerId;
      return providerId ? [providerId] : [];
    }),
  ];
}
