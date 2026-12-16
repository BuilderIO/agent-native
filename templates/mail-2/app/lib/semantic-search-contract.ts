export type SemanticAccountCapabilities = {
  teamAiDisabled: boolean;
  teamAskAiDisabled: boolean;
  bypassTeamDisable: boolean;
  aiBlocked: boolean;
  aiFeaturesFlag: boolean;
  askAiAvailable: boolean;
  aiEnabled: boolean;
  askAiEnabled: boolean;
};
export function canUseSemanticSearch(a: SemanticAccountCapabilities): boolean {
  return (
    (a.bypassTeamDisable || (!a.teamAiDisabled && !a.teamAskAiDisabled)) &&
    !a.aiBlocked &&
    a.aiFeaturesFlag &&
    a.askAiAvailable &&
    a.aiEnabled &&
    a.askAiEnabled
  );
}
export type SemanticRetrieval = {
  source?: string;
  event_id?: string;
  thread_id?: string;
};
export function semanticRetrievalKind(r: SemanticRetrieval) {
  if (r.source === "calendar") return "calendar";
  if (r.source === "emails") return "mail";
  if (r.source === "knowledgeBase") return "knowledgeBase";
  if (r.event_id) return "calendar";
  if (r.thread_id) return "mail";
  if (r.source === "web") return "web";
  if (r.source === "knowledgeBase") return "knowledgeBase";
  return null;
}
export function semanticFollowUpQuery(
  input: string,
  streaming: boolean,
  loading: boolean,
) {
  const query = input.trim();
  return query && !streaming && !loading ? query : null;
}
