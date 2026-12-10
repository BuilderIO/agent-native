import type { TrackingSource } from "@agent-native/core/tracking";
import { and, asc, eq } from "drizzle-orm";

import type {
  AppEventName,
  AppEventProperties,
} from "../../shared/app-events.js";
import { getDb, schema } from "../db/index.js";
import { isAnStudioEnabled } from "./an-studio.js";
import { trackDesign } from "./design-tracking.js";

export function trackAppEvent<N extends AppEventName>(
  name: N,
  properties: AppEventProperties[N],
  source?: TrackingSource,
): void {
  trackDesign(name, properties, source);
}

export async function trackAppRunning(designId: string): Promise<void> {
  try {
    if (!(await isAnStudioEnabled(designId))) return;
    const prompts = await getDb()
      .select({ startedAt: schema.designAppRuns.startedAt })
      .from(schema.designAppRuns)
      .where(
        and(
          eq(schema.designAppRuns.designId, designId),
          eq(schema.designAppRuns.kind, "prompt"),
        ),
      )
      .orderBy(asc(schema.designAppRuns.startedAt))
      .limit(1);
    for (const prompt of prompts) {
      trackAppEvent("app_running", {
        msSincePrompt: Date.now() - Date.parse(prompt.startedAt),
      });
    }
  } catch (error) {
    console.error("[design:app-events] could not record app_running", error);
  }
}
