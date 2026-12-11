import { defineAction } from "@agent-native/core/action";
import { resolveAccess } from "@agent-native/core/sharing";
import { z } from "zod";

import { getDb } from "../server/db/index.js";
import { addablePropertyTypes } from "../shared/properties.js";
import {
  builderEntryStatusChoices,
  builderEntryStatusTargets,
} from "./_builder-entry-status.js";
import { isSoftDeletedDatabaseDocument } from "./_database-utils.js";
import {
  listPropertiesForDocument,
  resolvePropertyDatabaseForDocument,
} from "./_property-utils.js";

export default defineAction({
  description:
    "List the Notion-style property definitions and values for one document.",
  schema: z.object({
    documentId: z.string().describe("Document ID (required)"),
    databaseId: z
      .string()
      .optional()
      .describe(
        "Collection ID that owns the properties; omit only for context-free entry points",
      ),
  }),
  http: { method: "GET" },
  readOnly: true,
  mcpTool: "search",
  run: async ({ documentId, databaseId }) => {
    const access = await resolveAccess("document", documentId);
    if (!access) throw new Error(`Document "${documentId}" not found`);
    if (await isSoftDeletedDatabaseDocument(documentId)) {
      throw new Error(`Document "${documentId}" not found`);
    }
    const database = await resolvePropertyDatabaseForDocument(
      access.resource,
      databaseId,
      "viewer",
      { requireDatabaseAccess: false },
    );
    const databaseAccess = database
      ? await resolveAccess("document", database.documentId)
      : null;
    const canEditValues =
      databaseAccess?.role === "owner" ||
      databaseAccess?.role === "admin" ||
      databaseAccess?.role === "editor";
    const canManageSchema = canEditValues;
    const canManageColumnRules =
      databaseAccess?.role === "owner" || databaseAccess?.role === "admin";
    const addableTypes = addablePropertyTypes(database?.systemRole);
    const canAddProperties = canManageSchema && addableTypes.length > 0;

    const properties = await listPropertiesForDocument(
      access.resource,
      databaseId,
      {
        requireDatabaseAccess: databaseAccess !== null,
      },
    );

    // A page can be shared more narrowly than its collection, and a pick
    // needs edit access to both.
    const builderStatusChoices =
      canEditValues &&
      (access.role === "owner" ||
        access.role === "admin" ||
        access.role === "editor") &&
      database &&
      properties.some(
        (property) => property.definition.systemRole === "builder_status",
      )
        ? builderEntryStatusChoices(
            await builderEntryStatusTargets(getDb(), {
              databaseId: database.id,
              documentId,
            }),
          )
        : null;

    return {
      documentId,
      databaseId: databaseAccess ? (database?.id ?? null) : null,
      canEditValues,
      canManageSchema,
      canManageColumnRules,
      canAddProperties,
      ...(canAddProperties && database?.systemRole
        ? { addablePropertyTypes: [...addableTypes] }
        : {}),
      properties: databaseAccess
        ? properties.map((property) =>
            builderStatusChoices &&
            property.definition.systemRole === "builder_status"
              ? { ...property, builderStatusChoices }
              : property,
          )
        : properties.map((property) => ({
            ...property,
            definition: { ...property.definition, databaseId: null },
          })),
    };
  },
});
