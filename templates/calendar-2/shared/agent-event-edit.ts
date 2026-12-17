export const AGENT_EVENT_EDIT_KEY = "agent-event-edit";
export const AGENT_EVENT_EDIT_WINDOW_MS = 120_000;

export type AgentEventEdit = {
  eventIds: string[];
  at: number;
};

export function agentEventEdit(
  eventIds: Array<string | null | undefined>,
  at: number,
): AgentEventEdit {
  return {
    eventIds: eventIds.filter((id): id is string => Boolean(id)),
    at,
  };
}

export function agentEditHoldsEventView(
  edit: unknown,
  eventId: string | undefined,
  now: number,
): boolean {
  if (!eventId || !edit || typeof edit !== "object") return false;
  const { eventIds, at } = edit as Partial<AgentEventEdit>;
  if (!Array.isArray(eventIds) || typeof at !== "number") return false;
  if (now - at > AGENT_EVENT_EDIT_WINDOW_MS) return false;
  return eventIds.includes(eventId);
}
