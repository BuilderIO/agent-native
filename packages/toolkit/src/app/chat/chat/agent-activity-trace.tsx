import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { cn } from "@agent-native/toolkit/utils";
import {
  IconBrain,
  IconCheck,
  IconCode,
  IconFileDiff,
  IconFileText,
  IconPencil,
  IconSearch,
  IconTerminal2,
  IconTool,
} from "@tabler/icons-react";
import React from "react";

import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "../../agentkit/react/trace.js";
import {
  AgentActivityObject,
  type AgentActivityObjectReference,
} from "./agent-activity-object.js";

export type AgentActivityVariant =
  | "steps"
  | "reasoning"
  | "search"
  | "coding"
  | "changes"
  | "command"
  | "read";
export type AgentActivityDisplayMode = "status" | "timeline" | "auto";

export type AgentActivityStatus = "running" | "complete" | "error";

export interface AgentActivityItem {
  id: string;
  label: string;
  detail?: string;
  object?: AgentActivityObjectReference;
  summary?: React.ReactNode;
  variant?: AgentActivityVariant;
  status?: AgentActivityStatus;
}

export interface AgentActivityTraceProps {
  items: AgentActivityItem[];
  summary?: string;
  activeSummary?: string;
  variant?: AgentActivityVariant;
  running?: boolean;
  displayMode?: AgentActivityDisplayMode;
  defaultOpen?: boolean;
  children?: React.ReactNode;
}

export function summarizeAgentActivityItems(
  items: readonly AgentActivityItem[],
): string {
  const labels = Array.from(
    new Set(items.map((item) => item.label.trim()).filter(Boolean)),
  );
  if (labels.length === 0) return "Working";
  const visibleLabels = labels.slice(0, 2);
  visibleLabels[0] =
    visibleLabels[0]!.charAt(0).toUpperCase() + visibleLabels[0]!.slice(1);
  const visible = visibleLabels.join(", ");
  const remaining = labels.length - 2;
  return remaining > 0 ? `${visible} +${remaining}` : visible;
}

function ActivityIcon({ item }: { item: AgentActivityItem }) {
  const iconClass = "agent-kit-activity-icon shrink-0";
  if (item.status === "error") return <IconTool className={iconClass} />;
  switch (item.variant) {
    case "reasoning":
      return <IconBrain className={iconClass} />;
    case "search":
      return <IconSearch className={iconClass} />;
    case "coding":
      return <IconCode className={iconClass} />;
    case "changes":
      return <IconFileDiff className={iconClass} />;
    case "command":
      return <IconTerminal2 className={iconClass} />;
    case "read":
      return <IconFileText className={iconClass} />;
    case "steps":
      return <IconCheck className={iconClass} />;
    default:
      return <IconPencil className={iconClass} />;
  }
}

export interface AgentActivityChipProps {
  item: AgentActivityItem;
  index?: number;
  selected?: boolean;
  onSelect?: (item: AgentActivityItem) => void;
}

export function AgentActivityChip({
  item,
  index = 0,
  selected = false,
  onSelect,
}: AgentActivityChipProps) {
  return (
    <IconButton
      type="button"
      aria-label={`Show ${item.label} details`}
      aria-pressed={selected}
      onClick={() => onSelect?.(item)}
      variant={selected ? "soft" : "outline"}
      color={selected || item.status === "running" ? "accent" : "gray"}
      size="sm"
      radius="full"
      className={cn("agent-activity-trace__icon", index > 0 && "-ms-0.5")}
    >
      <ActivityIcon item={item} />
    </IconButton>
  );
}

export function AgentActivityTrace({
  items,
  summary,
  activeSummary,
  variant = "steps",
  running = false,
  defaultOpen = false,
  children,
}: AgentActivityTraceProps) {
  const visibleSummary =
    running && activeSummary
      ? activeSummary
      : (summary ?? summarizeAgentActivityItems(items));

  return (
    <Trace
      className="agent-activity-trace my-1 w-full"
      data-agent-activity-variant={variant}
      data-agent-activity-running={running ? "true" : undefined}
    >
      <TraceCollapsible defaultOpen={defaultOpen}>
        <TraceCollapsibleTrigger aria-label={visibleSummary}>
          <TraceLine status={running ? "running" : undefined}>
            <TraceIcon>
              <IconTool />
            </TraceIcon>
            <TraceTitle role="status">{visibleSummary}</TraceTitle>
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent className="agent-activity-trace__details">
          {children ?? (
            <div className="grid gap-1">
              {items.map((item) => (
                <AgentActivityDisclosureItem key={item.id} item={item} />
              ))}
            </div>
          )}
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  );
}

function AgentActivityDisclosureItem({ item }: { item: AgentActivityItem }) {
  const canExpand = item.summary != null;
  const label = (
    <TraceLine
      status={
        item.status === "error"
          ? "error"
          : item.status === "running"
            ? "running"
            : undefined
      }
    >
      <TraceIcon>
        <ActivityIcon item={item} />
      </TraceIcon>
      <TraceTitle>{item.label}</TraceTitle>
    </TraceLine>
  );
  return (
    <TraceCollapsible className="min-w-0">
      <div className="agentkit-disclosure-row agentkit-activity-row">
        {canExpand ? (
          <TraceCollapsibleTrigger>{label}</TraceCollapsibleTrigger>
        ) : (
          <span className="agentkit-disclosure-summary">{label}</span>
        )}
        {item.object ? (
          <AgentActivityObject
            object={item.object}
            className="agent-kit-activity-object-boundary shrink"
          />
        ) : item.detail ? (
          <span className="agent-kit-activity-object-boundary ms-auto shrink truncate text-end text-fg-muted">
            {item.detail}
          </span>
        ) : null}
      </div>
      {canExpand && (
        <TraceCollapsibleContent>
          <div
            data-agent-activity-item-details=""
            className="agent-kit-density text-fg"
          >
            {item.summary}
          </div>
        </TraceCollapsibleContent>
      )}
    </TraceCollapsible>
  );
}
