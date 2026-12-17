import { expandImportantLabelTokens } from "./mail-important-split.js";
import {
  parseLocalMailQuery,
  type MailLocalQueryNode,
} from "./mail-local-model.js";
import type { MailAutoLabelMapping } from "./mail-local-types.js";

export const mailboxFolderQueries: ReadonlyMap<string, string> = new Map([
  ["folder:done", "-in:inbox"],
  ["folder:starred", "is:starred"],
  ["folder:sent", "in:sent"],
  ["folder:trash", "in:trash"],
  ["folder:spam", "in:spam"],
]);

const PROVIDER_LABEL_ID = /^Label_[A-Za-z0-9_-]+$/;

export interface MailProviderLabel {
  id: string;
  name: string;
}

export class MailProviderLabelResolutionError extends Error {
  readonly errorCode:
    | "mail_provider_label_unresolved"
    | "mail_provider_label_unrepresentable";
  readonly statusCode = 409;

  constructor(reason: "unresolved" | "unrepresentable") {
    super(
      reason === "unresolved"
        ? "A Gmail label ID used by this split could not be resolved."
        : "A Gmail label name used by this split cannot be represented in a query.",
    );
    this.name = "MailProviderLabelResolutionError";
    this.errorCode =
      reason === "unresolved"
        ? "mail_provider_label_unresolved"
        : "mail_provider_label_unrepresentable";
  }
}

type ProviderNode =
  | { kind: "term"; value: string; excluded: boolean }
  | { kind: "and" | "or"; children: ProviderNode[] };

function logicalNode(
  kind: "and" | "or",
  children: ProviderNode[],
): ProviderNode | null {
  const flattened = children.flatMap((child) =>
    child.kind === kind ? child.children : [child],
  );
  if (flattened.length === 0) return null;
  if (flattened.length === 1) return flattened[0]!;
  return { kind, children: flattened };
}

function fieldValue(value: string): { field: string; rawValue: string } | null {
  const match = /^([a-z][a-z0-9_-]*):(.*)$/i.exec(value);
  return match ? { field: match[1]!.toLowerCase(), rawValue: match[2]! } : null;
}

function unquote(value: string): string {
  return /^"[\s\S]*"$/.test(value) ? value.slice(1, -1) : value;
}

