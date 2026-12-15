import { defineAction } from "@agent-native/core/action";

import {
  approvalOperationalSchema,
  migrationAudit,
  runMigration,
  type MigrationInput,
} from "./migrate-content-database-rows.js";

export default defineAction({
  description:
    "Rollback an applied Content collection row migration or finalize its legacy properties. Requires approval and the exact expected post-migration digest.",
  schema: approvalOperationalSchema,
  needsApproval: true,
  audit: migrationAudit,
  mcpTool: "search",
  run: (args, ctx) => runMigration(args as MigrationInput, ctx),
});
