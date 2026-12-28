import {
  AgentSqlSyntaxError,
  lexAgentSql,
  type AgentSqlToken,
  type AgentSqlDialect,
} from "@agent-native/core/agent-sql";
import {
  appendAgentChatContextToMessage,
  splitAgentChatContextFromMessage,
} from "@agent-native/core/shared";

import { REAL_DATA_REQUIRED_MARKER } from "../../shared/real-data-marker.js";

export { REAL_DATA_REQUIRED_MARKER };

const INJECTED_CONTEXT_BLOCKS = [
  "current-screen",
  "current-url",
  "available-files",
  "available-skills",
  "available-agents",
  "available-jobs",
  "a2a-caller-hint",
  "plan-mode-note",
  "non-analytics-retry",
  "response-guard",
  "context-note",
];

export const CORPUS_SOURCE_ACTIONS = new Set([
  "provider-api-request",
  "provider-corpus-job",
  "query-staged-dataset",
]);

export const CORPUS_REDUCTION_ACTIONS = new Set(["run-code"]);

export const DASHBOARD_CONSTRUCTION_ACTIONS = new Set([
  "search-dashboard-references",
  "get-sql-dashboard",
  "get-explorer-dashboard",
  "list-sql-dashboards",
  "list-extensions",
  "get-extension",
]);

export const CATALOG_DISCOVERY_ACTIONS = new Set([
  "find-data",
  "list-data-dictionary",
  "search-analytics-query-catalog",
  "search-bigquery-schema",
  "search-dashboard-references",
]);

const RUN_CODE_BRIDGE_TOOLS_USED = /^bridgeToolsUsed:\s*(.+)$/im;

const MCP_DATA_SOURCE_TOKENS = [
  "amplitude",
  "apollo",
  "bigquery",
  "commonroom",
  "ga4",
  "github",
  "gong",
  "grafana",
  "hubspot",
  "jira",
  "mixpanel",
  "notion",
  "posthog",
  "postgres",
  "postgresql",
  "pylon",
  "sentry",
  "slack",
  "stripe",
];

function normalizeActionToolName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-");
}

function isToolName(name: string, expected: string): boolean {
  return normalizeActionToolName(name) === expected;
}

function isDbtSemanticMetricActionName(name: string): boolean {
  return isToolName(name, "query-dbt-semantic-metric");
}

let groundingActionNames: ReadonlySet<string> | null = null;

export function deriveGroundingActionNames(
  actions: Record<string, { readonly grounding?: boolean }>,
): string[] {
  return Object.entries(actions)
    .filter(([, action]) => action.grounding === true)
    .map(([name]) => name);
}

export function registerGroundingActions(names: Iterable<string>): void {
  groundingActionNames = new Set(
    [...names].map((name) => normalizeActionToolName(name)),
  );
  if (groundingActionNames.size === 0) {
    console.error(
      "[analytics] no action grounding metadata was found; the response guard will fail closed on data turns",
    );
  }
}

function isGroundingActionName(name: string): boolean {
  if (!groundingActionNames) {
    throw new Error(
      "grounding actions were never registered: the analytics response guard cannot tell a grounded turn from an ungrounded one",
    );
  }
  if (groundingActionNames.size === 0) {
    throw new Error(
      "no action grounding metadata was found; the Analytics response guard cannot verify a data query",
    );
  }
  return groundingActionNames.has(normalizeActionToolName(name));
}

function isDashboardConstructionActionName(name: string): boolean {
  return DASHBOARD_CONSTRUCTION_ACTIONS.has(normalizeActionToolName(name));
}

function isCatalogDiscoveryActionName(name: string): boolean {
  return CATALOG_DISCOVERY_ACTIONS.has(normalizeActionToolName(name));
}

const DASHBOARD_CONSTRUCTION_INTENT_TERMS =
  /\b(build|create|make|replicate|clone|copy|duplicate|adapt|update|edit|change|modify|rename|adjust|refresh|simplify|switch|template|based (?:off|on)|using .{1,80}? as a template)\b/i;

const DASHBOARD_CONSTRUCTION_TARGET_TERMS =
  /\b(dashboard|extension|panel|widget)\b/i;

const WRITE_VERB =
  "(?:build|create|make|replicate|clone|copy|duplicate|adapt|update|edit|change|modify|rename|adjust|refresh|simplify|switch|save|delete|remove|add|write|touch|publish|archive|use|building|creating|making|replicating|cloning|copying|duplicating|adapting|updating|editing|changing|modifying|renaming|adjusting|refreshing|simplifying|switching|saving|deleting|removing|adding|writing|touching|publishing|archiving|using)\\b";

// An instruction that rules a write out asks for none of it: "Read-only. Don't
// save, create or edit any dashboard" keeps a question read-only, and read as a
// build it swapped the answer for the template-clone reply. The ruled-out span
// runs from the verbs to the clause's end (a sentence break, semicolon, colon or
// dash), a contrast ("just", "instead") or a new instruction (", add a panel",
// "and build one"), so a build stated beside it still counts.
const NEGATED_WRITE_INSTRUCTION_TERMS = new RegExp(
  `\\b(?:do\\s+not|don['’]?t|never|without|not\\s+to|no\\s+need\\s+to|avoid|must\\s+not|mustn['’]?t|should\\s+not|shouldn['’]?t|cannot|can\\s+not|can['’]?t|will\\s+not|won['’]?t)\\s+` +
    `(?:(?:actually|accidentally|ever|yet|try\\s+to|attempt\\s+to|need\\s+to|have\\s+to|want\\s+(?:you\\s+)?to)\\s+)*` +
    `${WRITE_VERB}(?:\\s*,\\s*(?:(?:or|and|nor)\\s+)?${WRITE_VERB}|\\s+(?:or|and|nor)\\s+${WRITE_VERB})*` +
    `(?:(?!,\\s*(?:(?:and|or|then)\\s+)?(?:please\\s+)?${WRITE_VERB}|\\s+and\\s+(?:then\\s+)?(?:please\\s+)?${WRITE_VERB}|,?\\s*\\b(?:but|instead|rather|just|only|then|so)\\b|,\\s*(?:i|we)(?:['’]d|\\s+would)?\\s+(?:want|need|like|prefer)\\b|\\s+-\\s)[^.!?;:\\n—–])*`,
  "gi",
);

// "No dashboard template needed" rules a build out without a verb to match.
const NO_DASHBOARD_NEEDED_TERMS =
  /\bno\s+(?:new\s+)?(?:(?:dashboard|extension|panel|widget)s?(?:\s+templates?)?|templates?)\s+(?:is\s+|are\s+)?(?:needed|required|necessary|wanted)\b/gi;

// A build whose object is "one" or "it" ("Don't edit the Revenue dashboard but
// build one for Sales") lost its only dashboard noun with the ruled-out span.
// Only verbs that make something count, and only when the object stands alone:
// "copy it into your reply", "make it a table", "make a copy of the numbers"
// and "make one table" are about the answer.
const PRONOUN_BUILD_TERMS =
  /\b(?:(?:build|create|make|replicate|clone|duplicate)\s+(?:a\s+)?(?:new\s+)?(?:one|another(?:\s+one)?|copy)|(?:build|create|replicate|clone|duplicate)\s+(?:it|them))\b(?=\s*(?:$|[.,;:!?)]|(?:for|instead|too|again|like|from|based|as|but|and|then|so|that|which)\b))/gi;

function stripRuledOutWriteInstructions(text: string): string {
  const request = text.replace(NO_DASHBOARD_NEEDED_TERMS, " ");
  const ruledOut = request.match(NEGATED_WRITE_INSTRUCTION_TERMS) ?? [];
  const kept = request.replace(NEGATED_WRITE_INSTRUCTION_TERMS, " ");
  return ruledOut.some((span) => DASHBOARD_CONSTRUCTION_TARGET_TERMS.test(span))
    ? kept.replace(PRONOUN_BUILD_TERMS, (build) => `${build} dashboard`)
    : kept;
}

const DASHBOARD_CONSTRUCTION_OBJECT_TERMS =
  /\b(?:build|create|make|replicate|clone|copy|duplicate|adapt|update|edit|change|modify|rename|adjust|refresh|simplify|switch)\s+(?:(?:a|an|the)\s+)?(?:(?:new|fresh|another|custom)\s+)?(?:(?!\b(?:and|or|then|plus)\b)[\w-]+\s+)*(?:dashboard|extension|panel|widget)(?!\s+(?:(?!(?:and|or|then|for|to|that|which|of|on|in|about|from|with|showing|tracking|measuring|reporting|displaying|containing|called|named|titled|using|uses|via)\b)[\w-]+\s+){0,2}(?:automation|automations|workflow|workflows|recurring job|scheduled job|cron(?:\s+job)?|job(?:s)?|schedule(?:s)?)\b)(?!\s+(?:via|using|with|on)\s+(?:a\s+)?cron(?:\s+(?:job|schedule))?\b)\b/gi;

const DASHBOARD_AUTOMATION_COMPOUND_TERMS =
  /\b(?:dashboard|extension|panel|widget)(?:\s+(?!(?:and|or|then|for|to|that|which|of|on|in|about|from|with|showing|tracking|measuring|reporting|displaying|containing|called|named|titled|using|uses|via)\b)[\w-]+){0,2}\s+(?:automation|automations|workflow|workflows|recurring job|scheduled job|cron(?:\s+job)?)\b/i;

const DASHBOARD_AUTOMATION_SUBJECT_TERMS =
  /\b(?:automation|automations|workflow|workflows|job|recurring job|scheduled job|cron(?:\s+job)?)(?:\s+(?!(?:and|or|then|for|to|that|which|of|on|in|about|from|with|showing|tracking|measuring|reporting|displaying|containing|called|named|titled|using|uses|via)\b)[\w-]+){0,2}\s+(?:dashboard|extension|panel|widget)\b/i;

const DASHBOARD_AUTOMATION_NESTED_ACTION_TERMS =
  /\b(?:automation|automations|workflow|workflows|recurring job|scheduled job|job|cron(?:\s+job)?)\b(?:(?!\b(?:and|or|then|plus)\b)[^.!?;,\n])*?\b(?:build|create|make|replicate|clone|copy|duplicate|adapt|update|edit|change|modify|rename|adjust|refresh(?:es)?|simplify|switch|use)\b(?:(?:(?!\b(?:and|or|then|plus)\b|\b(?:dashboard|extension|panel|widget)\b)[^.!?;,\n])*?\b(?:and|then)\s+\b(?:build|create|make|replicate|clone|copy|duplicate|adapt|update|edit|change|modify|rename|adjust|refresh(?:es)?|simplify|switch|use)\b)*(?:(?!\b(?:and|or|then|plus)\b)[^.!?;,\n])*?\b(?:dashboard|extension|panel|widget)\b/gi;

const DASHBOARD_AUTOMATION_NESTED_ACTION_LIST_TERMS =
  /\b(?:automation|automations|workflow|workflows|recurring job|scheduled job|job|cron(?:\s+job)?)\b(?:(?!\b(?:and|or|then|plus)\b)[^.!?;,\n])*?\b(?:build|create|make|replicate|clone|copy|duplicate|adapt|update|edit|change|modify|rename|adjust|refresh(?:es)?|simplify|switch|use)\b(?:(?:(?!\b(?:and|or|then|plus)\b|,|\b(?:dashboard|extension|panel|widget)\b)[^.!?;\n])*?(?:,\s*(?:and|then)?|\b(?:and|then)\b)\s+\b(?:build|create|make|replicate|clone|copy|duplicate|adapt|update|edit|change|modify|rename|adjust|refresh(?:es)?|simplify|switch|use)\b)+(?:(?!\b(?:and|or|then|plus)\b|,)[^.!?;\n])*?\b(?:dashboard|extension|panel|widget)\b/gi;

const DASHBOARD_AUTOMATION_REFRESH_TARGET_TERMS =
  /\b(?:(?:[\w-]+\s+){0,2}(?:dashboard|extension|panel|widget)\s+)?(?:automation|automations|workflow|workflows|recurring job|scheduled job|job|cron(?:\s+job)?)\b(?:(?!\b(?:and|or|then|plus)\b)[^.!?;,\n])*?\bfor\b\s+(?:(?:the|a|an)\s+)?(?:(?!(?:and|or|then|plus)\b)[\w-]+\s+){0,3}(?:dashboard|extension|panel|widget)\s+refresh(?:es|ed|ing)?\b/gi;

const DASHBOARD_AUTOMATION_TRIGGER_TERMS =
  /\b(?:(?:[\w-]+\s+){0,2}(?:dashboard|extension|panel|widget)\s+)?(?:automation|automations|workflow|workflows|recurring job|scheduled job|job|cron(?:\s+job)?)\b(?:(?!\b(?:and|or|then|plus)\b)[^.!?;,\n])*?\b(?:triggered by|triggers? when|when|whenever|after|before|if|once|upon)\b(?:(?!\b(?:and|or|then|plus)\b)[^.!?;,\n])*?\b(?:dashboard|extension|panel|widget)(?:['’]s)?\b/gi;

const DASHBOARD_AUTOMATION_NESTED_DASHBOARD_TERMS =
  /\b(?:automation|automations|workflow|workflows|recurring job|scheduled job|job|cron(?:\s+job)?)\b(?:(?!\b(?:and|or|then|plus)\b)[^.!?;,\n])*?\b(?:build|create|make|replicate|clone|copy|duplicate|adapt|update|edit|change|modify|rename|adjust|refresh(?:es)?|simplify|switch|use)\b(?:(?!\b(?:and|or|then|plus)\b)[^.!?;,\n])*?\b(?:dashboard|extension|panel|widget)\b/i;

const DASHBOARD_AUTOMATION_NESTED_TEMPLATE_TERMS =
  /\b(?:automation|automations|workflow|workflows|recurring job|scheduled job|job|cron(?:\s+job)?)\b(?!\s+(?:(?!(?:and|or|then|for|to|that|which|of|on|in|about|from|with|showing|tracking|measuring|reporting|displaying|containing|called|named|titled|using|uses|via)\b)[\w-]+\s+){0,2}(?:dashboard|extension|panel|widget)\b)(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:dashboard|extension|panel|widget)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\btemplate\b/gi;

const DASHBOARD_AUTOMATION_DASHBOARD_TEMPLATE_ACTION_TERMS =
  /\b(?:create|make|build|set up|setup|add|configure)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:dashboard|extension|panel|widget)\s+automation\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:build|create|make|replicate|clone|copy|duplicate|adapt|update|edit|change|modify|rename|adjust|refresh(?:es)?|simplify|switch|use)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:dashboard|extension|panel|widget)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\btemplate\b/i;

const DASHBOARD_AUTOMATION_AND_DASHBOARD_TERMS =
  /\b(?:build|create|make|replicate|clone|copy|duplicate|adapt|update|edit|change|modify|rename|adjust|refresh|simplify|switch)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:automation|automations|workflow|workflows|recurring job|scheduled job|cron(?:\s+job)?)\b(?:\s*,\s*(?:(?:and|or|then|plus)\s+)?|\s+(?:and|or|then|plus)\s+)(?:(?:a|an|the)\s+)?(?:(?!\b(?:and|or|then|plus)\b)[\w-]+\s+)*(?:dashboard|extension|panel|widget)\b(?!\s+(?:(?!(?:and|or|then|for|to|that|which|of|on|in|about|from|with|showing|tracking|measuring|reporting|displaying|containing|called|named|titled|using|uses|via)\b)[\w-]+\s+){0,2}(?:automation|automations|workflow|workflows|recurring job|scheduled job|cron(?:\s+job)?)\b)/i;

const DASHBOARD_TEMPLATE_CONSTRUCTION_TERMS =
  /\b(?:use|build|create|make|clone|copy|duplicate|adapt|replicate)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:dashboard|extension|panel|widget)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:as a template|template)\b(?!\s+automation\b)/i;

const DASHBOARD_TEMPLATE_AUTOMATION_INPUT_TERMS =
  /\b(?:dashboard|extension|panel|widget)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\btemplate\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?(?:\b(?:create|build|make|set up|setup|schedule)\b\s+(?:(?:a|an|the)\s+)?(?:automation|automations|workflow|workflows|recurring job|scheduled job|cron(?:\s+job)?)\b|\bfor\s+(?:(?:a|an|the)\s+)?(?:automation|automations|workflow|workflows|recurring job|scheduled job|cron(?:\s+job)?)\b|\bto\s+automate\b)/i;

