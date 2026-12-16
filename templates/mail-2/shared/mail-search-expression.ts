import { normalizeMailSearchCategory } from "./mail-search-categories.js";
import {
  MAIL_SEARCH_DATE_OPERATORS,
  isValidMailSearchDateValue,
} from "./mail-search-dates.js";
import {
  MAIL_SEARCH_SIZE_OPERATORS,
  parseMailSearchSize,
} from "./mail-search-sizes.js";

export type SearchTerm = {
  field?: string | undefined;
  operator?: string | undefined;
  value: string;
  excluded: boolean;
  unsupported?: { reason: "field" | "value"; operator: string } | undefined;
};

const SEARCH_FIELDS = new Set([
  "from",
  "to",
  "cc",
  "bcc",
  "replyto",
  "deliveredto",
  "subject",
  "label",
  "l",
  "in",
  "is",
  "has",
  "filename",
  "list",
  "rfc822msgid",
  "category",
  "size",
  "larger",
  "smaller",
  "before",
  "after",
  "older",
  "newer",
  "older_than",
  "newer_than",
]);

export type SearchNode =
  | { kind: "term"; term: SearchTerm }
  | {
      kind: "group";
      operator: "and" | "or";
      children: SearchNode[];
      negated: boolean;
    };

type SearchToken =
  | { type: "open" | "close" | "open-brace" | "close-brace" | "negate" }
  | { type: "prefix"; name: string }
  | { type: "word"; value: string; quoted: boolean };

export type SearchVerdict = "true" | "false" | "unknown";

const SEARCH_BOOLEAN_VALUES = new Set(["yes", "no", "true", "false"]);

function tokenizeSearchQuery(query: string): SearchToken[] {
  const tokens: SearchToken[] = [];
  let index = 0;
  while (index < query.length) {
    const char = query[index]!;
    if (/[\s,;]/.test(char)) {
      index += 1;
    } else if (char === "(" || char === ")" || char === "{" || char === "}") {
      tokens.push({
        type:
          char === "("
            ? "open"
            : char === ")"
              ? "close"
              : char === "{"
                ? "open-brace"
                : "close-brace",
      });
      index += 1;
    } else if (char === "-" && index + 1 < query.length) {
      if (/\s/.test(query[index + 1]!)) index += 1;
      else {
        tokens.push({ type: "negate" });
        index += 1;
      }
    } else if (char === "-") {
      index += 1;
    } else {
      const prefix = /^([a-z][a-z0-9_-]*):(?!\/\/)/i.exec(query.slice(index));
      if (prefix?.[1]) {
        tokens.push({ type: "prefix", name: prefix[1].toLocaleLowerCase() });
        index += prefix[0].length;
      } else if (char === '"') {
        const closingQuote = query.indexOf('"', index + 1);
        const end = closingQuote === -1 ? query.length : closingQuote;
        tokens.push({
          type: "word",
          value: query.slice(index + 1, end),
          quoted: true,
        });
        index = closingQuote === -1 ? query.length : closingQuote + 1;
      } else {
        const start = index;
        while (index < query.length && !/[\s,;(){}]/.test(query[index]!))
          index += 1;
        tokens.push({
          type: "word",
          value: query.slice(start, index),
          quoted: false,
        });
      }
    }
  }
  return tokens;
}

export type MailSearchParseOptions = {
  isValues: ReadonlySet<string>;
  lowercaseValues?: boolean;
};

type SearchCursor = {
  tokens: readonly SearchToken[];
  position: number;
  options: MailSearchParseOptions;
};

function buildSearchTerm(
  operatorName: string | undefined,
  rawValue: string,
  excludedInput: boolean,
  options: MailSearchParseOptions,
): SearchTerm | null {
  let operator = operatorName;
  let value = rawValue;
  let excluded = excludedInput;
  if (!value) return null;

  const normalizedAlias = value.toLocaleLowerCase();
  if (
    operator === "isread" ||
    operator === "isflagged" ||
    operator === "hasattachment"
  ) {
    if (SEARCH_BOOLEAN_VALUES.has(normalizedAlias)) {
      const affirmative =
        normalizedAlias === "yes" || normalizedAlias === "true";
      if (operator === "isread") {
        operator = "is";
        value = "unread";
        excluded = affirmative ? !excluded : excluded;
      } else {
        value = operator === "isflagged" ? "starred" : "attachment";
        operator = operator === "isflagged" ? "is" : "has";
        excluded = affirmative ? excluded : !excluded;
      }
    }
  } else if (operator === "attachment") {
    operator = "filename";
  } else if (operator === "is" && normalizedAlias === "flagged") {
    value = "starred";
  } else if (operator === "has" && normalizedAlias === "star") {
    operator = "is";
    value = "starred";
  }

  let field: string | undefined;
  let unsupported: SearchTerm["unsupported"];
  if (operator) {
    if (SEARCH_FIELDS.has(operator)) field = operator;
    else unsupported = { reason: "field", operator };
  }

  const normalizedValue = value.toLocaleLowerCase();
  if (
    !unsupported &&
    ((operator === "has" && normalizedValue !== "attachment") ||
      (operator === "is" && !options.isValues.has(normalizedValue)) ||
      (operator === "category" &&
        normalizeMailSearchCategory(value) === null) ||
      (operator !== undefined &&
        MAIL_SEARCH_SIZE_OPERATORS.has(operator) &&
        parseMailSearchSize(value) === null) ||
      (operator !== undefined &&
        MAIL_SEARCH_DATE_OPERATORS.has(operator) &&
        !isValidMailSearchDateValue(operator, value)))
  ) {
    unsupported = { reason: "value", operator: operator! };
  }

  return {
    field,
    operator,
    value: options.lowercaseValues ? normalizedValue : value,
    excluded,
    ...(unsupported ? { unsupported } : {}),
  };
}

