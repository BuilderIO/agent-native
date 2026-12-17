import { createGetDb } from "@agent-native/core/db";

import { runCalendarStudioMigrations } from "../plugins/db.js";
import * as schema from "./schema.js";

export const getDb = createGetDb(schema);

let calendarStudioDatabaseReady: Promise<void> | undefined;

export function ensureCalendarStudioDatabase(): Promise<void> {
  if (!calendarStudioDatabaseReady) {
    const attempt = (async () => {
      await runCalendarStudioMigrations(null);
    })();
    calendarStudioDatabaseReady = attempt;
    attempt.catch(() => {
      if (calendarStudioDatabaseReady === attempt) {
        calendarStudioDatabaseReady = undefined;
      }
    });
  }
  return calendarStudioDatabaseReady;
}

export { schema };
