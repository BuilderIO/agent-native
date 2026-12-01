import type { DesignRole } from "../server/lib/design-roles.js";

export interface AppEventProperties {
  app_running: { msSincePrompt: number };
  app_frame_captured: {
    scope: "page" | "viewport" | "pick";
    ms: number;
    firstCapture: boolean;
  };
  app_frame_edited: { msSinceFirstCapture: number; first: boolean };
  app_element_selected: { reselectedWithin2s: boolean };
  app_build_finished: { changes: number; landed: number; ms: number };
  app_preview_shared: { ms: number };
  app_review_commented: { role: DesignRole; surface: "design" | "interact" };
}

export type AppEventName = keyof AppEventProperties;
