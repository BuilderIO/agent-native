import { UNKNOWN_TOOL_ERROR_CODE } from "../agent/types.js";

function builderAppToolLabels(
  labels: Record<string, string>,
): Record<string, string> {
  const withFormerNames: Record<string, string> = { ...labels };
  for (const [name, label] of Object.entries(labels)) {
    withFormerNames[name.replace("builder", "fusion")] = label;
  }
  return withFormerNames;
}

const TOOL_DISPLAY_NAMES: Record<string, string> = {
  "delete-file": "remove screen",
  "get-design-snapshot": "get screen snapshot",
  "edit-design": "edit screen",
  // Design's Builder app tools. The "fusion" names are from before the
  // rename and still appear in saved chats.
  ...builderAppToolLabels({
    "send-builder-message": "ask Builder",
    "apply-builder-edits": "apply edits with Builder",
    "list-builder-edits": "list Builder edits",
    "queue-builder-edit": "queue an edit for Builder",
    "create-builder-app": "create app",
    "add-builder-screens": "add app screens",
    "sync-builder-app": "sync app",
    "merge-draft": "merge draft",
    "discard-draft": "discard draft",
    "reject-agent-turn": "undo last turn",
    "get-builder-deploy-status": "check deploy status",
  }),
};

/** A tool's display name, when it has one other than its humanized id. */
export function toolDisplayName(
  toolName: string | undefined,
): string | undefined {
  return TOOL_DISPLAY_NAMES[(toolName ?? "").trim()];
}

export function humanizeToolName(toolName: string | undefined): string {
  const raw = (toolName ?? "").trim();
  if (!raw) return "tool";
  const displayName = TOOL_DISPLAY_NAMES[raw];
  if (displayName) return displayName;

  let name = raw;
  if (name.startsWith("mcp__")) {
    const parts = name.split("__").filter(Boolean);
    name = parts[parts.length - 1] ?? name;
  }

  name = name
    .replace(/^_+/, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return (name || "tool").toLowerCase();
}

export function toolLabel(
  translate: (key: string, options?: Record<string, unknown>) => string,
  toolName: string | undefined,
): string {
  const humanized = humanizeToolName(toolName);
  const raw = (toolName ?? "").trim();
  if (!raw) return humanized;
  return translate(`agentChat.toolLabels.${raw}`, { defaultValue: humanized });
}

export function runningToolLabel(toolName: string | undefined): string {
  return `Running ${humanizeToolName(toolName)}`;
}

export function humanizeToolLabelText(
  label: string,
  toolName: string | undefined,
): string {
  const text = label.trim();
  const tool = (toolName ?? "").trim();
  if (!tool) return text;
  return text.split(tool).join(humanizeToolName(tool));
}

export interface ToolCallRowContext {
  text: string;
  mono: boolean;
  kind: "file" | "data" | "url";
}

const TOOL_CALL_CONTEXT_KEYS = [
  "cmd",
  "command",
  "script",
  "sql",
  "query",
  "pattern",
  "path",
  "filePath",
  "filename",
  "url",
] as const;

export function resolveToolCallRowContext(
  args: Record<string, unknown> | undefined,
): ToolCallRowContext | null {
  if (!args) return null;

  for (const key of TOOL_CALL_CONTEXT_KEYS) {
    const value = args[key];
    if (typeof value !== "string") continue;
    const text = value.trim().replace(/\s*\n\s*/g, " ");
    if (!text) continue;
    return {
      text,
      kind:
        key === "path" || key === "filePath" || key === "filename"
          ? "file"
          : key === "url"
            ? "url"
            : "data",
      mono:
        key === "cmd" ||
        key === "command" ||
        key === "script" ||
        key === "sql" ||
        key === "path" ||
        key === "filePath" ||
        key === "filename",
    };
  }

  return null;
}

type ToolDisplayPart = {
  type?: string;
  toolCallId?: string;
  toolName?: string;
  argsText?: string;
  args?: Record<string, unknown>;
  result?: unknown;
  outcome?: "unknown";
  activity?: boolean;
  structuredMeta?: Record<string, unknown>;
  errorCode?: string;
};

const ACTIVE_AGENT_ACTIVITY_PHASES = new Set([
  "reasoning",
  "tool",
  "responding",
]);

export function isDelegatedAgentToolCall(part: ToolDisplayPart): boolean {
  return (
    part.type === "tool-call" && part.toolName?.startsWith("agent:") === true
  );
}

function hasActiveDelegatedAgentActivity(part: ToolDisplayPart): boolean {
  const snapshot = part.structuredMeta?.agentActivity;
  if (!snapshot || typeof snapshot !== "object") return false;

  const record = snapshot as {
    activePhase?: unknown;
    toolCalls?: unknown;
  };
  if (
    typeof record.activePhase === "string" &&
    ACTIVE_AGENT_ACTIVITY_PHASES.has(record.activePhase)
  ) {
    return true;
  }

  return (
    Array.isArray(record.toolCalls) &&
    record.toolCalls.some(
      (tool) =>
        tool != null &&
        typeof tool === "object" &&
        (tool as { status?: unknown }).status === "running",
    )
  );
}

export function isToolCallInFlight(part: ToolDisplayPart): boolean {
  if (part.type !== "tool-call") return false;
  if (part.result !== undefined || part.outcome === "unknown") return false;
  return part.activity !== true || isDelegatedAgentToolCall(part);
}

export function isToolCallActive(part: ToolDisplayPart): boolean {
  if (isToolCallInFlight(part)) return true;
  return (
    isDelegatedAgentToolCall(part) &&
    part.outcome !== "unknown" &&
    (part.structuredMeta?.agentPending === true ||
      hasActiveDelegatedAgentActivity(part))
  );
}

function normalizedAgentName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim().toLowerCase();
  return name || null;
}

