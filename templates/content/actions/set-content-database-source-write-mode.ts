import { defineAction, isOutsideAgentCall } from "@agent-native/core/action";
import { assertAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import {
  type ContentDatabaseResponsePayload,
  type ContentDatabaseSourcePushMode,
  type ContentDatabaseSourceWriteMode,
  type SetContentDatabaseSourceWriteModeRequest,
} from "../shared/api.js";
import {
  assertBuilderCmsWriteModeModel,
  buildBuilderCmsWriteModeJson,
  builderCmsWriteSettingsFromJson,
  type BuilderCmsLiveWriteMode,
} from "./_builder-cms-write-settings.js";
import { clearStagedBuilderPublicationChanges } from "./_builder-entry-status.js";
import {
  getExistingSourceForWrite,
  mutateContentDatabaseSourceMetadata,
  resolveDatabaseForSourceMutation,
} from "./_database-source-utils.js";
import {
  contentDatabaseResponseForCaller,
  getContentDatabaseResponse,
} from "./_database-utils.js";

const legacyWriteModeSchema = z.enum(["autosave", "draft", "publish"]);
const sourceWriteModeSchema = z.enum([
  "read_only",
  "stage_only",
  "publish_updates",
]);

function executableWriteModes(
  modes: readonly ContentDatabaseSourcePushMode[] | undefined,
): BuilderCmsLiveWriteMode[] {
  return (modes ?? []).filter(
    (mode): mode is BuilderCmsLiveWriteMode =>
      mode === "autosave" || mode === "draft" || mode === "publish",
  );
}

export default defineAction({
  description:
    "Set the tiered Builder CMS write mode for one source. Writes stay off by default and require document administrator access to enable or change.",
  schema: z.object({
    databaseId: z.string().optional().describe("Collection ID"),
    documentId: z.string().optional().describe("Collection document/page ID"),
    sourceId: z
      .string()
      .optional()
      .describe("Target source ID (defaults to the primary source)"),
    expectedSourceTable: z
      .string()
      .optional()
      .describe(
        "The Builder model the write mode was chosen for. Required to turn on writes for blog-article; the change is refused if the source now reads a different model.",
      ),
    liveWritesEnabled: z
      .boolean()
      .optional()
      .describe("Whether this source may execute guarded live Builder writes"),
    writeMode: sourceWriteModeSchema
      .optional()
      .describe("Tiered Builder write mode for this source"),
    allowPublicationTransitions: z
      .boolean()
      .optional()
      .describe(
        "Allow explicit per-item publish/unpublish transitions in publish updates mode",
      ),
    allowedWriteModes: z
      .array(legacyWriteModeSchema)
      .optional()
      .describe("Legacy Builder write modes allowed for this source"),
    allowDraftWrites: z
      .boolean()
      .optional()
      .describe("Explicitly allow draft writes when draft is an allowed mode"),
    allowPublishWrites: z
      .boolean()
      .optional()
      .describe(
        "Explicitly allow publish writes when publish is an allowed mode",
      ),
  }),
  needsApproval: (_args, ctx) => isOutsideAgentCall(ctx),
  mcpTool: "search",
  run: async (
    args: SetContentDatabaseSourceWriteModeRequest,
    context,
  ): Promise<ContentDatabaseResponsePayload> => {
    const database = await resolveDatabaseForSourceMutation(args);
    if (!database) throw new Error("Database not found.");
    await assertAccess("document", database.documentId, "admin");

    const source = await getExistingSourceForWrite(database.id, args.sourceId);
    if (!source) {
      throw new Error(
        "Attach a Builder CMS source before changing write mode.",
      );
    }
    if (source.sourceType !== "builder-cms") {
      throw new Error(
        "Live writes can only be configured for Builder CMS sources.",
      );
    }

    const now = new Date().toISOString();
    let allowPublicationTransitions = false as boolean;
    await mutateContentDatabaseSourceMetadata({
      sourceId: source.id,
      now,
      buildPatch: (current) => {
        const next = buildBuilderCmsWriteModeJson({
          sourceType: current.sourceType,
          sourceTable: current.sourceTable,
          capabilitiesJson: current.capabilitiesJson,
          metadataJson: current.metadataJson,
          liveWritesEnabled: args.liveWritesEnabled,
          writeMode: args.writeMode as
            | ContentDatabaseSourceWriteMode
            | undefined,
          allowPublicationTransitions: args.allowPublicationTransitions,
          allowedWriteModes: executableWriteModes(args.allowedWriteModes),
          allowDraftWrites: args.allowDraftWrites,
          allowPublishWrites: args.allowPublishWrites,
        });
        const nextSettings = builderCmsWriteSettingsFromJson({
          ...next,
          sourceTable: current.sourceTable,
        });
        assertBuilderCmsWriteModeModel({
          sourceTable: current.sourceTable,
          expectedSourceTable: args.expectedSourceTable,
          liveWritesEnabled: nextSettings.liveWritesEnabled,
        });
        allowPublicationTransitions = nextSettings.allowPublicationTransitions;
        return {
          capabilitiesJson: next.capabilitiesJson,
          metadataJson: next.metadataJson,
          lastError: null,
        };
      },
      failureMessage:
        "Builder source settings changed repeatedly while saving write mode.",
    });
    if (!allowPublicationTransitions) {
      await clearStagedBuilderPublicationChanges({ sourceId: source.id, now });
    }

    return contentDatabaseResponseForCaller(
      await getContentDatabaseResponse(database.id, { limit: 100, offset: 0 }),
      context,
    );
  },
});