const DASHBOARD_SCHEDULED_DASHBOARD_REFRESH_TERMS =
  /(?:^|[.!?;,\n]|\b(?:and|then|please|to|could\s+you|can\s+you|would\s+you)\b)\s*(?:schedule|scheduled)\b(?:(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:dashboard|extension|panel|widget)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\brefresh\b|(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\brefresh\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:dashboard|extension|panel|widget)\b)/i;

const DASHBOARD_SCHEDULED_DASHBOARD_REFRESH_CREATION_TERMS =
  /\b(?:create|configure|set up|setup|add|define)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:scheduled|recurring)\s+refresh\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:dashboard|extension|panel|widget)\b/i;

const DASHBOARD_REFRESH_JOB_AUTOMATION_TERMS =
  /\b(?:create|make|build|set up|setup|configure|add|schedule)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:dashboard|extension|panel|widget)\s+refresh\s+(?:job|schedule)\b/i;

const DASHBOARD_GENERIC_SCHEDULE_AUTOMATION_TERMS =
  /\b(?:create|make|set up|setup|add|configure|define)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?(?:\b(?:schedule|schedules|scheduling)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:dashboard|extension|panel|widget)\b|\b(?:dashboard|extension|panel|widget)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:schedule|schedules|scheduling)\b)/i;

const DASHBOARD_DASHBOARD_SCHEDULED_REFRESH_TERMS =
  /\b(?:create|make|build|set up|setup|configure|add|schedule)\b(?:(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:dashboard|extension|panel|widget)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:scheduled|recurring)\s+refresh\b|(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:scheduled|recurring)\s+\b(?:dashboard|extension|panel|widget)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\brefresh\b)/i;

const DASHBOARD_CADENCE_DASHBOARD_REFRESH_TERMS =
  /\b(?:refresh|update|run|have)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:dashboard|extension|panel|widget)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:refresh|update)?\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?(?:\b(?:every|each)\s+(?:(?:\d+(?:\.\d+)?|an?|one|two|three|four|five|few)\s+)?(?:morning|afternoon|evening|minutes?|mins?|hours?|days?|weeks?|months?|weekdays?)\b|\b(?:hourly|daily|weekly|monthly|quarterly|yearly|annually|nightly)\b)/i;

const DASHBOARD_CONSTRUCTION_WITH_SCHEDULED_REFRESH_TERMS =
  /\b(?:build|create|make|replicate|clone|copy|duplicate|adapt|update|edit|change|modify|rename|adjust|refresh|simplify|switch)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:dashboard|extension|panel|widget)\b\s+(?:with|and|plus)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:scheduled|recurring)\s+refresh\b/i;

const DASHBOARD_CRON_SCHEDULED_DASHBOARD_UPDATE_TERMS =
  /\b(?:update|edit|change|modify|rename|adjust|refresh)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:dashboard|extension|panel|widget)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:(?:via|using|with)\s+cron(?:\s+(?:job|schedule))?|on\s+(?:a\s+)?cron(?:\s+(?:job|schedule))?)\b/i;

const DASHBOARD_CONSTRUCTION_AFTER_REFRESH_RATE_QUERY_TERMS =
  /(?:\b(?:and|then|plus|with|but)\b\s+(?:(?:a|an|the|my|our|your|their)\s+)?(?:(?:[\w-]+\s+){1,3})(?:dashboard|extension|panel|widget)\b(?!\s+(?:refresh(?:es|ed)?|update(?:s|d)?|frequency|interval|rate|performance|metrics?|data|stats?|statistics|results?)\b)|(?:\b(?:and|then|plus|with|but)\b|[.!?;])(?:(?!\b(?:create|build|make|replicate|clone|copy|duplicate|adapt|update|edit|change|modify|rename|adjust|refresh|simplify|switch)\b)[^.!?;,\n])*?\b(?:create|build|make|replicate|clone|copy|duplicate|adapt|update|edit|change|modify|rename|adjust|refresh|simplify|switch)\b(?:(?!\b(?:and|or|then|plus|but)\b)[^.!?;,\n])*?\b(?:dashboard|extension|panel|widget)\b)/i;

const DASHBOARD_REFRESH_RATE_QUERY_TERMS =
  /\b(?:what|which|how|show|report|find|calculate|measure|compare|tell\s+me)\b(?:(?!\b(?:create|build|make|replicate|clone|copy|duplicate|adapt|update|edit|change|modify|rename|adjust|simplify|switch)\b)[^.!?;,\n])*?\b(?:dashboard|extension|panel|widget)\b[^.!?;,\n]*?\b(?:refresh|update)\s+rate\b(?!\s*(?:[.!?]\s*)?(?:,\s*)?(?:(?:and|or|then)\s*)?(?:create|build|make|replicate|clone|copy|duplicate|adapt|update|edit|change|modify|rename|adjust|simplify|switch)\b)/i;

const DASHBOARD_REFRESH_RATE_REVERSE_QUERY_TERMS =
  /\b(?:what|which|how|show|report|find|calculate|measure|compare|tell\s+me)\b(?:(?!\b(?:create|build|make|replicate|clone|copy|duplicate|adapt|update|edit|change|modify|rename|adjust|simplify|switch)\b)[^.!?;,\n])*?\b(?:refresh|update)\s+rate\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:dashboard|extension|panel|widget)\b(?!\s*(?:[.!?]\s*)?(?:,\s*)?(?:(?:and|or|then)\s*)?(?:create|build|make|replicate|clone|copy|duplicate|adapt|update|edit|change|modify|rename|adjust|simplify|switch)\b)/i;

const DASHBOARD_REFRESH_FREQUENCY_QUERY_TERMS =
  /\b(?:how\s+often|how\s+frequently|when)\b(?:(?!\b(?:create|build|make|replicate|clone|copy|duplicate|adapt|update|edit|change|modify|rename|adjust|simplify|switch)\b)[^.!?;,\n])*?\b(?:dashboard|extension|panel|widget)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:refresh(?:es|ed)?|update(?:s|d)?)\b(?!\s*(?:[.!?]\s*)?(?:,\s*)?(?:(?:and|or|then)\s*)?(?:create|build|make|replicate|clone|copy|duplicate|adapt|update|edit|change|modify|rename|adjust|simplify|switch)\b)/i;

