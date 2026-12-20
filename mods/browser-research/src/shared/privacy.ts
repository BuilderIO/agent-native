import { MAX_NATIVE_TEXT_CHARS } from "./identity.ts";
import type {
  OrganizeTabInput,
  ProposedTabGroup,
  TabGroupColor,
  ValidatedTabOrganizationPlan,
} from "./types.ts";

const TAB_GROUP_COLORS: readonly TabGroupColor[] = [
  "blue",
  "cyan",
  "green",
  "purple",
  "orange",
  "pink",
  "yellow",
  "red",
  "grey",
];

const MAX_GROUPS = 24;
const MAX_GROUP_NAME_CHARS = 80;
const MAX_TAB_TITLE_CHARS = 240;

export function normalizeHttpUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    parsed.hash = "";
    return parsed.toString();
    // coercion-ok: Drop unparseable URLs before sending context.
  } catch {
    return null;
  }
}

export function sanitizeSingleLine(value: string, maxChars: number): string {
  const collapsed = value.replace(/\s+/g, " ").trim();
  return collapsed.length > maxChars
    ? collapsed.slice(0, maxChars).trimEnd()
    : collapsed;
}

export interface SelectionPromptInput {
  readonly question: string;
  readonly quote: string;
  readonly includePageContext: boolean;
  readonly includeThreadContext?: boolean;
  readonly pageTitle?: string;
  readonly pageUrl?: string;
  readonly workspaceName?: string;
  readonly threadContext?: readonly {
    readonly role: string;
    readonly text: string;
  }[];
}

export function buildSelectionQuestionPayload(
  input: SelectionPromptInput,
): string {
  const question = input.question.trim();
  const quote = input.quote.trim();
  if (!question && !quote) {
    return "";
  }

  const lines: string[] = [];

  if (question) {
    lines.push(
      question.startsWith("@Claude") ? question : `@Claude ${question}`,
    );
  } else {
    lines.push("@Claude Please help analyze this selected excerpt:");
  }

  if (input.workspaceName?.trim()) {
    lines.push(`Workspace: ${sanitizeSingleLine(input.workspaceName, 80)}`);
  }

  if (input.includePageContext) {
    const title = input.pageTitle
      ? sanitizeSingleLine(input.pageTitle, 180)
      : "";
    const safeUrl = input.pageUrl ? normalizeHttpUrl(input.pageUrl) : null;
    if (title) {
      lines.push(`Page: ${title}`);
    }
    if (safeUrl) {
      lines.push(`URL: ${safeUrl}`);
    }
  }

  if (quote) {
    lines.push("", "Selected text:", `"""`, quote, `"""`);
  }

  if (
    input.includeThreadContext &&
    input.threadContext &&
    input.threadContext.length > 0
  ) {
    lines.push("", "Selected local notes:");
    for (const entry of input.threadContext) {
      const cleaned = entry.text.trim();
      if (!cleaned) continue;
      lines.push(`- [${entry.role}] ${cleaned}`);
    }
  }

  return lines.join("\n").trim();
}

export interface WorkspaceSummaryItemInput {
  readonly id: string;
  readonly kind: string;
  readonly title: string;
  readonly quote?: string;
  readonly text: string;
  readonly url?: string;
}

export interface WorkspaceSummaryPromptInput {
  readonly workspaceName: string;
  readonly focusPrompt: string;
  readonly items: readonly WorkspaceSummaryItemInput[];
}

export function buildWorkspaceSummaryPayload(
  input: WorkspaceSummaryPromptInput,
): string {
  const lines: string[] = [
    `@Claude Summarize these explicitly selected research items for workspace "${sanitizeSingleLine(input.workspaceName, 80)}".`,
  ];

  const focus = input.focusPrompt.trim();
  if (focus) {
    lines.push(`Focus: ${focus}`);
  }

  lines.push("");

  input.items.forEach((item, index) => {
    const heading = sanitizeSingleLine(item.title || `Item ${index + 1}`, 140);
    lines.push(`${index + 1}. [${item.kind}] ${heading}`);
    const safeUrl = item.url ? normalizeHttpUrl(item.url) : null;
    if (safeUrl) {
      lines.push(`   Source: ${safeUrl}`);
    }
    if (item.quote?.trim()) {
      lines.push(`   Quote: "${item.quote.trim()}"`);
    }
    if (item.text.trim()) {
      lines.push(`   Notes: ${item.text.trim()}`);
    }
  });

  return lines.join("\n").trim();
}

/**
 * Strictly serializes ONLY `{ key, title }` pairs for tab organization.
 * URLs, tab IDs, window IDs, and page content are never included.
 */
export function buildOrganizeTabsNativePayload(
  tabs: readonly OrganizeTabInput[],
):
  | { readonly ok: true; readonly text: string }
  | { readonly ok: false; readonly error: string } {
  const seenKeys = new Set<string>();
  const minimal: { key: string; title: string }[] = [];

  for (const tab of tabs) {
    const key = sanitizeSingleLine(tab.key, 32);
    const title = sanitizeSingleLine(tab.title, MAX_TAB_TITLE_CHARS);
    if (!key) {
      return { ok: false, error: "Each chosen tab must have a non-empty key." };
    }
    if (!title) {
      return { ok: false, error: `Tab ${key} has an empty title.` };
    }
    if (seenKeys.has(key)) {
      return { ok: false, error: `Duplicate tab key "${key}" in selection.` };
    }
    seenKeys.add(key);
    minimal.push({ key, title });
  }

  if (minimal.length < 2) {
    return { ok: false, error: "Select at least 2 tab titles to organize." };
  }

  const text = JSON.stringify(minimal);
  const check = validateNativeTextPayload(text, "organize");
  if (!check.ok) {
    return check;
  }
  return { ok: true, text };
}

