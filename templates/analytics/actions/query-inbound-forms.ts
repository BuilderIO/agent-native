import { defineAction } from "@agent-native/core/action";
import { z } from "zod";

import { runQuery } from "../server/lib/bigquery";

export default defineAction({
  description:
    "Query inbound sales/demo form submissions from a configured warehouse form-submissions table.",
  schema: z.object({}),
  http: false,
  grounding: true,
  mcpTool: false, // Provider passthrough: waits on core approvals for outside callers.
  run: async () => {
    const sql = `
SELECT
  form_name,
  conversion_details,
  form_type,
  form_intent,
  COUNT(*) as submission_count,
  MIN(form_fill_date) as earliest_submission,
  MAX(form_fill_date) as latest_submission
FROM \`@project.crm.form_submissions\`
WHERE form_name IS NOT NULL
  AND (
    LOWER(form_name) LIKE '%sales%'
    OR LOWER(form_name) LIKE '%demo%'
    OR LOWER(form_name) LIKE '%component%indexing%'
    OR LOWER(form_name) LIKE '%unlock%'
    OR LOWER(conversion_details) LIKE '%sales%'
    OR LOWER(conversion_details) LIKE '%demo%'
    OR LOWER(conversion_details) LIKE '%component%indexing%'
    OR LOWER(conversion_details) LIKE '%unlock%'
  )
GROUP BY form_name, conversion_details, form_type, form_intent
ORDER BY submission_count DESC
LIMIT 100
`;

    const result = await runQuery(sql);
    return result.rows;
  },
});
