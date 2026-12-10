import { describe, expect, it } from "vitest";

import { APP_RUN_ACTIONS } from "../shared/app-run-actions.js";

const loaders = new Map<string, () => Promise<{ default: unknown }>>(
  Object.entries({
    "list-app-runs": () => import("./list-app-runs.js"),
    "stop-agent-run": () => import("./stop-agent-run.js"),
    "reject-agent-turn": () => import("./reject-agent-turn.js"),
    "undo-agent-turn": () => import("./undo-agent-turn.js"),
    "merge-draft": () => import("./merge-draft.js"),
    "discard-draft": () => import("./discard-draft.js"),
  }),
);

describe("agent parity for the run controls", () => {
  it.each(Object.values(APP_RUN_ACTIONS))(
    "%s is an action the agent can call too",
    async (name) => {
      const load = loaders.get(name);
      if (!load) throw new Error(`${name} has no loader in this check`);
      const action = (await load()).default as {
        toolCallable?: boolean;
        run?: unknown;
      };
      expect(typeof action.run).toBe("function");
      expect(action.toolCallable).not.toBe(false);
    },
  );
});
