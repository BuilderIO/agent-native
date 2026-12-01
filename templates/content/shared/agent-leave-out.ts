import { CORE_CONTEXT_LEAVE_OUT_ITEMS } from "@agent-native/core/shared/context-xray";

export const PAGES_ABOVE_LEAVE_OUT_ITEM = "pages-above";

export const AGENT_LEAVE_OUT_ITEMS = {
  "pages-above": PAGES_ABOVE_LEAVE_OUT_ITEM,
  instructions: CORE_CONTEXT_LEAVE_OUT_ITEMS.personalInstructions,
  memory: CORE_CONTEXT_LEAVE_OUT_ITEMS.memory,
} as const;

export type AgentLeaveOutRowKey = keyof typeof AGENT_LEAVE_OUT_ITEMS;