function isSearchConnective(token: SearchToken, word: string) {
  return (
    token.type === "word" &&
    !token.quoted &&
    token.value.toLocaleLowerCase() === word
  );
}

function parseSearchNodes(
  cursor: SearchCursor,
  mode: "and" | "or" | "single",
  parentPrefix: string | undefined,
  isTop: boolean,
): SearchNode | null {
  const children: SearchNode[] = [];
  let negated = false;
  let prefix: string | undefined;

  const pushGroup = (
    operator: "and" | "or",
    groupChildren: SearchNode[],
    groupNegated: boolean,
  ) => {
    if (groupChildren.length === 0) return;
    children.push({
      kind: "group",
      operator,
      children: groupChildren,
      negated: groupNegated,
    });
  };

  while (cursor.position < cursor.tokens.length) {
    const token = cursor.tokens[cursor.position]!;
    cursor.position += 1;

    if (token.type === "negate") {
      negated = !negated;
    } else if (token.type === "prefix") {
      prefix = token.name;
    } else if (token.type === "close" || token.type === "close-brace") {
      if (!isTop) break;
    } else if (
      prefix === undefined &&
      token.type === "word" &&
      !token.quoted &&
      token.value.toLocaleLowerCase() === "not"
    ) {
      negated = !negated;
    } else if (prefix === undefined && isSearchConnective(token, "or")) {
      if (mode === "and" && children.length > 0) {
        let last = children[children.length - 1]!;
        if (last.kind !== "group" || last.operator !== "or" || last.negated) {
          last = {
            kind: "group",
            operator: "or",
            children: [children.pop()!],
            negated: false,
          };
          children.push(last);
        }
        const next = parseSearchNodes(cursor, "single", parentPrefix, false);
        if (next && last.kind === "group") last.children.push(next);
      }
    } else if (prefix === undefined && isSearchConnective(token, "and")) {
      if (mode === "or" && children.length > 0) {
        let last = children[children.length - 1]!;
        if (last.kind !== "group" || last.operator !== "and" || last.negated) {
          last = {
            kind: "group",
            operator: "and",
            children: [
              {
                kind: "group",
                operator: "or",
                children: [...children],
                negated: false,
              },
            ],
            negated: false,
          };
          children.length = 0;
          children.push(last);
        }
        const next = parseSearchNodes(cursor, "single", parentPrefix, false);
        if (next && last.kind === "group") last.children.push(next);
      }
    } else if (token.type === "open" || token.type === "open-brace") {
      const operator = token.type === "open" ? "and" : "or";
      const group = parseSearchNodes(
        cursor,
        operator,
        prefix ?? parentPrefix,
        false,
      );
      if (group?.kind === "group")
        pushGroup(group.operator, group.children, negated);
      prefix = undefined;
      negated = false;
    } else if (token.type === "word") {
      const term = buildSearchTerm(
        prefix ?? parentPrefix,
        token.value,
        negated,
        cursor.options,
      );
      if (term) children.push({ kind: "term", term });
      prefix = undefined;
      negated = false;
    }

    if (mode === "single" && children.length === 1) break;
  }

  if (mode === "single") return children[0] ?? null;
  if (children.length === 0) return null;
  return { kind: "group", operator: mode, children, negated: false };
}

export function parseMailSearchQuery(
  query: string,
  options: MailSearchParseOptions,
): SearchNode | null {
  return parseSearchNodes(
    {
      tokens: tokenizeSearchQuery(query.replace(/[“”]/g, '"')),
      position: 0,
      options,
    },
    "and",
    undefined,
    true,
  );
}

export function evaluateMailSearchNode(
  node: SearchNode,
  verdictOf: (term: SearchTerm) => SearchVerdict,
): SearchVerdict {
  if (node.kind === "term") return verdictOf(node.term);
  const verdicts = node.children.map((child) =>
    evaluateMailSearchNode(child, verdictOf),
  );
  const result: SearchVerdict =
    node.operator === "and"
      ? verdicts.includes("false")
        ? "false"
        : verdicts.includes("unknown")
          ? "unknown"
          : "true"
      : verdicts.includes("true")
        ? "true"
        : verdicts.includes("unknown")
          ? "unknown"
          : "false";
  if (!node.negated || result === "unknown") return result;
  return result === "true" ? "false" : "true";
}

export function positiveMailSearchTerms(
  node: SearchNode,
  negated = false,
): SearchTerm[] {
  if (node.kind === "term") return negated ? [] : [node.term];
  return node.children.flatMap((child) =>
    positiveMailSearchTerms(child, negated || node.negated),
  );
}

export function allMailSearchTerms(node: SearchNode): SearchTerm[] {
  return node.kind === "term"
    ? [node.term]
    : node.children.flatMap(allMailSearchTerms);
}