const DASHBOARD_REFRESH_FREQUENCY_REVERSE_QUERY_TERMS =
  /\b(?:what|which|how|show|report|find|calculate|measure|compare|tell\s+me)\b(?:(?!\b(?:create|build|make|replicate|clone|copy|duplicate|adapt|update|edit|change|modify|rename|adjust|simplify|switch)\b)[^.!?;,\n])*?\b(?:dashboard|extension|panel|widget)(?:['’]s)?\s+(?:refresh(?:es)?|update(?:s)?)\s+(?:frequency|interval)\b(?!\s*(?:[.!?]\s*)?(?:,\s*)?(?:(?:and|or|then)\s*)?(?:create|build|make|replicate|clone|copy|duplicate|adapt|update|edit|change|modify|rename|adjust|simplify|switch)\b)/i;

const DASHBOARD_REFRESH_FREQUENCY_OF_TARGET_QUERY_TERMS =
  /\b(?:what|which|how|show|report|find|calculate|measure|compare|tell\s+me)\b(?:(?!\b(?:create|build|make|replicate|clone|copy|duplicate|adapt|update|edit|change|modify|rename|adjust|simplify|switch)\b)[^.!?;,\n])*?\b(?:refresh|update)\s+(?:frequency|interval)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:of|for)\s+(?:(?:the|my|our|your|their|this|that|these|those|a|an)\s+)?(?:(?:[\w-]+(?:['’]s)?\s+){0,2})(?:dashboard|extension|panel|widget)\b(?!\s*(?:[.!?]\s*)?(?:,\s*)?(?:(?:and|or|then)\s*)?(?:create|build|make|replicate|clone|copy|duplicate|adapt|update|edit|change|modify|rename|adjust|simplify|switch)\b)/i;

const DASHBOARD_REFRESH_FREQUENCY_NOUN_QUERY_TERMS =
  /\b(?:what|which|how|show|report|find|calculate|measure|compare|tell\s+me)\b(?:(?!\b(?:create|build|make|replicate|clone|copy|duplicate|adapt|update|edit|change|modify|rename|adjust|simplify|switch)\b)[^.!?;,\n])*?\b(?:frequency|interval)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:of|for)\s+(?:the\s+)?(?:dashboard|extension|panel|widget)(?:['’]s)?\s+(?:refresh(?:es|ed)?|update(?:s|d)?)\b(?!\s*(?:[.!?]\s*)?(?:,\s*)?(?:(?:and|or|then)\s*)?(?:create|build|make|replicate|clone|copy|duplicate|adapt|update|edit|change|modify|rename|adjust|simplify|switch)\b)/i;

const DASHBOARD_REFRESH_RATE_REPORT_QUERY_TERMS =
  /\b(?:create|make|build)\s+(?:a|an|the)\s+(?:report|analysis|chart|metric)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:dashboard|extension|panel|widget)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:refresh|update)\s+rate\b(?!\s*(?:[.!?]\s*)?(?:,\s*)?(?:(?:and|or|then)\s*)?(?:create|build|make|replicate|clone|copy|duplicate|adapt|update|edit|change|modify|rename|adjust|simplify|switch)\b)/i;

const DASHBOARD_REFRESH_RATE_REPORT_REVERSE_QUERY_TERMS =
  /\b(?:create|make|build)\s+(?:a|an|the)\s+(?:report|analysis|chart|metric)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:refresh|update)\s+rate\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:dashboard|extension|panel|widget)\b(?!\s*(?:[.!?]\s*)?(?:,\s*)?(?:(?:and|or|then)\s*)?(?:create|build|make|replicate|clone|copy|duplicate|adapt|update|edit|change|modify|rename|adjust|refresh|simplify|switch)\b)/i;

const DASHBOARD_LATER_CONSTRUCTION_CLAUSE_TERMS =
  /(?:[.!?;]\s*|,\s*|\b(?:and|or|then|plus|but)\b)\s*(?:create|build|make|replicate|clone|copy|duplicate|adapt|update|edit|change|modify|rename|adjust|refresh|simplify|switch)\b[\s\S]*$/i;

const MAX_ANALYTICS_CLASSIFICATION_TEXT_LENGTH = 8_192;
const CLASSIFICATION_TEXT_TAIL_LENGTH = 2_048;
const CLASSIFICATION_TRUNCATION_MARKER = "\n...[truncated]...\n";

function boundAnalyticsClassificationText(text: string): string {
  if (text.length <= MAX_ANALYTICS_CLASSIFICATION_TEXT_LENGTH) return text;
  const headLength =
    MAX_ANALYTICS_CLASSIFICATION_TEXT_LENGTH -
    CLASSIFICATION_TEXT_TAIL_LENGTH -
    CLASSIFICATION_TRUNCATION_MARKER.length;
  return `${text.slice(0, headLength)}${CLASSIFICATION_TRUNCATION_MARKER}${text.slice(-CLASSIFICATION_TEXT_TAIL_LENGTH)}`;
}

function isDashboardRefreshRateQuery(text: string): boolean {
  return (
    DASHBOARD_REFRESH_RATE_QUERY_TERMS.test(text) ||
    DASHBOARD_REFRESH_RATE_REVERSE_QUERY_TERMS.test(text) ||
    DASHBOARD_REFRESH_FREQUENCY_QUERY_TERMS.test(text) ||
    DASHBOARD_REFRESH_FREQUENCY_REVERSE_QUERY_TERMS.test(text) ||
    DASHBOARD_REFRESH_FREQUENCY_OF_TARGET_QUERY_TERMS.test(text) ||
    DASHBOARD_REFRESH_FREQUENCY_NOUN_QUERY_TERMS.test(text) ||
    DASHBOARD_REFRESH_RATE_REPORT_QUERY_TERMS.test(text) ||
    DASHBOARD_REFRESH_RATE_REPORT_REVERSE_QUERY_TERMS.test(text)
  );
}

export function looksLikeDashboardConstructionRequest(text: string): boolean {
  const requestText = boundAnalyticsClassificationText(
    stripInjectedAnalyticsGuardContext(text),
  );
  const lower = stripRuledOutWriteInstructions(requestText.toLowerCase());
  if (!lower.trim()) return false;
  const constructionRequestText = lower
    .replace(/\bbut\b/g, " and ")
    .replace(DASHBOARD_AUTOMATION_REFRESH_TARGET_TERMS, " automation ")
    .replace(DASHBOARD_AUTOMATION_TRIGGER_TERMS, " automation ")
    .replace(
      DASHBOARD_AUTOMATION_DASHBOARD_TEMPLATE_ACTION_TERMS,
      " automation ",
    )
    .replace(DASHBOARD_AUTOMATION_NESTED_ACTION_LIST_TERMS, " automation ")
    .replace(DASHBOARD_AUTOMATION_NESTED_ACTION_TERMS, " automation ")
    .replace(DASHBOARD_AUTOMATION_REPORT_QUERY_TERMS, " automation ")
    .replace(DASHBOARD_AUTOMATION_FIRST_QUERY_TERMS, " automation ")
    .replace(DASHBOARD_REFRESH_JOB_QUERY_TERMS, " automation ")
    .replace(
      DASHBOARD_AUTOMATION_STATUS_FIRST_SCOPED_QUERY_TERMS,
      " automation ",
    )
    .replace(DASHBOARD_AUTOMATION_STATUS_QUERY_TERMS, " automation ")
    .replace(DASHBOARD_AUTOMATION_NESTED_TEMPLATE_TERMS, " automation ")
    .replace(DASHBOARD_SCHEDULED_DASHBOARD_REFRESH_TERMS, " automation ")
    .replace(
      DASHBOARD_SCHEDULED_DASHBOARD_REFRESH_CREATION_TERMS,
      " automation ",
    )
    .replace(DASHBOARD_REFRESH_JOB_AUTOMATION_TERMS, " automation ")
    .replace(DASHBOARD_GENERIC_SCHEDULE_AUTOMATION_TERMS, " automation ")
    .replace(DASHBOARD_DASHBOARD_SCHEDULED_REFRESH_TERMS, " automation ")
    .replace(DASHBOARD_CADENCE_DASHBOARD_REFRESH_TERMS, " automation ")
    .replace(DASHBOARD_CRON_SCHEDULED_DASHBOARD_UPDATE_TERMS, " automation ");
  const hasDashboardConstructionObject = [
    ...constructionRequestText.matchAll(DASHBOARD_CONSTRUCTION_OBJECT_TERMS),
  ].some(([match]) => {
    if (
      !match ||
      !/\b(?:automation|automations|workflow|workflows|job|recurring job|scheduled job|cron(?:\s+job)?)\b/.test(
        match,
      )
    ) {
      return Boolean(match);
    }
    return DASHBOARD_AUTOMATION_SUBJECT_TERMS.test(match);
  });
  const hasIndependentDashboardConstructionObject = constructionRequestText
    .split(/[.!?;,\n]+|\b(?:and|or|then|plus|but)\b/)
    .some((clause) => {
      const candidate = clause.trim();
      if (!candidate || isDashboardRefreshRateQuery(candidate)) return false;
      return [...candidate.matchAll(DASHBOARD_CONSTRUCTION_OBJECT_TERMS)].some(
        ([match]) => {
          if (
            !match ||
            !/\b(?:automation|automations|workflow|workflows|job|recurring job|scheduled job|cron(?:\s+job)?)\b/.test(
              match,
            )
          ) {
            return Boolean(match);
          }
          return DASHBOARD_AUTOMATION_SUBJECT_TERMS.test(match);
        },
      );
    });
  if (
    isDashboardRefreshRateQuery(lower) &&
    !DASHBOARD_CONSTRUCTION_AFTER_REFRESH_RATE_QUERY_TERMS.test(lower) &&
    !hasIndependentDashboardConstructionObject
  ) {
    return false;
  }
  if (
    DASHBOARD_CONSTRUCTION_WITH_SCHEDULED_REFRESH_TERMS.test(lower) &&
    !DASHBOARD_AUTOMATION_NESTED_DASHBOARD_TERMS.test(lower)
  ) {
    return true;
  }
  const wantsBuild = DASHBOARD_CONSTRUCTION_INTENT_TERMS.test(
    constructionRequestText,
  );
  const targetsDashboard =
    DASHBOARD_CONSTRUCTION_TARGET_TERMS.test(constructionRequestText) ||
    lower.includes(REAL_DATA_REQUIRED_MARKER.toLowerCase());
  if (!wantsBuild || !targetsDashboard) return false;
  const hasWorkflowOrAutomationRequest =
    looksLikeWorkflowOrAutomationRequest(lower);
  const hasTemplateConstruction =
    /\b(?:template|based (?:off|on)|using .{1,80}? as a template)\b/i.test(
      constructionRequestText,
    );
  if (
    hasTemplateConstruction &&
    (!hasWorkflowOrAutomationRequest ||
      hasDashboardConstructionObject ||
      (DASHBOARD_TEMPLATE_CONSTRUCTION_TERMS.test(constructionRequestText) &&
        !DASHBOARD_TEMPLATE_AUTOMATION_INPUT_TERMS.test(
          constructionRequestText,
        )))
  ) {
    return true;
  }
  if (DASHBOARD_AUTOMATION_AND_DASHBOARD_TERMS.test(constructionRequestText)) {
    return true;
  }
  if (
    DASHBOARD_AUTOMATION_COMPOUND_TERMS.test(lower) &&
    !hasDashboardConstructionObject
  ) {
    return false;
  }
  if (hasWorkflowOrAutomationRequest && !hasDashboardConstructionObject) {
    return false;
  }
  return true;
}

export function hasDashboardConstructionAttempt(
  toolResults:
    | Array<{ name?: string; isError?: boolean; content?: string }>
    | undefined,
): boolean {
  return (toolResults ?? []).some((result) => {
    if (result.isError) return false;
    return isDashboardConstructionActionName(String(result.name ?? ""));
  });
}

export function hasCatalogSearchAttempt(
  toolResults:
    | Array<{ name?: string; isError?: boolean; content?: string }>
    | undefined,
): boolean {
  return (toolResults ?? []).some((result) => {
    if (result.isError) return false;
    return isCatalogDiscoveryActionName(String(result.name ?? ""));
  });
}

export function hasEmptyFindDataResult(
  toolResults:
    | Array<{ name?: string; isError?: boolean; content?: string }>
    | undefined,
): boolean {
  return (toolResults ?? []).some((result) => {
    if (result.isError || !isToolName(String(result.name ?? ""), "find-data")) {
      return false;
    }
    const payload = tryParseJsonContent(String(result.content ?? ""));
    return (
      !!payload &&
      typeof payload === "object" &&
      !Array.isArray(payload) &&
      Array.isArray((payload as Record<string, unknown>).results) &&
      (payload as { results: unknown[] }).results.length === 0
    );
  });
}

function completeBigQuerySchemaSearchPayloads(
  toolResults:
    | Array<{ name?: string; isError?: boolean; content?: string }>
    | undefined,
): Array<{ matches: number; search: string }> {
  return (toolResults ?? []).flatMap((result) => {
    if (
      result.isError ||
      !isToolName(String(result.name ?? ""), "search-bigquery-schema")
    ) {
      return [];
    }
    const payload = tryParseJsonContent(String(result.content ?? ""));
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return [];
    }
    const record = payload as Record<string, unknown>;
    const schemaSearchHasErrors =
      (record.errors !== undefined &&
        (!Array.isArray(record.errors) || record.errors.length > 0)) ||
      (record.errorCount !== undefined &&
        (!Number.isSafeInteger(record.errorCount) || record.errorCount !== 0));
    if (
      record.mode !== "table-search" ||
      typeof record.search !== "string" ||
      !record.search.trim() ||
      !Array.isArray(record.tables) ||
      schemaSearchHasErrors ||
      !Number.isSafeInteger(record.searched) ||
      !Number.isSafeInteger(record.of) ||
      record.truncated !== false ||
      record.nextPage !== null
    ) {
      return [];
    }
    return [{ matches: record.of as number, search: record.search }];
  });
}

export function hasCompleteBigQuerySchemaSearch(
  toolResults:
    | Array<{ name?: string; isError?: boolean; content?: string }>
    | undefined,
): boolean {
  return completeBigQuerySchemaSearchPayloads(toolResults).length > 0;
}

export function hasCompleteEmptyBigQuerySchemaSearch(
  toolResults:
    | Array<{ name?: string; isError?: boolean; content?: string }>
    | undefined,
): boolean {
  return completeBigQuerySchemaSearchPayloads(toolResults).some(
    ({ matches }) => matches === 0,
  );
}

export function hasCompleteBigQuerySchemaSearchMatches(
  toolResults:
    | Array<{ name?: string; isError?: boolean; content?: string }>
    | undefined,
): boolean {
  return completeBigQuerySchemaSearchPayloads(toolResults).some(
    ({ matches }) => matches > 0,
  );
}

export function looksLikeRosterSourceDiscoveryRequest(text: string): boolean {
  const requestText = stripInjectedAnalyticsGuardContext(text);
  const asksForRosterData =
    /\b(?:find|list|show|count|pull|export|query|get|who|how many|current|historical|trend|compare)\b[^!?\n]{0,120}\b(?:user|users|member|members|membership|roster|people)\b|\b(?:users?|members?)\s+(?:by|per)\s+(?:org(?:anization)?|workspace)\b/i.test(
      requestText,
    );
  const identifiesOrganizationMembership =
    /\b(?:user|users|member|members|membership|roster|people)\b[^.!?\n]{0,100}\b(?:org(?:anization)?|workspace|role|membership|roster|by|per|count|list)\b|\b(?:org(?:anization)?|workspace)\b[^.!?\n]{0,80}\b(?:users?|members?|roster|membership)\b|\b(?:membership roles?|user roles?|user roster|(?:builder\.io|builder) users?)\b/i.test(
      requestText,
    );
  return asksForRosterData && identifiesOrganizationMembership;
}

function claimsRosterSourceAbsence(text: string): boolean {
  return /\b(?:there (?:is|are) no|no|none of|zero|not found|couldn't find|could not find|didn't find|did not find|doesn't exist|does not exist|isn't present|is not present)\b[^.!?\n]{0,120}\b(?:row[- ]grain|membership|roster|users?|members?|people|tables?|sources?|relations?|datasets?)\b/i.test(
    text,
  );
}

export function hasScopedRosterSourceAbsenceClaim(text: string): boolean {
  return (
    claimsRosterSourceAbsence(text) &&
    /\b(?:in|within|across)\s+(?:the\s+)?(?:configured|connected|searched|inspected)\s+(?:bigquery\s+)?(?:project|schema|warehouse)\b/i.test(
      text,
    )
  );
}

export function hasUnscopedRosterSourceAbsenceClaim(text: string): boolean {
  return (
    claimsRosterSourceAbsence(text) && !hasScopedRosterSourceAbsenceClaim(text)
  );
}

function isCorpusSourceActionName(name: string): boolean {
  return CORPUS_SOURCE_ACTIONS.has(normalizeActionToolName(name));
}

function isCorpusReductionActionName(name: string): boolean {
  return CORPUS_REDUCTION_ACTIONS.has(normalizeActionToolName(name));
}

function isMcpDataSourceTool(name: string): boolean {
  const normalized = name.toLowerCase();
  if (!normalized.startsWith("mcp__")) return false;
  return MCP_DATA_SOURCE_TOKENS.some((token) => normalized.includes(token));
}

function isCorpusCapableMcpTool(name: string): boolean {
  if (!isMcpDataSourceTool(name)) return false;
  const normalizedMcpName = name.replace(/[^a-z0-9]+/gi, " ");
  return /\b(?:api|request|fetch|list|search|query|read|calls?|records?|messages?|tickets?|issues?|transcripts?)\b/i.test(
    normalizedMcpName,
  );
}

function getRunCodeBridgeToolNames(content: string | undefined): string[] {
  const match = RUN_CODE_BRIDGE_TOOLS_USED.exec(String(content ?? ""));
  if (!match?.[1]) return [];
  return match[1]
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
}

function hasRunCodeDataQueryAttempt(content: string | undefined): boolean {
  return getRunCodeBridgeToolNames(content).some(
    (name) => isGroundingActionName(name) || isMcpDataSourceTool(name),
  );
}

function hasRunCodeCorpusWorkflowAttempt(content: string | undefined): boolean {
  return getRunCodeBridgeToolNames(content).some(
    (name) => isCorpusSourceActionName(name) || isCorpusCapableMcpTool(name),
  );
}

// The composer sends every context item in one block as a `## title` section,
// so a request staged there shares the block with the page's own items. A
// context that does not open with a section is one item an app sent whole, and
// headings inside it (analysis instructions) are not item boundaries.
function requestContextItems(context: string): string[] {
  const items = context.startsWith("## ")
    ? context.split(/\n\n(?=## )/)
    : [context];
  return items.filter((item) => item.includes(REAL_DATA_REQUIRED_MARKER));
}

// The app's context is the one block appendAgentChatContextToMessage writes,
// which escapes context markup in the user's words. The splitter also lifts out
// legacy unmarked `<context>` blocks, which here only a user typed, so a split
// that did not find the writer's block leaves the whole text as the request.
function splitAppChatContext(text: string): {
  message: string;
  context: string;
} {
  const split = splitAgentChatContextFromMessage(text);
  const block = appendAgentChatContextToMessage("", split.context).trimStart();
  return split.context && text.includes(block)
    ? split
    : { message: text, context: "" };
}

export function stripInjectedAnalyticsGuardContext(text: string): string {
  // Chat context rides along on every message (on a dashboard page it names
  // the open dashboard and says the user can edit it), so it says nothing about
  // what this message asks. The New dashboard, panel editor, and analysis
  // re-run dialogs are the exception: they send the request itself as context,
  // marked REAL_DATA_REQUIRED.
  const { message, context } = splitAppChatContext(text);
  let requestText = [message, ...requestContextItems(context)].join("\n\n");
  for (const tag of INJECTED_CONTEXT_BLOCKS) {
    requestText = requestText.replace(
      new RegExp(`\\n*<${tag}>[\\s\\S]*?<\\/${tag}>`, "gi"),
      "",
    );
  }
  requestText = requestText.replace(
    /\n*\[Note:\s*this request comes from another app via A2A\.[\s\S]*\]\s*$/i,
    "",
  );
  return requestText.trim();
}

function looksLikeWorkflowOrAutomationRequest(lower: string): boolean {
  const hasWorkflowArtifact =
    /\b(github actions?|ya?ml|pnpm script)\b|\.(?:ya?ml)\b/.test(lower);
  const hasCreationIntent =
    /\b(want|need|create|make|set up|setup|add|migrate|move|port|convert|turn|translate|recreate|build)\b/.test(
      lower,
    );
  const hasAutomationTarget =
    /\b(recurring job|scheduled job|job|automation|automations|workflow|workflows|cron)\b/.test(
      lower,
    );
  const hasExplicitAutomationTarget =
    /\b(?:want|need|create|make|set up|setup|add|configure|build|define)\b(?:(?!\b(?:dashboard|extension|panel|widget|report|reports|analysis|analyses|chart|charts|metric|metrics|rate|rates|conversion|conversions)\b)[^.!?;,\n])*?\b(?:recurring job|scheduled job|job|automation|automations|workflow|workflows|cron(?:\s+job)?)\b(?!\s+(?:dashboard|extension|panel|widget)\b)/.test(
      lower,
    );
  const hasScheduledAutomationTarget =
    /(?:^|[.!?;,\n]|\b(?:and|then|to|please)\b)\s*schedule\b(?:(?!\b(?:dashboard|extension|panel|widget)\b)[^.!?;,\n])*?\b(?:recurring job|scheduled job|automation|automations|workflow|workflows|cron(?:\s+job)?)\b(?!\s+(?:dashboard|extension|panel|widget)\b)/.test(
      lower,
    );
  const hasCronSchedulingTarget =
    /(?:^|[.!?;,\n]|\b(?:and|then|please|to)\b)\s*(?:schedule|scheduled|set up|setup|run|trigger|refresh)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:(?:via|using|with)\s+cron(?:\s+job)?|on\s+(?:a\s+)?cron(?:\s+(?:schedule|job))?)\b/.test(
      lower,
    );
  const hasTemplateAutomationInput =
    DASHBOARD_TEMPLATE_AUTOMATION_INPUT_TERMS.test(lower);
  const hasScheduledDashboardRefresh =
    DASHBOARD_SCHEDULED_DASHBOARD_REFRESH_TERMS.test(lower);
  const hasScheduledDashboardRefreshCreation =
    DASHBOARD_SCHEDULED_DASHBOARD_REFRESH_CREATION_TERMS.test(lower);
  const hasDashboardRefreshJobAutomation =
    DASHBOARD_REFRESH_JOB_AUTOMATION_TERMS.test(lower);
  const hasGenericDashboardScheduleAutomation =
    DASHBOARD_GENERIC_SCHEDULE_AUTOMATION_TERMS.test(lower);
  const hasDashboardScheduledRefreshAutomation =
    DASHBOARD_DASHBOARD_SCHEDULED_REFRESH_TERMS.test(lower);
  const hasDashboardCadenceAutomation =
    DASHBOARD_CADENCE_DASHBOARD_REFRESH_TERMS.test(lower);
  const hasCronScheduledDashboardUpdate =
    DASHBOARD_CRON_SCHEDULED_DASHBOARD_UPDATE_TERMS.test(lower);
  const hasDashboardAutomationTarget =
    DASHBOARD_AUTOMATION_COMPOUND_TERMS.test(lower) &&
    !DASHBOARD_AUTOMATION_REPORT_QUERY_TERMS.test(lower) &&
    /\b(?:want|need|create|make|set up|setup|add|configure|build|define|schedule|update|edit|change|modify|rename|adjust|refresh)\b/.test(
      lower,
    );

  return (
    hasExplicitAutomationTarget ||
    hasScheduledAutomationTarget ||
    hasCronSchedulingTarget ||
    hasTemplateAutomationInput ||
    hasScheduledDashboardRefresh ||
    hasScheduledDashboardRefreshCreation ||
    hasDashboardRefreshJobAutomation ||
    hasGenericDashboardScheduleAutomation ||
    hasDashboardScheduledRefreshAutomation ||
    hasDashboardCadenceAutomation ||
    hasCronScheduledDashboardUpdate ||
    hasDashboardAutomationTarget ||
    (hasWorkflowArtifact && hasCreationIntent) ||
    (hasCreationIntent &&
      hasAutomationTarget &&
      /\bgithub actions?\b/.test(lower))
  );
}

const ANALYTICS_RESULT_TERMS =
  /\b(conversion|conversions|funnel|revenue|payment|payments|traffic|pageviews?|signups?|events?|active users?|sessions?|retention|churn(?:ed)?|pipeline|deals?|calls?|transcripts?|sentiment|objections?|cohorts?|segments?|accounts?|customers?|tickets?|issues?|leads?|opportunities|usage|adoption|ai credits?|credit consumption|credits? consumed|allowance|quota|mrr|arr|nrr|grr|ndr|acv|tcv|bookings?|renewals?|logos?|owners?|who owns|ctr|cvr|cac|ltv)\b/;

const DASHBOARD_AUTOMATION_ANALYTICS_QUERY_TERMS =
  /\b(?:show|report|find|calculate|measure|compare|what|which|how many|how much)\b(?:(?!\b(?:create|build|make|set up|setup|add|configure|schedule)\b)[^.!?;,\n])*?\b(?:dashboard\s+automations?|automation\s+dashboards?)\b(?:(?!\b(?:create|build|make|set up|setup|add|configure|schedule)\b)[^.!?;,\n])*?\b(?:conversion|conversions|rate|rates|run|runs|ran|fail(?:ed|ure|ures)?|execution(?:s)?|job(?:s)?|metric|metrics|count|counts)\b/i;

const DASHBOARD_AUTOMATION_COUNT_REVERSE_QUERY_TERMS =
  /\b(?:show|report|find|calculate|measure|compare|what|which|how many|how much)\b(?:(?!\b(?:create|build|make|set up|setup|add|configure|schedule|scheduled)\b)[^.!?;,\n])*?\b(?:run|runs|ran|execution(?:s)?|job(?:s)?|fail(?:ed|ure|ures)?|count(?:s)?|number)\b(?:(?!\b(?:create|build|make|set up|setup|add|configure|schedule|scheduled)\b)[^.!?;,\n])*?\b(?:dashboard\s+automations?|automation\s+dashboards?)\b/i;

const DASHBOARD_AUTOMATION_REPORT_QUERY_TERMS =
  /\b(?:create|make|build)\s+(?:a|an|the)\s+(?:report|chart|analysis|metric)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?(?:\b(?:dashboard\s+automations?|automation\s+dashboards?)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:number|count(?:s)?|run(?:s)?|ran|execution(?:s)?|job(?:s)?|conversion(?:s)?|failure(?:s)?|fail(?:ed|ure|ures)?|success(?:es)?|rate(?:s)?|error(?:s)?|performance|metric(?:s)?|status|state|scheduled|active|enabled|paused|running|pending|disabled)\b|\b(?:number|count(?:s)?|run(?:s)?|ran|execution(?:s)?|job(?:s)?|conversion(?:s)?|failure(?:s)?|fail(?:ed|ure|ures)?|success(?:es)?|rate(?:s)?|error(?:s)?|performance|metric(?:s)?|status|state|scheduled|active|enabled|paused|running|pending|disabled)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:dashboard\s+automations?|automation\s+dashboards?)\b)/i;

