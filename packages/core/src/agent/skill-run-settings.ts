import { createHash } from "node:crypto";

import { isSkillPath } from "../resources/metadata.js";
import {
  parseSkillFrontmatter,
  type SkillFrontmatter,
} from "../server/agent-chat/skill-frontmatter.js";
import {
  isNewerVersionedModel,
  normalizeModelForEngine,
  upgradeModelForProvider,
  type ModelEngineConfig,
} from "./model-version.js";
import type { ActionEntry } from "./production-agent.js";
import {
  createToolSearchEntry,
  TOOL_SEARCH_ACTION_NAME,
} from "./tool-search.js";

/**
 * What the skills a person ran with `/name` change for that one turn, the
 * way Claude Code applies a skill's `model`, `effort` and `disallowed-tools`.
 */
export interface SkillRunSettings {
  model?: string | undefined;
  effort?: SkillFrontmatter["effort"];
  disallowedTools: string[];
}

/** The first skill that sets a model or effort wins; blocked tools add up. */
export function mergeSkillRunSettings(
  skills: ReadonlyArray<
    Pick<SkillFrontmatter, "model" | "effort" | "disallowedTools">
  >,
): SkillRunSettings {
  const merged: SkillRunSettings = { disallowedTools: [] };
  for (const skill of skills) {
    merged.model ??= skill.model;
    merged.effort ??= skill.effort;
    for (const rule of skill.disallowedTools ?? []) {
      if (!merged.disallowedTools.includes(rule)) {
        merged.disallowedTools.push(rule);
      }
    }
  }
  return merged;
}

const FAMILY_ALIASES: Record<string, string> = {
  best: "opus",
  opusplan: "opus",
};

const CLAUDE_FAMILIES: ReadonlySet<string> = new Set([
  "opus",
  "sonnet",
  "haiku",
  "fable",
]);

/**
 * The model a skill's `model` setting names, as this engine knows it, or
 * undefined to keep the turn's own model. Accepts a model id or a family
 * alias such as `opus` or `sonnet`, which picks the newest supported model in
 * that family. A model the engine doesn't offer is ignored rather than
 * swapped for the engine's default.
 */
export function resolveSkillModelForEngine(
  engine: ModelEngineConfig,
  model: string | undefined,
): string | undefined {
  const raw = model
    ?.trim()
    .replace(/\[[^\]]*\]$/, "")
    .trim();
  if (!raw) return undefined;
  const lower = raw.toLowerCase();
  if (lower === "inherit" || lower === "default" || lower === "auto") {
    return undefined;
  }

  const family = FAMILY_ALIASES[lower] ?? lower;
  if (/^[a-z]+$/.test(family)) {
    const familyPattern = new RegExp(`(^|[/-])${family}([-.]|$)`);
    let newest: string | undefined;
    for (const candidate of engine.supportedModels) {
      if (!familyPattern.test(candidate.toLowerCase())) continue;
      if (!newest || isNewerVersionedModel(newest, candidate)) {
        newest = candidate;
      }
    }
    if (newest) return newest;
    if (CLAUDE_FAMILIES.has(family)) return undefined;
  }

  if (engine.supportedModels.includes(raw)) return raw;
  const normalized = normalizeModelForEngine(engine, raw);
  if (normalized !== engine.defaultModel || raw === engine.defaultModel) {
    return normalized;
  }
  return upgradeModelForProvider(raw, engine.supportedModels, engine.name) ===
    engine.defaultModel
    ? normalized
    : undefined;
}

/**
 * Whether an action name matches a `disallowed-tools` rule: the exact name or
 * a `*` pattern, in any case. A rule that limits a tool's input, such as
 * `Bash(rm *)`, needs input matching Agent-Native doesn't do, so it matches
 * nothing rather than blocking the whole tool.
 */
export function matchesSkillToolRule(name: string, rule: string): boolean {
  const trimmed = rule.trim();
  if (!trimmed || trimmed.includes("(")) return false;
  const pattern = new RegExp(
    `^${trimmed
      .split("*")
      .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
      .join(".*")}$`,
    "i",
  );
  return pattern.test(name);
}

/** The request's actions without the ones the turn's skills block. */
export function withoutSkillDisallowedActions(
  actions: Record<string, ActionEntry>,
  rules: readonly string[],
): Record<string, ActionEntry> {
  if (rules.length === 0) return actions;
  const kept = Object.fromEntries(
    Object.entries(actions).filter(
      ([name]) => !rules.some((rule) => matchesSkillToolRule(name, rule)),
    ),
  );
  if (Object.keys(kept).length === Object.keys(actions).length) return actions;
  if (TOOL_SEARCH_ACTION_NAME in kept) {
    kept[TOOL_SEARCH_ACTION_NAME] = createToolSearchEntry(() => kept);
  }
  return kept;
}

export function requestedSkillToolScopes(
  skills: ReadonlyMap<
    { type: string; source?: string; path?: string },
    string | null
  >,
  selected: { id: string; path: string } | undefined,
): Map<string, string> {
  const scopes = new Map<string, string>();
  if (skills.size !== 1) return scopes;
  const entry = skills.entries().next();
  if (entry.done) return scopes;
  const [ref, content] = entry.value;
  if (
    ref.type !== "skill" ||
    ref.source !== "resource" ||
    !ref.path ||
    !isSkillPath(ref.path) ||
    !selected?.id ||
    !isSkillPath(selected.path) ||
    !content
  )
    return scopes;
  const meta = parseSkillFrontmatter(content);
  if (meta.userInvocable === false || !meta.allowedTools?.length) return scopes;
  const scope = createHash("sha256")
    .update(JSON.stringify([selected.id, selected.path, content]))
    .digest("hex");
  for (const name of meta.allowedTools) {
    if (
      /^[\w.-]+$/.test(name) &&
      !meta.disallowedTools?.some((rule) => matchesSkillToolRule(name, rule))
    )
      scopes.set(name, scope);
  }
  return scopes;
}

export function canApproveSkillRead(
  entry: Pick<
    ActionEntry,
    "readOnly" | "allowPersistentApproval" | "approvalProof" | "approvalNotice"
  >,
  readOnly: boolean | undefined,
): boolean {
  return (
    readOnly === true &&
    entry.readOnly === true &&
    entry.allowPersistentApproval !== false &&
    !entry.approvalProof &&
    !entry.approvalNotice
  );
}
