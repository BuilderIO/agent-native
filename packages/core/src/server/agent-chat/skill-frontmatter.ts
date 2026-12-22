import { parse as parseYaml } from "yaml";

import {
  getFrontmatterValue,
  parseFrontmatter,
  parseFrontmatterBoolean,
} from "../../resources/metadata.js";
import {
  isWorkspaceResourceOwner,
  sharedResourceOwner,
  SHARED_OWNER,
  type ResourceMeta,
} from "../../resources/store.js";

export function sortResourceSkills<
  T extends Pick<ResourceMeta, "owner" | "path" | "updatedAt">,
>(resources: T[], options: { owner?: string; orgId?: string | null }): T[] {
  const organizationOwner = sharedResourceOwner(options.orgId);
  const ownerOrder = (owner: string) =>
    owner === options.owner
      ? 0
      : owner === organizationOwner
        ? 1
        : owner === SHARED_OWNER
          ? 2
          : isWorkspaceResourceOwner(owner)
            ? 3
            : 4;

  return [...resources].sort((a, b) => {
    const scopeOrder = ownerOrder(a.owner) - ownerOrder(b.owner);
    if (scopeOrder !== 0) return scopeOrder;
    const updatedOrder = b.updatedAt - a.updatedAt;
    if (updatedOrder !== 0) return updatedOrder;
    return a.path.localeCompare(b.path);
  });
}

/**
 * Where a skill is meant to be used:
 *   - `runtime` — only the in-app agent at runtime.
 *   - `dev`     — only the human's development/coding agent (e.g. Claude Code).
 *                 Hidden from the runtime agent everywhere.
 *   - `both`    — loaded everywhere. The default when `scope` is absent.
 *   - `invalid` — never written by hand: the parse result for a `scope:` nobody
 *                 recognizes. See `normalizeSkillScope`.
 */
export type SkillScope = "runtime" | "dev" | "both" | "invalid";

export const DEFAULT_SKILL_SCOPE: SkillScope = "both";

const warnedBadScopes = new Set<string>();

export function normalizeSkillScope(
  raw: string | undefined,
  sourceLabel?: string,
): SkillScope {
  if (!raw?.trim()) return DEFAULT_SKILL_SCOPE;
  const value = raw.trim().toLowerCase();
  if (value === "runtime" || value === "dev" || value === "both") return value;
  const warnKey = `${sourceLabel ?? ""}\u0000${value}`;
  if (!warnedBadScopes.has(warnKey)) {
    warnedBadScopes.add(warnKey);
    console.error(
      `[skill-frontmatter] Invalid scope "${raw.trim()}" in ${
        sourceLabel ?? "an unidentified SKILL.md"
      } — valid values are runtime, dev, both. Hiding this skill from the runtime agent until it is fixed.`,
    );
  }
  return "invalid";
}

export function isRuntimeVisibleScope(scope: SkillScope | undefined): boolean {
  return scope !== "dev" && scope !== "invalid";
}

/** Claude Code's `effort` values. */
export const SKILL_EFFORTS = ["low", "medium", "high", "xhigh", "max"] as const;
export type SkillEffort = (typeof SKILL_EFFORTS)[number];

/**
 * The settings a SKILL.md's frontmatter carries, read the way Claude Code
 * reads them. Settings Agent-Native doesn't use stay in the file untouched.
 */
export interface SkillFrontmatter {
  name?: string;
  description?: string;
  /** More about when to use the skill, appended to the description in the agent's skill list. */
  whenToUse?: string;
  /** `false` hides the skill from the `/` menu only; the agent can still use it. */
  userInvocable?: boolean;
  /** `true` keeps the agent from picking the skill on its own; `/name` still runs it. */
  disableModelInvocation?: boolean;
  /** Shown beside `/name` in the `/` menu, such as `[issue-number]`. */
  argumentHint?: string;
  /** Names for the positional arguments, so `$name` works in the skill's text. */
  arguments?: string[];
  /** Model for the turn the skill is run in with `/name`. `inherit` reads as unset. */
  model?: string;
  /** Reasoning effort for the turn the skill is run in with `/name`. */
  effort?: SkillEffort;
  /** Tools the skill may use without asking. Read and kept; not acted on yet. */
  allowedTools?: string[];
  /** Tools taken away from the agent for the turn the skill is run in. */
  disallowedTools?: string[];
  scope?: SkillScope;
  requiresLab?: string;
}

/** Claude Code accepts true/false, yes/no, on/off and 1/0, in any case. */
export const parseSkillBoolean = parseFrontmatterBoolean;