const DASHBOARD_AUTOMATION_FIRST_QUERY_TERMS =
  /\b(?:show|report|find|calculate|measure|compare|what|which|how many|how much|list|are|is)\b(?:(?!\b(?:create|build|make|set up|setup|add|configure|schedule|scheduled)\b)[^.!?;,\n])*?\b(?:automation|automations|workflow|workflows|recurring job|scheduled job|cron(?:\s+job)?)\b(?:(?!\b(?:create|build|make|set up|setup|add|configure|schedule|scheduled)\b)[^.!?;,\n])*?\b(?:scheduled|active|enabled|paused|running|pending|disabled|status|state|run|runs|ran|execution(?:s)?|job(?:s)?|count(?:s)?|number)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:dashboard|extension|panel|widget)\b/i;

const DASHBOARD_REFRESH_JOB_QUERY_TERMS =
  /\b(?:show|report|find|calculate|measure|compare|what|which|how many|how much)\b(?:(?!\b(?:create|build|make|set up|setup|add|configure|schedule|scheduled)\b)[^.!?;,\n])*?(?:\b(?:dashboard|extension|panel|widget)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\brefresh(?:es|ed|ing)?\s+(?:jobs?|schedules?)\b|\brefresh(?:es|ed|ing)?\s+(?:jobs?|schedules?)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:dashboard|extension|panel|widget)\b)/i;