export function buildOrganizeTabsClipboardPrompt(
  tabs: readonly OrganizeTabInput[],
):
  | { readonly ok: true; readonly prompt: string; readonly jsonText: string }
  | { readonly ok: false; readonly error: string } {
  const payload = buildOrganizeTabsNativePayload(tabs);
  if (!payload.ok) {
    return payload;
  }
  const prompt = [
    "@Claude Group these explicitly chosen browser tab titles into logical research groups.",
    'Return ONLY a strict JSON array matching [{"name":"Group Name","keys":["t1","t2"]}] using only keys from the input.',
    "Do not invent keys and do not repeat any key across groups.",
    "",
    payload.text,
  ].join("\n");
  return { ok: true, prompt, jsonText: payload.text };
}

export function validateNativeTextPayload(
  text: string,
  kind: "status" | "selection" | "summary" | "organize",
): { readonly ok: true } | { readonly ok: false; readonly error: string } {
  if (typeof text !== "string") {
    return { ok: false, error: "Payload text must be a string." };
  }
  if (kind === "status") {
    if (text !== "") {
      return {
        ok: false,
        error: "Status checks must send an empty string with no page data.",
      };
    }
    return { ok: true };
  }
  if (text.trim().length === 0) {
    return { ok: false, error: "Payload cannot be empty." };
  }
  if (text.length > MAX_NATIVE_TEXT_CHARS) {
    return {
      ok: false,
      error: `Payload is ${text.length} characters, exceeding the ${MAX_NATIVE_TEXT_CHARS}-character maximum. Trim or deselect items before sending.`,
    };
  }
  return { ok: true };
}

/**
 * Strictly validates Claude's tab-organization reply:
 * - Must be valid JSON matching `[{ name: string, keys: string[] }]`
 * - Every key must belong to the explicitly chosen allowlist
 * - No key may appear more than once across groups
 */
export function parseAndValidateTabOrganizationReply(
  rawText: string,
  allowedKeys: readonly string[],
):
  | { readonly ok: true; readonly plan: ValidatedTabOrganizationPlan }
  | { readonly ok: false; readonly error: string } {
  if (typeof rawText !== "string" || !rawText.trim()) {
    return {
      ok: false,
      error: "Reply is empty. Expected a JSON array of tab groups.",
    };
  }

  const allowlist = new Set(allowedKeys);
  if (allowlist.size === 0) {
    return {
      ok: false,
      error: "No allowed tab keys were provided for validation.",
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText.trim());
  } catch {
    return {
      ok: false,
      error:
        'Reply is not strict JSON. Expected [{"name": "...", "keys": ["t1"]}].',
    };
  }

  if (!Array.isArray(parsed)) {
    return { ok: false, error: "Reply JSON must be an array of groups." };
  }
  if (parsed.length === 0) {
    return { ok: false, error: "Reply returned zero tab groups." };
  }
  if (parsed.length > MAX_GROUPS) {
    return {
      ok: false,
      error: `Reply returned too many groups (max ${MAX_GROUPS}).`,
    };
  }

  const assignedKeys = new Set<string>();
  const groups: ProposedTabGroup[] = [];

  for (let i = 0; i < parsed.length; i += 1) {
    const entry = parsed[i];
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      return {
        ok: false,
        error: `Group #${i + 1} must be an object with "name" and "keys".`,
      };
    }
    const record = entry as Record<string, unknown>;
    const rawName = record.name;
    const rawKeys = record.keys;

    if (typeof rawName !== "string") {
      return {
        ok: false,
        error: `Group #${i + 1} is missing a string "name".`,
      };
    }
    const name = sanitizeSingleLine(rawName, MAX_GROUP_NAME_CHARS);
    if (!name) {
      return { ok: false, error: `Group #${i + 1} has an empty name.` };
    }
    if (!Array.isArray(rawKeys) || rawKeys.length === 0) {
      return {
        ok: false,
        error: `Group "${name}" must include a non-empty "keys" array.`,
      };
    }

    const validGroupKeys: string[] = [];
    for (const candidate of rawKeys) {
      if (typeof candidate !== "string") {
        return {
          ok: false,
          error: `Group "${name}" contains a non-string key.`,
        };
      }
      if (!allowlist.has(candidate)) {
        return {
          ok: false,
          error: `Rejected unknown tab key "${candidate}" in group "${name}" (not in chosen allowlist).`,
        };
      }
      if (assignedKeys.has(candidate)) {
        return {
          ok: false,
          error: `Rejected duplicate tab key "${candidate}" (assigned more than once).`,
        };
      }
      assignedKeys.add(candidate);
      validGroupKeys.push(candidate);
    }

    groups.push({
      id: `grp-${i + 1}`,
      name,
      keys: validGroupKeys,
      color: TAB_GROUP_COLORS[i % TAB_GROUP_COLORS.length] ?? "blue",
      enabled: true,
    });
  }

  const ungroupedKeys = allowedKeys.filter((key) => !assignedKeys.has(key));
  return {
    ok: true,
    plan: {
      groups,
      ungroupedKeys,
    },
  };
}