/**
 * Splits a list written as one string on whitespace and commas outside
 * parentheses and quotes, so a tool rule such as `Bash(git add *)` stays whole.
 */
export function splitSkillList(value: string): string[] {
  const items: string[] = [];
  let current = "";
  let depth = 0;
  let quote: string | null = null;
  for (const char of value) {
    if (quote) {
      current += char;
      if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      current += char;
      continue;
    }
    if (char === "(") depth += 1;
    else if (char === ")" && depth > 0) depth -= 1;
    if (depth === 0 && (/\s/.test(char) || char === ",")) {
      if (current.trim()) items.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }
  if (current.trim()) items.push(current.trim());
  return items;
}

const FRONTMATTER_BLOCK = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

function frontmatterKeyBlock(content: string, key: string): string | undefined {
  const yamlBlock = content.match(FRONTMATTER_BLOCK)?.[1];
  if (yamlBlock === undefined) return undefined;
  const lines = yamlBlock.split(/\r?\n/);
  const start = lines.findIndex(
    (line) => line.startsWith(`${key}:`) || line.startsWith(`${key} :`),
  );
  if (start === -1) return undefined;
  let end = start + 1;
  for (const line of lines.slice(start + 1)) {
    if (line.trim() !== "" && !/^(\s|-\s|-$)/.test(line)) break;
    end += 1;
  }
  return lines.slice(start, end).join("\n");
}

function readSkillList(content: string, key: string): string[] | undefined {
  const block = frontmatterKeyBlock(content, key);
  if (block === undefined) return undefined;
  let value: unknown;
  try {
    const parsed: unknown = parseYaml(block);
    value =
      parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? Object.values(parsed as Record<string, unknown>)[0]
        : undefined;
  } catch {
    // coercion-ok: an unparseable list falls back to the raw text after the key.
    value = block.slice(block.indexOf(":") + 1).trim();
  }
  const items = Array.isArray(value)
    ? value
        .filter(
          (item): item is string | number =>
            typeof item === "string" || typeof item === "number",
        )
        .map((item) => String(item).trim())
        .filter(Boolean)
    : typeof value === "string"
      ? splitSkillList(value)
      : [];
  return items.length > 0 ? items : undefined;
}

function readFirstValue(
  frontmatter: ReturnType<typeof parseFrontmatter>,
  keys: string[],
): string | undefined {
  for (const key of keys) {
    const value = getFrontmatterValue(frontmatter, key)?.trim();
    if (value) return value;
  }
  return undefined;
}

export function parseSkillFrontmatter(
  content: string,
  sourceLabel?: string,
): SkillFrontmatter {
  const frontmatter = parseFrontmatter(content);
  const rawScope = getFrontmatterValue(frontmatter, "scope");
  const name = getFrontmatterValue(frontmatter, "name");
  const requiresLab = getFrontmatterValue(frontmatter, "requires-lab")?.trim();
  const rawModel = getFrontmatterValue(frontmatter, "model")?.trim();
  const rawEffort = getFrontmatterValue(frontmatter, "effort")
    ?.trim()
    .toLowerCase();
  return {
    name,
    description: getFrontmatterValue(frontmatter, "description"),
    whenToUse: readFirstValue(frontmatter, ["when_to_use", "when-to-use"]),
    scope: rawScope
      ? normalizeSkillScope(rawScope, sourceLabel ?? name)
      : undefined,
    userInvocable: parseSkillBoolean(
      getFrontmatterValue(frontmatter, "user-invocable"),
    ),
    disableModelInvocation: parseSkillBoolean(
      getFrontmatterValue(frontmatter, "disable-model-invocation"),
    ),
    argumentHint: readFirstValue(frontmatter, ["argument-hint"]),
    arguments: readSkillList(content, "arguments"),
    model:
      rawModel && rawModel.toLowerCase() !== "inherit" ? rawModel : undefined,
    effort: (SKILL_EFFORTS as readonly string[]).includes(rawEffort ?? "")
      ? (rawEffort as SkillEffort)
      : undefined,
    allowedTools: readSkillList(content, "allowed-tools"),
    disallowedTools: readSkillList(content, "disallowed-tools"),
    requiresLab: requiresLab || undefined,
  };
}

/** Whether the agent may pick the skill on its own. */
export function isModelInvocableSkill(meta: {
  disableModelInvocation?: boolean;
}): boolean {
  return meta.disableModelInvocation !== true;
}

/** The text the agent's skill list shows: `description`, then `when_to_use`. */
export function skillListingDescription(meta: {
  description?: string;
  whenToUse?: string;
}): string {
  return [meta.description?.trim(), meta.whenToUse?.trim()]
    .filter(Boolean)
    .join(" ");
}