const DASHBOARD_AUTOMATION_STATUS_QUERY_TERMS =
  /(?:\b(?:show|report|find|calculate|measure|compare|what|which|how many|how much|list|are|is|tell\s+me)\b(?:(?!\b(?:create|build|make|set up|setup|add|configure|schedule)\b)[^.!?;,\n])*?\b(?:dashboard\s+automations?|automation\s+dashboards?)\b(?:(?!\b(?:create|build|make|set up|setup|add|configure|schedule)\b)[^.!?;,\n])*?\b(?:scheduled|active|enabled|paused|running|pending|disabled|status|state)\b|\b(?:show|report|find|list|what|which|how many|how much|are|is|tell\s+me)\b(?:(?!\b(?:create|build|make|set up|setup|add|configure|schedule)\b)[^.!?;,\n])*?\b(?:scheduled|active|enabled|paused|running|pending|disabled)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:dashboard|extension|panel|widget)\s+(?:automations?|workflows?|jobs?)\b|\b(?:what|which|show|report|find|calculate|measure|compare|tell\s+me)\b(?:(?!\b(?:create|build|make|set up|setup|add|configure|schedule)\b)[^.!?;,\n])*?\b(?:status|state)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:of|for)\s+(?:(?:the|my|our|your|their|this|that|these|those|a|an)\s+)?(?:\b(?:dashboard|extension|panel|widget)(?:\s+(?!(?:and|or|then|for|to|that|which|of|on|in|about|from|with|showing|tracking|measuring|reporting|displaying|containing|called|named|titled|using|uses|via)\b)[\w-]+){0,2}\s+(?:automation|automations|workflow|workflows|recurring job|scheduled job|cron(?:\s+job)?)\b|\b(?:automation|automations|workflow|workflows|recurring job|scheduled job|cron(?:\s+job)?)(?:\s+(?!(?:and|or|then|for|to|that|which|of|on|in|about|from|with|showing|tracking|measuring|reporting|displaying|containing|called|named|titled|using|uses|via)\b)[\w-]+){0,2}\s+(?:dashboard|extension|panel|widget)\b)\s*(?:['’]s)?\b)/i;

const DASHBOARD_AUTOMATION_STATUS_FIRST_SCOPED_QUERY_TERMS =
  /\b(?:show|report|find|list|what|which|how many|how much|are|is|tell\s+me)\b(?:(?!\b(?:create|build|make|set up|setup|add|configure|schedule)\b)[^.!?;,\n])*?\b(?:scheduled|active|enabled|paused|running|pending|disabled)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:automation|automations|workflow|workflows|recurring job|scheduled job|job|cron(?:\s+job)?)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\bfor\b\s+(?:(?:the|my|our|your|their|this|that|these|those|a|an)\s+)?(?:(?:[\w-]+(?:['’]s)?\s+){0,3})(?:dashboard|extension|panel|widget)\b/i;

function isDashboardAutomationStatusQuery(text: string): boolean {
  return (
    DASHBOARD_AUTOMATION_STATUS_QUERY_TERMS.test(text) ||
    DASHBOARD_AUTOMATION_STATUS_FIRST_SCOPED_QUERY_TERMS.test(text)
  );
}

const DASHBOARD_AUTOMATION_DIRECT_COUNT_QUERY_TERMS =
  /\bhow\s+many\b(?:(?!\b(?:create|build|make|set up|setup|add|configure|schedule)\b)[^.!?;,\n])*?\b(?:dashboard\s+automations?|automation\s+dashboards?)\b(?:(?!\b(?:create|build|make|set up|setup|add|configure|schedule)\b)[^.!?;,\n])*(?:\bare there\b|\bexist\b|\bdo we have\b|\bis there\b|(?=\s*[?.!]|$))/i;

const ANALYTICS_DOMAIN_ENTITY_TERMS =
  /\b(?:branch(?:es)?|branch creation|created by|creator identity)\b/;

const ANALYTICS_INTENT_TERMS =
  /\b(analy[sz]e|measure|calculate|query|report|summari[sz]e|break ?down|compare|rank|segment|forecast|trend|count|total|average|median|percent(?:age)?|rate|top|bottom|highest|lowest|pull|fetch|retrieve|export|show|how many|how much|what (?:is|are|was|were)|which|why)\b/;

const SOURCE_SEARCH_INTENT_TERMS =
  /\b(find|surface|search|scan|grep|review|inspect|check|look through|go find)\b/;

const SETUP_REQUEST_TERMS =
  /\b(connect|configure|configuration|settings?|setup|set up|credentials?|authenticate|authorization)\b/;
const SETUP_REQUEST_FRAMING =
  /\b(?:how (?:do|can) i|can you|help me|where can i|show me how)\b/;

// The shape of a data ask, independent of what it is about: a reporting window,
// a scope filter, or a quantity question.
const DATA_ASK_SHAPE =
  /\b(?:q[1-4]|h[12]|fy\s?\d{2,4}|ytd|mtd|qtd|(?:last|past|prior|previous|this|current|next)\s+(?:\d+\s+)?(?:quarters?|months?|years?)|\d+\s*(?:days?|weeks?|months?|quarters?|years?)|date range|window|period|filters?|only|excluding|except|versus|vs|how (?:many|much|often))\b/;

const EXPLICIT_CODE_REVIEW_REQUEST =
  /\b(?:review|check|inspect|read|look at|go over)\s+(?:(?:this|the|my|that|our|these)\s+)?(?:\w+\s+){0,3}?(?:prs?|pull requests?|code|diffs?|changes?|patch(?:es)?|commits?|changelogs?|release notes)\b/;
const CODE_REVIEW_MENTION =
  /\b(?:prs?|pull requests?)(?:\s+descriptions?)?\b|\b(?:code review|diffs?|commits?|changelogs?|release notes)\b|\breviewers?\s+(?:said|says|say|asked|noted|flagged|comments?|feedback)\b/;
const METRIC_RESULT_INTENT =
  /\b(?:how many|how much|count|totals?|average|median|percent(?:age)?|rate|trend|rank|top|bottom|highest|lowest|most|least|fewest|by each|breakdown|compare|over time|daily|weekly|monthly|quarterly|yoy|mom|wow|impact|effect|affect(?:ed|s)?|increased?|decreased?|improved?|boost(?:ed)?|lift(?:ed)?|hurt|helped?|moved? the needle|before and after|per\s+(?:prs?|pull requests?|hour|day|week|month|quarter|year)|q[1-4]|h[12]|fy\s?\d{2,4}|ytd|mtd|qtd|(?:last|past|this|previous|next)\s+(?:\d+\s+)?(?:hours?|days?|weeks?|months?|quarters?|years?))\b/;

const DASHBOARD_BARE_STATUS_QUERY_TERMS =
  /\b(?:what|which|show|report|find|calculate|measure|compare|tell\s+me)\b(?:(?!\b(?:create|build|make|set up|setup|add|configure|schedule|scheduled)\b)[^.!?;,\n])*?\b(?:status|state)\b(?:(?!\b(?:and|or|then)\b)[^.!?;,\n])*?\b(?:of|for)\s+(?:(?:the|my|our|your|their|this|that|these|those|a|an)\s+)?(?:(?!(?:and|or|then|for|to|that|which|of|on|in|about|from|with|showing|tracking|measuring|reporting|displaying|containing|called|named|titled|using|uses|via)\b)[\w-]+\s+){0,3}(?:dashboard|extension|panel|widget)\b(?!\s+(?:automation|automations|workflow|workflows|recurring job|scheduled job|cron(?:\s+job)?)\b)/i;

const METADATA_ONLY_TERMS =
  /\b(what (?:tables?|columns?|fields?|sources?|datasets?|metrics?|schema) (?:are|is|exist|available|do (?:we|you|i) have)|which (?:sources?|tables?|providers?|integrations?) (?:are|is) (?:connected|configured|available|set up)|list (?:the )?(?:tables?|columns?|fields?|sources?|datasets?|schemas?)|show (?:me )?(?:available|the) (?:data )?(?:sources?|tables?|schemas?)|what does .+ (?:mean|measure|represent|track)|how is .+ (?:defined|calculated|computed|measured)|definition of|describe (?:the )?(?:\w+\s+)?(?:table|column|schema|metric|field)|list (?:the )?columns?\s+in|what (?:is|are) (?:the )?(?:data (?:dictionary|schema)|available (?:data )?(?:sources?|tables?))|what (?:source|provider|table) (?:has|stores|contains))\b/;

function hasIndependentAnalyticsDataClause(lower: string): boolean {
  const normalized = lower.replace(/\bbut\b/g, " and ");
  return normalized
    .split(/[.!?;,\n]+|\b(?:and|or|then|plus)\b/)
    .some((clause) => {
      const candidate = clause.trim();
      if (!candidate) return false;
      if (looksLikeWorkflowOrAutomationRequest(candidate)) return false;
      if (
        DASHBOARD_BARE_STATUS_QUERY_TERMS.test(candidate) &&
        !isDashboardAutomationStatusQuery(candidate) &&
        !DASHBOARD_AUTOMATION_FIRST_QUERY_TERMS.test(candidate) &&
        !METRIC_RESULT_INTENT.test(candidate)
      ) {
        return false;
      }
      if (
        METADATA_ONLY_TERMS.test(candidate) ||
        EXPLICIT_CODE_REVIEW_REQUEST.test(candidate) ||
        (CODE_REVIEW_MENTION.test(candidate) &&
          !METRIC_RESULT_INTENT.test(candidate))
      ) {
        return false;
      }
      return (
        DASHBOARD_AUTOMATION_ANALYTICS_QUERY_TERMS.test(candidate) ||
        DASHBOARD_AUTOMATION_COUNT_REVERSE_QUERY_TERMS.test(candidate) ||
        DASHBOARD_AUTOMATION_REPORT_QUERY_TERMS.test(candidate) ||
        isDashboardAutomationStatusQuery(candidate) ||
        DASHBOARD_AUTOMATION_DIRECT_COUNT_QUERY_TERMS.test(candidate) ||
        DASHBOARD_AUTOMATION_FIRST_QUERY_TERMS.test(candidate) ||
        DASHBOARD_REFRESH_JOB_QUERY_TERMS.test(candidate) ||
        isDashboardRefreshRateQuery(candidate) ||
        (ANALYTICS_RESULT_TERMS.test(candidate) &&
          (ANALYTICS_INTENT_TERMS.test(candidate) ||
            METRIC_RESULT_INTENT.test(candidate) ||
            /\btell\s+me(?:\s+about)?\b/.test(candidate))) ||
        (ANALYTICS_DOMAIN_ENTITY_TERMS.test(candidate) &&
          (ANALYTICS_INTENT_TERMS.test(candidate) ||
            SOURCE_SEARCH_INTENT_TERMS.test(candidate) ||
            /\bdata\b/.test(candidate))) ||
        (ANALYTICS_INTENT_TERMS.test(candidate) &&
          /\b(data|source|table|sql)\b/.test(candidate))
      );
    });
}

const GREETING_OR_THANKS =
  /^(?:(?:hi|hello|hey|yo|there|thanks?|thank you|thx|ty|cheers|so much|a lot|again|great|nice|awesome|perfect|cool|got it|sounds good|lgtm|good (?:morning|afternoon|evening)|how(?:['’]?s| is) it going|what['’]?s up)\b[\s,.!?]*)+$/;

const UI_EDIT_OPENER =
  /^(?:(?:please|can you|could you|would you|go ahead and|just)\s+)*(?:make|turn|set|change|switch|toggle|enable|disable|recolou?r|color|resize|rename|retitle|move|reorder|hide|unhide|delete|remove|duplicate|open|navigate to|go to|share|favorite|unfavorite|fix|debug|refactor|update(?!\s+(?:me|us)\b)|edit|add|put|place|drag|swap|increase|decrease)\b\s*/;

// Things a user edits or navigates rather than measures. A metric word inside
// the name of one ("revenue dashboard", "tickets route") does not make the
// ask a lookup. Only the singular `view` is one: "page views" is a metric.
const ARTIFACT_NOUNS =
  "dashboards?|panels?|charts?|cards?|tables?|tiles?|widgets?|graphs?|pages?|reports?|view|extensions?|folders?|routes?|components?|layouts?|code|themes?|legends?|bars?|axes|axis|labels?|titles?|tooltips?";
// How an artifact looks, is laid out, or behaves. Editing, moving, or removing
// one is an artifact edit, but naming one adds nothing to fill with data ("add a
// border to the panel", "move the chart to a new tab"), so none of these makes a
// new artifact.
const LOOK_PART_NOUNS =
  "colou?rs?|backgrounds?|borders?|grid(?:lines?)?|tabs?|sections?|animations?|shadows?|headers?|footers?|sidebars?|sub-?titles?|fonts?|padding|spacing|auto[- ]?refresh|images?|captions?|trend ?lines?|buttons?|logos?|headings?|toolbars?|text ?box(?:es)?|pickers?";
const ARTIFACT_NOUN = new RegExp(
  `\\b(?:${ARTIFACT_NOUNS}|${LOOK_PART_NOUNS})\\b`,
);
// A word that can head an artifact's name. A table is also what a panel reads
// ("the sessions table"), so it never does.
const ARTIFACT_HEAD = `(?!tables?\\b)(?:${ARTIFACT_NOUNS}|${LOOK_PART_NOUNS})\\b`;
// Creating an artifact is a request for its contents ("add a chart of signups"),
// and so is giving a new tab or section a topic ("add a tab about retention");
// placing something in one ("move this chart to a new tab") is not.
const NEW_ARTIFACT = new RegExp(
  `\\b(?:an?|new|another)\\s+(?:[\\w-]+\\s+){0,2}(?:(?:${ARTIFACT_NOUNS})\\b|(?:tabs?|sections?)\\s+(?:about|on|with|of|covering)\\s+(?!(?:the|this|that|my|our)\\s+(?:[\\w-]+\\s+){0,2}?${ARTIFACT_HEAD})\\w)`,
);
const ARTIFACT_FAULT =
  /\b(?:broken|bugs?|buggy|crash\w*|glitch\w*|misaligned|not (?:working|loading|rendering))\b|n['’]t (?:work|load|render)/;
// After a UI verb, "it" and "this" are the open dashboard or selected panel.
const ARTIFACT_PRONOUN = /^(?:it|this|that|these|those|them)\b/;
// After "by" or "for", a size ("by 20%", "by 10px"; a four-digit year still
// scopes), a device or theme ("for mobile", "for dark mode"), or an audience
// ("for review", "for the team") says how the edit looks, not what it measures.
const PRESENTATION_OPERAND =
  "(?:\\d{1,3}(?:\\.\\d+)?(?!\\d)|(?:the\\s+)?(?:mobile|desktop|tablet|phones?|print(?:ing)?|dark mode|light mode|review|readability|accessibility|clarity|presentations?|team|me|us|everyone|good)\\b(?!\\s+(?:users?|visitors?|traffic|sessions?|customers?|accounts?|signups?)))";
// What an edit changes about the data instead of the look: it puts something on
// the artifact that is not a part of it ("show the legend" is a part), narrows
// or splits what it shows, scopes it ("by region", "for EMEA"), names a
// data-model noun, or applies a metric ("add ARR", "change this chart to
// revenue"). A word that heads an artifact's name ("the revenue dashboard",
// "the sources page") is none of these. Taking something out is `removesValue`.
const DATA_EDIT_OBJECT = new RegExp(
  [
    `\\b(?:show|display|list)\\w*\\b(?!\\s+(?:(?:the|its|this|that|a|an|my|our)\\s+)?(?:[\\w-]+\\s+){0,2}?${ARTIFACT_HEAD})`,
    "\\b(?:plot|track|visuali[sz]|compar|includ|exclud|group|split|segment|filter|break(?:s|ing)? down)\\w*\\b|(?<!\\b(?:the|this|that|these|those|an?|my|our)\\s+)\\bgraph\\w*\\b",
    `\\b(?:by|for)\\s+(?!${PRESENTATION_OPERAND})\\w`,
    `\\b(?:series|metrics?|measures?|dimensions?|breakdowns?|cohorts?|datasets?|data ?sources?|sources?|queries|query|sql)\\b(?!\\s+${ARTIFACT_HEAD})`,
    "\\badd(?:ing)?\\b[^.!?;]*?\\b(?:lines?|columns?|trend ?lines?|filters?|groupings?)\\b",
    `\\b(?:(?:add(?:ing)?|swap in|use|using)\\s+(?:(?:the|a|an|some|more|new|our)\\s+)?(?:[\\w-]+\\s+)?|(?:to|into)\\s+(?:(?:the|an?)\\s+)?)${ANALYTICS_RESULT_TERMS.source}(?!\\s+${ARTIFACT_HEAD})`,
  ].join("|"),
);
const REMOVAL_VERB =
  "(?:(?:remov|delet|ignor|omit|disabl)\\w*|drop(?:s|ped|ping)?|hid(?:e|es|ing)|(?:turn|switch)\\w*\\s+off|tak\\w*\\s+out)";
// What a removal verb takes out: the words up to the preposition or clause end
// after them ("the legend" in "remove the legend from this chart"). "around"
// does not end it: "margin" is also a metric, so "the margin around the chart"
// is judged by the chart.
const REMOVAL_OBJECT_WORD =
  "(?!(?:from|on|in|off|out|at|across|between|inside|within|for|by|to|into|then|but|so|please)\\b)[\\w'’,&-]+";
const REMOVAL_OBJECT = new RegExp(
  `\\b${REMOVAL_VERB}\\s+(${REMOVAL_OBJECT_WORD}(?:\\s+${REMOVAL_OBJECT_WORD})*)`,
  "g",
);
// A part of the artifact, or the artifact itself ("it", "everything"), by its
// last word: "page views" and "label clicks" are metrics that start with one.
const REMOVED_PART = new RegExp(
  `\\b(?:${ARTIFACT_NOUNS}|${LOOK_PART_NOUNS}|it|them|this|that|these|those|everything|anything|all)$`,
);
// A clause after the thing removed. Naming it ("the chart called Revenue") leaves
// the head to decide; any other clause narrows a group of records ("users who
// opened the settings page"), whatever noun it ends in.
const REMOVAL_QUALIFIER =
  /\s+(who|whom|whose|that|which|using|with|about|tagged|filed|called|named|titled)\b/;
const REMOVAL_NAMING = /^(?:called|named|titled)$/;
// How or when it goes, not what: "remove the legend completely, thanks".
const REMOVAL_FILLER =
  /(?:[\s,]+(?:completely|entirely|altogether|permanently|too|also|again|right now|real quick|now|asap|thank(?:s| you)|and (?:save|publish|rerun|refresh|reload)))+$/;

/** Whether an edit takes a value, segment, series, or metric out of what the
 *  artifact shows ("remove EMEA from this chart", "make it ignore refunds"), as
 *  opposed to a part of the artifact out ("hide the legend", "delete this
 *  panel"). Any object that is not a part is a value. The part vocabulary is a
 *  deliberate best-effort heuristic, not a parser: it fails toward data, which
 *  only costs the final guard a look, so do not keep extending it. */
function removesValue(lower: string): boolean {
  return [...lower.matchAll(REMOVAL_OBJECT)].some(([, object]) => {
    const [head, qualifier] = object.split(REMOVAL_QUALIFIER);
    if (qualifier && !REMOVAL_NAMING.test(qualifier)) return true;
    return head
      .replace(REMOVAL_FILLER, "")
      .split(/,|&|\b(?:and|or)\b/)
      .some((item) => {
        const phrase = item.trim();
        return phrase !== "" && !REMOVED_PART.test(phrase);
      });
  });
}

// What a rename sets is a name, whatever words it uses: "rename the chart to
// Revenue by Region" scopes nothing.
const NEW_NAME =
  /(?<=\b(?:rename|retitle|title|label)\w*\b[^.!?;]*?)(?:\b(?:to|as)\b|["“])[^.!?;]*/g;

/** An edit, navigation, or bug report about an existing artifact that asks for
 *  nothing to be measured. */
function isArtifactRequest(text: string): boolean {
  const lower = text.replace(NEW_NAME, " ");
  const edit = UI_EDIT_OPENER.exec(lower);
  // The opener is a command, not a metric: "increase the padding" asks for no
  // increase to be measured.
  const object = lower.slice(edit?.[0].length ?? 0);
  if (
    lower.includes(REAL_DATA_REQUIRED_MARKER.toLowerCase()) ||
    DATA_ASK_SHAPE.test(lower) ||
    METRIC_RESULT_INTENT.test(object) ||
    NEW_ARTIFACT.test(lower)
  ) {
    return false;
  }
  if (!edit) return ARTIFACT_FAULT.test(lower) && ARTIFACT_NOUN.test(lower);
  // The artifact is only what the edit acts on; its object decides.
  if (DATA_EDIT_OBJECT.test(lower) || removesValue(lower)) return false;
  return ARTIFACT_NOUN.test(lower) || ARTIFACT_PRONOUN.test(object);
}

function askText(text: string): string {
  return boundAnalyticsClassificationText(
    stripInjectedAnalyticsGuardContext(text),
  ).toLowerCase();
}

/** Greetings, thanks, and text with nothing in it to read: the only turns
 *  pre-model retrieval skips. Retrieval is cheap and relevance-gated (a
 *  reference below the bar is never injected), so a wrongly retrieved turn costs
 *  one lookup, and every substantive turn, an artifact edit included, may name
 *  data the artifact rule cannot enumerate. */
export function isTrivialTurn(text: string): boolean {
  const lower = askText(text);
  return (
    (lower.match(/[\p{L}\p{N}]/gu) ?? []).length < 2 ||
    GREETING_OR_THANKS.test(lower)
  );
}

/** Turns the final guard never judges: trivial ones, and an edit, navigation,
 *  or bug report about an artifact. The guard is the intrusive gate, since a
 *  draft that states figures without query evidence is retried and then
 *  replaced, so it leans to non-data for a presentation edit ("resize the chart
 *  by 20%" confirms with a figure that measures nothing). Every other turn, in
 *  any language, is a candidate data turn. */
export function isNonDataTurn(text: string): boolean {
  return isTrivialTurn(text) || isArtifactRequest(askText(text));
}

/** Whether a request is an analytics lookup by vocabulary. Only the coverage
 *  checks use it; the guard gates on `isNonDataTurn`, retrieval on
 *  `isTrivialTurn`. */
export function looksLikeAnalyticsDataRequest(text: string): boolean {
  const requestText = boundAnalyticsClassificationText(
    stripInjectedAnalyticsGuardContext(text),
  );
  const lower = requestText.toLowerCase();
  if (!lower) return false;
  const analyticsRequestText = lower.replace(
    DASHBOARD_LATER_CONSTRUCTION_CLAUSE_TERMS,
    "",
  );
  if (lower.includes(REAL_DATA_REQUIRED_MARKER.toLowerCase())) return true;
  if (isNonDataTurn(requestText)) return false;
  if (
    SETUP_REQUEST_TERMS.test(lower) &&
    (SETUP_REQUEST_FRAMING.test(lower) || /\bsettings?\b/.test(lower))
  ) {
    return false;
  }
  if (
    DASHBOARD_BARE_STATUS_QUERY_TERMS.test(lower) &&
    !isDashboardAutomationStatusQuery(lower) &&
    !DASHBOARD_AUTOMATION_FIRST_QUERY_TERMS.test(lower) &&
    !METRIC_RESULT_INTENT.test(lower) &&
    !hasIndependentAnalyticsDataClause(lower)
  ) {
    return false;
  }
  if (
    DASHBOARD_AUTOMATION_REPORT_QUERY_TERMS.test(lower) ||
    isDashboardAutomationStatusQuery(lower) ||
    DASHBOARD_AUTOMATION_DIRECT_COUNT_QUERY_TERMS.test(lower)
  ) {
    return true;
  }
  if (
    looksLikeWorkflowOrAutomationRequest(lower) &&
    !hasIndependentAnalyticsDataClause(lower)
  ) {
    return false;
  }
  if (EXPLICIT_CODE_REVIEW_REQUEST.test(lower)) return false;
  if (CODE_REVIEW_MENTION.test(lower) && !METRIC_RESULT_INTENT.test(lower)) {
    return false;
  }
  if (
    /\b(integration|connect|configure|settings)\b/.test(lower) &&
    !ANALYTICS_INTENT_TERMS.test(lower) &&
    !SOURCE_SEARCH_INTENT_TERMS.test(lower)
  ) {
    return false;
  }

  if (METADATA_ONLY_TERMS.test(lower)) return false;

  if (
    DASHBOARD_AUTOMATION_ANALYTICS_QUERY_TERMS.test(lower) ||
    DASHBOARD_AUTOMATION_COUNT_REVERSE_QUERY_TERMS.test(lower) ||
    DASHBOARD_AUTOMATION_REPORT_QUERY_TERMS.test(lower) ||
    isDashboardAutomationStatusQuery(lower) ||
    DASHBOARD_AUTOMATION_DIRECT_COUNT_QUERY_TERMS.test(lower) ||
    DASHBOARD_AUTOMATION_FIRST_QUERY_TERMS.test(lower) ||
    DASHBOARD_REFRESH_JOB_QUERY_TERMS.test(lower)
  ) {
    return true;
  }

  if (
    isDashboardRefreshRateQuery(lower) ||
    isDashboardRefreshRateQuery(analyticsRequestText)
  ) {
    return true;
  }

  if (ANALYTICS_RESULT_TERMS.test(lower)) return true;
  if (
    ANALYTICS_DOMAIN_ENTITY_TERMS.test(lower) &&
    (ANALYTICS_INTENT_TERMS.test(lower) ||
      SOURCE_SEARCH_INTENT_TERMS.test(lower) ||
      /\bdata\b/.test(lower))
  ) {
    return true;
  }
  if (
    ANALYTICS_INTENT_TERMS.test(lower) &&
    /\b(data|source|table|sql)\b/.test(lower)
  ) {
    return true;
  }
  return DATA_ASK_SHAPE.test(lower);
}

const UNSUPPORTED_RESULT_CLAIM =
  /(?:\b\d[\d,.]*(?:\.\d+)?\s*(?:%|percent\b|users?\b|customers?\b|accounts?\b|sessions?\b|events?\b|deals?\b|tickets?\b|issues?\b|calls?\b|messages?\b|signups?\b|pageviews?\b)|\$\s*\d|\b(?:zero|no|none)\s+(?:users?|customers?|accounts?|sessions?|events?|deals?|tickets?|issues?|calls?|messages?|signups?|pageviews?)\b|\b(?:data|query|results?)\s+(?:shows?|showed|indicates?|returned|found)\b|\b(?:i found|the top|the bottom|highest|lowest|increased|decreased|grew|dropped|declined|converted|churned|retained|averaged|total(?:ed)?|count(?:ed)?)\b|\btrending (?:up|down)\b|\b(?:higher|lower) than\b)/i;

const NON_ARTIFACT_GAP =
  "(?:(?!\\b(?:dashboards?|panels?|charts?|extensions?|widgets?|layouts?|queries|query|tables?|views?|pages?|reports?|columns?|fields?|sql)\\b)[^.\\n]){0,40}?";

const METRIC_VERDICT_PHRASES =
  "(?:(?:performed|performing|doing|did)\\s+(?:well|poorly|strongly|weakly|badly|better|worse|great)|(?:was|were|is|are|looks?|looked|remained?|stayed|held)\\s+(?:strong|weak|flat|stable|steady|soft|sluggish|excellent|great|good|bad|poor|healthy|unhealthy|solid|successful|disappointing|impressive|terrible|robust|encouraging|concerning|low|high|best|worst)|spiked?|dipped|surged?|plunged?|plateaued|rebounded|peaked|bottomed out|improved|worsened|slowed|accelerated|outperformed|underperformed|doubled|halved|tripled|rose|risen|rising|fell|fallen|falling|climbed|jumped|soared|sank|shrank|shrunk|went (?:up|down)|(?:is|are|was|were) (?:up|down)|ticked (?:up|down)|(?:up|down)\\s+\\d|trending|growing|increasing|decreasing|declining|flattened|hit (?:an? )?(?:record|all-time) (?:high|low)|(?:above|below|on) target)";
const QUALITATIVE_METRIC_VERDICT = new RegExp(
  `${ANALYTICS_RESULT_TERMS.source}${NON_ARTIFACT_GAP}\\b${METRIC_VERDICT_PHRASES}\\b`,
  "i",
);

const METRIC_THEN_FIGURE = new RegExp(
  `${ANALYTICS_RESULT_TERMS.source}${NON_ARTIFACT_GAP}(?:\\b(?:was|were|is|are|of|at|hit|reached|totaled|came (?:in at|to))\\b|[:=])\\s*(?:~|about|around|roughly|approximately)?\\s*\\$?\\d`,
  "i",
);

function hasUnsupportedResultClaim(text: string): boolean {
  return (
    UNSUPPORTED_RESULT_CLAIM.test(text) ||
    QUALITATIVE_METRIC_VERDICT.test(text) ||
    METRIC_THEN_FIGURE.test(text)
  );
}

// The database lexer distinguishes parameters, identifiers and quoted SQL
// from literal results. Its source offsets also preserve comments for grounding.
function sqlClaimsMetrics(
  sql: string,
  dialect: AgentSqlDialect,
): boolean | undefined {
  let tokens: AgentSqlToken[];
  try {
    tokens = lexAgentSql(sql, { dialect });
  } catch (error) {
    if (!(error instanceof AgentSqlSyntaxError)) throw error;
    return undefined;
  }
  const close = new Map<number, number>();
  const opens: number[] = [];
  const nestedQueries = new Set<number>();
  const occurrences = new Map<string, number>();
  let offset = 0;
  for (const [i, token] of tokens.entries()) {
    if (hasUnsupportedResultClaim(sql.slice(offset, token.start))) return true;
    offset = token.end;
    if (token.kind === "string" && hasUnsupportedResultClaim(token.text))
      return true;
    if (token.kind === "word" || token.kind === "quoted-identifier") {
      const name = token.value.toLowerCase();
      occurrences.set(name, (occurrences.get(name) ?? 0) + 1);
    }
    if (token.text === "(") opens.push(i);
    if (token.text === ")") {
      const start = opens.pop();
      if (start !== undefined) close.set(start, i);
    }
    if (token.kind === "word" && token.value === "select") {
      const open = opens.length ? opens[opens.length - 1] : undefined;
      if (open !== undefined) nestedQueries.add(open);
    }
  }
  if (hasUnsupportedResultClaim(sql.slice(offset))) return true;
  const code = tokens.map((t) => (t.kind === "word" ? t.value : t.text));
  const endProjection =
    /^(?:from|where|group|order|having|qualify|limit|offset|fetch|union|intersect|except|window|;)$/;
  const numericType =
    /^(?:(?:big|small|tiny)?int(?:2|4|8|64)?|integer|float(?:4|8|64)?|double|real|decimal|(?:big)?numeric)$/;
  function constant(start: number, end: number): boolean {
    if (code[start] === "distinct" || code[start] === "all") {
      start++;
      if (code[start] === "on" && code[start + 1] === "(")
        start = (close.get(start + 1) ?? start) + 1;
    }
    const alias = end > start ? tokens[end - 1] : undefined;
    if (end - start >= 2 && code[end - 2] === "as") end -= 2;
    else if (
      end - start >= 2 &&
      (alias?.kind === "quoted-identifier" || alias?.kind === "word") &&
      code[end - 1] !== "end" &&
      code[end - 2] !== "::" &&
      (tokens[end - 2]?.kind === "number" ||
        code[end - 2] === ")" ||
        code[end - 2] === "end" ||
        numericType.test(code[end - 2] ?? ""))
    )
      end--;
    let number = false;
    for (let i = start; i < end; i++) {
      const t = code[i] ?? "";
      if (tokens[i]?.kind === "number") {
        number = true;
        continue;
      }
      if ((t === "as" || t === "::") && numericType.test(code[i + 1] ?? "")) {
        i++;
        const modifier = i + 1;
        if (code[modifier] === "(") {
          const stop = close.get(modifier);
          if (
            stop === undefined ||
            stop >= end ||
            tokens[modifier + 1]?.kind !== "number" ||
            !(
              stop === modifier + 2 ||
              (stop === modifier + 4 &&
                code[modifier + 2] === "," &&
                tokens[modifier + 3]?.kind === "number")
            )
          )
            return false;
          i = stop;
        }
        continue;
      }
      if (
        /^(?:cast|safe_cast|case|when|then|else|end|true|false|null|and|or|not)$/.test(
          t,
        )
      )
        continue;
      if (/^(?:[()+*/%&|~^#-]+|<<|>>|=|!=|<>|<=?|>=?)$/.test(t)) continue;
      return false;
    }
    return number;
  }
  // Each SELECT scans its own list. Jump over a nested SELECT here and visit
  // it in the outer pass, unless it belongs only to a predicate or unused CTE.
  for (let i = 0; i < code.length; i++) {
    const clause = code[i];
    if (
      clause === "where" ||
      clause === "having" ||
      clause === "qualify" ||
      (clause === "on" && code[i - 1] !== "distinct")
    ) {
      let cursor = i + 1;
      for (; cursor < code.length; cursor++) {
        const next = code[cursor] ?? ";";
        if (next === ")" || next === "join" || endProjection.test(next)) break;
        if (next === "(") cursor = close.get(cursor) ?? cursor;
      }
      i = cursor - 1;
      continue;
    }
    if (code[i] === "(") {
      const before = code[i - 1];
      const unusedCte =
        before === "as" &&
        (code[i - 3] === "with" || code[i - 3] === ",") &&
        occurrences.get(tokens[i - 2]?.value.toLowerCase() ?? "") === 1;
      if (before === "in" || before === "exists" || unusedCte)
        i = close.get(i) ?? i;
      continue;
    }
    if (code[i] !== "select") continue;
    let start = i + 1;
    let nested = false;
    for (let j = start; j <= code.length; j++) {
      const token = code[j] ?? ";";
      if (token === "(") {
        nested ||= nestedQueries.has(j);
        j = close.get(j) ?? j;
        continue;
      }
      if (token === "," || token === ")" || endProjection.test(token)) {
        if (!nested && constant(start, j)) return true;
        if (token !== ",") break;
        start = j + 1;
        nested = false;
      }
    }
  }
  return false;
}

function hasSqlClaim(sql: string, language: string): boolean {
  const dialect = language === "bigquery" ? "bigquery" : "postgres";
  const result = sqlClaimsMetrics(sql, dialect);
  if (language !== "sql" && result !== undefined) return result;
  if (result !== undefined && !sql.includes("\\")) return result;
  const alternative = sqlClaimsMetrics(
    sql,
    dialect === "postgres" ? "bigquery" : "postgres",
  );
  if (result !== undefined && alternative !== undefined)
    return result && alternative;
  return (
    result ??
    alternative ??
    hasUnsupportedResultClaim(sql.replace(/\bcount\s*(?=\()/gi, ""))
  );
}

export function draftClaimsAnalyticsMetrics(text: string): boolean {
  const lines = text.split("\n");
  const prose: string[] = [];
  let skipThrough = -1;
  for (const [i, line] of lines.entries()) {
    if (i <= skipThrough) continue;
    const opening = /^ {0,3}(`{3,}|~{3,})([^\r\n]*)\r?$/.exec(line);
    if (!opening) {
      prose.push(line);
      continue;
    }
    const [, fence = "", info = ""] = opening;
    const closing = new RegExp(
      `^ {0,3}${fence[0]}{${fence.length},}[ \\t]*\\r?$`,
    );
    const closingOffset = lines
      .slice(i + 1)
      .findIndex((next) => closing.test(next));
    const end = closingOffset < 0 ? lines.length : i + 1 + closingOffset;
    const language = info.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
    if (
      ["sql", "postgres", "postgresql", "psql", "bigquery"].includes(language)
    ) {
      const sql = lines.slice(i + 1, end).join("\n");
      if (
        hasSqlClaim(sql, language) ||
        (closingOffset < 0 &&
          hasUnsupportedResultClaim(sql.replace(/\bcount\s*(?=\()/gi, "")))
      )
        return true;
    } else {
      prose.push(...lines.slice(i, Math.min(end + 1, lines.length)));
    }
    prose.push("");
    if (end === lines.length) break;
    skipThrough = end;
  }
  return hasUnsupportedResultClaim(prose.join("\n").trim());
}

// Whether a draft only restates an earlier turn's grounded result. Every
// figure it states must appear in those tool results, and every metric it
// names must be named somewhere in that turn's evidence (query input, result
// payload, or the answer given from it), so a figure cannot be re-attributed
// to a different metric ("paying customers were 532" over a signups result).
// A draft with no figures at all returns false rather than vacuously true, so
// a qualitative-only draft still has to earn grounding this turn.
// ponytail: numeric-value match after comma stripping plus term-stem presence
// — a rounded or derived figure ("~1.2k", a percentage computed from two
// counts) reads as ungrounded and is retried; add unit-aware or tolerance
// matching if that retries too often.
export function draftRestatesPriorEvidence(
  draft: string,
  prior: {
    toolResults:
      | Array<{ name?: string; isError?: boolean; content?: string }>
      | undefined;
    text: string;
  },
): boolean {
  const draftText = draft ?? "";
  const figureTokens = draftText.match(NUMERIC_TOKEN) ?? [];
  if (!figureTokens.length) return false;
  const known = new Set<number>();
  for (const result of prior.toolResults ?? []) {
    if (result.isError) continue;
    for (const token of String(result.content ?? "").match(NUMERIC_TOKEN) ??
      []) {
      known.add(Number(token.replace(/,/g, "")));
    }
  }
  if (
    !figureTokens.every((token) => known.has(Number(token.replace(/,/g, ""))))
  ) {
    return false;
  }
  const priorText = prior.text.toLowerCase();
  const namedMetrics =
    draftText.toLowerCase().match(ANALYTICS_RESULT_TERMS_GLOBAL) ?? [];
  return namedMetrics.every((term) =>
    priorText.includes(term.replace(/(?:ies|es|s)$/, "")),
  );
}

const ANALYTICS_RESULT_TERMS_GLOBAL = new RegExp(
  ANALYTICS_RESULT_TERMS.source,
  "g",
);
const NUMERIC_TOKEN = /\d[\d,]*(?:\.\d+)?/g;

export const GENERIC_NO_DATA_FALLBACK_MESSAGE =
  "I can't provide a grounded analytics result yet because no real data-source query ran successfully. Tell me which source to use or connect the missing source, and I'll run it before giving numbers or source-record conclusions.";

const GENERIC_NO_DATA_FALLBACK_FIRST_SENTENCE =
  GENERIC_NO_DATA_FALLBACK_MESSAGE.slice(
    0,
    GENERIC_NO_DATA_FALLBACK_MESSAGE.indexOf(". ") + 1,
  ).toLowerCase();

export function isGenericNoDataFallback(text: string): boolean {
  return text
    .trim()
    .toLowerCase()
    .startsWith(GENERIC_NO_DATA_FALLBACK_FIRST_SENTENCE.slice(0, -1));
}

const SAFE_NO_DATA_RESPONSE =
  /\b(?:i can't|i cannot|can't retrieve|cannot retrieve|couldn't retrieve|unable to retrieve|don't have access|do not have access|not configured|not connected|missing credentials?|need (?:a|the)? ?data source|need to know which source|which source|which data source|clarify|can you|once (?:that'?s|it is) (?:connected|configured|available)|no data source|without a successful|query failed|source query failed|sql failed|error running|before (?:i|we) can (?:calculate|report|answer|analyze)|i need to query)\b/i;

export function isSafeNoDataAnalyticsResponse(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  if (isGenericNoDataFallback(trimmed)) return false;
  if (hasUnsupportedResultClaim(trimmed)) return false;
  if (SAFE_NO_DATA_RESPONSE.test(trimmed)) return true;
  return /\?\s*$/.test(trimmed);
}

function tryParseJsonContent(content: string): unknown {
  const trimmed = content.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
}

function hasAgentToolResultTruncationMarker(content: string): boolean {
  return /\n\n\.\.\.\[truncated — full result was [^\r\n]+\]/.test(content);
}

const DBT_METRIC_STATUS_RECOVERY: Record<string, string> = {
  ambiguous_metric:
    "Inspect the dbt metric metadata and ask which exact metric the user means before retrying.",
  connection_error:
    "Repair the dbt workspace connection, then retry the metric query.",
  connection_selection_required:
    "Ask the user to select an available dbt workspace connection, then rerun the metric query.",
  connection_unavailable:
    "Refresh or reconnect the selected dbt workspace connection, then retry.",
  deployment_not_ready:
    "Wait for a successful dbt deployment run before querying this environment.",
  empty_semantic_manifest:
    "Report that this environment has no deployed semantic models or metrics; do not substitute a guessed metric.",
  incomplete_result:
    "Resume the same MetricFlow query with its continuation cursor until the result is complete.",
  metadata_truncated:
    "Continue the dbt metadata pagination before choosing or reporting a metric.",
  no_metrics_available:
    "Report that the connected environment has no available metrics; do not infer a numeric value.",
  not_found:
    "Confirm the exact metric name against dbt metadata, and do not substitute another metric without telling the user.",
  pending:
    "Resume the same MetricFlow query with its continuation cursor before reporting a value.",
  permission_denied:
    "Report the exact dbt permission issue and request the missing access; do not infer a value.",
  provider_error:
    "Inspect and correct the dbt provider error, then retry the same metric query.",
};

function dbtSemanticMetricFailure(result: {
  name?: string;
  isError?: boolean;
  content?: string;
}): string | null {
  if (!isDbtSemanticMetricActionName(String(result.name ?? ""))) return null;
  if (result.isError) {
    return "The dbt Semantic Layer tool call failed before it returned a metric status. Retry the query after addressing the tool error; do not report a numeric value.";
  }

  const payload = tryParseJsonContent(String(result.content ?? ""));
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return "The dbt Semantic Layer returned no structured metric status. Retry the query and do not report a numeric value until it returns rows.";
  }

  const record = payload as Record<string, unknown>;
  if (record.status === "success") {
    // A page can have no rows and still hold the cursor to the next one, so the
    // cursor is checked before the row count.
    if (typeof record.nextPage === "string" && record.nextPage.length > 0) {
      return "The dbt Semantic Layer returned another result page. Continue with the same metricName, queryId, and nextPage before reporting a complete result.";
    }
    if (Array.isArray(record.rows) && record.rows.length > 0) {
      if (record.truncated === true) {
        return record.truncationReason === "query_row_cap"
          ? "The dbt Semantic Layer hit its 1,000-row result cap without a continuation cursor. Narrow the metric query or report only the returned rows as partial; do not claim a complete total."
          : "The dbt Semantic Layer marked this result as truncated without a continuation cursor. Narrow the query or report only the returned rows as partial; do not claim a complete total.";
      }
      return null;
    }
    return Array.isArray(record.rows)
      ? "The dbt Semantic Layer query succeeded but returned no metric rows. This does not mean the metric is zero; verify the metric, date range, and filters, then report the empty result explicitly if it persists."
      : "The dbt Semantic Layer reported success without a rows array. Retry or inspect the action result before reporting a numeric value.";
  }

  const status =
    typeof record.status === "string" && record.status.trim()
      ? record.status.trim()
      : "missing_status";
  const recovery =
    DBT_METRIC_STATUS_RECOVERY[status] ??
    "Inspect this dbt status, resolve the reported condition, and retry before reporting a numeric value.";
  return `The dbt Semantic Layer returned status \`${status}\`, so it did not return a successful metric result. ${recovery}`;
}

function isSuccessfulDbtSemanticMetricResult(result: {
  name?: string;
  isError?: boolean;
  content?: string;
}): boolean {
  return (
    isDbtSemanticMetricActionName(String(result.name ?? "")) &&
    isSuccessfulDbtMetricResult(result.content) &&
    !dbtSemanticMetricFailure(result)
  );
}

function isRecoveredDbtContinuation(
  result: { name?: string; isError?: boolean; content?: string },
  index: number,
  results: Array<{ name?: string; isError?: boolean; content?: string }>,
): boolean {
  if (
    !isDbtSemanticMetricActionName(String(result.name ?? "")) ||
    result.isError
  ) {
    return false;
  }
  const payload = tryParseJsonContent(String(result.content ?? ""));
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return false;
  }
  const record = payload as Record<string, unknown>;
  // Any status that carries the resume cursors can be continued, including a
  // recoverable error. A success is continued only while it has a next page.
  if (record.status === "success" && typeof record.nextPage !== "string") {
    return false;
  }
  if (
    typeof record.queryId !== "string" ||
    !record.queryId ||
    typeof record.metricName !== "string" ||
    typeof record.nextPage !== "string" ||
    typeof record.querySpec !== "object" ||
    record.querySpec === null ||
    Array.isArray(record.querySpec)
  ) {
    return false;
  }
  const querySpec = JSON.stringify(record.querySpec);
  return results.slice(index + 1).some((candidate) => {
    if (
      !isDbtSemanticMetricActionName(String(candidate.name ?? "")) ||
      candidate.isError
    ) {
      return false;
    }
    const candidatePayload = tryParseJsonContent(
      String(candidate.content ?? ""),
    );
    if (
      !candidatePayload ||
      typeof candidatePayload !== "object" ||
      Array.isArray(candidatePayload)
    ) {
      return false;
    }
    const candidateRecord = candidatePayload as Record<string, unknown>;
    return (
      candidateRecord.status === "success" &&
      candidateRecord.queryId === record.queryId &&
      candidateRecord.metricName === record.metricName &&
      JSON.stringify(candidateRecord.querySpec) === querySpec &&
      Array.isArray(candidateRecord.rows) &&
      candidateRecord.rows.length > 0 &&
      candidateRecord.nextPage === undefined &&
      candidateRecord.truncated !== true
    );
  });
}

function hasEvidencePayload(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;

  if (Array.isArray(value)) return false;

  const record = value as Record<string, unknown>;
  const evidenceKeys = [
    "accounts",
    "calls",
    "contacts",
    "deals",
    "emails",
    "events",
    "issues",
    "messages",
    "notes",
    "records",
    "results",
    "rows",
    "tickets",
    "transcripts",
  ];
  return Object.entries(record).some(([key, candidate]) => {
    if (evidenceKeys.includes(key)) {
      return Array.isArray(candidate) ? candidate.length > 0 : !!candidate;
    }
    return hasEvidencePayload(candidate);
  });
}

function isProviderErrorOnlyContent(content: string | undefined): boolean {
  if (!content) return false;
  const lower = content.trim().toLowerCase();
  if (!lower) return false;
  if (
    lower.startsWith("error ") ||
    lower.startsWith("error:") ||
    lower.includes('"error":"missing_api_key"') ||
    lower.includes('"error": "missing_api_key"')
  ) {
    return true;
  }

  const parsed = tryParseJsonContent(content);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return false;
  }
  const record = parsed as Record<string, unknown>;
  if (!("error" in record)) return false;
  return !hasEvidencePayload(record);
}

function valueHasIncompleteDataFlag(value: unknown, parentKey = ""): boolean {
  if (!value || typeof value !== "object") return false;
  if (Array.isArray(value)) {
    return value.some((entry) => valueHasIncompleteDataFlag(entry, parentKey));
  }

  return Object.entries(value as Record<string, unknown>).some(
    ([key, candidate]) => {
      const normalizedKey = key.toLowerCase();
      if (
        [
          "truncated",
          "partial",
          "coveragetruncated",
          "hasmore",
          "has_more",
          "moreavailable",
        ].includes(normalizedKey) &&
        candidate === true
      ) {
        return true;
      }
      if (
        normalizedKey === "ok" &&
        candidate === false &&
        ["response", "result"].includes(parentKey)
      ) {
        return true;
      }
      if (
        normalizedKey === "status" &&
        typeof candidate === "number" &&
        candidate >= 400 &&
        ["response", "result"].includes(parentKey)
      ) {
        return true;
      }
      // The prose scan reads only string values, so it cannot see a numeric
      // 429. Only a response envelope's status counts: a 429 in a data row is
      // a value, not a rate limit.
      if (
        ["status", "statuscode", "httpstatus", "code"].includes(
          normalizedKey,
        ) &&
        candidate === 429 &&
        ["", "response", "result", "error"].includes(parentKey)
      ) {
        return true;
      }
      if (
        [
          "nextoffset",
          "nextcursor",
          "cursor",
          "nextpage",
          "nexttoken",
          "next",
        ].includes(normalizedKey) &&
        candidate !== null &&
        candidate !== undefined &&
        candidate !== "" &&
        candidate !== false
      ) {
        if (
          normalizedKey === "cursor" &&
          !["records", "paging", "pagination", "page", "meta"].includes(
            parentKey,
          )
        ) {
          return false;
        }
        return true;
      }
      return valueHasIncompleteDataFlag(candidate, normalizedKey);
    },
  );
}

const INCOMPLETE_DATA_TEXT =
  /\b(?:error running|run aborted|tool call timed out|timed out|inactivity timeout|stale_run|connection_error|fetch failed|network error|rate limit|rate-limited|too many requests|http\s*429|\b429\b|unhandled error|exitcode:\s*[1-9]\d*|interrupted before this tool returned|truncated|coverage gap|provider page cap|hit the .* page cap|has more content|call again with offset|full result was|default limit|duplicate skipped|only first)\b/i;

// The text patterns are prose, so a JSON payload is read by its values: a key
// such as `truncated: false` would otherwise mark every complete result
// incomplete.
function contentLooksIncomplete(content: string): boolean {
  const parsed = tryParseJsonContent(content);
  if (parsed === null || typeof parsed !== "object") {
    return INCOMPLETE_DATA_TEXT.test(content);
  }
  return (
    valueHasIncompleteDataFlag(parsed) ||
    jsonStringValues(parsed).some((value) => INCOMPLETE_DATA_TEXT.test(value))
  );
}

function jsonStringValues(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (!value || typeof value !== "object") return [];
  return Object.values(value).flatMap(jsonStringValues);
}

export function hasIncompleteDataEvidence(
  toolResults:
    | Array<{ name?: string; isError?: boolean; content?: string }>
    | undefined,
): boolean {
  return (toolResults ?? []).some((result) => {
    if (
      isDbtSemanticMetricActionName(String(result.name ?? "")) &&
      dbtSemanticMetricFailure(result)
    ) {
      return false;
    }
    if (!result.content && !result.isError) return false;
    const name = String(result.name ?? "");
    if (
      name &&
      !isGroundingActionName(name) &&
      !isMcpDataSourceTool(name) &&
      !isToolName(name, "run-code")
    ) {
      return false;
    }
    if (result.isError) return true;
    return contentLooksIncomplete(String(result.content ?? ""));
  });
}

export function hasPartialBigQueryResult(
  toolResults:
    | Array<{ name?: string; isError?: boolean; content?: string }>
    | undefined,
): boolean {
  return (toolResults ?? []).some((result) => {
    if (!isToolName(String(result.name ?? ""), "bigquery") || result.isError) {
      return false;
    }
    const content = String(result.content ?? "");
    if (hasAgentToolResultTruncationMarker(content)) return true;
    const payload = tryParseJsonContent(content);
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return false;
    }
    const record = payload as Record<string, unknown>;
    return (
      record.truncated === true ||
      record.partial === true ||
      (Array.isArray(record.warnings) && record.warnings.length > 0)
    );
  });
}

const BIGQUERY_COMPLETENESS_CLAIM =
  /\b(?:(?:the\s+)?(?:returned|reported|overall|query|bigquery)\s+)?(?:total|result|count|number|figure|value|rows?|output|dataset)\s+(?:is|are|was|were|remains?|remain)\s+(?:still\s+)?(?:complete|full|exhaustive|comprehensive)\b|\b(?:complete|full|exhaustive|comprehensive)\s+(?:returned|reported|overall\s+)?(?:total|result|count|number|figure|value|rows?|output|dataset)\b|\b(?:all|every|the\s+entire)\s+(?:rows?|results?|records?)\s+(?:(?:are|were|is|was)\s+)?(?:included|present|accounted\s+for)\b/i;

export function hasBigQueryPartialDisclosure(
  text: string,
  toolResults:
    | Array<{ name?: string; isError?: boolean; content?: string }>
    | undefined,
): boolean {
  const relevantResults = (toolResults ?? []).flatMap((result) => {
    if (!isToolName(String(result.name ?? ""), "bigquery") || result.isError) {
      return [];
    }
    const content = String(result.content ?? "");
    if (hasAgentToolResultTruncationMarker(content)) {
      return [{ warnings: [], malformedWarnings: false }];
    }
    const payload = tryParseJsonContent(content);
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return [];
    }
    const record = payload as Record<string, unknown>;
    if (
      record.truncated !== true &&
      record.partial !== true &&
      !(Array.isArray(record.warnings) && record.warnings.length > 0)
    ) {
      return [];
    }
    const hasWarningsField = Object.prototype.hasOwnProperty.call(
      record,
      "warnings",
    );
    if (!hasWarningsField) return [{ warnings: [], malformedWarnings: false }];
    if (!Array.isArray(record.warnings)) {
      return [{ warnings: [], malformedWarnings: true }];
    }
    const warnings: string[] = [];
    let malformedWarnings = false;
    for (const warning of record.warnings) {
      if (!warning || typeof warning !== "object" || Array.isArray(warning)) {
        malformedWarnings = true;
        continue;
      }
      const message = (warning as Record<string, unknown>).message;
      if (typeof message !== "string" || !message.trim()) {
        malformedWarnings = true;
        continue;
      }
      warnings.push(message);
    }
    return [{ warnings, malformedWarnings }];
  });
  if (relevantResults.length === 0) return true;
  if (BIGQUERY_COMPLETENESS_CLAIM.test(text)) return false;

  const mentionsPartialBigQueryResult =
    /\bbigquery\b[^.!?\n]{0,120}\b(?:partial|truncated|incomplete)\b|\b(?:partial|truncated|incomplete)\b[^.!?\n]{0,120}\bbigquery\b/i.test(
      text,
    );
  if (!mentionsPartialBigQueryResult) return false;

  return relevantResults.every(({ warnings, malformedWarnings }) => {
    if (malformedWarnings) return false;
    if (warnings.length === 0) {
      return (
        /\b(?:the\s+)?(?:bigquery\s+)?(?:tool\s+)?(?:output|result)\s+(?:was\s+)?truncated\b/i.test(
          text,
        ) ||
        /\b(?:may|might|could)\s+omit\b|\bonly\s+(?:the\s+)?returned\s+rows\b|\bnot\s+(?:a\s+)?complete\b|\b(?:row|result)\s+cap\b|\bremaining\s+rows\s+(?:were|are)\s+not\s+included\b/i.test(
          text,
        )
      );
    }
    if (!/\bwarn(?:ing|ed|s)?\b/i.test(text)) return false;
    const answerTokens = new Set(text.toLowerCase().match(/[a-z0-9]+/g) ?? []);
    const warningStopWords = new Set([
      "a",
      "about",
      "after",
      "all",
      "also",
      "an",
      "and",
      "any",
      "are",
      "as",
      "at",
      "be",
      "been",
      "before",
      "being",
      "but",
      "by",
      "can",
      "could",
      "did",
      "do",
      "does",
      "during",
      "for",
      "from",
      "had",
      "has",
      "have",
      "here",
      "if",
      "in",
      "incomplete",
      "into",
      "is",
      "it",
      "its",
      "may",
      "might",
      "not",
      "of",
      "on",
      "or",
      "partial",
      "per",
      "result",
      "results",
      "should",
      "some",
      "than",
      "that",
      "the",
      "then",
      "this",
      "through",
      "to",
      "truncated",
      "up",
      "was",
      "were",
      "with",
      "without",
      "would",
      "bigquery",
      "returned",
      "warning",
      "warnings",
      "warn",
      "warned",
      "query",
      "data",
    ]);
    return warnings.every((warning) => {
      const warningTokens = new Set(
        warning
          .toLowerCase()
          .match(/[a-z0-9]+/g)
          ?.filter((token) => !warningStopWords.has(token)) ?? [],
      );
      return (
        warningTokens.size > 0 &&
        [...warningTokens].every((token) => answerTokens.has(token))
      );
    });
  });
}

const STRONG_COVERAGE_OR_ABSENCE_CLAIM =
  /\b(?:no|zero|0)\s+(?:mentions?|matches?|results?|records?|calls?|tickets?|issues?|deals?|accounts?|customers?|transcripts?|examples?)\b|\b(?:none|nothing)\b[^.?!]*(?:found|matched|mentioned|returned|showed|surfaced)\b|\b(?:all|every|entire|full|exhaustive)\b[^.?!]*(?:calls?|records?|transcripts?|deals?|accounts?|customers?|dataset|cohort|results?|search)\b|(?<!not )(?<!n't )(?<!to )\bcomplete\b[^.?!]*(?:calls?|records?|transcripts?|deals?|accounts?|customers?|dataset|cohort|results?|search)\b|\b(?:did not|didn't|does not|doesn't)\s+(?:mention|include|contain|show|surface)\b/i;

const EXPLICIT_FULL_COVERAGE_CONFIDENCE_CLAIM =
  /\b(?:defensible|confident|confidence|full available|available corpus|full corpus|entire corpus|complete corpus|all available|any (?:available )?(?:calls?|records?|transcripts?|deals?|accounts?|customers?|tickets?|issues?|messages?)|every (?:available )?(?:calls?|records?|transcripts?|deals?|accounts?|customers?|tickets?|issues?|messages?))\b/i;

const GENERIC_FULL_COVERAGE_CLAIM = /\b(?:exhaustive|complete)\b/i;

const EXPLICIT_PARTIAL_DISCLOSURE =
  /\b(?:partial\s+(?:results?|rows?|data)|sample|sampled|subset|not exhaustive|non-exhaustive|incomplete|truncated|aborted|timed out|coverage gap|could not inspect|only inspected|only searched|only reviewed|first \d+|top \d+|returned \d+|remaining|unsearched|uninspected|unreviewed|not covered|uncovered|missing coverage)\b|\b(?:inspected|searched|reviewed|analy[sz]ed)\s+\d+\s+(?:of|out of)\s+\d+\b|\b\d+\s+(?:calls?|records?|transcripts?|deals?|accounts?|customers?|tickets?|issues?|messages?)\s+(?:inspected|searched|reviewed|analy[sz]ed)\b/i;

const PARTIAL_COVERAGE_NOT_COMPLETE =
  /\b(?:coverage|corpus|dataset|search|scan|query|data|results?|records?|calls?|tickets?|issues?|deals?|accounts?|customers?|transcripts?|messages?)\s+(?:(?:is|are|was|were|remains?|remain)\s+)?not\s+(?:yet\s+)?complete\b|\bnot\s+(?:yet\s+)?complete\s+(?:coverage|corpus|dataset|search|scan|query|data|results?|records?|calls?|tickets?|issues?|deals?|accounts?|customers?|transcripts?|messages?)\b/i;

const COVERAGE_SENSITIVE_ANALYTICS_REQUEST =
  /\b(?:all|every|each|entire|complete|full|exhaustive)\b[^.?!]{0,220}\b(?:calls?|records?|transcripts?|deals?|accounts?|customers?|tickets?|issues?|messages?|source records?|cohort|dataset|results?)\b|\b(?:find|surface|search|scan|grep|review|inspect|check|look through)\b[^.?!]{0,220}\b(?:any|all|every|each|mentions?|matches?|examples?|source records?|calls?|records?|transcripts?|deals?|accounts?|customers?|tickets?|issues?|messages?)\b|\b(?:let me know if you surface anything|surface anything|anything around|absence matters|where (?:the )?lack thereof|lack thereof is impacting|no mentions?|zero mentions?)\b/i;

export function looksLikeStrongCoverageClaim(text: string): boolean {
  return STRONG_COVERAGE_OR_ABSENCE_CLAIM.test(text);
}

export function hasExplicitPartialDisclosure(text: string): boolean {
  return (
    EXPLICIT_PARTIAL_DISCLOSURE.test(text) ||
    PARTIAL_COVERAGE_NOT_COMPLETE.test(text)
  );
}

export function hasOverstatedCoverageConfidenceClaim(text: string): boolean {
  if (!looksLikeStrongCoverageClaim(text)) return false;
  if (hasExplicitPartialDisclosure(text)) return false;
  if (EXPLICIT_FULL_COVERAGE_CONFIDENCE_CLAIM.test(text)) return true;
  return GENERIC_FULL_COVERAGE_CLAIM.test(text);
}

export function looksLikeCoverageSensitiveAnalyticsRequest(
  text: string,
): boolean {
  const requestText = stripInjectedAnalyticsGuardContext(text);
  if (!looksLikeAnalyticsDataRequest(requestText)) return false;
  return COVERAGE_SENSITIVE_ANALYTICS_REQUEST.test(requestText);
}

export function hasDataQueryAttempt(
  toolResults:
    | Array<{ name?: string; isError?: boolean; content?: string }>
    | undefined,
): boolean {
  return (toolResults ?? []).some((result) => {
    if (isDbtSemanticMetricActionName(String(result.name ?? ""))) {
      return isSuccessfulDbtSemanticMetricResult(result);
    }
    if (result.isError) return false;
    if (isProviderErrorOnlyContent(result.content)) return false;
    const name = String(result.name ?? "");
    if (isToolName(name, "run-code")) {
      return hasRunCodeDataQueryAttempt(result.content);
    }
    return isGroundingActionName(name) || isMcpDataSourceTool(name);
  });
}

// A payload whose own status field says it succeeded. Structured failures and
// timeouts come back as ordinary results, so the field is the only evidence.
export function isSuccessfulPayload(
  content: unknown,
  statusKey: "status" | "query_status",
): boolean {
  const parsed = tryParseJsonContent(String(content ?? ""));
  return (
    parsed !== null &&
    typeof parsed === "object" &&
    (parsed as Record<string, unknown>)[statusKey] === "success"
  );
}

// bigquery returns the raw query result on success (a rows array) and throws on
// failure or timeout, so the result shape is the success evidence. Telemetry
// fields such as query_status are not part of the tool result. An empty result
// carries no figure to disclose, so it is not evidence either.
export function isBigQueryRowsPayload(content: unknown): boolean {
  const parsed = tryParseJsonContent(String(content ?? ""));
  if (parsed === null || typeof parsed !== "object") return false;
  const rows = (parsed as { rows?: unknown }).rows;
  return Array.isArray(rows) && rows.length > 0;
}

// The rows of a BigQuery payload, or null when the payload is not a rows result.
export function bigQueryRowValues(content: unknown): unknown[] | null {
  const parsed = tryParseJsonContent(String(content ?? ""));
  if (parsed === null || typeof parsed !== "object") return null;
  const rows = (parsed as { rows?: unknown }).rows;
  return Array.isArray(rows) ? rows : null;
}

// A dbt success with no rows has no figure to support an answer, so it is not
// grounding evidence.
export function isSuccessfulDbtMetricResult(content: unknown): boolean {
  if (!isSuccessfulPayload(content, "status")) return false;
  const parsed = tryParseJsonContent(String(content ?? ""));
  const rows = (parsed as { rows?: unknown } | null)?.rows;
  return Array.isArray(rows) && rows.length > 0;
}

export function isCompleteDbtMetricResult(result: {
  name?: string;
  isError?: boolean;
  content?: unknown;
}): boolean {
  if (
    !isDbtSemanticMetricActionName(String(result.name ?? "")) ||
    result.isError === true
  ) {
    return false;
  }
  const payload = tryParseJsonContent(String(result.content ?? ""));
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return false;
  }
  const record = payload as Record<string, unknown>;
  return (
    record.status === "success" &&
    Array.isArray(record.rows) &&
    record.rows.length > 0 &&
    record.truncated === false &&
    (record.nextPage === undefined ||
      record.nextPage === null ||
      record.nextPage === "")
  );
}

// A metadata page or an exact-name miss is a lookup step, not an answer. A later
// complete result clears it only when it answers the same metric and query scope.
const DBT_LOOKUP_STATUSES = new Set([
  "not_found",
  "ambiguous_metric",
  "metadata_truncated",
]);

function readRecord(value: unknown): Record<string, unknown> | null {
  const parsed = typeof value === "string" ? tryParseJsonContent(value) : value;
  return parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)
    ? (parsed as Record<string, unknown>)
    : null;
}

function dbtQueryScopeKey(value: unknown): string | null {
  const querySpec = readRecord(value);
  if (!querySpec) return null;
  if (
    Object.keys(querySpec).some(
      (key) => !["groupBy", "timeRange", "allTime"].includes(key),
    )
  ) {
    return null;
  }
  const rawGroupBy = querySpec.groupBy ?? [];
  if (!Array.isArray(rawGroupBy)) return null;
  const groupBy = rawGroupBy.map((value) => {
    const group = readRecord(value);
    if (
      !group ||
      typeof group.name !== "string" ||
      !group.name.trim() ||
      (group.grain !== undefined && typeof group.grain !== "string")
    ) {
      return null;
    }
    return `${group.name.trim().toLowerCase()}:${String(group.grain ?? "")
      .trim()
      .toUpperCase()}`;
  });
  if (groupBy.some((group) => group === null)) return null;
  const timeRange =
    querySpec.timeRange === undefined ? null : readRecord(querySpec.timeRange);
  if (
    querySpec.timeRange !== undefined &&
    (!timeRange ||
      typeof timeRange.startDate !== "string" ||
      typeof timeRange.endDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(timeRange.startDate) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(timeRange.endDate))
  ) {
    return null;
  }
  if (
    querySpec.allTime !== undefined &&
    typeof querySpec.allTime !== "boolean"
  ) {
    return null;
  }
  const allTime = querySpec.allTime === true;
  if (allTime === (timeRange !== null)) return null;
  return JSON.stringify({
    allTime,
    groupBy: (groupBy as string[]).sort((left, right) =>
      left.localeCompare(right),
    ),
    timeRange: timeRange
      ? { startDate: timeRange.startDate, endDate: timeRange.endDate }
      : null,
  });
}

function dbtCallScope(
  input: Record<string, unknown>,
):
  | { kind: "scope-less" }
  | { kind: "scoped"; key: string }
  | { kind: "invalid" } {
  const hasScope =
    input.groupBy !== undefined ||
    input.timeRange !== undefined ||
    input.allTime !== undefined;
  if (!hasScope) return { kind: "scope-less" };
  const key = dbtQueryScopeKey({
    groupBy: input.groupBy ?? [],
    ...(input.timeRange !== undefined ? { timeRange: input.timeRange } : {}),
    ...(input.allTime !== undefined ? { allTime: input.allTime } : {}),
  });
  return key ? { kind: "scoped", key } : { kind: "invalid" };
}

function pairedDbtActionCall(
  results: Array<{ name?: string; toolCallId?: string }>,
  resultIndex: number,
  toolCalls: Array<{
    name?: string;
    toolCallId?: string;
    input?: unknown;
  }> = [],
): { name?: string; toolCallId?: string; input?: unknown } | undefined {
  const result = results[resultIndex];
  if (!result || !isDbtSemanticMetricActionName(String(result.name ?? ""))) {
    return undefined;
  }
  const calls = toolCalls.filter((call) =>
    isDbtSemanticMetricActionName(String(call.name ?? "")),
  );
  if (result.toolCallId) {
    const matches = calls.filter(
      (call) => call.toolCallId === result.toolCallId,
    );
    return matches.length === 1 ? matches[0] : undefined;
  }
  const dbtResults = results.filter((candidate) =>
    isDbtSemanticMetricActionName(String(candidate.name ?? "")),
  );
  return calls.length === 1 && dbtResults.length === 1 ? calls[0] : undefined;
}

function isRecoveredByLaterDbtSuccess(
  result: {
    name?: string;
    toolCallId?: string;
    isError?: boolean;
    content?: unknown;
  },
  index: number,
  results: Array<{
    name?: string;
    toolCallId?: string;
    isError?: boolean;
    content?: unknown;
  }>,
  toolCalls?: Array<{ name?: string; toolCallId?: string; input?: unknown }>,
): boolean {
  const payload = tryParseJsonContent(String(result.content ?? ""));
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return false;
  }
  const record = payload as Record<string, unknown>;
  if (!DBT_LOOKUP_STATUSES.has(String(record.status))) return false;
  const failureCall = pairedDbtActionCall(results, index, toolCalls);
  if (!failureCall) return false;
  const failureInput = readRecord(failureCall.input);
  if (!failureInput || failureInput.metricName !== record.metricName) {
    return false;
  }
  const inputScope = dbtCallScope(failureInput);
  const outputScope =
    record.querySpec === undefined ? null : dbtQueryScopeKey(record.querySpec);
  if (
    inputScope.kind === "invalid" ||
    (record.querySpec !== undefined && outputScope === null) ||
    (inputScope.kind === "scoped" &&
      outputScope !== null &&
      inputScope.key !== outputScope)
  ) {
    return false;
  }
  const failedScope =
    inputScope.kind === "scoped" ? inputScope.key : outputScope;
  return results.slice(index + 1).some((candidate) => {
    if (!isCompleteDbtMetricResult(candidate)) return false;
    const answered = tryParseJsonContent(
      String(candidate.content ?? ""),
    ) as Record<string, unknown> | null;
    if (
      typeof record.metricName !== "string" ||
      answered?.metricName !== record.metricName
    ) {
      return false;
    }
    if (failedScope === null) return true;
    const successScope = dbtQueryScopeKey(answered?.querySpec);
    return successScope !== null && successScope === failedScope;
  });
}

function isFailedDataQueryAttempt(
  result: {
    name?: string;
    toolCallId?: string;
    isError?: boolean;
    content?: string;
  },
  index: number,
  results: Array<{
    name?: string;
    toolCallId?: string;
    isError?: boolean;
    content?: string;
  }>,
  toolCalls?: Array<{ name?: string; toolCallId?: string; input?: unknown }>,
): boolean {
  const name = String(result.name ?? "");
  if (isDbtSemanticMetricActionName(name)) {
    return (
      dbtSemanticMetricFailure(result) !== null &&
      !isRecoveredDbtContinuation(result, index, results) &&
      !isRecoveredByLaterDbtSuccess(result, index, results, toolCalls)
    );
  }
  if (isToolName(name, "query-agent-native-analytics")) {
    return (
      result.isError === true || isProviderErrorOnlyContent(result.content)
    );
  }
  const isDataQuery =
    isGroundingActionName(name) ||
    isMcpDataSourceTool(name) ||
    (isToolName(name, "run-code") &&
      hasRunCodeDataQueryAttempt(result.content));
  if (!isDataQuery) return false;
  return result.isError === true || isProviderErrorOnlyContent(result.content);
}

function compactToolFailure(content: string | undefined): string {
  const trimmed = String(content ?? "").trim();
  if (!trimmed) return "the tool returned an error result without details";
  const max = 900;
  return trimmed.length > max ? `${trimmed.slice(0, max)}...` : trimmed;
}

export function failedDataQueryAttemptMessage(
  toolResults:
    | Array<{
        name?: string;
        toolCallId?: string;
        isError?: boolean;
        content?: string;
      }>
    | undefined,
  toolCalls?: Array<{ name?: string; toolCallId?: string; input?: unknown }>,
): string | null {
  const results = toolResults ?? [];
  const failedIndex = results.findIndex((result, index) =>
    isFailedDataQueryAttempt(result, index, results, toolCalls),
  );
  if (failedIndex === -1) return null;
  const failed = results[failedIndex]!;
  const name = String(failed.name ?? "data-source query");
  const dbtFailure = dbtSemanticMetricFailure(failed);
  if (dbtFailure) return `I did try \`${name}\`. ${dbtFailure}`;
  return (
    `I did try \`${name}\`, but it did not return a successful data result: ` +
    compactToolFailure(failed.content) +
    "\n\nI need to fix and rerun that query, or report that exact source error instead of giving numbers."
  );
}

export function hasFailedDbtSemanticMetricQuery(
  toolResults:
    | Array<{
        name?: string;
        toolCallId?: string;
        isError?: boolean;
        content?: string;
      }>
    | undefined,
  toolCalls?: Array<{ name?: string; toolCallId?: string; input?: unknown }>,
): boolean {
  const results = toolResults ?? [];
  return results.some(
    (result, index) =>
      isDbtSemanticMetricActionName(String(result.name ?? "")) &&
      dbtSemanticMetricFailure(result) !== null &&
      !isRecoveredDbtContinuation(result, index, results) &&
      !isRecoveredByLaterDbtSuccess(result, index, results, toolCalls),
  );
}

export function hasCorpusWorkflowAttempt(
  toolResults:
    | Array<{ name?: string; isError?: boolean; content?: string }>
    | undefined,
): boolean {
  return (toolResults ?? []).some((result) => {
    if (result.isError) return false;
    if (isProviderErrorOnlyContent(result.content)) return false;
    const name = String(result.name ?? "");
    if (isCorpusSourceActionName(name)) return true;
    if (isToolName(name, "run-code")) {
      return hasRunCodeCorpusWorkflowAttempt(result.content);
    }

    return isCorpusCapableMcpTool(name);
  });
}

export function hasFailedCorpusWorkflowEvidence(
  toolResults:
    | Array<{ name?: string; isError?: boolean; content?: string }>
    | undefined,
): boolean {
  return (toolResults ?? []).some((result) => {
    const name = String(result.name ?? "");
    if (!isCorpusSourceActionName(name) && !isCorpusReductionActionName(name)) {
      return false;
    }
    if (result.isError) return true;
    return contentLooksIncomplete(String(result.content ?? ""));
  });
}

type SourceRecordKind =
  | "transcript"
  | "message"
  | "ticket"
  | "issue"
  | "document"
  | "note"
  | "conversation";

const SOURCE_RECORD_KINDS: Array<{
  kind: SourceRecordKind;
  request: RegExp;
  evidence: RegExp;
}> = [
  {
    kind: "transcript",
    request: /\b(?:transcripts?|call transcripts?)\b/i,
    evidence:
      /\b(?:transcripts?|calltranscripts?|transcriptsearch)\b|\/calls\/transcript\b/i,
  },
  {
    kind: "message",
    request: /\b(?:messages?|slack messages?|chat messages?)\b/i,
    evidence: /\b(?:messages?|message_id|messageid|search\.messages)\b/i,
  },
  {
    kind: "ticket",
    request: /\b(?:tickets?|support tickets?)\b/i,
    evidence: /\b(?:tickets?|ticket_id|ticketid)\b/i,
  },
  {
    kind: "issue",
    request: /\b(?:issues?|jira issues?|pylon issues?)\b/i,
    evidence: /\b(?:issues?|issue_id|issueid)\b/i,
  },
  {
    kind: "document",
    request: /\b(?:documents?|docs?|pages?)\b/i,
    evidence: /\b(?:documents?|document_id|documentid|pages?)\b/i,
  },
  {
    kind: "note",
    request: /\b(?:notes?)\b/i,
    evidence: /\b(?:notes?|note_id|noteid)\b/i,
  },
  {
    kind: "conversation",
    request: /\b(?:conversations?|conversation logs?)\b/i,
    evidence: /\b(?:conversations?|conversation_id|conversationid)\b/i,
  },
];

function requestedSourceRecordKinds(text: string): SourceRecordKind[] {
  const requestText = stripInjectedAnalyticsGuardContext(text);
  return SOURCE_RECORD_KINDS.filter(({ request }) =>
    request.test(requestText),
  ).map(({ kind }) => kind);
}

function sourceRecordEvidenceRegexes(kinds: SourceRecordKind[]): RegExp[] {
  return SOURCE_RECORD_KINDS.filter(({ kind }) => kinds.includes(kind)).map(
    ({ evidence }) => evidence,
  );
}

function textHasAnyEvidenceTerm(text: string, kinds: SourceRecordKind[]) {
  return sourceRecordEvidenceRegexes(kinds).some((regex) => regex.test(text));
}

function corpusJobSourceEvidenceText(parsed: unknown): string {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return "";
  const record = parsed as Record<string, unknown>;
  return JSON.stringify({
    source: record.source,
    hits: record.hits,
    sampleHits: record.sampleHits,
  });
}

function providerRequestEvidenceText(parsed: unknown): string {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return "";
  const record = parsed as Record<string, unknown>;
  return JSON.stringify({
    request: record.request,
    responseJson:
      (record.response as Record<string, unknown> | undefined)?.json ?? null,
    dataset: record.dataset,
    columns: record.columns,
    sampleRows: record.sampleRows,
  });
}

function queryStagedDatasetEvidenceText(parsed: unknown): string {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return "";
  const record = parsed as Record<string, unknown>;
  return JSON.stringify({
    rows: record.rows,
    columns: record.columns,
    aggregate: record.aggregate,
    groups: record.groups,
    sampleRows: record.sampleRows,
  });
}

function actionEvidenceTextForSourceRecords(result: {
  name?: string;
  content?: string;
}): string {
  const name = String(result.name ?? "");
  const normalizedName = normalizeActionToolName(name);
  const content = String(result.content ?? "");
  const parsed = tryParseJsonContent(content);

  if (normalizedName === "provider-corpus-job") {
    return corpusJobSourceEvidenceText(parsed);
  }
  if (normalizedName === "provider-api-request") {
    return providerRequestEvidenceText(parsed);
  }
  if (normalizedName === "query-staged-dataset") {
    return queryStagedDatasetEvidenceText(parsed);
  }
  if (normalizedName === "gong-calls") {
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return "";
    }
    const record = parsed as Record<string, unknown>;
    return JSON.stringify({
      transcript: record.transcript,
      transcriptText: record.transcriptText,
      transcriptSearch: record.transcriptSearch,
      transcripts: record.transcripts,
    });
  }
  if (
    normalizedName === "gong-native-insights" ||
    normalizedName === "run-gong-native-insight"
  ) {
    return "";
  }
  if (normalizedName === "run-code") {
    return content;
  }
  if (isCorpusCapableMcpTool(name)) {
    return `${name}\n${content}`;
  }
  return content;
}

export function hasRequestedSourceRecordEvidence(
  userText: string,
  toolResults:
    | Array<{ name?: string; isError?: boolean; content?: string }>
    | undefined,
): boolean {
  const kinds = requestedSourceRecordKinds(userText);
  if (!kinds.length) return true;
  return (toolResults ?? []).some((result) => {
    if (result.isError) return false;
    if (isProviderErrorOnlyContent(result.content)) return false;
    const evidenceText = actionEvidenceTextForSourceRecords(result);
    return textHasAnyEvidenceTerm(evidenceText, kinds);
  });
}

export function needsCorpusWorkflowForCoverageSensitiveRequest({
  userText,
  finalText,
  toolResults,
}: {
  userText: string;
  finalText: string;
  toolResults:
    | Array<{ name?: string; isError?: boolean; content?: string }>
    | undefined;
}): boolean {
  if (!looksLikeCoverageSensitiveAnalyticsRequest(userText)) return false;
  if (!hasDataQueryAttempt(toolResults)) return false;
  if (hasCorpusWorkflowAttempt(toolResults)) return false;
  if (hasExplicitPartialDisclosure(finalText)) return false;
  return true;
}

export function needsSourceRecordBodyWorkflowForCoverageSensitiveRequest({
  userText,
  finalText,
  toolResults,
}: {
  userText: string;
  finalText: string;
  toolResults:
    | Array<{ name?: string; isError?: boolean; content?: string }>
    | undefined;
}): boolean {
  if (!looksLikeCoverageSensitiveAnalyticsRequest(userText)) return false;
  if (!requestedSourceRecordKinds(userText).length) return false;
  if (!looksLikeStrongCoverageClaim(finalText)) return false;
  if (hasExplicitPartialDisclosure(finalText)) return false;
  if (!hasCorpusWorkflowAttempt(toolResults)) return false;
  return !hasRequestedSourceRecordEvidence(userText, toolResults);
}
