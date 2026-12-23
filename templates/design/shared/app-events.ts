import type { AppRunKind, AppRunOutcome } from "../server/lib/app-runs.js";
import type { DesignRole } from "../server/lib/design-roles.js";

type AppRunEventProperties = {
  output_id?: string;
  output_type: "design";
  app_run_id?: string;
  run_kind: AppRunKind;
  is_owner: boolean;
  build_batch_id?: string;
  action_name?: string;
};

export interface AppEventProperties {
  app_run_started: AppRunEventProperties;
  app_run_finished: AppRunEventProperties & {
    outcome: AppRunOutcome;
    ms: number;
  };
  app_running: { msSincePrompt: number };
  app_frame_captured: {
    scope: "page" | "viewport" | "pick";
    ms: number;
    firstCapture: boolean;
  };
  app_frame_edited: { msSinceCapture: number; first: boolean };
  app_element_selected: { reselectedWithin2s: boolean };
  app_build_finished: { changes: number; landed: number; ms: number };
  app_preview_shared: { output_id?: string; output_type: "design"; ms: number };
  app_review_commented: { role: DesignRole; surface: "design" | "interact" };
}

export type AppEventName = keyof AppEventProperties;