function rewriteLabelId(
  value: string,
  labels: ReadonlyMap<string, string>,
): string {
  const parsed = fieldValue(value);
  if (!parsed || (parsed.field !== "label" && parsed.field !== "l"))
    return value;

  const labelId = unquote(parsed.rawValue);
  if (!PROVIDER_LABEL_ID.test(labelId))
    return parsed.field === "l" ? `label:${parsed.rawValue}` : value;

  const name = labels.get(labelId);
  if (!name) throw new MailProviderLabelResolutionError("unresolved");
  if (/["\\\r\n]/.test(name))
    throw new MailProviderLabelResolutionError("unrepresentable");

  return `label:"${name}"`;
}

function expandQueryNode(
  node: MailLocalQueryNode,
  labels: ReadonlyMap<string, string>,
  autoLabels: readonly MailAutoLabelMapping[],
  excluded = false,
): ProviderNode | null {
  if (node.kind === "not")
    return expandQueryNode(node.child, labels, autoLabels, !excluded);

  if (node.kind === "and" || node.kind === "or") {
    const kind = excluded ? (node.kind === "and" ? "or" : "and") : node.kind;
    return logicalNode(
      kind,
      node.children.flatMap((child) => {
        const expanded = expandQueryNode(child, labels, autoLabels, excluded);
        return expanded ? [expanded] : [];
      }),
    );
  }

  const autoLabel = /^(?:splitlabel|autolabel):([a-z0-9_]+)$/i.exec(node.value);
  let value: string;
  if (autoLabel) {
    const mapping = autoLabels.find((entry) => entry.id === autoLabel[1]);
    if (!mapping?.providerId)
      throw new MailProviderLabelResolutionError("unresolved");
    const name = labels.get(mapping.providerId);
    if (!name) throw new MailProviderLabelResolutionError("unresolved");
    if (/["\\\r\n]/.test(name))
      throw new MailProviderLabelResolutionError("unrepresentable");
    value = `label:"${name}"`;
  } else value = rewriteLabelId(node.value, labels);
  const parsed = fieldValue(value);
  if (parsed?.field !== "to") return { kind: "term", value, excluded };

  const recipientFields = ["to", "cc", "bcc"] as const;
  const kind = excluded ? "and" : "or";
  return logicalNode(
    kind,
    recipientFields.map((field) => ({
      kind: "term",
      value: `${field}:${parsed.rawValue}`,
      excluded,
    })),
  );
}

function serialize(node: ProviderNode, parentPrecedence = 0): string {
  if (node.kind === "term") return `${node.excluded ? "-" : ""}${node.value}`;

  const precedence = node.kind === "and" ? 2 : 1;
  const separator = node.kind === "and" ? " AND " : " OR ";
  const value = node.children
    .map((child) => serialize(child, precedence))
    .filter(Boolean)
    .join(separator);
  if (!value) return "";
  return precedence < parentPrecedence ? `(${value})` : value;
}

function labelNames(labels: readonly MailProviderLabel[]): Map<string, string> {
  return new Map(labels.map(({ id, name }) => [id, name]));
}

export function mailProviderQueryNeedsLabelLookup(query: string): boolean {
  const expression = parseLocalMailQuery(query);
  if (!expression) return false;

  const hasProviderLabelId = (node: MailLocalQueryNode): boolean => {
    if (node.kind === "not") return hasProviderLabelId(node.child);
    if (node.kind === "and" || node.kind === "or")
      return node.children.some(hasProviderLabelId);
    const parsed = fieldValue(node.value);
    return (
      !!parsed &&
      (parsed.field === "autolabel" ||
        parsed.field === "splitlabel" ||
        parsed.field === "label" ||
        parsed.field === "l")
    );
  };

  return hasProviderLabelId(expression);
}

function broadenThreadScopedCandidates(
  node: MailLocalQueryNode,
  excluded = false,
): MailLocalQueryNode | null {
  if (node.kind === "not")
    return broadenThreadScopedCandidates(node.child, !excluded);
  if (node.kind === "term") {
    if (/^(?:from|to):/i.test(node.value)) return null;
    if (
      excluded &&
      /^(?:autolabel|splitlabel|label|l|category):/i.test(node.value)
    )
      return null;
    return excluded ? { kind: "not", child: node } : node;
  }
  const kind = excluded ? (node.kind === "and" ? "or" : "and") : node.kind;
  const children = node.children.map((child) =>
    broadenThreadScopedCandidates(child, excluded),
  );
  if (kind === "or" && children.some((child) => child === null)) return null;
  const retained = children.filter(
    (child): child is MailLocalQueryNode => child !== null,
  );
  if (retained.length === 0) return null;
  if (kind === "and") {
    // These labels can belong to a different message than the other predicates.
    const isLabelAlternative = (child: MailLocalQueryNode): boolean =>
      child.kind === "term"
        ? /^(?:autolabel|splitlabel|label|l|category):/i.test(child.value)
        : child.kind === "or" && child.children.every(isLabelAlternative);
    const labels = retained.filter(isLabelAlternative);
    if (labels.length === 1) return labels[0]!;
    if (labels.length > 1) return { kind: "or", children: labels };
  }
  return retained.length === 1 ? retained[0]! : { kind, children: retained };
}

export function compileMailProviderCandidateQuery(
  query: string,
  labels: readonly MailProviderLabel[] = [],
  autoLabels: readonly MailAutoLabelMapping[] = [],
  mine: readonly string[] = [],
): string {
  const expression = parseLocalMailQuery(query);
  if (!expression) return "";
  const names = labelNames(labels);
  const slug = (value: string) =>
    value
      .replace(/"/g, "")
      .replace(/([&()]|\s)/g, "-")
      .toLowerCase();
  const catalog = new Map<string, string>();
  for (const label of [
    ...labels,
    { id: "INBOX", name: "Inbox" },
    { id: "STARRED", name: "Starred" },
    { id: "CATEGORY_PERSONAL", name: "category_personal" },
  ]) {
    catalog.set(slug(label.name), label.id);
    catalog.set(slug(label.id), label.id);
  }
  const resolveLabels = (node: MailLocalQueryNode): MailLocalQueryNode => {
    if (node.kind === "not")
      return { ...node, child: resolveLabels(node.child) };
    if (node.kind !== "term")
      return { ...node, children: node.children.map(resolveLabels) };
    const parsed = fieldValue(node.value);
    if (!parsed || (parsed.field !== "label" && parsed.field !== "l"))
      return node;
    const id = catalog.get(slug(unquote(parsed.rawValue)));
    return id && PROVIDER_LABEL_ID.test(id)
      ? { ...node, value: `label:${id}` }
      : node;
  };
  const resolvedAutoLabels = autoLabels.map((label) => ({
    ...label,
    providerId: label.providerId
      ? (catalog.get(slug(label.providerId)) ?? label.providerId)
      : null,
  }));
  expandQueryNode(resolveLabels(expression), names, resolvedAutoLabels);
  const broadened = broadenThreadScopedCandidates(resolveLabels(expression));
  const expanded = broadened
    ? expandQueryNode(broadened, names, resolvedAutoLabels)
    : null;
  return expanded ? expandImportantLabelTokens(serialize(expanded), mine) : "";
}

export function compileMailProviderQuery(
  query: string,
  labels: readonly MailProviderLabel[] = [],
  autoLabels: readonly MailAutoLabelMapping[] = [],
  mine: readonly string[] = [],
): string {
  const expression = parseLocalMailQuery(query);
  if (!expression) return "";
  const expanded = expandQueryNode(expression, labelNames(labels), autoLabels);
  return expanded ? expandImportantLabelTokens(serialize(expanded), mine) : "";
}