function callAgentTarget(part: ToolDisplayPart): string | null {
  const parsedTarget = normalizedAgentName(part.args?.agent);
  if (parsedTarget) return parsedTarget;
  if (!part.argsText) return null;

  try {
    const args = JSON.parse(part.argsText) as Record<string, unknown>;
    return normalizedAgentName(args.agent);
  } catch {
    return null;
  }
}

export function isCallAgentToolCallShadowed(
  parts: readonly ToolDisplayPart[],
  index: number,
): boolean {
  const part = parts[index];
  if (part?.type !== "tool-call" || part.toolName !== "call-agent") {
    return false;
  }

  const agentRows = parts.filter((candidate) => {
    if (
      candidate.type !== "tool-call" ||
      !candidate.toolName?.startsWith("agent:")
    ) {
      return false;
    }
    return true;
  });
  const target = callAgentTarget(part);
  if (!target) return agentRows.length > 0;

  return agentRows.some(
    (candidate) => normalizedAgentName(candidate.toolName?.slice(6)) === target,
  );
}

/**
 * A call to a tool that does not exist. Nothing ran and the model corrects
 * itself from the error, so the raw tool name and dispatch error stay hidden.
 */
export function isUnknownToolCall(part: ToolDisplayPart | undefined): boolean {
  return (
    part?.type === "tool-call" && part.errorCode === UNKNOWN_TOOL_ERROR_CODE
  );
}

export function isHiddenToolCall(
  parts: readonly ToolDisplayPart[],
  index: number,
): boolean {
  return (
    isUnknownToolCall(parts[index]) || isCallAgentToolCallShadowed(parts, index)
  );
}

export function shadowedCallAgentToolCallIds(
  parts: readonly ToolDisplayPart[],
): Set<string> {
  const ids = new Set<string>();
  parts.forEach((part, index) => {
    if (part.toolCallId && isCallAgentToolCallShadowed(parts, index)) {
      ids.add(part.toolCallId);
    }
  });
  return ids;
}
