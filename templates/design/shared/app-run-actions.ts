export const APP_RUNS_SHOWN = 5;

export const APP_RUN_ACTIONS = {
  list: "list-app-runs",
  stop: "stop-agent-run",
  reject: "reject-agent-turn",
  undo: "undo-agent-turn",
  merge: "merge-draft",
  discard: "discard-draft",
} as const;
