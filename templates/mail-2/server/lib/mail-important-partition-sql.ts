import { sql, type SQL } from "drizzle-orm";

import { mailInboxThreads } from "../db/schema.js";

export function classifiedImportantSql(): SQL<boolean | null> {
  return sql`(${mailInboxThreads.classification} = 'personal' OR (${mailInboxThreads.classification} = 'automated' AND ${mailInboxThreads.labelIds} @> '["CATEGORY_PERSONAL"]'::jsonb))`;
}

export function importantPartitionSql(): SQL {
  return sql`CASE WHEN ${mailInboxThreads.priorityReason} IN ('decision_score', 'provider_draft') THEN ${mailInboxThreads.isImportant} ELSE ${classifiedImportantSql()} END`;
}

export function otherPartitionSql(): SQL {
  return sql`NOT coalesce(${importantPartitionSql()}, false)`;
}
